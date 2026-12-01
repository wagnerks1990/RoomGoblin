'use strict';
// Read only saved, current-engine evidence. Never search or advise a live game.
const crypto=require('node:crypto');
const {START,parse,legal,apply,uci,checked}=require('./learning-chess');
const VERSION='roomgoblin-review-stats-v1';
const thresholds=Object.freeze({inaccuracyCp:40,mistakeCp:80,blunderCp:200,minimumDepth:8});
const empty=()=>({eligibleMoves:0,analyzedMoves:0,classifiedMoves:0,shallowMoves:0,mateScoreMoves:0,inaccuracies:0,mistakes:0,blunders:0,misses:0});
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
function stats(service,user,activityId,options={},engine){
 if(Object.keys(options).some(k=>!['teacher','participantId'].includes(k)))fail(400,'Use only the participant filter.');
 const actor=service.review.authorize(user,activityId,options);let participant=actor;
 if(options.participantId!==undefined){
  if(!options.teacher)fail(403,'Participant reports require teacher access.');
  if(typeof options.participantId!=='string'||!/^[a-f0-9-]{36}$/.test(options.participantId))fail(400,'Invalid participant.');
  const direct=service.db.prepare('SELECT activity_id FROM learning_direct_participants WHERE user_id=?').get(options.participantId);
  if(direct){
   const sameClass=service.db.prepare('SELECT 1 FROM learning_activities original JOIN learning_activities authorized ON original.class_id=authorized.class_id WHERE original.id=? AND authorized.id=?').get(direct.activity_id,activityId);
   if(!sameClass)fail(404,'Participant not found in this class.');
   activityId=direct.activity_id;
  }
  // Refresh both teacher and target membership. A name or a cross-class opponent
  // never grants access to their private weaknesses.
  participant=options.participantId===actor.id?actor:service.review.authorize({id:options.participantId},activityId);
 }
 const games=service.db.prepare("SELECT * FROM learning_chess_matches WHERE status='finished' AND ((white_id=? AND activity_id=?) OR (mode='multiplayer' AND black_id=? AND COALESCE(black_activity_id,activity_id)=?)) ORDER BY updated_at DESC,id DESC LIMIT 65").all(participant.id,activityId,participant.id,activityId);
 const truncatedGames=games.length>64;games.length=Math.min(games.length,64);
 const byMode={multiplayer:empty(),computer:empty(),solo:empty()};let remaining=512,replayRemaining=512,gamesWithAnalysis=0,unverifiedMateCandidates=0;
 for(const row of games){
  if(!byMode[row.mode]||typeof row.moves_json!=='string'||row.moves_json.length>200000)continue;
  let moves;try{moves=JSON.parse(row.moves_json);}catch{continue;}if(!Array.isArray(moves)||moves.length>2000)continue;
  const inherited=service.db.prepare('SELECT inherited_plies FROM learning_chess_continuations WHERE match_id=?').get(row.id)?.inherited_plies??0;
  if(!Number.isSafeInteger(inherited)||inherited<0||inherited>moves.length)continue;
  const side=row.mode==='solo'?null:row.mode==='computer'?(row.human_color==='black'?1:0):(row.white_id===participant.id?0:1),bucket=byMode[row.mode];
  bucket.eligibleMoves+=moves.filter((_,ply)=>ply>=inherited&&(side===null||ply%2===side)).length;
  if(!remaining)continue;
  const chess=service.review.chess,hash=chess?.historyFingerprint?chess.historyFingerprint(row):crypto.createHash('sha256').update(row.moves_json).digest('hex');
  const evidence=service.db.prepare('SELECT ply,evidence_json FROM learning_chess_review_evidence WHERE match_id=? AND history_hash=? AND engine_key=? AND ply>=? ORDER BY ply LIMIT ?').all(row.id,hash,engine,inherited,remaining);remaining-=evidence.length;
  let counted=false,state=parse(START),positionPly=0,invalidHistory=false,positions=null;
  for(const saved of evidence){
   if(!Number.isSafeInteger(saved.ply)||saved.ply<0||saved.ply>=moves.length||side!==null&&saved.ply%2!==side)continue;
   let value;try{value=JSON.parse(saved.evidence_json);}catch{continue;}
   if(value?.ply!==saved.ply||value.played!==moves[saved.ply])continue;
   const before=value.before,after=value.after;
   if(![before,after].every(v=>Number.isSafeInteger(v?.depth)&&v.depth>=1&&['cp','mate'].includes(v?.score?.type)&&Number.isSafeInteger(v.score.value)&&Math.abs(v.score.value)<=100000))continue;
   if(before.score.type==='cp'&&after.score.type==='cp'&&value.lossCp!==Math.max(0,before.score.value+after.score.value))continue;
   bucket.analyzedMoves++;counted=true;
   if(before.depth<thresholds.minimumDepth||after.depth<thresholds.minimumDepth){bucket.shallowMoves++;continue;}
   if(before.score.type==='cp'&&after.score.type==='cp'){
    const loss=Math.max(0,before.score.value+after.score.value);
    bucket.classifiedMoves++;
    if(loss>=200)bucket.blunders++;else if(loss>=80)bucket.mistakes++;else if(loss>=40)bucket.inaccuracies++;
   }else bucket.mateScoreMoves++;
   // Only claim a tactical miss when a saved engine candidate is independently
   // verified as immediate mate. Longer mate estimates are not tactical proof.
   if(before.score.type!=='mate'||before.score.value!==1||value.bestMove===value.played)continue;
   if(chess?.history){
    if(!positions){
     if(moves.length>replayRemaining){unverifiedMateCandidates++;continue;}
     replayRemaining-=moves.length;try{positions=chess.history(row);}catch{invalidHistory=true;}
    }
    if(invalidHistory||!positions?.[saved.ply]){unverifiedMateCandidates++;continue;}
    state=positions[saved.ply];positionPly=saved.ply;
   }
   while(positionPly<saved.ply&&!invalidHistory&&replayRemaining){replayRemaining--;const move=legal(state).find(m=>uci(m)===moves[positionPly]);if(!move){invalidHistory=true;break;}state=apply(state,move);positionPly++;}
   if(positionPly<saved.ply){unverifiedMateCandidates++;continue;}
   if(invalidHistory)continue;
   const choices=legal(state),candidate=choices.find(m=>uci(m)===value.bestMove),played=choices.find(m=>uci(m)===value.played);
   if(!candidate||!played)continue;
   const bestNext=apply(state,candidate),playedNext=apply(state,played);
   if(checked(bestNext)&&legal(bestNext).length===0&&!(checked(playedNext)&&legal(playedNext).length===0))bucket.misses++;
  }
  if(counted)gamesWithAnalysis++;
 }
 const counts=empty();for(const bucket of [byMode.multiplayer,byMode.computer])for(const key of Object.keys(counts))counts[key]+=bucket[key];
 return {version:VERSION,activityId,thresholds,window:{games:games.length,maximumGames:64,maximumEvidence:512,maximumReplayPlies:512,truncatedGames,evidenceLimitReached:remaining===0},coverage:{eligibleMoves:counts.eligibleMoves,analyzedMoves:counts.analyzedMoves,classifiedMoves:counts.classifiedMoves,unanalyzedMoves:counts.eligibleMoves-counts.analyzedMoves,gamesWithAnalysis,unverifiedMateCandidates},counts,byMode,missKinds:['verified-mate-in-one'],notice:'Private educational estimates from saved analysis of finished games in this assignment. Solo practice counts both sides separately. Missing or shallow analysis is not a clean move. Mate scores are not centipawns; misses count only legally verified missed mate in one. Thresholds are RoomGoblin conventions, not Chess.com classifications, accuracy or Elo.'};
}
module.exports={stats,VERSION,thresholds};

