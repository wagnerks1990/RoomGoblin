'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {fixture}=require('./helpers/learning-fixture');
async function setup(){const f=await fixture();f.id=f.learning.createActivity(f.admin,f.classId,{title:'Management security',templateId:'scorm-connector-v1'});f.learning.platform.configure(f.admin,f.id,{points:20});const key=f.learning.direct.issue(f.admin,f.id);f.token=crypto.randomBytes(32).toString('hex');f.direct=f.learning.direct.enroll(f.id,key,{participantToken:f.token,reportedId:'synthetic-management',name:'Synthetic Management'});f.headers={Authorization:'Bearer '+f.token};return f;}
test('actual HTTP learner transports deny teacher transform, closure and policy routes despite query flags',async()=>{
 const f=await setup();try{const c=f.learning.chess,g=c.create(f.direct,f.id,{mode:'solo'}),input={revision:g.revision,square:'e2',piece:'N'},base='/api/v1/learning/teacher/classes/'+f.classId+'/chess';
  assert.equal((await f.request(f.a,base+'/matches/'+g.id+'/transform?teacher=true','POST',input)).status,403);
  assert.equal((await f.request(f.a,base+'/lifecycle?teacher=true')).status,403);assert.equal((await f.request(null,'/api/v1/learning/direct/activities/'+f.id+'/chess/lifecycle?teacher=true','GET',undefined,f.headers)).status,404);for(const suffix of ['/transform','/close'])for(const transport of ['direct','public']){
   const r=await f.request(null,'/api/v1/learning/'+transport+'/activities/'+f.id+'/chess/matches/'+g.id+suffix+'?teacher=true','POST',suffix==='/transform'?input:{revision:g.revision},f.headers);assert.notEqual(r.status,200);
  }
  const other=f.learning.createClass(f.admin,'Other management class');assert.equal((await f.request(f.admin,base.replace(f.classId,other)+'/matches/'+g.id+'/transform','POST',input)).status,404);
  assert.equal(c.positionEdits(c.row(g.id)).length,0);assert.equal((await f.request(f.admin,base+'/matches/'+g.id+'/transform','POST',input)).status,200);
  f.freeze(true);assert.equal((await f.request(f.admin,base+'/matches/'+g.id+'/close','POST',{revision:g.revision+1})).status,423);
 }finally{await f.close();}
});
test('direct continuation reauthorizes after search and audit failure leaves no child or copied history',async()=>{
 const f=await setup();try{const c=f.learning.chess;let g=c.create(f.direct,f.id);g=c.join(f.b,f.id,g.id);g=await c.move(f.direct,f.id,g.id,'e2e4',g.revision);
  f.learning.chessLifecycle.save(f.admin,f.classId,{revision:0,enabled:false,idleMinutes:60,includeExisting:false,takeoverEnabled:true,takeoverIdleMinutes:20});f.store.db.prepare('UPDATE learning_chess_matches SET updated_at=? WHERE id=?').run(new Date(Date.now()-21*60000).toISOString(),g.id);
  const path='/api/v1/learning/direct/activities/'+f.id+'/chess/matches/'+g.id+'/continue-computer',input={revision:g.revision,requestId:crypto.randomUUID()},before={...c.row(g.id)};
  c.computer={choose:async()=>{f.store.db.prepare('UPDATE learning_direct_participants SET revoked=1 WHERE user_id=?').run(f.direct.id);return 'e7e5';}};
  assert.equal((await f.request(null,path,'POST',input,f.headers)).status,401);assert.equal(f.store.db.prepare('SELECT COUNT(*) n FROM learning_chess_continuations').get().n,0);assert.deepEqual({...c.row(g.id)},before);
  f.store.db.prepare('UPDATE learning_direct_participants SET revoked=0 WHERE user_id=?').run(f.direct.id);c.computer={choose:async()=> 'e7e5'};const event=f.learning.event;f.learning.event=()=>{throw Error('synthetic audit failure');};
  await assert.rejects(c.continueComputer(f.direct,f.id,g.id,input),/audit failure/);f.learning.event=event;assert.equal(f.store.db.prepare('SELECT COUNT(*) n FROM learning_chess_continuations').get().n,0);assert.equal(f.store.db.prepare('SELECT COUNT(*) n FROM learning_chess_matches').get().n,1);assert.deepEqual({...c.row(g.id)},before);
 }finally{await f.close();}
});
