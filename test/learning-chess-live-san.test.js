'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {ChessMatches}=require('../src/learning-chess');
const {fixture}=require('./helpers/learning-fixture');
const cache=()=>Object.assign(Object.create(ChessMatches.prototype),{positions:new Map(),positionPlies:0,editedPositions:{edits:()=>[],history:m=>require('../src/learning-chess').historyOf(JSON.parse(m.moves_json))}});
const row=(moves,id='synthetic')=>({id,moves_json:JSON.stringify(moves)});
test('live SAN derives ordinary moves, castling, capture promotion and mate from saved legal history',()=>{
 const c=cache();assert.deepEqual(c.position(row(['e2e4','e7e5','g1f3'])).sanMoves,['e4','e5','Nf3']);
 const castle=['e2e4','e7e5','g1f3','b8c6','f1b5','a7a6','b5a4','g8f6','e1g1'];assert.equal(c.position(row(castle)).sanMoves.at(-1),'O-O');
 const promotion=['a2a4','h7h5','a4a5','h5h4','a5a6','h4h3','a6b7','h3g2','b7a8q'];assert.equal(c.position(row(promotion)).sanMoves.at(-1),'bxa8=Q');
 assert.equal(c.position(row(['f2f3','e7e5','g2g4','d8h4'])).sanMoves.at(-1),'Qh4#');assert.throws(()=>c.position(row(['e2e5'])),{status:409});
});
test('unchanged live snapshots reuse SAN and exact prefixes compute only appended notation',()=>{
 const c=cache(),review=require('../src/learning-chess-review'),original=review.san;let calls=0;review.san=(...args)=>{calls++;return original(...args);};
 try{const first=c.position(row(['e2e4','e7e5']));assert.equal(calls,2);assert.equal(c.position({...row(['e2e4','e7e5']),revision:99}),first);assert.equal(calls,2);assert.deepEqual(c.position(row(['e2e4','e7e5','g1f3'])).sanMoves,['e4','e5','Nf3']);assert.equal(calls,3);assert.deepEqual(c.position(row(['d2d4'])).sanMoves,['d4']);assert.equal(calls,4);}finally{review.san=original;}
});
test('live match SAN is a defensive projection and cache retains bounded history entries',async()=>{
 const f=await fixture();try{const id=f.learning.createActivity(f.admin,f.classId,{title:'Live SAN',templateId:'scorm-connector-v1'}),c=f.learning.chess;let game=c.create(f.a,id,{mode:'solo'});game=c.move(f.a,id,game.id,'e2e4',game.revision);assert.deepEqual(game.sanMoves,['e4']);game.sanMoves[0]='forged';assert.deepEqual(c.get(f.a,id,game.id).sanMoves,['e4']);const privateCache=c.position(c.row(game.id));assert.equal('userId' in privateCache,false);for(let n=0;n<405;n++)c.position(row([],String(n)));assert.ok(c.positions.size<=400);assert.ok(c.positionPlies<=100000);}finally{await f.close();}
});
