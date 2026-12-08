"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{EventEmitter}=require('node:events');
const {fixture}=require('./helpers/learning-fixture'),{allowedPath}=require('../src/learning-public');
const config={origin:'https://pve.example.test:8006',node:'pilot-node',storage:'pilot-storage',pool:'pilot-pool',template:9000,firstId:22000,lastId:22002,tokenId:'pilot@pve!service',tokenSecret:'synthetic-private-secret-for-test',ca:'-----BEGIN CERTIFICATE----- synthetic'};
async function setup(t,options={}){
 const calls=[],ws=new EventEmitter();ws.readyState=1;ws.send=data=>calls.push(['input',data]);ws.terminate=()=>{ws.readyState=3;ws.emit('close');};
 const provider={config,create:async(r,p)=>{calls.push(['create',r,p]);},remove:async r=>calls.push(['remove',r]),console:async()=>ws,...options};
 const f=await fixture({reviewOptions:{vmProviderFactory:()=>provider}});t.after(async()=>{await f.learning.vm.drain();await f.close();});
 const id=f.learning.createActivity(f.admin,f.classId,{title:'Ubuntu pilot',templateId:'scorm-connector-v1'});f.learning.vm.configureProvider(config);f.learning.vm.configure(f.admin,id,true);f.learning.platform.configure(f.admin,id,{points:1});
 const key=f.learning.direct.issue(f.admin,id),token=crypto.randomBytes(32).toString('hex');
 const enroll=async(tok=token,name='Synthetic learner')=>f.rawRequest(null,`/api/v1/learning/direct/activities/${id}/enroll`,'POST',{participantToken:tok,reportedId:'reported',name},{Authorization:'RoomGoblin-Assignment '+key});
 const call=(suffix='',method='GET',body,tok=token)=>f.rawRequest(null,`/api/v1/learning/direct/activities/${id}/vm${suffix}`,method,body,{Authorization:'Bearer '+tok});
 return {...f,id,calls,ws,enroll,call,token,provider};
}
test('opening twice reserves one private VM and reveals only its generated credentials',async t=>{
 const f=await setup(t);await f.enroll();const first=await f.call('/launch','POST',{});assert.equal(first.status,202);await f.learning.vm.drain();
 const a=(await f.call()).body.vm,b=(await f.call('/launch','POST',{})).body.vm;assert.equal(a.id,b.id);assert.equal(a.state,'ready');assert.equal(a.username,'student');assert.match(a.password,/^[\w-]{24}$/);assert.equal(f.calls.filter(x=>x[0]==='create').length,1);
 assert(!JSON.stringify(a).includes(config.origin));assert(!JSON.stringify(a).includes(config.tokenSecret));
 const other=crypto.randomBytes(32).toString('hex');await f.enroll(other);assert.equal((await f.call('','GET',undefined,other)).body.vm,null);await f.call('/launch','POST',{},other);await f.learning.vm.drain();assert.notEqual((await f.call('','GET',undefined,other)).body.vm.password,a.password);
 const third=crypto.randomBytes(32).toString('hex');await f.enroll(third);assert.equal((await f.call('/launch','POST',{},third)).status,429);
});
test('enrollment key, forged identity and native cookie do not authorize direct VM access',async t=>{
 const f=await setup(t);await f.enroll();assert.equal((await f.call('/launch','POST',{},'bad')).status,401);
 assert.equal((await f.rawRequest(f.admin,`/api/v1/learning/direct/activities/${f.id}/vm/launch`,'POST',{})).status,401);
 const r=await f.call('/launch','POST',{vmid:9000,node:'evil',password:'shared'});assert.equal(r.status,202);await f.learning.vm.drain();const row=f.calls.find(x=>x[0]==='create')[1];assert.notEqual(row.vmid,9000);assert.notEqual(f.calls[0][2],'shared');
 assert.equal((await f.rawRequest(f.outside,`/api/v1/learning/activities/${f.id}/vm/launch`,'POST',{})).status,404);
});
test('both teacher test and SCORM participant use isolated VM records; teacher routes remain private',async t=>{
 const f=await setup(t);await f.enroll();await f.call('/launch','POST',{});await f.learning.vm.drain();
 const teacher=await f.request(f.admin,`/api/v1/learning/activities/${f.id}/vm/launch`,'POST',{});assert.equal(teacher.status,202);await f.learning.vm.drain();assert.notEqual(teacher.body.vm.id,(await f.call()).body.vm.id);
 assert.equal((await f.request(f.a,'/api/v1/learning/teacher/vm-provider','PUT',config)).status,403);
 for(const route of [`/api/v1/learning/teacher/activities/${f.id}/vm-settings`,`/api/v1/learning/teacher/activities/${f.id}/vm-instances`,'/learn/vm-scorm/index.html'])assert.equal(allowedPath('GET',route),false);
 assert.equal(allowedPath('POST',`/api/v1/learning/direct/activities/${f.id}/vm/launch`),true);
 assert.equal(allowedPath('DELETE',`/api/v1/learning/direct/activities/${f.id}/vm`),false);
});
test('uncertain provisioning retains its reservation and never replays the clone',async t=>{
 const f=await setup(t,{create:async()=>{throw Error('private upstream error');}});await f.enroll();await f.call('/launch','POST',{});await f.learning.vm.drain();assert.equal((await f.call()).body.vm.state,'attention');
 assert.equal((await f.call('/launch','POST',{})).body.vm.state,'attention');assert.equal(f.store.db.prepare('SELECT COUNT(*) n FROM learning_vm_instances').get().n,1);assert(!JSON.stringify((await f.call()).body).includes('private upstream'));
});
test('freeze, pause and close prevent launch and console while permitting scoped cleanup after pause',async t=>{
 const f=await setup(t);await f.enroll();f.freeze(true);assert.equal((await f.call('/launch','POST',{})).status,423);f.freeze(false);
 await f.call('/launch','POST',{});await f.learning.vm.drain();f.learning.vm.configure(f.admin,f.id,false);
 assert.equal((await f.call('/launch','POST',{})).status,409);assert.equal((await f.call('/console','POST',{})).status,409);
 assert.equal((await f.call('/end','POST',{})).status,200);assert.equal(f.calls.filter(x=>x[0]==='remove').length,1);
});
test('end deletes only the caller reservation and its encrypted password, and is retry safe',async t=>{
 const f=await setup(t);await f.enroll();await f.call('/launch','POST',{});await f.learning.vm.drain();const own=(await f.call()).body.vm;
 const other=crypto.randomBytes(32).toString('hex');await f.enroll(other);await f.call('/launch','POST',{},other);await f.learning.vm.drain();
 assert.equal((await f.call('/end','POST',{id:(await f.call('','GET',undefined,other)).body.vm.id})).status,200);assert(!f.store.hasSecret('learning.vm.password.'+own.id));assert.equal((await f.call('/end','POST',{})).status,200);assert.equal(f.calls.filter(x=>x[0]==='remove').length,1);assert.equal((await f.call('','GET',undefined,other)).body.vm.state,'ready');
});
test('cleanup failure retains ownership and credentials for review',async t=>{
 const f=await setup(t,{remove:async()=>{throw Error('uncertain delete');}});await f.enroll();await f.call('/launch','POST',{});await f.learning.vm.drain();assert.equal((await f.call('/end','POST',{})).status,409);assert.equal((await f.call()).body.vm.state,'attention');assert.equal(f.store.db.prepare('SELECT COUNT(*) n FROM learning_vm_instances').get().n,1);
});
test('class teacher can clean up a former learner without restoring their access',async t=>{
 const f=await setup(t);const actor=(await f.enroll()).body.state.learnerKey;await f.call('/launch','POST',{});await f.learning.vm.drain();const instance=(await f.call()).body.vm.id;
 f.store.db.prepare('DELETE FROM learning_members WHERE user_id=? AND class_id=?').run(actor,f.classId);
 assert.equal((await f.call()).status,404);
 const result=await f.request(f.admin,`/api/v1/learning/teacher/activities/${f.id}/vm-instances/${instance}/end`,'POST',{});assert.equal(result.status,200);assert.equal(f.calls.filter(x=>x[0]==='remove').length,1);assert(!f.store.hasSecret('learning.vm.password.'+instance));
});
test('console exchange is owner-bound, ordered and retries do not replay input',async t=>{
 const f=await setup(t);await f.enroll();await f.call('/launch','POST',{});await f.learning.vm.drain();const connection=crypto.randomUUID(),send=(sequence,data='')=>f.call('/console','POST',{connection,sequence,data});
 assert.equal((await send(0)).status,200);f.ws.emit('message',Buffer.from('Ubuntu login: '));const r=await send(1,'student\r');assert.equal(Buffer.from(r.body.output[0],'base64').toString(),'Ubuntu login: ');assert.deepEqual((await send(1,'student\r')).body,r.body);assert.equal(f.calls.filter(x=>x[0]==='input').length,1);
 assert.equal((await send(4,'bad')).status,409);assert.equal((await f.call('/console','POST',{connection:crypto.randomUUID(),sequence:0,data:''})).status,409);
 f.freeze(true);assert.equal((await send(2,'bad')).status,423);
});
test('VM package declares local terminal assets, no provider credentials and no fabricated grade',async t=>{
 const f=await setup(t),r=await f.request(f.admin,`/api/v1/learning/teacher/activities/${f.id}/vm-package`,'POST',{});assert.equal(r.status,200);const zip=new(require('adm-zip'))(r.body);assert(zip.test());const manifest=zip.readAsText('imsmanifest.xml');for(const entry of zip.getEntries())if(entry.entryName!=='imsmanifest.xml')assert(manifest.includes('href="'+entry.entryName+'"'));
 const cfg=zip.readAsText('config.js');assert(!cfg.includes(config.origin));assert(!cfg.includes(config.tokenSecret));assert(zip.getEntry('XTERM-LICENSE.txt'));const app=zip.readAsText('app.js');assert(!app.includes('cmi.core.score'));assert(!app.includes('cmi.score'));assert(app.includes('vm/launch'));
 assert.equal((await f.rawRequest(null,'/learn/vm-scorm/xterm.js')).status,200);
});
