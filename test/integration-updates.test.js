"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {IntegrationUpdates,apolloCandidate,newer,POLICY,STATE}=require("../src/integration-updates");
function device(){return {id:"apollo-1",name:"Test Apollo",generation:"one",mac:"02:00:00:00:00:01",online:true,enabled:true,info:{project_name:"ApolloAutomation.CAST-1",model:"esp32-s3",project_version:"26.9.21.1"},entities:[{id:"update:0:1",domain:"update",name:"Firmware Update"},{id:"select:0:2",domain:"select",name:"Firmware Channel"}],states:{"update:0:1":{current_version:"26.9.21.1",latest_version:"26.10.30.1"},"select:0:2":{state:"Stable"}}}}
function fixture(){
  const values=new Map(),devices=[device()],calls=[];let now=100000000,allowed=true,idle=true,failed=false;
  const storage={getPreference:(key,fallback)=>structuredClone(values.get(key)??fallback),setPreference:(key,value)=>values.set(key,structuredClone(value))};
  const manager=new IntegrationUpdates({storage,esp:{list:()=>({devices}),firmwareUpdate:async(id,version)=>{calls.push(["firmware",id,version]);if(failed)throw Error("lost")}},host:async(method,path,body)=>{calls.push([method,path,body]);if(path.endsWith("/check"))return {available:true,currentVersion:"2.10.8",latestVersion:"2.10.9",serverId:"local-server"};if(path.endsWith("/job"))return {running:false,job:null};return {running:true}},currentConnection:()=>({url:"http://local.test",serverId:"local-server"}),connection:async()=>({url:"http://local.test",serverId:"local-server"}),canRun:()=>allowed,idle:async()=>{if(idle instanceof Error)throw idle;return idle},allowRecovery:()=>allowed,window:()=>({active:true,start:"02:00",end:"04:00"}),catalog:async()=>({version:"26.10.30.1"}),now:()=>now});
  return {manager,values,devices,calls,allow:value=>allowed=value,idle:value=>idle=value,fail:()=>failed=true,advance:ms=>now+=ms};
}
test("Apollo catalog requires pinned project, stable channel and matching native version",()=>{
  assert.equal(apolloCandidate(device()).available,true);
  for(const change of [d=>d.online=false,d=>d.enabled=false,d=>d.info.project_name="other",d=>d.info.model="other",d=>d.states["select:0:2"].state="Beta",d=>d.info.project_version="different",d=>d.entities.push({...d.entities[0]})]){const d=device();change(d);assert.equal(apolloCandidate(d),null)}
  assert.equal(newer("26.10.1.1","26.9.30.1"),true);assert.equal(newer("26.9.1.1","26.10.1.1"),false);
});

test("manual Music Assistant build selection forwards only confirmed compatible restoration",async()=>{
  const h=fixture();await h.manager.check();
  h.manager.catalogData.musicAssistant={...h.manager.catalogData.musicAssistant,currentVersion:"2.11.0b7",available:false,builds:[
    {version:"2.11.0b14",requiresRestore:false,restorePoints:[]},
    {version:"2.10.9",requiresRestore:true,restorePoints:["123"]}
  ]};
  for(const options of [{},{restorePoint:"123"},{restorePoint:"other",confirmRestore:"RESTORE_MUSIC_ASSISTANT_SNAPSHOT"}])await assert.rejects(h.manager.install("musicAssistant",null,"2.10.9",options),/restore point/);
  await assert.rejects(h.manager.install("musicAssistant",null,"2.11.0b14",{automatic:true}),/stable/);
  await assert.rejects(h.manager.install("musicAssistant",null,"nightly"),/official/);
  await h.manager.install("musicAssistant",null,"2.10.9",{restorePoint:"123",confirmRestore:"RESTORE_MUSIC_ASSISTANT_SNAPSHOT"});
  assert.deepEqual(h.calls.at(-1),["POST","/music-updates/start",{version:"2.10.9",confirm:"UPDATE_MUSIC_ASSISTANT",restorePoint:"123",confirmRestore:"RESTORE_MUSIC_ASSISTANT_SNAPSHOT"}]);
});

test("manual beta upgrade retains idle and local server identity admission",async()=>{
  const h=fixture();await h.manager.check();
  h.manager.catalogData.musicAssistant.builds=[{version:"2.11.0b14",requiresRestore:false,restorePoints:[]}];
  h.idle(false);await assert.rejects(h.manager.install("musicAssistant",null,"2.11.0b14"),/idle/);
  h.idle(true);await h.manager.install("musicAssistant",null,"2.11.0b14");
  assert.deepEqual(h.calls.at(-1)[2],{version:"2.11.0b14",confirm:"UPDATE_MUSIC_ASSISTANT"});
});
test("prototype property names cannot become firmware journal keys",async()=>{
  for(const id of ["__proto__","constructor","prototype"]){
    const h=fixture();h.devices[0].id=id;
    await assert.rejects(h.manager.install("apollo",id,"26.10.30.1"),error=>error.status===400);
    assert.equal(h.values.has(STATE),false);assert.equal(h.calls.length,0);
  }
  assert.equal(Object.prototype.stage,undefined);
});
test("automatic policies default off and only accept enrolled Apollo devices",async()=>{
  const h=fixture();assert.deepEqual(h.manager.policy(),{musicAssistant:false,recoverMusicAssistant:false,apollo:[],outputBindings:{}});
  assert.throws(()=>h.manager.configure({musicAssistant:true,recoverMusicAssistant:true,apollo:["other"]}));
  await h.manager.check();h.manager.configure({musicAssistant:true,recoverMusicAssistant:true,apollo:["apollo-1","apollo-1"]});assert.deepEqual(h.values.get(POLICY).apollo,["apollo-1"]);
  h.allow(false);assert.throws(()=>h.manager.configure({musicAssistant:false,recoverMusicAssistant:false,apollo:[]}));
});
test("disabled optional maintenance makes no host or player probes",async()=>{
  const h=fixture();h.manager.idle=async()=>{throw Error("must not probe")};await h.manager.tick();assert.deepEqual(h.calls,[]);assert.equal(h.manager.error,"");
});

async function boundOutput(){
  const h=fixture(),device=h.devices[0];device.receivedAt=100000000;
  device.entities.push({id:"mediaplayer:0:3",domain:"media_player",name:"Player"});device.states["mediaplayer:0:3"]={state:1};
  await h.manager.check();h.manager.checkedConnection.outputs=[{id:"speaker",name:"Test speaker"}];
  h.manager.configure({musicAssistant:false,recoverMusicAssistant:false,apollo:[],playbackOutputs:{"apollo-1":"speaker"}});
  return h;
}

test("physical playback evidence requires an explicit persisted output binding",async()=>{
  const h=await boundOutput();assert.equal(h.manager.playbackEvidence("speaker").state,"idle");
  h.manager.checkedConnection=null;assert.equal(h.manager.playbackEvidence("speaker").state,"idle","saved binding survives catalog loss");
  h.devices[0].states["mediaplayer:0:3"].state=2;assert.equal(h.manager.playbackEvidence("speaker").state,"playing");
  assert.equal(h.manager.playbackEvidence("other"),null);h.values.delete(POLICY);assert.equal(h.manager.playbackEvidence("speaker"),null);
});

test("stale enrollment links are visible and require an explicit verified relink",async()=>{
  const h=await boundOutput();
  assert.equal(h.manager.status().devices[0].playbackHealth.state,"ready");
  h.devices[0].generation="new-enrollment";
  const health=h.manager.status().devices[0].playbackHealth;
  assert.equal(health.state,"relink-required");assert.match(health.message,/Check stable updates/);
  assert.equal(h.manager.playbackEvidence("speaker"),null);
  assert.equal(h.values.get(POLICY).outputBindings["apollo-1"].generation,"one","status must not adopt a changed enrollment");
  h.manager.configure({musicAssistant:false,recoverMusicAssistant:false,apollo:[],playbackOutputs:{"apollo-1":"speaker"}});
  assert.equal(h.manager.status().devices[0].playbackHealth.state,"ready");
  assert.equal(h.manager.playbackEvidence("speaker").state,"idle");
  h.manager.currentConnection=()=>({url:"http://local.test",serverId:"replacement"});
  assert.equal(h.manager.playbackHealth("speaker").state,"relink-required");
});

test("monitoring distinguishes a missing link, a pending connection and stale physical reports",async()=>{
  const h=await boundOutput();
  h.manager.currentConnection=()=>({url:"http://local.test",serverId:null});
  assert.equal(h.manager.playbackHealth("speaker").state,"waiting");assert.equal(h.manager.playbackEvidence("speaker"),null);
  h.manager.currentConnection=()=>({url:"http://local.test",serverId:"local-server"});
  h.advance(90001);assert.equal(h.manager.status().devices[0].playbackHealth.state,"waiting");
  h.values.delete(POLICY);assert.equal(h.manager.status().devices[0].playbackHealth.state,"unlinked");
});

test("a relinked physical speaker detects sustained silent playback despite advancing estimates",async()=>{
  const {PlaybackRecovery}=require("../src/background-music"),h=await boundOutput();let now=100000000;
  const monitor=new PlaybackRecovery({now:()=>now});
  const actual=()=>({found:true,available:true,playing:true,player:{elapsed_time:10,elapsed_time_last_updated:100000},outputEvidence:h.manager.playbackEvidence("speaker")});
  assert.equal(monitor.observe(actual()).action,"none");
  let decision;for(let i=0;i<24;i++){h.advance(5000);now+=5000;h.devices[0].receivedAt=now;decision=monitor.observe(actual())}
  assert.equal(decision.action,"reload");assert.match(monitor.reason,/Apollo reports idle/);
  monitor.requested();assert.equal(monitor.observe(actual()).action,"wait");
  h.devices[0].states["mediaplayer:0:3"].state=2;
  assert.equal(monitor.observe(actual()).action,"none");
});

test("physical evidence fails closed on stale, offline, replaced and ambiguous outputs",async()=>{
  for(const mutate of [h=>h.devices[0].online=false,h=>h.devices[0].enabled=false,h=>h.devices[0].generation="replacement",h=>h.devices[0].mac="different",h=>h.devices[0].info.project_name="other",h=>h.advance(90001),h=>h.devices[0].states["mediaplayer:0:3"].state=3,h=>h.devices[0].entities.push({...h.devices[0].entities.at(-1)}),h=>h.manager.currentConnection=()=>({url:"http://other",serverId:"local-server"}),h=>h.manager.currentConnection=()=>({url:"http://local.test",serverId:"replacement"}),h=>h.manager.hostRunning=true]){
    const h=await boundOutput();mutate(h);assert.equal(h.manager.playbackEvidence("speaker"),null);
  }
});

test("output binding rejects unknown outputs, devices and prototype keys",async()=>{
  const h=await boundOutput();
  for(const playbackOutputs of [{"apollo-1":"other"},{unknown:"speaker"},JSON.parse('{"__proto__":"speaker"}'),[],null]){
    assert.throws(()=>h.manager.configure({musicAssistant:false,recoverMusicAssistant:false,apollo:[],playbackOutputs}));
  }
  assert.equal(h.manager.playbackEvidence("speaker").state,"idle","rejected writes preserve binding");
});
test("firmware claim is durable before dispatch and exact reconnect establishes success",async()=>{
  const h=fixture();h.manager.esp.firmwareUpdate=async()=>assert.equal(h.values.get(STATE).apollo["apollo-1"].stage,"issued");
  await h.manager.install("apollo","apollo-1","26.10.30.1");assert.equal(h.manager.active(),true);
  h.devices[0].info.project_version="26.10.30.1";h.manager.reconcile();assert.equal(h.values.get(STATE).apollo["apollo-1"].stage,"succeeded");
});
test("offline, wrong MAC and changed enrollment cannot confirm firmware",async()=>{
  for(const change of [d=>d.online=false,d=>d.mac="02:00:00:00:00:02",d=>d.generation="two"]){
    const h=fixture();await h.manager.install("apollo","apollo-1","26.10.30.1");h.devices[0].info.project_version="26.10.30.1";change(h.devices[0]);h.advance(600001);h.manager.reconcile();assert.equal(h.values.get(STATE).apollo["apollo-1"].stage,"unconfirmed");
  }
});
test("uncertain firmware dispatch is never automatically or manually replayed",async()=>{
  const h=fixture();h.fail();await h.manager.install("apollo","apollo-1","26.10.30.1");
  assert.equal(h.values.get(STATE).apollo["apollo-1"].stage,"unconfirmed");await assert.rejects(h.manager.install("apollo","apollo-1","26.10.30.1"),/unconfirmed/);assert.equal(h.calls.filter(c=>c[0]==="firmware").length,1);
});
test("pending firmware survives owner reconstruction without replay",async()=>{
  const h=fixture();await h.manager.install("apollo","apollo-1","26.10.30.1");h.manager.configure({musicAssistant:false,recoverMusicAssistant:false,apollo:["apollo-1"]});
  await h.manager.tick();assert.equal(h.calls.filter(c=>c[0]==="firmware").length,1);h.advance(600001);await h.manager.tick();assert.equal(h.calls.filter(c=>c[0]==="firmware").length,1);
});
test("priority playback and freeze prevent update dispatch",async()=>{
  for(const mode of ["idle","freeze"]){const h=fixture();mode==="idle"?h.idle(false):h.allow(false);await assert.rejects(h.manager.install("apollo","apollo-1","26.10.30.1"));assert.equal(h.calls.length,0)}
});
test("a priority change during release discovery is rechecked before dispatch",async()=>{
  const h=fixture();h.manager.catalog=async()=>{h.idle(false);return {version:"26.10.30.1"}};await assert.rejects(h.manager.install("apollo","apollo-1","26.10.30.1"));assert.equal(h.calls.filter(c=>c[0]==="firmware").length,0);
});
test("automatic Music Assistant updates claim a release once",async()=>{
  const h=fixture();await h.manager.check();h.manager.configure({musicAssistant:true,recoverMusicAssistant:false,apollo:[]});await h.manager.tick();h.manager.hostRunning=false;await h.manager.tick();assert.equal(h.calls.filter(c=>c[1]==="/music-updates/start").length,1);
});
test("service recovery needs three failed reads and observes cooldown",async()=>{
  const h=fixture();await h.manager.check();h.manager.configure({musicAssistant:false,recoverMusicAssistant:true,apollo:[]});h.idle(Error("unavailable"));
  await h.manager.tick();await h.manager.tick();assert.equal(h.calls.filter(c=>c[1]==="/music-updates/recover").length,0);await h.manager.tick();assert.equal(h.calls.filter(c=>c[1]==="/music-updates/recover").length,1);h.manager.hostRunning=false;await h.manager.tick();assert.equal(h.calls.filter(c=>c[1]==="/music-updates/recover").length,1);
});
test("local maintenance rejects a different server and suspends after connection changes",async()=>{
  const h=fixture();await assert.rejects(h.manager.install("musicAssistant",null,"9.0.0"));
  await h.manager.check();h.manager.checkedConnection.serverId="remote-server";
  assert.throws(()=>h.manager.configure({musicAssistant:true,recoverMusicAssistant:true,apollo:[]}),/this appliance/);
  await h.manager.check();h.manager.configure({musicAssistant:true,recoverMusicAssistant:true,apollo:[]});h.calls.length=0;
  h.manager.currentConnection=()=>({url:"http://another.test",serverId:null});h.idle(Error("unavailable"));
  for(let i=0;i<4;i++)await h.manager.tick();
  assert.match(h.manager.error,/connection changed/);assert.equal(h.calls.some(c=>c[1]==="/music-updates/start"||c[1]==="/music-updates/recover"),false);
});
test("firmware status writes stop during Full Recovery freeze",async()=>{
  const h=fixture();await h.manager.install("apollo","apollo-1","26.10.30.1");h.devices[0].info.project_version="26.10.30.1";h.allow(false);h.manager.reconcile();assert.equal(h.values.get(STATE).apollo["apollo-1"].stage,"issued");h.allow(true);h.manager.reconcile();assert.equal(h.values.get(STATE).apollo["apollo-1"].stage,"succeeded");
});

test("maintenance routes enforce administrator access without charging rejected requests",async t=>{
  const express=require("express"),{once}=require("node:events"),{registerIntegrationUpdates}=require("../src/integration-updates");
  const app=express();app.use(express.json());const h=fixture();let starts=0;
  h.manager.install=async()=>{starts++;return {ok:true}};
  const isAdmin=req=>req.headers["x-test-admin"]==="yes",requireAdmin=(req,res,next)=>isAdmin(req)?next():res.status(403).json({ok:false});
  registerIntegrationUpdates(app,{manager:h.manager,requireAdmin,isAdmin});const server=app.listen(0,"127.0.0.1");await once(server,"listening");t.after(()=>{server.closeAllConnections();server.close()});
  const url=`http://127.0.0.1:${server.address().port}/api/v1/admin/music-maintenance`;
  for(let i=0;i<32;i++){const result=await fetch(url+"/install",{method:"POST",headers:{"content-type":"application/json"},body:"{}"});assert.equal(result.status,403);await result.text()}
  assert.equal(starts,0);const result=await fetch(url,{headers:{"x-test-admin":"yes"}});assert.equal(result.status,200);assert.equal((await result.json()).policy.musicAssistant,false);
});
