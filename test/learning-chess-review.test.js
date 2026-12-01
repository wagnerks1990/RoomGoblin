'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {fixture}=require('./helpers/learning-fixture');
const {ChessReview,san,tacticalFacts}=require('../src/learning-chess-review');
const {parse,legal,uci,apply}=require('../src/learning-chess');
const history=['f2f3','e7e5','g2g4','d8h4'];
async function setup(){const f=await fixture();f.id=f.learning.createActivity(f.admin,f.classId,{title:'Review synthetic',templateId:'scorm-connector-v1'});let available=true;f.review=new ChessReview(f.learning,{available:()=>available});f.available=x=>available=x;f.game=f.learning.chess.create(f.a,f.id,{mode:'computer',difficulty:'beginner',requestId:crypto.randomUUID()});return f;}
function finish(f,m=f.game,moves=history){f.store.db.prepare("UPDATE learning_chess_matches SET status='finished',result='black',reason='checkmate',moves_json=?,revision=1 WHERE id=?").run(JSON.stringify(moves),m.id);}
test('finished review rejects active games, nonowners, unassigned teachers and disabled identities',async()=>{const f=await setup();try{
 assert.throws(()=>f.review.replay(f.a,f.id,f.game.id),{status:404});finish(f);assert.throws(()=>f.review.replay(f.b,f.id,f.game.id),{status:404});assert.equal(f.review.replay(f.admin,f.id,f.game.id,{teacher:true}).totalPlies,4);
 f.store.db.prepare('DELETE FROM learning_members WHERE user_id=? AND class_id=?').run(f.admin.id,f.classId);assert.throws(()=>f.review.replay(f.admin,f.id,f.game.id,{teacher:true}),{status:404});f.store.db.prepare('UPDATE users SET enabled=0 WHERE id=?').run(f.a.id);assert.throws(()=>f.review.history(f.a,f.id),{status:401});
}finally{await f.close();}});
test('bounded keyset history filters and SAN replay export retain game and privacy',async()=>{const f=await setup();try{finish(f);const second=f.learning.chess.create(f.a,f.id,{mode:'solo',requestId:crypto.randomUUID()});finish(f,second);const before=f.learning.chess.row(f.game.id);
 const page=f.review.history(f.a,f.id,{limit:1});assert.equal(page.matches.length,1);assert.ok(page.nextCursor);assert.equal(f.review.history(f.a,f.id,{limit:1,before:page.nextCursor}).matches.length,1);assert.equal(f.review.history(f.a,f.id,{mode:'computer',search:'checkmate'}).matches.length,1);assert.equal(f.review.history(f.a,f.id,{search:'%'}).matches.length,0);assert.throws(()=>f.review.history(f.a,f.id,{before:'bad'}),{status:400});
 const replay=f.review.replay(f.a,f.id,f.game.id,{offset:2,limit:3});assert.equal(replay.positions.at(-1).san,'Qh4#');assert.equal(replay.nextOffset,null);const pgn=f.review.pgn(f.a,f.id,f.game.id);assert.match(pgn.pgn,/1\. f3 e5 2\. g4 Qh4# 0-1/);assert.match(pgn.filename,/\.pgn$/);assert.deepEqual(f.learning.chess.row(f.game.id),before);
}finally{await f.close();}});
test('isolated retry validates alternatives without modifying saved history or providing live advice',async()=>{const f=await setup();try{finish(f);const before=f.learning.chess.row(f.game.id),retry=f.review.retry(f.a,f.id,f.game.id,{ply:0});assert.ok(retry.legalMoves.includes('e2e4'));assert.equal(f.review.attempt(f.a,f.id,f.game.id,{ply:0,move:'e2e4'}).sameAsPlayed,false);assert.throws(()=>f.review.attempt(f.a,f.id,f.game.id,{ply:0,move:'e2e5'}),{status:409});assert.deepEqual(f.learning.chess.row(f.game.id),before);
}finally{await f.close();}});
test('engine evidence uses complete authoritative prefixes and rechecks revocation after search',async()=>{const f=await setup();try{finish(f);const calls=[];f.learning.chess.computer={analyze:async(position,options)=>{calls.push(options.moves);return {move:uci(legal(parse(position))[0]),depth:9,score:{type:'cp',value:50}};}};
 const reviewed=await f.review.analyze(f.a,f.id,f.game.id,{ply:1});assert.deepEqual(calls,[['f2f3'],['f2f3','e7e5']]);assert.equal(reviewed.lossCp,100);assert.equal(reviewed.classification,'evaluation loss');
 f.learning.chess.computer.analyze=async()=>{f.store.db.prepare('UPDATE users SET enabled=0 WHERE id=?').run(f.a.id);return {move:'e2e4',depth:8,score:{type:'cp',value:0}};};await assert.rejects(f.review.analyze(f.a,f.id,f.game.id,{ply:0}),{status:401});
}finally{await f.close();}});
test('terminal mate facts do not invent centipawn loss and freezes reject analysis',async()=>{const f=await setup();try{finish(f);let searches=0;f.learning.chess.computer={analyze:async()=>{searches++;return {move:'d8h4',depth:10,score:{type:'mate',value:1}};}};const result=await f.review.analyze(f.a,f.id,f.game.id,{ply:3});assert.equal(searches,1);assert.equal(result.lossCp,null);assert.ok(result.facts.includes('The played move delivered checkmate.'));f.available(false);await assert.rejects(f.review.analyze(f.a,f.id,f.game.id,{ply:0}),{status:423});
}finally{await f.close();}});
test('teacher history includes older class assignments but not other classes; query integers are canonical',async()=>{const f=await setup();try{finish(f);const newer=f.learning.createActivity(f.admin,f.classId,{title:'New SCORM',templateId:'scorm-connector-v1'});assert.equal(f.review.history(f.admin,newer,{teacher:true,limit:'20'}).matches.length,1);assert.equal(f.review.replay(f.admin,newer,f.game.id,{teacher:true,offset:'0',limit:'20'}).totalPlies,4);const otherClass=f.learning.createClass(f.admin,'Other'),other=f.learning.createActivity(f.admin,otherClass,{title:'Other',templateId:'scorm-connector-v1'});assert.equal(f.review.history(f.admin,other,{teacher:true}).matches.length,0);assert.throws(()=>f.review.replay(f.admin,other,f.game.id,{teacher:true}),{status:404});for(const limit of ['01','1e1',['20'],'-1'])assert.throws(()=>f.review.history(f.a,f.id,{limit}),{status:400});
}finally{await f.close();}});
test('SAN covers castles, en passant, promotion and same-piece disambiguation',()=>{
 for(const [position,text,expected]of [['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1','e1g1','O-O'],['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1','e5d6','exd6'],['4k3/P7/8/8/8/8/8/4K3 w - - 0 1','a7a8q','a8=Q+'],['4k3/8/8/8/8/8/3N3N/4K3 w - - 0 1','d2f3','Ndf3']]){const state=parse(position),moves=legal(state);assert.equal(san(state,moves.find(m=>uci(m)===text),moves),expected);}
});
test('tactical facts identify a verified knight fork without claiming material is won',()=>{const state=parse('4k3/7q/8/7N/8/8/8/K7 w - - 0 1'),move=legal(state).find(m=>uci(m)==='h5f6'),facts=tacticalFacts(state,move,apply(state,move));assert.ok(facts.some(x=>x.includes('fork pattern')&&x.includes('not a guaranteed')));});
test('diagnostic codes require evaluation loss and exact candidate fork or king-neighborhood change',()=>{
 const {diagnosticFacts,kingExposure}=require('../src/learning-chess-review');
 const fork=parse('4k3/7q/8/7N/8/8/8/K7 w - - 0 1'),played=legal(fork).find(m=>uci(m)==='a1a2'),next=apply(fork,played);
 assert.ok(diagnosticFacts(fork,played,next,'h5f6',80).codes.includes('candidate-fork-evaluation-loss'));
 for(const loss of [null,0,79])assert.ok(!diagnosticFacts(fork,played,next,'h5f6',loss).codes.includes('candidate-fork-evaluation-loss'),'mate/no cp loss is not a diagnosed missed fork');
 assert.ok(!diagnosticFacts(fork,played,next,'h5h7',100).codes.includes('candidate-fork-evaluation-loss'),'illegal candidate is ignored');
 const king=parse('k7/8/8/1b6/8/8/4P3/4K3 w - - 0 1'),move=legal(king).find(m=>uci(m)==='e2e3'),after=apply(king,move);
 assert.ok(kingExposure(after,1)>kingExposure(king,1));assert.ok(diagnosticFacts(king,move,after,'e1d1',100).codes.includes('king-neighborhood-evaluation-loss'));assert.ok(!diagnosticFacts(king,move,after,'e1d1',0).codes.includes('king-neighborhood-evaluation-loss'));
});
test('direct bearer scope and revocation survive review; changed saved revision discards engine result',async()=>{const f=await setup();try{
 f.learning.platform.configure(f.admin,f.id,{points:20});const key=f.learning.direct.issue(f.admin,f.id),user=f.learning.direct.enroll(f.id,key,{participantToken:crypto.randomBytes(32).toString('hex'),reportedId:'review-test',name:'Synthetic Student'}),game=f.learning.chess.create(user,f.id,{mode:'computer',difficulty:'beginner'});finish(f,game);assert.equal(f.review.replay(user,f.id,game.id).totalPlies,4);const other=f.learning.createActivity(f.admin,f.classId,{title:'Other',templateId:'scorm-connector-v1'});assert.throws(()=>f.review.history(user,other),{status:401});f.store.db.prepare('UPDATE learning_direct_participants SET revoked=1 WHERE user_id=?').run(user.id);assert.throws(()=>f.review.retry(user,f.id,game.id,{ply:0}),{status:401});
 finish(f);f.learning.chess.computer={analyze:async()=>{f.store.db.prepare('UPDATE learning_chess_matches SET revision=revision+1 WHERE id=?').run(f.game.id);return {move:'e2e4',depth:8,score:{type:'cp',value:0}};}};await assert.rejects(f.review.analyze(f.a,f.id,f.game.id,{ply:0}),{status:409});
}finally{await f.close();}});


test('zero-ply competitive resignations and timeouts retain the recorded PGN winner',async()=>{const f=await setup();try{
 for(const reason of ['resignation','timeout']){const m=f.learning.chess.create(f.a,f.id,{requestId:crypto.randomUUID()});const joined=f.learning.chess.join(f.b,f.id,m.id);f.store.db.prepare("UPDATE learning_chess_matches SET status='finished',result='black',reason=?,revision=revision+1 WHERE id=?").run(reason,joined.id);const text=f.review.pgn(f.a,f.id,m.id).pgn;assert.match(text,/\[Result "0-1"\]/);assert.match(text,/\n\n0-1\n$/);}
 const queue=f.learning.chess.create(f.a,f.id,{requestId:crypto.randomUUID()});f.learning.chess.leave(f.a,f.id,queue.id,queue.revision);assert.match(f.review.pgn(f.a,f.id,queue.id).pgn,/\[Result "\*"\]/);
}finally{await f.close();}});
