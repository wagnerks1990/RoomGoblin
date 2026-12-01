'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./helpers/learning-fixture');
async function setup(){const f=await fixture();f.id=f.learning.createActivity(f.admin,f.classId,{title:'Lifecycle',templateId:'scorm-connector-v1'});f.c=f.learning.chess;f.s=f.learning.chessLifecycle;return f;}
const policy=(revision=0,patch={})=>({revision,enabled:true,idleMinutes:15,includeExisting:true,takeoverEnabled:false,takeoverIdleMinutes:20,...patch});
function age(f,m,now=Date.now()){f.store.db.prepare('UPDATE learning_chess_matches SET created_at=?,updated_at=? WHERE id=?').run(new Date(now-3600000).toISOString(),new Date(now-3600000).toISOString(),m.id);return now;}
test('manual teacher closure draws active games, cancels empty queues and preserves history',async()=>{
 const f=await setup();try{let m=f.c.create(f.a,f.id);m=f.c.join(f.b,f.id,m.id);m=await f.c.move(f.a,f.id,m.id,'e2e4',m.revision);const history=f.c.row(m.id).moves_json;
  assert.throws(()=>f.s.close(f.a,f.classId,m.id,{revision:m.revision}),{status:403});f.freeze(true);assert.throws(()=>f.s.close(f.admin,f.classId,m.id,{revision:m.revision}),{status:423});f.freeze(false);
  const other=f.learning.createClass(f.admin,'Other');assert.throws(()=>f.s.close(f.admin,other,m.id,{revision:m.revision}),{status:404});assert.throws(()=>f.s.close(f.admin,f.classId,m.id,{revision:m.revision-1}),{status:409});
  const path='/api/v1/learning/teacher/classes/'+f.classId+'/chess/matches/'+m.id+'/close';const r=await f.request(f.admin,path,'POST',{revision:m.revision});assert.equal(r.status,200);assert.equal(r.body.match.result,'draw');assert.equal(f.c.row(m.id).reason,'teacher draw');assert.equal(f.c.row(m.id).moves_json,history);assert.throws(()=>f.s.close(f.admin,f.classId,m.id,{revision:m.revision}),{status:409});
  const queue=f.c.create(f.a,f.id);f.s.close(f.admin,f.classId,queue.id,{revision:queue.revision});assert.equal(f.c.row(queue.id).result,null);assert.equal(f.c.row(queue.id).reason,'queue cancelled');
 }finally{await f.close();}
});
test('idle policy is opt-in, revision protected, excludes existing games and respects presence/freeze/owner',async()=>{
 const f=await setup();try{let m=f.c.create(f.a,f.id);m=f.c.join(f.b,f.id,m.id);const now=age(f,m);assert.equal(f.s.get(f.admin,f.classId).enabled,false);assert.equal(f.s.sweep(now).closed,0);
  const p=f.s.save(f.admin,f.classId,policy(0,{includeExisting:false}));assert.equal(p.revision,1);assert.throws(()=>f.s.save(f.admin,f.classId,policy(0)),{status:409});assert.equal(f.s.sweep(now).closed,0);
  f.s.save(f.admin,f.classId,policy(1));f.c.heartbeat(f.a,f.id);assert.equal(f.s.sweep(now).closed,0);f.store.db.prepare('DELETE FROM learning_chess_presence').run();
  f.freeze(true);assert.equal(f.s.sweep(now).closed,0);f.freeze(false);f.c.pendingSearch.set(m.id+':'+m.revision,{});assert.equal(f.s.sweep(now).closed,0);f.c.pendingSearch.clear();
  f.store.db.prepare('UPDATE users SET enabled=0 WHERE id=?').run(f.admin.id);assert.equal(f.s.sweep(now).closed,0);f.store.db.prepare('UPDATE users SET enabled=1 WHERE id=?').run(f.admin.id);assert.equal(f.s.sweep(now).closed,1);assert.equal(f.c.row(m.id).result,'draw');assert.equal(f.c.row(m.id).reason,'idle draw');
 }finally{await f.close();}
});
test('cross-class idle draw requires both policies and clocks retain precedence',async()=>{
 const f=await setup();try{const other=f.learning.createClass(f.admin,'Other'),id=f.learning.createActivity(f.admin,other,{title:'Other chess',templateId:'scorm-connector-v1'});f.learning.enroll(f.admin,other,{userId:f.outside.id,alias:'Synthetic'});let m=f.c.create(f.a,f.id);m=f.c.join(f.outside,id,m.id);const now=age(f,m);f.s.save(f.admin,f.classId,policy());assert.equal(f.s.sweep(now).closed,0);f.s.save(f.admin,other,policy(0,{idleMinutes:120}));assert.equal(f.s.sweep(now).closed,0);f.s.save(f.admin,other,policy(1));assert.equal(f.s.sweep(now).closed,1);
  let timed=f.c.create(f.a,f.id,{timeControl:'3+0'});timed=f.c.join(f.b,f.id,timed.id);age(f,timed);f.store.db.prepare('UPDATE learning_chess_matches SET turn_started_at=?,white_ms=1 WHERE id=?').run(now-1000,timed.id);f.s.sweep(now);assert.equal(f.c.row(timed.id).reason,'timeout');
 }finally{await f.close();}
});
test('policy HTTP is teacher-only, bounded and audit failure rolls back game closure',async()=>{
 const f=await setup();try{const path='/api/v1/learning/teacher/classes/'+f.classId+'/chess/lifecycle';assert.equal((await f.request(f.a,path)).status,403);assert.equal((await f.request(f.admin,path,'PUT',policy(0,{idleMinutes:14}))).status,400);assert.equal((await f.request(f.admin,path,'PUT',policy())).status,200);assert.equal((await f.request(f.admin,path,'PUT',policy())).status,409);
  let m=f.c.create(f.a,f.id);m=f.c.join(f.b,f.id,m.id);const before={...f.c.row(m.id)},event=f.learning.event;f.learning.event=()=>{throw Error('synthetic audit failure');};assert.throws(()=>f.s.close(f.admin,f.classId,m.id,{revision:m.revision}),/audit failure/);f.learning.event=event;assert.deepEqual({...f.c.row(m.id)},before);
 }finally{await f.close();}
});


