'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {fixture}=require('./helpers/learning-fixture');
const {ENGINE}=require('../src/learning-chess-review-insights');
function save(f,row,ply,patch={},engine=ENGINE){const moves=JSON.parse(row.moves_json);f.store.db.prepare('INSERT OR REPLACE INTO learning_chess_review_evidence VALUES(?,?,?,?,?,?)').run(row.id,ply,crypto.createHash('sha256').update(row.moves_json).digest('hex'),engine,JSON.stringify({ply,played:moves[ply],before:{depth:8,score:{type:'cp',value:100}},after:{depth:8,score:{type:'cp',value:0}},lossCp:100,...patch}),new Date().toISOString());}
test('private move statistics distinguish coverage, sides, modes, thresholds and stale evidence',async()=>{
 const f=await fixture();try{
  const id=f.learning.createActivity(f.admin,f.classId,{title:'Stats',templateId:'scorm-connector-v1'}),c=f.learning.chess,s=f.learning.chessInsights;
  let m=c.create(f.a,id);m=c.join(f.b,id,m.id);for(const [i,move]of ['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6'].entries())m=await c.move(i%2?f.b:f.a,id,m.id,move,m.revision);
  save(f,c.row(m.id),0);assert.equal(s.stats(f.a,id).counts.eligibleMoves,0,'active games excluded');c.leave(f.a,id,m.id,m.revision);const row=c.row(m.id);
  save(f,row,0,{before:{depth:8,score:{type:'cp',value:200}},lossCp:200});save(f,row,2);save(f,row,4,{before:{depth:8,score:{type:'cp',value:40}},lossCp:40});save(f,row,1);
  let r=s.stats(f.a,id);assert.equal(r.counts.blunders,1);assert.equal(r.counts.mistakes,1);assert.equal(r.counts.inaccuracies,1);assert.equal(r.coverage.analyzedMoves,3);assert.equal(s.stats(f.b,id).counts.mistakes,1);
  assert.throws(()=>s.stats(f.a,id,{participantId:f.b.id}),{status:403});assert.throws(()=>s.stats(f.admin,id,{teacher:true,participantId:f.outside.id}));assert.equal(s.stats(f.admin,id,{teacher:true,participantId:f.a.id}).counts.blunders,1);
  save(f,row,4,{before:{depth:7,score:{type:'cp',value:40}},lossCp:40});assert.equal(s.stats(f.a,id).counts.shallowMoves,1);save(f,row,2,{},'old-engine');r=s.stats(f.a,id);assert.equal(r.coverage.unanalyzedMoves,1);assert.equal(r.counts.mistakes,0);
  f.store.db.prepare("UPDATE learning_chess_matches SET mode='computer',human_color='black',black_id=NULL WHERE id=?").run(row.id);assert.equal(s.stats(f.a,id).counts.mistakes,1);assert.equal(s.stats(f.a,id).counts.blunders,0);
  f.store.db.prepare("UPDATE learning_chess_matches SET mode='solo' WHERE id=?").run(row.id);r=s.stats(f.a,id);assert.equal(r.counts.blunders,0);assert.equal(r.byMode.solo.blunders,1);
  const path='/api/v1/learning/activities/'+id+'/chess/review/stats';assert.equal((await f.request(f.a,path)).status,200);assert.equal((await f.request(f.a,path+'?participantId='+f.b.id)).status,403);assert.equal((await f.request(f.outside,path)).status,404);
  f.store.putUser({...f.a,enabled:false});assert.throws(()=>s.stats(f.a,id));
 }finally{await f.close();}
});
test('miss requires legal immediate mate candidate; mate estimates never become centipawn blunders',async()=>{
 const f=await fixture();try{
  const id=f.learning.createActivity(f.admin,f.classId,{title:'Mate stats',templateId:'scorm-connector-v1'}),c=f.learning.chess,s=f.learning.chessInsights;let m=c.create(f.a,id,{mode:'solo'});
  for(const move of ['f2f3','e7e5','g2g4','b8c6'])m=await c.move(f.a,id,m.id,move,m.revision);c.leave(f.a,id,m.id,m.revision);const row=c.row(m.id);
  const mate={before:{depth:10,score:{type:'mate',value:1}},after:{depth:10,score:{type:'cp',value:0}},lossCp:null,bestMove:'d8h4'};save(f,row,3,mate);
  let r=s.stats(f.a,id);assert.equal(r.byMode.solo.misses,1);assert.equal(r.byMode.solo.mateScoreMoves,1);assert.equal(r.byMode.solo.blunders,0);
  save(f,row,3,{...mate,bestMove:'d8h5'});assert.equal(s.stats(f.a,id).byMode.solo.misses,0);save(f,row,3,{...mate,before:{depth:10,score:{type:'mate',value:3}}});assert.equal(s.stats(f.a,id).byMode.solo.misses,0);
  save(f,row,3,{...mate,before:{depth:7,score:{type:'mate',value:1}}});assert.equal(s.stats(f.a,id).byMode.solo.misses,0);
  const {fen}=require('../src/learning-chess'),state=c.history(row)[3],beforeFen=fen(state);state.b[3]='.';
  save(f,row,3,mate);f.store.db.prepare('INSERT INTO learning_chess_position_edits VALUES(?,?,?,?,?,?,?)').run(row.id,row.revision+1,3,beforeFen,fen(state),f.admin.id,new Date().toISOString());
  assert.equal(s.stats(f.a,id).byMode.solo.analyzedMoves,0,'old position evidence is stale after a board edit');
  f.store.db.prepare('UPDATE learning_chess_review_evidence SET history_hash=? WHERE match_id=?').run(c.historyFingerprint(row),row.id);
  assert.equal(s.stats(f.a,id).byMode.solo.misses,0,'transformed board has no queen and cannot claim old mate');
  assert.equal(s.stats(f.a,id).byMode.solo.eligibleMoves,4,'edited games remain included');
 }finally{await f.close();}
});
test('HTTP stats preserve direct scope, teacher class access and fresh revocation',async()=>{
 const f=await fixture();try{
  const id=f.learning.createActivity(f.admin,f.classId,{title:'Direct stats',templateId:'scorm-connector-v1'});f.learning.platform.configure(f.admin,id,{points:20});
  const key=f.learning.direct.issue(f.admin,id),token=crypto.randomBytes(32).toString('hex'),a=f.learning.direct.enroll(id,key,{participantToken:token,reportedId:'stats-test',name:'Synthetic Stats'});
  const teacherPath='/api/v1/learning/teacher/classes/'+f.classId+'/chess/review/stats?participantId='+a.id;
  assert.equal((await f.request(f.admin,teacherPath)).status,200,'teacher synthetic activity resolves same-class original assignment');
  const other=f.learning.createClass(f.admin,'Different class');f.learning.createActivity(f.admin,other,{title:'Other',templateId:'scorm-connector-v1'});assert.equal((await f.request(f.admin,teacherPath.replace(f.classId,other))).status,404);
  const directPath='/api/v1/learning/direct/activities/'+id+'/chess/review/stats',headers={authorization:'Bearer '+token};
  assert.equal((await f.request(null,directPath,'GET',undefined,headers)).status,200);
  assert.equal((await f.request(null,directPath+'?participantId='+f.a.id,'GET',undefined,headers)).status,403);
  f.store.db.prepare('UPDATE learning_direct_participants SET revoked=1 WHERE user_id=?').run(a.id);
  assert.equal((await f.request(null,directPath,'GET',undefined,headers)).status,401);assert.equal((await f.request(f.admin,teacherPath)).status,401);
 }finally{await f.close();}
});
test('continuation prefix never duplicates personal statistics or recurring coaching observations',async()=>{
 const f=await fixture();try{
  const id=f.learning.createActivity(f.admin,f.classId,{title:'Continuation evidence',templateId:'scorm-connector-v1'}),c=f.learning.chess,s=f.learning.chessInsights;
  const parent=c.create(f.a,id,{mode:'solo'}),child=c.create(f.a,id,{mode:'computer',difficulty:'beginner'});
  const moves=['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','d2d3'];
  f.store.db.prepare("UPDATE learning_chess_matches SET status='finished',moves_json=? WHERE id=?").run(JSON.stringify(moves),child.id);
  f.store.db.prepare('INSERT INTO learning_chess_continuations VALUES(?,?,?,?,?,?)').run(parent.id,f.a.id,child.id,crypto.randomUUID(),6,new Date().toISOString());
  const row=c.row(child.id);for(const ply of [0,2,4])save(f,row,ply,{factCodes:['moved-piece-capturable'],facts:['The moved piece can be captured legally.']});save(f,row,6,{factCodes:[],facts:[]});
  const r=s.stats(f.a,id);assert.equal(r.byMode.computer.eligibleMoves,1);assert.equal(r.byMode.computer.analyzedMoves,1);assert.equal(r.byMode.computer.mistakes,1);assert.equal(s.coaching(f.a,id).patterns.length,0);assert.equal(s.read(f.a,id,child.id).recommendations.length,0);
 }finally{await f.close();}
});




