"use strict";
const {rateLimit}=require("express-rate-limit");
const POLICY="music.maintenance.policy.v1",STATE="music.maintenance.state.v1";
const fail=(message,status=409)=>Object.assign(new Error(message),{status});
const apolloVersion=value=>typeof value==="string"&&/^\d{2}\.\d{1,2}\.\d{1,2}\.\d+$/.test(value);
const newer=(a,b)=>{const x=a.split(".").map(Number),y=b.split(".").map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0)}return false};
async function apolloRelease(){
  const response=await fetch("https://api.github.com/repos/ApolloAutomation/CAST-1/releases/latest",{headers:{Accept:"application/vnd.github+json","User-Agent":"RoomGoblin"},signal:AbortSignal.timeout(20000),redirect:"error"});
  if(!response.ok)throw fail("Apollo release check is unavailable.",503);
  let raw="";for await(const chunk of response.body){raw+=Buffer.from(chunk).toString();if(Buffer.byteLength(raw)>1024*1024)throw fail("Apollo release response is too large.",503)}
  const data=JSON.parse(raw),version=data.tag_name;
  if(!apolloVersion(version)||data.draft||data.prerelease)throw fail("The Apollo release needs a compatibility review.");
  return {version,url:`https://github.com/ApolloAutomation/CAST-1/releases/tag/${version}`};
}
function apolloCandidate(device){
  if(!device?.online||!device.enabled||device.info?.project_name!=="ApolloAutomation.CAST-1"||device.info?.model!=="esp32-s3")return null;
  const updates=device.entities.filter(e=>e.domain==="update"&&e.name==="Firmware Update"&&!e.disabledByDefault);
  const channels=device.entities.filter(e=>e.domain==="select"&&e.name==="Firmware Channel");
  if(updates.length!==1||channels.length!==1||device.states[channels[0].id]?.state!=="Stable")return null;
  const state=device.states[updates[0].id]||{};
  if(!apolloVersion(state.current_version)||!apolloVersion(state.latest_version)||state.current_version!==device.info.project_version)return null;
  return {currentVersion:state.current_version,latestVersion:state.latest_version,available:newer(state.latest_version,state.current_version)};
}
class IntegrationUpdates{
  constructor({storage,esp,host,canRun,idle,connection=async()=>null,currentConnection=()=>null,allowRecovery=()=>false,window,track=task=>task,catalog=apolloRelease,now=Date.now}){
    Object.assign(this,{storage,esp,host,canRun,idle,connection,currentConnection,allowRecovery,window,track,catalog,now});
    this.busy=false;this.hostRunning=false;this.hostKnown=false;this.checkedAt=0;this.checking=null;this.catalogData=null;this.error="";this.closed=false;
  }
  policy(){return {musicAssistant:false,recoverMusicAssistant:false,apollo:[],outputBindings:{},...this.storage.getPreference(POLICY,{})}}
  state(){return {apollo:{},attempts:{},...this.storage.getPreference(STATE,{})}}
  saveState(value){if(!this.canRun()||this.closed)throw fail("Maintenance is paused for appliance recovery.",423);this.storage.setPreference(STATE,value)}
  active(){return this.busy||this.hostRunning||Object.values(this.state().apollo).some(j=>j.stage==="issued"&&this.now()-j.startedAt<10*60000)}
  status(){
    const devices=this.esp.list().devices.filter(d=>d.info?.project_name==="ApolloAutomation.CAST-1").map(d=>({id:d.id,name:d.name,online:d.online,version:d.info.project_version,candidate:apolloCandidate(d),job:this.state().apollo[d.id]||null,playbackHealth:this.playbackHealth(this.policy().outputBindings[d.id]?.playerId,d.id)}));
    return {ok:true,policy:this.policy(),outputs:this.checkedConnection?.outputs||[],window:this.window(),busy:this.active(),devices,catalog:this.catalogData,hostJob:this.hostJob||null,error:this.error};
  }
  configure(input){
    if(!this.canRun()||this.closed)throw fail("Maintenance is paused for appliance recovery.",423);
    if(typeof input.musicAssistant!=="boolean"||typeof input.recoverMusicAssistant!=="boolean"||!Array.isArray(input.apollo)||input.apollo.length>64||input.apollo.some(id=>typeof id!=="string"))throw fail("Invalid automatic maintenance policy.",400);
    const devices=this.esp.list().devices;
    if(input.apollo.some(id=>!devices.some(d=>d.id===id&&d.enabled&&d.info?.project_name==="ApolloAutomation.CAST-1")))throw fail("Select an enrolled, enabled Apollo CAST-1.",400);
    const target=input.musicAssistant||input.recoverMusicAssistant?this.localTarget():null;
    let outputBindings=this.policy().outputBindings;
    if(input.playbackOutputs!==undefined){
      if(!input.playbackOutputs||Array.isArray(input.playbackOutputs)||typeof input.playbackOutputs!=="object"||Object.keys(input.playbackOutputs).length>64)throw fail("Invalid playback output bindings.",400);
      outputBindings={};const used=new Set();
      for(const [id,playerId] of Object.entries(input.playbackOutputs)){
        if(id==="__proto__"||id==="constructor"||id==="prototype"||typeof playerId!=="string")throw fail("Invalid playback output binding.",400);
        if(!playerId)continue;
        const device=devices.find(d=>d.id===id&&d.enabled&&d.info?.project_name==="ApolloAutomation.CAST-1"&&d.info?.model==="esp32-s3");
        if(!device||used.has(playerId)||!this.checkedConnection?.outputs?.some(p=>p.id===playerId))throw fail("Check stable updates and select a unique Music Assistant output for each Apollo.");
        outputBindings[id]={playerId,mac:device.mac,generation:device.generation,...this.localTarget()};used.add(playerId);
      }
    }
    this.storage.setPreference(POLICY,{musicAssistant:input.musicAssistant,recoverMusicAssistant:input.recoverMusicAssistant,apollo:[...new Set(input.apollo)],outputBindings,...(target?{target}:{})});
    return this.status();
  }
  playbackHealth(playerId,deviceId=null){
    const result=(state,message,evidence=null)=>({state,message,evidence});
    if(!playerId)return result("unlinked","Physical playback monitoring is not linked to an output.");
    const bindings=Object.entries(this.policy().outputBindings).filter(([,b])=>b.playerId===playerId);
    if(!bindings.length)return result("unlinked","Physical playback monitoring is not linked to an output.");
    if(bindings.length!==1||(deviceId&&bindings[0][0]!==deviceId))return result("relink-required","Playback monitoring needs relinking. Check stable updates, select the correct playback health output and save the maintenance policy.");
    const [id,binding]=bindings[0],current=this.currentConnection();
    const device=this.esp.list().devices.find(d=>d.id===id);
    if(!device||device.mac!==binding.mac||device.generation!==binding.generation||device.info?.project_name!=="ApolloAutomation.CAST-1"||device.info?.model!=="esp32-s3"||current?.url!==binding.url||(current.serverId&&current.serverId!==binding.serverId))return result("relink-required","Playback monitoring needs relinking. Check stable updates, select the correct playback health output and save the maintenance policy.");
    if(!current.serverId||this.active()||!device.online||!device.enabled||!device.receivedAt||this.now()-device.receivedAt>90000)return result("waiting","Physical playback monitoring is waiting for a fresh speaker connection.");
    const speakers=device.entities.filter(e=>e.domain==="media_player"&&e.name==="Player"&&!e.disabledByDefault);
    if(speakers.length!==1)return result("waiting","Physical playback monitoring is waiting for an unambiguous speaker state.");
    const state=device.states[speakers[0].id]?.state;
    return state===1||state===2?result("ready","Physical playback monitoring is active.",{key:`${id}:${device.generation}:${speakers[0].id}`,state:state===1?"idle":"playing"}):result("waiting","Physical playback monitoring is waiting for a speaker playback report.");
  }
  playbackEvidence(playerId){
    return this.playbackHealth(playerId).evidence;
  }
  localTarget(){
    const target=this.checkedConnection,current=this.currentConnection();
    if(!target?.serverId||target.serverId!==this.catalogData?.musicAssistant?.serverId||current?.url!==target.url||(current.serverId&&current.serverId!==target.serverId))throw fail("Check stable updates to verify that RoomGoblin is connected to this appliance's Music Assistant before enabling maintenance.");
    return {url:target.url,serverId:target.serverId};
  }
  async check(){
    if(this.checking)return this.checking;
    this.checking=(async()=>{
      const [ma,apollo,connection]=await Promise.allSettled([this.host("GET","/music-updates/check"),this.catalog(),this.connection()]);
      this.checkedConnection=connection.status==="fulfilled"?connection.value:null;
      this.catalogData={musicAssistant:ma.status==="fulfilled"?ma.value:{error:ma.reason.message},apollo:apollo.status==="fulfilled"?apollo.value:{error:apollo.reason.message}};
      this.checkedAt=this.now();return this.status();
    })().finally(()=>{this.checking=null});return this.checking;
  }
  async assertIdle(){
    if(!this.canRun()||this.closed)throw fail("Maintenance is paused for appliance recovery.",423);
    if(!await this.idle())throw fail("Updates wait until announcements, priority audio and music playback are idle.",409);
    if(!this.canRun()||this.closed)throw fail("Maintenance is paused for appliance recovery.",423);
  }
  async install(kind,id,version,{automatic=false,restorePoint,confirmRestore}={}){
    if(id==="__proto__"||id==="constructor"||id==="prototype")throw fail("Invalid device identity.",400);
    if(this.active())throw fail("Integration maintenance is already active.");
    this.busy=true;
    try{
      await this.assertIdle();
      if(this.now()-this.checkedAt>60000||!this.catalogData)await this.check();
      const saved=this.state(),key=kind==="apollo"?`apollo:${id}`:kind;
      if(automatic&&saved.attempts[key]===version)return {ok:true,deferred:"This release was already attempted; review its result before retrying."};
      if(kind==="musicAssistant"){
        this.localTarget();
        const release=this.catalogData.musicAssistant;
        const build=release.builds?.find(build=>build.version===version);
        if(automatic||!release.builds){
          if(!release.available||release.latestVersion!==version||restorePoint!==undefined||confirmRestore!==undefined)throw fail("Check again and select the current stable Music Assistant update.");
        }else{
          if(!build||version===release.currentVersion)throw fail("Check releases and select a different official Music Assistant build.");
          if(build.requiresRestore){
            if(typeof restorePoint!=="string"||!build.restorePoints?.includes(restorePoint)||confirmRestore!=="RESTORE_MUSIC_ASSISTANT_SNAPSHOT")throw fail("Select a compatible restore point and confirm that its saved data will be restored.");
          }else if(restorePoint!==undefined||confirmRestore!==undefined)throw fail("Restore selection is only valid for an older build.");
        }
        await this.assertIdle();saved.attempts[key]=version;this.saveState(saved);
        const result=await this.host("POST","/music-updates/start",{version,confirm:"UPDATE_MUSIC_ASSISTANT",...(restorePoint!==undefined?{restorePoint,confirmRestore}:{})});
        this.hostRunning=result.running;return result;
      }
      if(kind!=="apollo"||this.catalogData.apollo?.version!==version)throw fail("Check again and select the current stable Apollo release.");
      const device=this.esp.list().devices.find(d=>d.id===id),candidate=apolloCandidate(device);
      if(!candidate?.available||candidate.latestVersion!==version)throw fail("Apollo must be connected on the Stable channel and advertise the selected release.");
      if(saved.apollo[id]?.stage==="issued"||saved.apollo[id]?.stage==="unconfirmed")throw fail("The previous firmware delivery is unconfirmed. Verify the device before another update.");
      await this.assertIdle();
      // Persist the claim before sending. A process restart may observe it, but
      // never replay a flash whose delivery is uncertain.
      saved.attempts[key]=version;saved.apollo[id]={stage:"issued",version,previousVersion:candidate.currentVersion,mac:device.mac,generation:device.generation,startedAt:this.now()};this.saveState(saved);
      try{await this.esp.firmwareUpdate(id,version)}catch{saved.apollo[id].stage="unconfirmed";this.saveState(saved)}
      return this.status();
    }finally{this.busy=false}
  }
  reconcile(){
    if(!this.canRun()||this.closed)return;
    const state=this.state(),devices=this.esp.list().devices;let changed=false;
    for(const [id,job] of Object.entries(state.apollo)){
      if(!["issued","unconfirmed"].includes(job.stage))continue;
      const device=devices.find(d=>d.id===id);
      if(device?.online&&device.mac===job.mac&&device.generation===job.generation&&device.info?.project_name==="ApolloAutomation.CAST-1"&&device.info?.project_version===job.version){job.stage="succeeded";job.completedAt=this.now();changed=true}
      else if(job.stage==="issued"&&this.now()-job.startedAt>=10*60000){job.stage="unconfirmed";changed=true}
    }
    if(changed)this.saveState(state);
  }
  async tick(){
    if(!this.canRun()||this.closed||this.ticking)return;
    this.ticking=true;
    try{
      this.reconcile();
      const policy=this.policy(),attempts=this.state().attempts;
      if(policy.musicAssistant||policy.recoverMusicAssistant||attempts.musicAssistant||attempts.serviceRecovery||this.hostRunning){
        const job=await this.host("GET","/music-updates/job");this.hostRunning=job.running;this.hostKnown=true;this.hostJob=job.job;
      }
      if(this.active())return;
      if(!policy.musicAssistant&&!policy.apollo.length&&!policy.recoverMusicAssistant)return;
      if(policy.musicAssistant||policy.recoverMusicAssistant){
        const connection=this.currentConnection();
        if(!policy.target||connection?.url!==policy.target.url||(connection.serverId&&connection.serverId!==policy.target.serverId))throw fail("Music Assistant connection changed. Check the local server identity and save the maintenance policy again.");
      }
      let idle;
      try{idle=await this.idle();this.failures=0}catch(error){
        this.failures=(this.failures||0)+1;
        if(policy.recoverMusicAssistant&&this.failures>=3&&this.allowRecovery()&&this.canRun()&&this.now()-(this.lastRecovery||0)>=1800000){
          this.lastRecovery=this.now();
          const state=this.state();state.attempts.serviceRecovery=this.lastRecovery;this.saveState(state);
          const recovery=await this.host("POST","/music-updates/recover",{confirm:"RECOVER_MUSIC_ASSISTANT"});this.hostRunning=recovery.running;
        }
        throw error;
      }
      if(!this.window().active||!idle)return;
      if(!this.catalogData||this.catalogData.musicAssistant?.checking||this.now()-this.checkedAt>=6*3600000)await this.check();
      if(policy.musicAssistant&&this.catalogData.musicAssistant?.available){
        const version=this.catalogData.musicAssistant.latestVersion;
        if(this.state().attempts.musicAssistant!==version){await this.install("musicAssistant",null,version,{automatic:true});return}
      }
      for(const id of policy.apollo){
        const device=this.esp.list().devices.find(d=>d.id===id),candidate=apolloCandidate(device),version=this.catalogData.apollo?.version;
        if(candidate?.available&&candidate.latestVersion===version&&this.state().attempts[`apollo:${id}`]!==version){await this.install("apollo",id,version,{automatic:true});return}
      }
      this.error="";
    }catch(error){this.error=error.message}finally{this.ticking=false}
  }
  start(){this.timer=setInterval(()=>{this.track(this.tick()).catch(()=>{})},30000);this.timer.unref();setImmediate(()=>{if(!this.closed)this.track(this.tick()).catch(()=>{})})}
  close(){this.closed=true;clearInterval(this.timer)}
}
function registerIntegrationUpdates(app,{manager,requireAdmin,isAdmin,track=task=>task}){
  const limit=rateLimit({windowMs:60000,limit:30,keyGenerator:()=>"integration-maintenance",skip:req=>!isAdmin(req),standardHeaders:"draft-8",legacyHeaders:false,message:{ok:false,error:"Maintenance request limit reached."}});
  const route=fn=>(req,res)=>track((async()=>{try{res.json(await fn(req))}catch(error){res.status(error.status||503).json({ok:false,error:error.message})}})());
  app.get("/api/v1/admin/music-maintenance",limit,requireAdmin,route(()=>({...manager.status(),hostJob:manager.hostJob||null})));
  app.put("/api/v1/admin/music-maintenance",limit,requireAdmin,route(req=>manager.configure(req.body)));
  app.post("/api/v1/admin/music-maintenance/check",limit,requireAdmin,route(()=>manager.check()));
  app.post("/api/v1/admin/music-maintenance/install",limit,requireAdmin,route(req=>manager.install(req.body.kind,req.body.deviceId,req.body.version,{restorePoint:req.body.restorePoint,confirmRestore:req.body.confirmRestore})));
}
module.exports={IntegrationUpdates,registerIntegrationUpdates,apolloCandidate,apolloRelease,newer,POLICY,STATE};
