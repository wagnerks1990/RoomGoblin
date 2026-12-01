'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {fixture}=require('./helpers/learning-fixture');
test('forty public players behind one school address can enroll, poll and appear in teacher monitoring',async t=>{
 const f=await fixture();t.after(f.close);f.learning.chessPublic.configure(f.admin,{enabled:true});const base='/api/v1/learning/chess-public',players=[];
 for(let n=0;n<40;n++){const token=crypto.randomBytes(32).toString('hex');assert.equal((await f.request(null,base+'/join','POST',{firstName:'Synthetic',lastName:'Classroom',participantToken:token})).status,200);players.push({Authorization:'RoomGoblin-Chess '+token});}
 // A minute at the new fastest visible-client cadence: 60 lobby reads, five standings, six heartbeats.
 for(let round=0;round<71;round++)for(const headers of players){const heartbeat=round>=65,path=heartbeat?'/chess/heartbeat':round>=60?'/chess/leaderboard':'/chess';assert.equal((await f.request(null,base+path,heartbeat?'POST':'GET',heartbeat?{}:undefined,headers)).status,200);}
 assert.equal(f.learning.chess.connected(f.admin).length,40);
 // Valid identities do not remove the independent per-participant abuse budget.
 let limited=false;for(let n=0;n<150;n++){const response=await f.request(null,base+'/chess','GET',undefined,players[0]);if(response.status===429){limited=true;break;}assert.equal(response.status,200);}assert.equal(limited,true);
 assert.equal((await f.request(null,base+'/chess','GET',undefined,players[1])).status,200);
});
test('older direct SCORM heartbeat shape remains visible to teachers under shared-address polling',async t=>{
 const f=await fixture();t.after(f.close);const activity=f.learning.createActivity(f.admin,f.classId,{title:'Synthetic legacy SCO',templateId:'scorm-connector-v1'});f.learning.platform.configure(f.admin,activity,{points:20});const enrollment=f.learning.direct.issue(f.admin,activity),players=[];
 for(let n=0;n<20;n++){const token=crypto.randomBytes(32).toString('hex');f.learning.direct.enroll(activity,enrollment,{participantToken:token,reportedId:'synthetic-'+n,name:'Synthetic Learner'});players.push({Authorization:'Bearer '+token});}
 const base='/api/v1/learning/direct/activities/'+activity+'/chess';
 for(let round=0;round<35;round++)for(const headers of players){const heartbeat=round>=29;assert.equal((await f.request(null,base+(heartbeat?'/heartbeat':''),heartbeat?'POST':'GET',heartbeat?{}:undefined,headers)).status,200);}
 const teacher=await f.request(f.admin,'/api/v1/learning/teacher/chess');assert.equal(teacher.status,200);assert.equal(teacher.body.connected.length,20);
});
test('unsuccessful public authentication still exhausts a bounded shared-address budget',async t=>{
 const f=await fixture();t.after(f.close);f.learning.chessPublic.configure(f.admin,{enabled:true});for(let n=0;n<180;n++)assert.equal((await f.request(null,'/api/v1/learning/chess-public/chess')).status,401);assert.equal((await f.request(null,'/api/v1/learning/chess-public/chess')).status,429);
});
