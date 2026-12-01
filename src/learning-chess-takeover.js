'use strict';
const crypto=require('node:crypto');
const {fen}=require('./learning-chess');
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
class ChessTakeover{
 constructor(learning,{chess=learning.chess}={}){this.learning=learning;this.chess=chess;this.db=learning.db;this.store=learning.store;this.pending=new Set();this.db.exec(`CREATE TABLE IF NOT EXISTS learning_chess_continuations(parent_id TEXT NOT NULL REFERENCES learning_chess_matches(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,match_id TEXT NOT NULL REFERENCES learning_chess_matches(id) ON DELETE CASCADE,request_id TEXT NOT NULL,inherited_plies INTEGER NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(parent_id,user_id));CREATE UNIQUE INDEX IF NOT EXISTS learning_chess_continuation_child ON learning_chess_continuations(match_id);`);}
 existing(row,user){return this.db.prepare('SELECT match_id FROM learning_chess_continuations WHERE parent_id=? AND user_id=?').get(row.id,user.id);}
 eligible(row,user,activityId,now=Date.now()){
  if(!row||row.status!=='active'||row.mode!=='multiplayer'||!this.chess.seatInActivity(row,user,activityId)||!this.chess.seatAvailable(row,'white')||!this.chess.seatAvailable(row,'black')||this.chess.pendingSearch.has(row.id+':'+row.revision))return false;
  const clock=this.chess.clock(row,now);if(clock?.running&&clock[clock.running]<=0)return false;
  const policy=this.learning.chessLifecycle?.activePolicy(activityId);if(!policy?.takeover_enabled)return false;
  const white=row.white_id===user.id,opponent=white?row.black_id:row.white_id;
  const presence=this.db.prepare('SELECT MAX(last_seen) last_seen FROM learning_chess_presence WHERE user_id=?').get(opponent);
  const latest=Math.max(Date.parse(row.updated_at),Number(presence?.last_seen)||0);return Number.isFinite(latest)&&now-latest>=policy.takeover_idle_minutes*60000;
 }
 project(row,user){if(!user||!this.chess.isSeat(row,user))return {};const activityId=row.white_id===user.id?row.activity_id:(row.black_activity_id||row.activity_id);return {canContinueComputer:this.eligible(row,user,activityId),computerContinuationId:this.existing(row,user)?.match_id||null};}
 async continue(user,activityId,id,input,{teacher=false,signal}={}){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='requestId,revision'||!Number.isSafeInteger(input.revision)||input.revision<0||typeof input.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(input.requestId))fail(400,'Provide the current revision and a unique game request identifier.');
  const authorize=()=>{this.learning.adaptive.writable();if(signal?.aborted)fail(503,'Computer continuation cancelled.');const fresh=this.learning.adaptive.authorize(user,activityId,{teacher});this.chess.authorize(fresh,activityId,true,{teacher});const row=this.chess.row(id);if(!row||!this.chess.seatInActivity(row,fresh,activityId))fail(404,'Your multiplayer game was not found.');return {fresh,row};};
  this.learning.adaptive.writable();this.chess.expireClocks();let {fresh,row}=authorize();const previous=this.existing(row,fresh);if(previous)return this.chess.render(this.chess.row(previous.match_id),fresh);
  const key=id+':'+user.id;if(this.pending.has(key))fail(409,'Your computer continuation is already being prepared.');if(this.pending.size>=32)fail(429,'Computer continuations are busy.');
  const check=()=>{const value=authorize();if(value.row.revision!==input.revision||!this.eligible(value.row,value.fresh,activityId))fail(409,'The opponent is active, the game changed, or computer continuation is disabled.');this.chess.capacity(value.fresh);if(this.db.prepare("SELECT COUNT(*) n FROM learning_chess_matches WHERE status IN ('active','waiting')").get().n>=250)fail(429,'Chess service is at capacity.');return value;};
  ({fresh,row}=check());this.pending.add(key);
  try{
   const humanColor=row.white_id===fresh.id?'white':'black',state=this.chess.state(row),moves=JSON.parse(row.moves_json);let reply=null;
   if((state.t===1?'white':'black')!==humanColor){this.chess.computer??=new(require('./learning-chess-ai').ChessComputer)();reply=await this.chess.computer.choose(fen(state),'adaptive',{...this.chess.engineHistory(row),actorId:fresh.id+':'+activityId,signal,adaptive:{band:2,style:'balanced',humanColor}});this.chess.playFrom(row,reply);}
   // Reconcile elapsed clocks outside the creation transaction so a rejected
   // continuation cannot roll back the authoritative timeout result.
   this.learning.adaptive.writable();this.chess.expireClocks();
   return this.store.tx(()=>{({fresh,row}=check());const prior=this.existing(row,fresh);if(prior)return this.chess.render(this.chess.row(prior.match_id),fresh);const child=crypto.randomUUID(),stamp=new Date().toISOString(),result=reply?this.chess.playFrom(row,reply).outcome:{status:'active',result:null,reason:null};if(reply)moves.push(reply);
    this.db.prepare("INSERT INTO learning_chess_matches(id,activity_id,white_id,black_id,status,result,reason,moves_json,revision,created_at,updated_at,mode,difficulty,time_control,human_color,personality) VALUES(?,?,?,NULL,?,?,?,?,?, ?,?,'computer','adaptive','none',?,'dynamic')").run(child,activityId,fresh.id,result.status,result.result,result.reason,JSON.stringify(moves),row.revision,stamp,stamp,humanColor);
    this.db.prepare('INSERT INTO learning_chess_position_edits(match_id,revision,ply,before_fen,fen,actor_id,created_at) SELECT ?,revision,ply,before_fen,fen,actor_id,created_at FROM learning_chess_position_edits WHERE match_id=?').run(child,row.id);
    this.db.prepare('INSERT INTO learning_chess_continuations(parent_id,user_id,match_id,request_id,inherited_plies,created_at) VALUES(?,?,?,?,?,?)').run(row.id,fresh.id,child,input.requestId,JSON.parse(row.moves_json).length,stamp);
    this.learning.adaptive.trackMatch(child);this.learning.adaptive.markAssisted(child);
    this.learning.event(fresh,activityId,'chess.computer.continue',child,{parentId:row.id,parentRevision:row.revision,humanColor});return this.chess.render(this.chess.row(child),fresh);
   });
  }finally{this.pending.delete(key);}
 }
}
module.exports={ChessTakeover};
