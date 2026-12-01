'use strict';
// Teacher-authorized position changes retain competitive match identity. Original
// moves and each before/after position remain auditable; browser FEN is rejected.
const crypto=require('node:crypto');
const {START,parse,fen,legal,apply,uci,checked,outcome}=require('./learning-chess');
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
class ChessPositionEdits{
 constructor(learning,chess){this.learning=learning;this.chess=chess;this.db=learning.db;this.store=learning.store;this.db.exec(`CREATE TABLE IF NOT EXISTS learning_chess_position_edits(match_id TEXT NOT NULL REFERENCES learning_chess_matches(id) ON DELETE CASCADE,revision INTEGER NOT NULL,ply INTEGER NOT NULL,before_fen TEXT NOT NULL,fen TEXT NOT NULL,actor_id TEXT,created_at TEXT NOT NULL,PRIMARY KEY(match_id,revision));CREATE INDEX IF NOT EXISTS learning_chess_position_edits_ply ON learning_chess_position_edits(match_id,ply,revision);`);}
 edits(row){return this.db.prepare('SELECT revision,ply,fen FROM learning_chess_position_edits WHERE match_id=? ORDER BY ply,revision LIMIT 129').all(row.id);}
 history(row){const moves=JSON.parse(row.moves_json);if(!Array.isArray(moves)||moves.length>20000)fail(409,'Chess history exceeds its supported bound.');const edits=this.edits(row);if(edits.length>128)fail(409,'Position edit history exceeds its supported bound.');let state=parse(START),index=0;const history=[];for(let ply=0;ply<=moves.length;ply++){while(index<edits.length&&edits[index].ply===ply){state=parse(edits[index++].fen);if(state.t!==(ply%2?-1:1))fail(409,'Saved position turn is inconsistent.');}history.push(state);if(ply<moves.length){const move=legal(state).find(candidate=>uci(candidate)===moves[ply]);if(!move)fail(409,'Chess history invalid.');state=apply(state,move);}}if(index!==edits.length)fail(409,'Saved position edit is outside the played history.');return history;}
 fingerprint(row){const edits=this.edits(row),hash=crypto.createHash('sha256').update(row.moves_json);if(edits.length)hash.update(JSON.stringify(edits));return hash.digest('hex');}
 engineHistory(row,moves=JSON.parse(row.moves_json)){const edit=this.edits(row).filter(value=>value.ply<=moves.length).at(-1);return edit?{baseFen:edit.fen,moves:moves.slice(edit.ply)}:{moves};}
 activeHistory(row){const history=this.history(row),last=this.edits(row).at(-1);return last?history.slice(last.ply):history;}
 playFrom(row,requested,extraMoves=[]){if(typeof requested!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(requested))fail(400,'Provide a UCI chess move.');const history=this.activeHistory(row);for(const text of [...extraMoves,requested]){if(outcome(history).status!=='active')fail(409,'This match has ended.');const state=history.at(-1),move=legal(state).find(candidate=>uci(candidate)===text);if(!move)fail(409,'Illegal move.');history.push(apply(state,move));}const final=history.at(-1);return {fen:fen(final),outcome:outcome(history),turn:final.t===1?'white':'black'};}
 authorizedClass(user,row){if(!this.chess.teacher(user)||row.status!=='active')return null;for(const id of [row.activity_id,row.black_activity_id].filter(Boolean)){const activity=this.db.prepare('SELECT class_id FROM learning_activities WHERE id=?').get(id);try{if(activity){this.learning.membership(user,activity.class_id,true);return activity.class_id;}}catch{}}return null;}
 validate(state){
  if(state.b.filter(piece=>piece==='K').length!==1||state.b.filter(piece=>piece==='k').length!==1)fail(409,'Keep exactly one king of each color. Kings cannot be removed or duplicated.');
  const counts={white:0,black:0,p:0,P:0};for(let i=0;i<128;i++){if(i&0x88)continue;const piece=state.b[i];if(piece==='.')continue;counts[piece===piece.toUpperCase()?'white':'black']++;if(piece.toLowerCase()==='p'){counts[piece]++;if((i>>4)===0||(i>>4)===7)fail(409,'Pawns cannot be placed on the first or last rank; choose a promoted piece.');}}
  if(counts.white>16||counts.black>16||counts.p>8||counts.P>8)fail(409,'Keep at most sixteen pieces and eight pawns per color so the chess engine can safely evaluate the position. Duplicate other piece types are allowed.');
  if(checked(state,-state.t))fail(409,'The player who just moved cannot be left in check. Choose a different piece or color.');
  if(outcome([state]).status!=='active')fail(409,'This change would immediately end the game. Choose a playable position; moves still decide results.');
 }
 transform(user,classId,matchId,input){
  const fresh=user?.id&&this.db.prepare('SELECT id,username,display_name displayName,role,profile_id profileId,enabled FROM users WHERE id=? AND enabled=1').get(user.id);if(!fresh||!this.chess.teacher(fresh))fail(403,'Teacher access required.');user=fresh;this.learning.membership(user,classId,true);this.learning.adaptive?.writable();
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='piece,revision,square'||!Number.isSafeInteger(input.revision)||input.revision<0||typeof input.square!=='string'||!/^[a-h][1-8]$/.test(input.square)||!(input.piece===null||typeof input.piece==='string'&&/^[pnbrqkPNBRQK]$/.test(input.piece)))fail(400,'Provide the current revision, board square and one piece type/color or removal.');
  this.chess.expireClocks();return this.store.tx(()=>{
   this.learning.adaptive?.writable();const row=this.chess.row(matchId);if(!row||!this.db.prepare('SELECT 1 FROM learning_activities WHERE class_id=? AND id IN (?,?)').get(classId,row.activity_id,row.black_activity_id))fail(404,'Game not found in this class.');
   if(row.status!=='active'||row.revision!==input.revision)fail(409,'The game changed. Refresh before changing a piece.');
   if(!this.chess.seatAvailable(row,'white')||row.mode==='multiplayer'&&!this.chess.seatAvailable(row,'black'))fail(409,'A player assignment is unavailable.');
   const edits=this.edits(row);if(edits.length>=128)fail(409,'This game has reached its limit of 128 teacher piece changes.');
   const state=this.chess.state(row),before=fen(state),square=(8-Number(input.square[1]))*16+'abcdefgh'.indexOf(input.square[0]);if(state.b[square]==='.')fail(409,'Choose an occupied square to transform.');if(state.b[square]===(input.piece||'.'))fail(409,'That square already has the selected piece.');
   const next={...state,b:state.b.slice(),c:0,ep:-1,half:0};next.b[square]=input.piece||'.';this.validate(next);
   const stamp=new Date().toISOString();this.db.prepare('INSERT INTO learning_chess_position_edits(match_id,revision,ply,before_fen,fen,actor_id,created_at) VALUES(?,?,?,?,?,?,?)').run(row.id,row.revision+1,JSON.parse(row.moves_json).length,before,fen(next),user.id,stamp);
   const changed=this.db.prepare('UPDATE learning_chess_matches SET revision=revision+1,updated_at=?,draw_offer=NULL WHERE id=? AND revision=? AND status=\'active\'').run(stamp,row.id,row.revision);if(!changed.changes)fail(409,'The game changed.');
   this.learning.event(user,row.activity_id,'chess.piece.transform',row.id,{revision:row.revision,square:input.square,piece:input.piece,beforeFen:before,afterFen:fen(next)});
   return this.chess.render(this.chess.row(row.id),user);
  });
 }
}
module.exports={ChessPositionEdits};
