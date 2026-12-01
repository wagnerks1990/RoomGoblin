'use strict';
// Optional practice-only pre-move teaching. No live multiplayer advice or moves.
const {fen,legal,apply,uci,checked}=require('./learning-chess');
const {explainMove}=require('./learning-chess-coach');
const {san,tacticalFacts,diagnosticFacts}=require('./learning-chess-review');
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const NOTICE='Optional teaching for your own practice. Bounded engine estimates can change with deeper analysis; they are not proof that a creative move is wrong. You decide whether to revise the move or play it. This marks the game assisted and does not change moves, clocks, grades or competitive results.';
class ChessTeachingCoach{
 constructor(learning,{chess=learning.chess,available=()=>true}={}){this.learning=learning;this.chess=chess;this.store=learning.store;this.available=available;this.pending=new Map();this.rates=new Map();}
 writable(signal){if(!this.available())fail(423,'Teaching is temporarily unavailable while saving or shutting down.');if(signal?.aborted)fail(503,'Teaching was cancelled. Your proposed move was not played.');}
 position(user,activityId,matchId,input,{teacher=false,signal}={}){
  this.writable(signal);const fresh=this.learning.adaptive.authorize(user,activityId,{teacher});this.chess.authorize(fresh,activityId,true,{teacher});
  const row=this.chess.row(matchId);if(!row||!this.chess.seatInActivity(row,fresh,activityId))fail(404,'Your practice game was not found.');
  if(!['solo','computer'].includes(row.mode))fail(403,'Pre-move teaching is unavailable in multiplayer, including teacher and spectator play.');
  if(row.status!=='active'||row.revision!==input.revision)fail(409,'Your practice board changed. Refresh before asking about this move.');
  if(!this.chess.seatAvailable(row,'white'))fail(409,'Your practice assignment is paused, closed or unavailable.');
  const state=this.chess.state(row);if(row.mode==='computer'&&(state.t!==(row.human_color==='black'?-1:1)||this.chess.pendingSearch.has(row.id+':'+row.revision)))fail(409,'Wait for the computer to finish before asking about your next move.');
  const choices=legal(state),selected=choices.find(move=>uci(move)===input.move);if(!selected)fail(409,'That proposed move is not legal in the current position.');
  return {fresh,row,state,choices,selected,moves:JSON.parse(row.moves_json)};
 }
 budget(actor){const now=performance.now();for(const [key,value]of this.rates)if(now-value.at>=60000)this.rates.delete(key);let value=this.rates.get(actor);if(!value){if(this.rates.size>=512)fail(429,'Teaching is busy. Try again shortly.');this.rates.set(actor,value={at:now,count:0});}if(value.count>=6)fail(429,'Explore the explanation before asking for more move reviews. You can request six per minute.');value.count++;}
 evidence(result,state){
  if(!result||!Number.isSafeInteger(result.depth)||result.depth<1||result.depth>128||!['cp','mate'].includes(result.score?.type)||!Number.isSafeInteger(result.score.value)||Math.abs(result.score.value)>100000||!legal(state).some(move=>uci(move)===result.move))fail(503,'The teaching engine did not return a usable legal explanation. Your board is unchanged.');
  return {move:result.move,depth:result.depth,score:{type:result.score.type,value:result.score.value}};
 }
 async review(user,activityId,matchId,input,{teacher=false,signal}={}){
  if(typeof matchId!=='string'||!UUID.test(matchId))fail(404,'Your practice game was not found.');
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='move,revision'||!Number.isSafeInteger(input.revision)||input.revision<0||typeof input.move!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(input.move))fail(400,'Provide only the current revision and proposed legal move.');
  if(signal!==undefined&&!(signal instanceof AbortSignal))fail(400,'Use a server-owned cancellation signal.');
  const options={teacher,signal},initial=this.position(user,activityId,matchId,input,options),actor=initial.fresh.id+':'+activityId;
  if(this.pending.has(actor))fail(409,'Your previous teaching request is still running.');if(this.pending.size>=32)fail(429,'Teaching is busy. Try again shortly.');this.budget(actor);this.pending.set(actor,true);
  try{
   // Assistance is durable before any engine work or explanation leaves the
   // service. Failed search, cancellation or choosing not to move cannot erase it.
   this.store.tx(()=>{this.position(user,activityId,matchId,input,options);this.learning.adaptive.markAssisted(matchId);this.learning.event(initial.fresh,activityId,'chess.coach.preview',matchId,{revision:input.revision,move:input.move,assisted:true});});
   const recheck=()=>{const fresh=this.position(user,activityId,matchId,input,options);if(fresh.row.moves_json!==initial.row.moves_json)fail(409,'The saved practice history changed. Refresh first.');return fresh;};
   const next=apply(initial.state,initial.selected),proposed=this.chess.playFrom(initial.row,input.move),terminal=proposed.outcome.status==='finished'?proposed.outcome:null;
   this.chess.computer??=new(require('./learning-chess-ai').ChessComputer)();const engine=this.chess.computer;
   const history=this.chess.engineHistory(initial.row);
   const before=this.evidence(await engine.analyze(fen(initial.state),{...history,signal,actorId:actor}),initial.state);recheck();
   const after=terminal?null:this.evidence(await engine.analyze(fen(next),{...history,moves:[...history.moves,input.move],signal,actorId:actor}),next);recheck();
   const lossCp=before.score.type==='cp'&&after?.score.type==='cp'?Math.max(0,before.score.value+after.score.value):null;
   const candidateMove=initial.choices.find(move=>uci(move)===before.move),candidateSan=san(initial.state,candidateMove,initial.choices),proposedSan=san(initial.state,initial.selected,initial.choices),description=explainMove(fen(initial.state),input.move);
   const facts=[...description.reasons,...tacticalFacts(initial.state,initial.selected,next),...diagnosticFacts(initial.state,initial.selected,next,before.move,lossCp).facts].slice(0,10);
   let assessment='uncertain',recommendation='continue',headline='Explore your idea',explanation='This short search cannot compare every plan confidently. Consider the verified board facts and your opponent’s reply before deciding.';
   if(terminal?.reason==='checkmate'){assessment='checkmate';headline='Your move delivers checkmate';explanation='The opposing king is in check and has no legal reply. This is verified from the chess position, not an engine prediction.';}
   else if(terminal){assessment='draw';headline='Your move ends the game as a draw';recommendation=before.score.type==='mate'&&before.score.value>0||before.score.type==='cp'&&before.score.value>=200?'reconsider':'continue';explanation='The server verifies the draw by '+terminal.reason+'. Decide whether that result fits your goal; the saved game has not changed.';}
   else if(after?.score.type==='mate'&&after.score.value>0){assessment='mate-risk';recommendation='reconsider';headline='Check your king’s safety';explanation='The bounded engine reports a mating continuation for your opponent after this move. Treat that as a warning to examine, not a guarantee or a rule against playing your idea.';}
   else if(lossCp!==null&&lossCp>=80&&before.move!==input.move){assessment=lossCp>=200?'large-evaluation-loss':'evaluation-loss';recommendation='reconsider';headline='Consider another move first';explanation='The short search estimates a '+lossCp+' centipawn drop compared with its current candidate. Compare '+candidateSan+' and check the opponent’s reply; the estimate does not prove why the difference occurs.';}
   else if(lossCp!==null&&lossCp<80){assessment='similar-evaluation';headline='Your idea looks reasonable in this short search';explanation='The estimated difference is small at this search limit. That does not establish a best move or rule out a deeper tactic.';}
   else if(before.move===input.move){explanation='The engine selected your move, but these bounded evaluations do not support a precise quality claim. Review the opponent’s options rather than treating the score difference as proof of a mistake.';}
   const questions=[checked(initial.state)?'How does your move answer the check?':'What checks, captures or threats can your opponent try next?',description.capture?'What could your opponent recapture after this move?':description.givesCheck?'Which legal responses does your opponent have to the check?':'Which of your pieces will need protection after this move?',before.move===input.move?'Can you explain your plan in one sentence?':'What changes if you compare '+candidateSan+' with your original idea?'];
   return {matchId,revision:initial.row.revision,proposedMove:input.move,san:proposedSan,assisted:true,recommendation,assessment,headline,explanation,facts,questions,candidate:{move:before.move,san:candidateSan,line:[{move:before.move,san:candidateSan}],notice:'One server-verified legal candidate, not a promised or forced continuation.'},evidence:{before,after,lossCp,terminal},confidence:'bounded-engine-estimate',notice:NOTICE};
  }finally{this.pending.delete(actor);}
 }
}
module.exports={ChessTeachingCoach,NOTICE};
