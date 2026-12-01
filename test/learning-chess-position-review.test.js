'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {fixture}=require('./helpers/learning-fixture');
const {parse,fen,legal,apply,uci}=require('../src/learning-chess');
const uuid=()=>crypto.randomUUID();

test('review and PGN use actual position segments without attributing teacher changes to a played move',async t=>{
 const f=await fixture();t.after(f.close);const c=f.learning.chess,id=f.learning.createActivity(f.admin,f.classId,{title:'Position review',templateId:'scorm-connector-v1'});
 let game=c.create(f.a,id,{mode:'solo',requestId:uuid()});game=c.transform(f.admin,f.classId,game.id,{revision:game.revision,square:'e2',piece:'Q'});const firstFen=game.fen;
 game=c.move(f.a,id,game.id,'e2e4',game.revision);const beforeSecondEdit=game.fen;game=c.transform(f.admin,f.classId,game.id,{revision:game.revision,square:'a7',piece:'n'});const secondFen=game.fen;game=c.move(f.a,id,game.id,'a7b5',game.revision);game=c.leave(f.a,id,game.id,game.revision);
 const calls=[];c.computer={analyze:async(position,options)=>{calls.push({position,options});return {move:uci(legal(parse(position))[0]),depth:12,score:{type:'cp',value:0}};}};
 const review=f.learning.chessReview,replay=review.replay(f.a,id,game.id);assert.equal(replay.positions[0].fen,firstFen);assert.equal(replay.positions[1].fen,secondFen);
 await review.analyze(f.a,id,game.id,{ply:0});assert.equal(calls[0].position,firstFen);assert.equal(calls[1].position,beforeSecondEdit);assert.equal(calls[1].options.baseFen,firstFen);assert.deepEqual(calls[1].options.moves,['e2e4']);
 calls.length=0;await review.analyze(f.a,id,game.id,{ply:1});assert.equal(calls[0].position,secondFen);assert.equal(calls[0].options.baseFen,secondFen);assert.deepEqual(calls[0].options.moves,[]);
 const pgn=review.pgn(f.a,id,game.id).pgn;assert.equal((pgn.match(/\[Event /g)||[]).length,2);assert.ok(pgn.includes('[FEN "'+firstFen+'"]'));assert.ok(pgn.includes('[FEN "'+secondFen+'"]'));assert.match(pgn,/1\. Qe4 \*/);assert.match(pgn,/1\.\.\. Nb5 \*/);assert.deepEqual(JSON.parse(c.row(game.id).moves_json),['e2e4','a7b5']);
});

test('pre-move coach evaluates the transformed practice position and never commits its proposal',async t=>{
 const f=await fixture();t.after(f.close);const c=f.learning.chess,id=f.learning.createActivity(f.admin,f.classId,{title:'Position teaching',templateId:'scorm-connector-v1'});let game=c.create(f.a,id,{mode:'solo',requestId:uuid()});game=c.transform(f.admin,f.classId,game.id,{revision:game.revision,square:'e2',piece:'Q'});
 const calls=[];c.computer={analyze:async(position,options)=>{calls.push({position,options});return {move:uci(legal(parse(position))[0]),depth:12,score:{type:'cp',value:0}};}};
 const result=await f.learning.teachingCoach.review(f.a,id,game.id,{revision:game.revision,move:'e2e4'});assert.equal(result.san,'Qe4');assert.equal(calls[0].position,game.fen);assert.equal(calls[0].options.baseFen,game.fen);assert.deepEqual(calls[1].options.moves,['e2e4']);assert.equal(calls[1].position,fen(apply(parse(game.fen),legal(parse(game.fen)).find(move=>uci(move)==='e2e4'))));assert.equal(c.row(game.id).moves_json,'[]');assert.equal(c.row(game.id).revision,game.revision);
});
