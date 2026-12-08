"use strict";
const crypto=require('node:crypto');
const {ProxmoxPilot,validateConfig}=require('./learning-vm-proxmox');
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
const PROVIDER='learning.vm.provider';
class LearningVM{
 constructor(learning,{available=()=>true,track=p=>p,providerFactory=c=>new ProxmoxPilot(c),clock=Date.now}={}){
  this.learning=learning;this.store=learning.store;this.db=learning.db;this.available=available;this.track=track;this.providerFactory=providerFactory;this.clock=clock;this.jobs=new Set();this.consoles=new Map();this.stopped=false;
  this.db.exec(`CREATE TABLE IF NOT EXISTS learning_vm_labs(activity_id TEXT PRIMARY KEY REFERENCES learning_activities(id),enabled INTEGER NOT NULL DEFAULT 0);
   CREATE TABLE IF NOT EXISTS learning_vm_instances(id TEXT PRIMARY KEY,activity_id TEXT NOT NULL REFERENCES learning_activities(id),user_id TEXT NOT NULL REFERENCES users(id),vmid INTEGER UNIQUE NOT NULL,name TEXT NOT NULL,marker TEXT NOT NULL,state TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,UNIQUE(activity_id,user_id));`);
 }
 provider(){const raw=this.store.getSecret(PROVIDER);if(!raw)fail(503,'The VM pilot has not been configured by an administrator.');return this.providerFactory(JSON.parse(raw));}
 configureProvider(config){if(this.db.prepare('SELECT 1 FROM learning_vm_instances').get())fail(409,'Resolve existing pilot reservations before changing the provider.');validateConfig(config);this.store.putSecret(PROVIDER,JSON.stringify(config),{purpose:'private-vm-pilot-provider'});return {configured:true};}
 settings(user,id){this.learning.activity(user,id,true);return {configured:this.store.hasSecret(PROVIDER),enabled:!!this.db.prepare('SELECT enabled FROM learning_vm_labs WHERE activity_id=?').get(id)?.enabled,network:'disconnected',limit:2};}
 configure(user,id,enabled){const a=this.learning.activity(user,id,true);if(a.template_id!=='scorm-connector-v1'||typeof enabled!=='boolean')fail(400,'Use a SCORM assignment and an enabled flag.');if(enabled)this.provider();this.db.prepare('INSERT INTO learning_vm_labs(activity_id,enabled) VALUES(?,?) ON CONFLICT(activity_id) DO UPDATE SET enabled=excluded.enabled').run(id,+enabled);this.learning.event(user,id,'vm.settings',id,{enabled});return this.settings(user,id);}
 access(user,id,{ending=false}={}){
  const teacher=!!this.learning.teacherCapability(user);const a=this.learning.activity(user,id,teacher);
  if(this.stopped||!this.available())fail(423,'VM operations are temporarily unavailable.');
  if(!ending&&(!this.db.prepare('SELECT enabled FROM learning_vm_labs WHERE activity_id=?').get(id)?.enabled||!a.open||a.close_at&&this.clock()>=Date.parse(a.close_at)||this.learning.portal.command(id).paused))fail(409,'The teacher has closed or paused this VM lab.');
 }
 row(user,id){return this.db.prepare('SELECT * FROM learning_vm_instances WHERE activity_id=? AND user_id=?').get(id,user.id);}
 project(row){return row?{id:row.id,state:row.state,username:'student',password:row.state==='ready'?this.store.getSecret('learning.vm.password.'+row.id):null,network:'disconnected',message:row.state==='attention'?'This VM needs administrator review. Its allocation is reserved; it will not be cloned again.':null}:null;}
 state(user,id){this.access(user,id,{ending:true});return this.project(this.row(user,id));}
 start(user,id){
  this.access(user,id);const prior=this.row(user,id);if(prior)return this.project(prior);
  const provider=this.provider(),c=provider.config;
  const row=this.store.tx(()=>{
   if(this.db.prepare('SELECT COUNT(*) n FROM learning_vm_instances').get().n>=2)fail(429,'The two-VM pilot is full. Ask your teacher to end an existing test.');
   const used=new Set(this.db.prepare('SELECT vmid FROM learning_vm_instances').all().map(x=>x.vmid));let vmid=c.firstId;while(used.has(vmid)&&vmid<=c.lastId)vmid++;if(vmid>c.lastId)fail(429,'No pilot VM slot is available.');
   const uuid=crypto.randomUUID(),stamp=new Date(this.clock()).toISOString(),r={id:uuid,activity_id:id,user_id:user.id,vmid,name:'rg-lab-'+uuid.slice(0,8),marker:'RoomGoblin VM pilot '+uuid,state:'provisioning',created_at:stamp,updated_at:stamp};
   this.db.prepare('INSERT INTO learning_vm_instances VALUES(?,?,?,?,?,?,?,?,?)').run(...Object.values(r));
   this.store.putSecret('learning.vm.password.'+uuid,crypto.randomBytes(18).toString('base64url'),{purpose:'per-vm-student-password'});return r;
  });
  this.job(async()=>{try{await provider.create(row,this.store.getSecret('learning.vm.password.'+row.id));this.update(row,'ready');}catch{this.update(row,'attention');}});return this.project(row);
 }
 update(row,state){this.db.prepare('UPDATE learning_vm_instances SET state=?,updated_at=? WHERE id=?').run(state,new Date(this.clock()).toISOString(),row.id);}
 job(run){const p=Promise.resolve().then(run);this.jobs.add(p);p.finally(()=>this.jobs.delete(p)).catch(()=>{});this.track(p);}
 async end(user,id){
  this.access(user,id,{ending:true});const row=this.row(user,id);if(!row)return {ended:true};
  return this.endRow(row);
 }
 async teacherEnd(user,id,instanceId){
  if(!this.learning.teacherCapability(user))fail(403,'Teacher access required.');
  this.learning.activity(user,id,true);if(this.stopped||!this.available())fail(423,'VM operations are temporarily unavailable.');
  const row=this.db.prepare('SELECT * FROM learning_vm_instances WHERE id=? AND activity_id=?').get(instanceId,id);if(!row)return {ended:true};return this.endRow(row);
 }
 async endRow(row){
  if(row.state==='provisioning'||row.state==='ending')fail(409,'Wait for the current VM operation to finish.');
  this.closeConsole(row.id);this.update(row,'ending');
  try{await this.provider().remove(row);this.store.tx(()=>{this.db.prepare('DELETE FROM learning_vm_instances WHERE id=?').run(row.id);this.store.deleteSecret('learning.vm.password.'+row.id);});return {ended:true};}catch{this.update(row,'attention');fail(409,'Cleanup could not be verified. The VM reservation has been retained for administrator review.');}
 }
 closeConsole(id){const s=this.consoles.get(id);if(s){clearInterval(s.timer);s.ws?.terminate();this.consoles.delete(id);}}
 async console(user,id,input){
  this.access(user,id);const row=this.row(user,id);if(row?.state!=='ready')fail(409,'Wait for your VM to be ready.');
  // An ordered exchange is retried with the same sequence; keystrokes are never
  // replayed after an ambiguous network response or a lost console connection.
  if(!Number.isSafeInteger(input.sequence)||input.sequence<0||typeof input.data!=='string'||Buffer.byteLength(input.data)>4096||typeof input.connection!=='string'||!/^[a-f0-9-]{36}$/.test(input.connection))fail(400,'Invalid console exchange.');
  let s=this.consoles.get(row.id);
  if(s&&s.connection!==input.connection)fail(409,'This VM console is open in another window. Close it or wait one minute.');
  if(!s){
   if(input.sequence!==0||input.data)fail(409,'Reconnect the console before sending input.');
   s={connection:input.connection,sequence:-1,output:'',closed:false,last:this.clock(),opening:true};this.consoles.set(row.id,s);
   try{s.ws=await this.provider().console(row);if(this.stopped||this.consoles.get(row.id)!==s){s.ws.terminate();fail(409,'Console was closed.');}s.opening=false;if(s.ws.pilotInitialOutput?.length)s.output=s.ws.pilotInitialOutput.toString('base64')+'\n';
    s.ws.on('message',data=>{s.output+=data.toString('base64')+'\n';if(s.output.length>350000){s.closed=true;s.ws.terminate();}});
    s.ws.on('error',()=>{s.closed=true;});s.ws.on('close',()=>{s.closed=true;});
    s.timer=setInterval(()=>{if(this.clock()-s.last>60000)this.closeConsole(row.id);else if(s.ws.readyState===1)s.ws.send('2');},10000);s.timer.unref?.();
   }catch{this.closeConsole(row.id);fail(503,'Console connection is unavailable. Try reconnecting.');}
  }
  if(s.opening)fail(409,'Console is connecting.');s.last=this.clock();
  if(input.sequence===s.sequence)return s.reply;
  if(input.sequence!==s.sequence+1)fail(409,'Console sequence changed. Reconnect before sending input.');
  if(s.closed||s.ws.readyState!==1)fail(409,'Console closed. Reconnect before sending input.');
  if(input.data)s.ws.send('0:'+Buffer.byteLength(input.data)+':'+input.data);
  s.sequence=input.sequence;s.reply={output:s.output.split('\n').filter(Boolean),sequence:s.sequence};s.output='';return s.reply;
 }
 close(){this.stopped=true;for(const id of this.consoles.keys())this.closeConsole(id);}
 async drain(){await Promise.allSettled([...this.jobs]);}
}
module.exports={LearningVM,PROVIDER};
