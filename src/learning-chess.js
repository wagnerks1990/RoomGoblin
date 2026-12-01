'use strict';
// The server owns chess rules, turns, and outcomes. Client moves are untrusted.
const crypto=require('node:crypto');
const BLACK_OPENING=Symbol('server-confirmed computer opening');
const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const dirs={n:[-33,-31,-18,-14,14,18,31,33],b:[-17,-15,15,17],r:[-16,-1,1,16],k:[-17,-16,-15,-1,1,15,16,17]};
const on=i=>i>=0&&i<128&&!(i&0x88),side=p=>!p||p==='.'?0:p===p.toUpperCase()?1:-1;
const index=s=>(8-Number(s[1]))*16+'abcdefgh'.indexOf(s[0]);
const square=i=>'abcdefgh'[i&7]+(8-(i>>4)),uci=m=>square(m[0])+square(m[1])+m[2];
function error(status,message){throw Object.assign(Error(message),{status});}
function parse(fen=START){
 const parts=fen.split(' ');if(parts.length!==6)error(400,'Invalid chess position.');
 const [placement,turn,castling,ep,half,full]=parts,rows=placement.split('/');
 if(rows.length!==8||!['w','b'].includes(turn)||!/^(?:-|K?Q?k?q?)$/.test(castling)||!/^(?:-|[a-h][36])$/.test(ep)||!/^\d+$/.test(half)||!/^\d+$/.test(full))error(400,'Invalid chess position.');
 const b=Array(128).fill('.');
 rows.forEach((r,y)=>{let x=0;for(const p of r){if(/^[1-8]$/.test(p))x+=Number(p);else{if(!/^[prnbqkPRNBQK]$/.test(p)||x>=8)error(400,'Invalid rank.');b[y*16+x++]=p;}}if(x!==8)error(400,'Invalid rank.');});
 if(b.filter(p=>p==='K').length!==1||b.filter(p=>p==='k').length!==1)error(400,'King missing.');
 return {b,t:turn==='w'?1:-1,c:(castling.includes('K')?1:0)|(castling.includes('Q')?2:0)|(castling.includes('k')?4:0)|(castling.includes('q')?8:0),ep:ep==='-'?-1:index(ep),half:+half,full:+full};
}
function attacked(s,target,by){
 for(let f=0;f<128;f++){if(!on(f)||side(s.b[f])!==by)continue;
  const p=s.b[f].toLowerCase();
  if(p==='p'){if(target===f-16*by-1||target===f-16*by+1)return true;continue;}
  for(const d of dirs[p]||dirs.k)for(let t=f+d;on(t);t+=d){if(t===target)return true;if(s.b[t]!=='.'||p==='n'||p==='k')break;}
 }return false;
}
const checked=(s,color=s.t)=>attacked(s,s.b.indexOf(color===1?'K':'k'),-color);
function apply(s,m){
 const [f,t,promo,flag]=m,b=s.b.slice(),piece=b[f],captured=b[t];let c=s.c;
 b[f]='.';b[t]=promo?(s.t===1?promo.toUpperCase():promo):piece;
 if(flag==='ep')b[t+16*s.t]='.';
 if(flag==='castle'){const rf=t>f?f+3:f-4,rt=t>f?f+1:f-1;b[rt]=b[rf];b[rf]='.';}
 if(piece==='K')c&=~3;if(piece==='k')c&=~12;
 const rookBit={119:1,112:2,7:4,0:8};
 if(piece.toLowerCase()==='r')c&=~(rookBit[f]||0);
 if(captured.toLowerCase()==='r')c&=~(rookBit[t]||0);
 return {b,t:-s.t,c,ep:piece.toLowerCase()==='p'&&Math.abs(t-f)===32?(t+f)/2:-1,half:piece.toLowerCase()==='p'||captured!=='.'||flag==='ep'?0:s.half+1,full:s.full+(s.t===-1?1:0)};
}
function pseudo(s){
 const out=[];
 for(let f=0;f<128;f++){if(!on(f)||side(s.b[f])!==s.t)continue;
  const p=s.b[f].toLowerCase();
  const add=(t,flag='')=>{if(s.b[t].toLowerCase()==='k')return;if(p==='p'&&((t>>4)===0||(t>>4)===7))for(const q of ['q','r','b','n'])out.push([f,t,q,flag]);else out.push([f,t,'',flag]);};
  if(p==='p'){const t=f-16*s.t;if(on(t)&&s.b[t]==='.'){add(t);const u=t-16*s.t;if((f>>4)===(s.t===1?6:1)&&s.b[u]==='.')add(u);}
   for(const d of [-1,1]){const u=t+d;if(!on(u))continue;if(side(s.b[u])===-s.t)add(u);else if(u===s.ep&&s.b[u]==='.'&&s.b[u+16*s.t]===(s.t===1?'p':'P'))add(u,'ep');}
  }else{
   for(const d of dirs[p]||dirs.k)for(let t=f+d;on(t);t+=d){if(side(s.b[t])===s.t)break;add(t);if(s.b[t]!=='.'||p==='n'||p==='k')break;}
   const home=s.t===1?116:4,rook=s.t===1?'R':'r',bits=s.t===1?[1,2]:[4,8];
   if(p==='k'&&f===home&&!checked(s)){
    if((s.c&bits[0])&&s.b[f+3]===rook&&s.b[f+1]==='.'&&s.b[f+2]==='.'&&!attacked(s,f+1,-s.t)&&!attacked(s,f+2,-s.t))add(f+2,'castle');
    if((s.c&bits[1])&&s.b[f-4]===rook&&s.b[f-1]==='.'&&s.b[f-2]==='.'&&s.b[f-3]==='.'&&!attacked(s,f-1,-s.t)&&!attacked(s,f-2,-s.t))add(f-2,'castle');
   }
  }
 }return out;
}
const legal=s=>pseudo(s).filter(m=>!checked(apply(s,m),s.t));
function fen(s){
 const rows=[];for(let y=0;y<8;y++){let r='',empty=0;for(let x=0;x<8;x++){const p=s.b[y*16+x];if(p==='.')empty++;else{if(empty)r+=empty;empty=0;r+=p;}}if(empty)r+=empty;rows.push(r);}
 return rows.join('/')+' '+(s.t===1?'w':'b')+' '+(['K','Q','k','q'].filter((_,i)=>s.c&(1<<i)).join('')||'-')+' '+(s.ep<0?'-':square(s.ep))+' '+s.half+' '+s.full;
}
function insufficient(s){const p=[];for(let i=0;i<128;i++)if(on(i)&&s.b[i]!=='.'&&s.b[i].toLowerCase()!=='k')p.push([s.b[i].toLowerCase(),((i>>4)+(i&7))%2]);return !p.length||(p.length===1&&['b','n'].includes(p[0][0]))||(p.every(x=>x[0]==='b')&&new Set(p.map(x=>x[1])).size===1);}
// Conservative dead-position proof for completely locked pawn barriers.
function lockedPawns(s){
 const pawns=[];for(let i=0;i<128;i++)if(on(i)&&s.b[i]!=='.'&&s.b[i].toLowerCase()!=='k'){if(s.b[i].toLowerCase()!=='p')return false;pawns.push(i);}
 if(!pawns.length)return false;
 for(const i of pawns){const dir=-16*side(s.b[i]),forward=i+dir;if(!on(forward)||s.b[forward].toLowerCase()!=='p')return false;for(const d of [-1,1]){const t=forward+d;if(on(t)&&side(s.b[t])===-side(s.b[i]))return false;}if(s.ep>=0&&[forward-1,forward+1].includes(s.ep))return false;}
 for(const by of [1,-1]){
  const queue=[s.b.indexOf(by===1?'K':'k')],seen=new Set(queue);
  for(let n=0;n<queue.length;n++)for(const d of dirs.k){const t=queue[n]+d;if(!on(t)||seen.has(t))continue;seen.add(t);const p=s.b[t];if(p.toLowerCase()==='p'){
   if(side(p)===by)continue;const defended=pawns.some(f=>side(s.b[f])===-by&&[f+16*by-1,f+16*by+1].includes(t));if(!defended)return false;continue;
  }queue.push(t);}
 }
 return true;
}
function canMate(s,by){
 if(insufficient(s)||lockedPawns(s))return false;
 const own=[],other=[];for(let i=0;i<128;i++)if(on(i)&&s.b[i]!=='.'&&s.b[i].toLowerCase()!=='k')(side(s.b[i])===by?own:other).push(s.b[i].toLowerCase());
 if(!own.length)return false;if(own.length===1&&['b','n'].includes(own[0])&&!other.length)return false;return true;
}
function historyOf(moves){let state=parse(),history=[state];for(const move of moves){const m=legal(state).find(x=>uci(x)===move);if(!m)error(409,'Chess history invalid.');state=apply(state,m);history.push(state);}return history;}
function claimable(history){const s=history.at(-1),key=positionKey(s);return {repetition:history.filter(p=>positionKey(p)===key).length>=3,fiftyMove:s.half>=100};}
const TIME_CONTROLS=Object.freeze({'none':[0,0],'3+0':[180000,0],'5+0':[300000,0],'5+3':[300000,3000],'10+0':[600000,0],'15+10':[900000,10000]});
function positionKey(s){return s.b.join('')+':'+s.t+':'+s.c+':'+(s.ep>=0&&legal(s).some(m=>m[3]==='ep')?s.ep:-1);}
function outcome(history){
 const s=history.at(-1),l=legal(s);
 if(!l.length)return checked(s)?{status:'finished',result:s.t===1?'black':'white',reason:'checkmate'}:{status:'finished',result:'draw',reason:'stalemate'};
 if(insufficient(s))return {status:'finished',result:'draw',reason:'insufficient material'};
 if(lockedPawns(s))return {status:'finished',result:'draw',reason:'dead position'};
 if(s.half>=150||history.filter(p=>positionKey(p)===positionKey(s)).length>=5)return {status:'finished',result:'draw',reason:'automatic draw'};
 return {status:'active',result:null,reason:null};
}
function play(fenString,moves,requested){
 if(typeof requested!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(requested))error(400,'Provide a UCI chess move.');
 let s=parse(fenString),history=[s];for(const move of moves){const m=legal(s).find(x=>uci(x)===move);if(!m)error(409,'Saved match history is inconsistent.');s=apply(s,m);history.push(s);}
 if(outcome(history).status!=='active')error(409,'This match has ended.');
 const selected=legal(s).find(m=>uci(m)===requested);if(!selected)error(409,'Illegal move.');
 const next=apply(s,selected);history.push(next);
 return {fen:fen(next),outcome:outcome(history),turn:next.t===1?'white':'black'};
}
class ChessMatches {
 constructor(learning){
  this.learning=learning;this.db=learning.db;this.store=learning.store;
  this.db.exec(`CREATE TABLE IF NOT EXISTS learning_chess_matches(
   id TEXT PRIMARY KEY,activity_id TEXT NOT NULL REFERENCES learning_activities(id) ON DELETE CASCADE,
   white_id TEXT NOT NULL REFERENCES users(id),black_id TEXT REFERENCES users(id),
   status TEXT NOT NULL CHECK(status IN ('waiting','active','finished')),
   result TEXT,reason TEXT,moves_json TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0,
   created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
   CREATE INDEX IF NOT EXISTS learning_chess_activity ON learning_chess_matches(activity_id,updated_at);
   CREATE TABLE IF NOT EXISTS learning_chess_presence(
    activity_id TEXT NOT NULL,user_id TEXT NOT NULL,last_seen INTEGER NOT NULL,
    PRIMARY KEY(activity_id,user_id));`);
  // Non-destructive, additive upgrade from the first private-match prototype.
  const columns=new Set(this.db.prepare('PRAGMA table_info(learning_chess_matches)').all().map(c=>c.name));
  if(!columns.has('mode'))this.db.exec("ALTER TABLE learning_chess_matches ADD COLUMN mode TEXT NOT NULL DEFAULT 'multiplayer'");
  if(!columns.has('black_activity_id'))this.db.exec("ALTER TABLE learning_chess_matches ADD COLUMN black_activity_id TEXT");
  if(!columns.has('personality'))this.db.exec("ALTER TABLE learning_chess_matches ADD COLUMN personality TEXT NOT NULL DEFAULT 'dynamic' CHECK(personality IN ('dynamic','guardian','explorer','challenger'))");
  if(!columns.has('human_color'))this.db.exec("ALTER TABLE learning_chess_matches ADD COLUMN human_color TEXT NOT NULL DEFAULT 'white' CHECK(human_color IN ('white','black'))");
  if(!columns.has('difficulty'))this.db.exec("ALTER TABLE learning_chess_matches ADD COLUMN difficulty TEXT NOT NULL DEFAULT 'beginner'");
  for(const [name,type] of [['time_control',"TEXT NOT NULL DEFAULT 'none'"],['white_ms','INTEGER'],['black_ms','INTEGER'],['turn_started_at','INTEGER'],['draw_offer','TEXT']])if(!columns.has(name))this.db.exec('ALTER TABLE learning_chess_matches ADD COLUMN '+name+' '+type);
  this.db.exec(`CREATE TABLE IF NOT EXISTS learning_chess_requests(user_id TEXT NOT NULL,request_id TEXT NOT NULL,match_id TEXT NOT NULL REFERENCES learning_chess_matches(id) ON DELETE CASCADE,fingerprint TEXT NOT NULL,PRIMARY KEY(user_id,request_id));`);
  this.editedPositions=new(require('./learning-chess-position-edits').ChessPositionEdits)(learning,this);
  this.takeover=new(require('./learning-chess-takeover').ChessTakeover)(learning,{chess:this});
  this.standingsCache=new Map();this.positions=new Map();this.positionPlies=0;this.pendingSearch=new Map();this.pendingOpenings=new Map();this.hintRates=new Map();
  this.db.exec(`CREATE TABLE IF NOT EXISTS learning_chess_standings_version(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL);
   INSERT OR IGNORE INTO learning_chess_standings_version VALUES(1,0);
   CREATE TRIGGER IF NOT EXISTS learning_chess_standings_insert AFTER INSERT ON learning_chess_matches WHEN NEW.status='finished' OR (NEW.mode IN ('computer','solo') AND json_array_length(NEW.moves_json)>0) BEGIN UPDATE learning_chess_standings_version SET revision=revision+1 WHERE id=1; END;
   CREATE TRIGGER IF NOT EXISTS learning_chess_standings_delete AFTER DELETE ON learning_chess_matches BEGIN UPDATE learning_chess_standings_version SET revision=revision+1 WHERE id=1; END;
   CREATE TRIGGER IF NOT EXISTS learning_chess_standings_update AFTER UPDATE ON learning_chess_matches WHEN OLD.status='finished' OR NEW.status='finished' OR (NEW.mode IN ('computer','solo') AND (OLD.status<>NEW.status OR substr(OLD.updated_at,1,10)<>substr(NEW.updated_at,1,10) OR (json_array_length(OLD.moves_json)=0)<>(json_array_length(NEW.moves_json)=0))) OR OLD.white_id<>NEW.white_id OR OLD.black_id IS NOT NEW.black_id OR OLD.activity_id<>NEW.activity_id OR OLD.black_activity_id IS NOT NEW.black_activity_id OR OLD.human_color<>NEW.human_color OR OLD.mode<>NEW.mode BEGIN UPDATE learning_chess_standings_version SET revision=revision+1 WHERE id=1; END;
  `);
  this.db.exec(`CREATE INDEX IF NOT EXISTS learning_chess_global_status ON learning_chess_matches(status,updated_at);
   CREATE INDEX IF NOT EXISTS learning_chess_white_scope ON learning_chess_matches(white_id,activity_id);
   CREATE INDEX IF NOT EXISTS learning_chess_black_scope ON learning_chess_matches(black_id,COALESCE(black_activity_id,activity_id));
   CREATE INDEX IF NOT EXISTS learning_chess_presence_seen ON learning_chess_presence(last_seen);
   CREATE TRIGGER IF NOT EXISTS learning_chess_user_delete BEFORE DELETE ON users BEGIN
    DELETE FROM learning_chess_matches WHERE white_id=OLD.id OR black_id=OLD.id;
    DELETE FROM learning_chess_presence WHERE user_id=OLD.id;
   END;
   CREATE TRIGGER IF NOT EXISTS learning_chess_activity_delete BEFORE DELETE ON learning_activities BEGIN
    DELETE FROM learning_chess_matches WHERE activity_id=OLD.id OR black_activity_id=OLD.id;
    DELETE FROM learning_chess_presence WHERE activity_id=OLD.id;
   END;`);
 }
 teacher(user){return !!user&&!user.directParticipant&&user.profileId!=='learning-student'&&this.learning.teacherCapability?.(user);}
 authorize(user,activityId,write=false,{teacher=false}={}){
  if(this.learning.chessPublic?.isParticipant(user?.id))this.learning.chessPublic.assertParticipant(user.id,activityId);
  const a=this.learning.activity(user,activityId,teacher);
  if(a.template_id!=='scorm-connector-v1')error(409,'Use a SCORM assignment for chess.');
  if(write)this.learning.writable(a);
  if(!teacher&&a.member.role!=='student')error(403,'Student activity access required.');
  if(teacher&&!this.teacher(user))error(403,'Teacher access required.');
  return a;
 }
 teacherActivity(user,classId,matchId=null){
  if(!this.teacher(user))error(403,'Teacher access required.');
  this.learning.membership(user,classId,true);
  if(matchId){
   const match=this.row(matchId);
   const activityId=match?.white_id===user.id?match.activity_id:match?.black_id===user.id?(match.black_activity_id||match.activity_id):null;
   const activity=activityId&&this.learning.activity(user,activityId,true);
   if(!activity||activity.class_id!==classId)error(404,'Your chess seat was not found in this class.');
   return activityId;
  }
  const row=this.db.prepare("SELECT id FROM learning_activities WHERE class_id=? AND template_id='scorm-connector-v1' ORDER BY created_at DESC LIMIT 1").get(classId);
  if(!row)error(409,'Create a SCORM assignment for this class before joining chess.');
  return row.id;
 }
 seatInActivity(m,user,activityId){return m.white_id===user.id&&m.activity_id===activityId||m.black_id===user.id&&(m.black_activity_id||m.activity_id)===activityId;}
 seatAvailable(m,color){
  const id=color==='white'?m.white_id:m.black_id;
  const activityId=color==='white'?m.activity_id:(m.black_activity_id||m.activity_id);
  if(!id)return false;
  const user=this.db.prepare('SELECT id,username,display_name displayName,role,profile_id profileId,enabled FROM users WHERE id=? AND enabled=1').get(id);
  if(!user)return false;
  try{
   this.authorize(user,activityId,true,{teacher:this.teacher(user)});
   if(this.learning.direct.isParticipant(id)){
    if(!this.learning.direct.available(activityId))return false;
    if(this.db.prepare('SELECT revoked FROM learning_direct_participants WHERE user_id=?').get(id)?.revoked)return false;
   }
   return true;
  }catch{return false;}
 }
 isSeat(m,user){return m.white_id===user.id||m.black_id===user.id;}
 positionEdits(m){return this.editedPositions.edits(m);}
 history(m){return this.editedPositions.history(m);}
 historyFingerprint(m){return this.editedPositions.fingerprint(m);}
 engineHistory(m,moves){return this.editedPositions.engineHistory(m,moves);}
 playFrom(m,move,extra=[]){return this.editedPositions.playFrom(m,move,extra);}
 continueComputer(user,activityId,id,input,options){return this.takeover.continue(user,activityId,id,input,options);}
 transform(user,classId,id,input){return this.editedPositions.transform(user,classId,id,input);}
 position(m){
  const edits=this.positionEdits(m),editKey=JSON.stringify(edits),cached=this.positions.get(m.id);if(cached?.moves===m.moves_json&&cached.editKey===editKey)return cached;
  const moves=JSON.parse(m.moves_json);if(!Array.isArray(moves)||moves.length>20000)error(409,'Chess history exceeds its supported bound.');
  const history=this.history(m),prior=cached?JSON.parse(cached.moves):[],prefix=cached&&cached.editKey===editKey&&Array.isArray(cached.sanMoves)&&moves.length>=prior.length&&prior.every((move,i)=>move===moves[i]);
  const sanMoves=prefix?cached.sanMoves.slice():[],notation=require('./learning-chess-review').san;
  // Reuse only an exact validated history prefix. Polls reuse this bounded cache;
  // newly confirmed plies append notation without recomputing earlier SAN.
  for(let i=sanMoves.length;i<moves.length;i++){const choices=legal(history[i]),selected=choices.find(move=>uci(move)===moves[i]);sanMoves.push(notation(history[i],selected,choices));}
  const value={editKey,moves:m.moves_json,plies:moves.length,state:history.at(-1),claims:claimable(edits.length?history.slice(edits.at(-1).ply):history),sanMoves};
  if(cached){this.positionPlies-=cached.plies;this.positions.delete(m.id);}
  this.positions.set(m.id,value);this.positionPlies+=value.plies;
  // Cache final state, claims and bounded SAN, never all historical board arrays,
  // identity, authorization, names or clocks. Exact move text owns invalidation.
  // Cover one full 250-open + 100-finished monitoring response without entry
  // thrashing, while separately bounding the retained serialized move text.
  while(this.positions.size>400||this.positionPlies>100000){const key=this.positions.keys().next().value;this.positionPlies-=this.positions.get(key).plies;this.positions.delete(key);}
  return value;
 }
 state(m){return this.position(m).state;}
 clock(m,now=Date.now()){
  if(m.time_control==='none'||!m.time_control)return null;const turn=JSON.parse(m.moves_json).length%2?'black':'white';
  const clocks={white:m.white_ms,black:m.black_ms,increment:TIME_CONTROLS[m.time_control][1],running:m.status==='active'&&m.turn_started_at!==null?turn:null,serverNow:now,unavailable:!!this.clockError};
  if(clocks.running&&m.turn_started_at!==null)clocks[turn]=Math.max(0,clocks[turn]-Math.max(0,now-m.turn_started_at));return clocks;
 }
 clockPaused(m,now){
  if(!this.seatAvailable(m,'white')||m.mode==='multiplayer'&&!this.seatAvailable(m,'black'))return true;
  for(const [id,userId] of [[m.activity_id,m.white_id],[m.black_activity_id||m.activity_id,m.black_id]]){
   if(!userId)continue;const a=this.db.prepare('SELECT a.open,a.close_at,COALESCE(c.paused,0) paused,m.role,m.exempt FROM learning_activities a JOIN learning_members m ON m.class_id=a.class_id AND m.user_id=? LEFT JOIN learning_portal_commands c ON c.activity_id=a.id WHERE a.id=?').get(userId,id);
   if(!a)return true;if(a.role==='student'&&(a.paused||!a.open||a.close_at&&now>=Date.parse(a.close_at)&&!a.exempt))return true;
  }return false;
 }
 expireClocks(now=Date.now()){
  return this.store.tx(()=>{for(const m of this.db.prepare("SELECT * FROM learning_chess_matches WHERE status='active' AND time_control<>'none'").all()){
   if(this.pendingSearch.has(m.id+':'+m.revision))continue;
   const clock=this.clock(m,now),loser=JSON.parse(m.moves_json).length%2?'black':'white';
   if(this.clockPaused(m,now)){
    if(m.turn_started_at!==null)this.db.prepare('UPDATE learning_chess_matches SET white_ms=?,black_ms=?,turn_started_at=NULL,revision=revision+1 WHERE id=? AND revision=?').run(clock.white,clock.black,m.id,m.revision);
    continue;
   }
   if(m.turn_started_at===null){this.db.prepare('UPDATE learning_chess_matches SET turn_started_at=?,revision=revision+1 WHERE id=? AND revision=?').run(now,m.id,m.revision);continue;}
   if(clock[loser]>0)continue;const winner=loser==='white'?'black':'white',result=canMate(this.state(m),winner==='white'?1:-1)?winner:'draw';
   this.db.prepare("UPDATE learning_chess_matches SET status='finished',result=?,reason='timeout',white_ms=?,black_ms=?,turn_started_at=NULL,draw_offer=NULL,revision=revision+1,updated_at=? WHERE id=? AND revision=?").run(result,clock.white,clock.black,new Date(now).toISOString(),m.id,m.revision);
   this.learning.adaptive?.recordCompleted(m.id);
  }});
 }
 expireWaiting(now=Date.now()){
  const cutoff=new Date(now-86400000).toISOString();
  return this.store.tx(()=>{
   const rows=this.db.prepare("SELECT m.* FROM learning_chess_matches m WHERE m.status='waiting' AND m.mode='multiplayer' AND m.black_id IS NULL AND m.moves_json='[]' AND m.updated_at<=? AND NOT EXISTS (SELECT 1 FROM learning_chess_presence p WHERE p.activity_id=m.activity_id AND p.user_id=m.white_id AND p.last_seen>?) ORDER BY m.updated_at,m.id LIMIT 250").all(cutoff,now-86400000);
   let expired=0;
   for(const m of rows){
    const change=this.db.prepare("UPDATE learning_chess_matches SET status='finished',result=NULL,reason='queue expired',turn_started_at=NULL,draw_offer=NULL,revision=revision+1,updated_at=? WHERE id=? AND status='waiting' AND black_id IS NULL AND moves_json='[]' AND revision=?").run(new Date(now).toISOString(),m.id,m.revision);
    if(!change.changes)continue;
    this.learning.event({id:null},m.activity_id,'chess.queue.expire',m.id,{revision:m.revision,source:'system',idleHours:24});expired++;
   }
   return expired;
  });
 }
 tick(available,now=Date.now()){
  if(!available())return;
  try{this.expireClocks(now);if(this.lastQueueSweep===undefined||now-this.lastQueueSweep>=60000){this.expireWaiting(now);this.learning.chessLifecycle?.sweep(now);this.learning.adaptive?.backfill({limit:5});this.lastQueueSweep=now;}this.clockError=false;}catch{this.clockError=true;}
 }
 startClocks(available){this.clockTimer=setInterval(()=>this.tick(available),1000);this.clockTimer.unref?.();}
 close(){clearInterval(this.clockTimer);this.computer?.close?.();}

 queueFresh(m){return Date.now()-Math.max(Date.parse(m.updated_at),this.db.prepare('SELECT last_seen FROM learning_chess_presence WHERE activity_id=? AND user_id=?').get(m.activity_id,m.white_id)?.last_seen||0)<35000;}
 capacity(user){if(this.db.prepare("SELECT COUNT(*) n FROM learning_chess_matches WHERE status IN ('waiting','active') AND (white_id=? OR black_id=?)").get(user.id,user.id).n>=12)error(429,'You have 12 open games. Finish or forfeit one before starting another.');}
 row(id){return this.db.prepare('SELECT * FROM learning_chess_matches WHERE id=?').get(id);}
 names(m,viewer){
  // The SCO sends the LMS-reported name on enrollment, not proof of identity.
  // Teachers see full aliases only for their authorized classes.
  const label=(id,role,activityId)=>{
   if(!id)return null;
   if(id===viewer.id)return 'You';
   if(this.teacher(viewer)){
    const a=this.db.prepare('SELECT class_id FROM learning_activities WHERE id=?').get(activityId);
    try{if(a){this.learning.membership(viewer,a.class_id,true);return this.alias(id,activityId);}}catch{}
   }
   return this.publicName(id,activityId,role);
  };
  if(m.mode==='computer'&&m.human_color==='black')return {white:{id:'computer',name:'Computer'},black:{id:m.white_id===viewer.id?viewer.id:null,name:label(m.white_id,'black',m.activity_id)}};
  return {white:{id:m.white_id===viewer.id?viewer.id:null,name:label(m.white_id,'white',m.activity_id)},
   black:m.mode==='computer'?{id:'computer',name:'Computer'}:m.mode==='solo'?{id:m.white_id===viewer.id?viewer.id:null,name:'Practice (Black)'}:m.black_id?{id:m.black_id===viewer.id?viewer.id:null,name:label(m.black_id,'black',m.black_activity_id||m.activity_id)}:null};
 }
 publicName(userId,activityId,role){
  const display=this.alias(userId,activityId).trim();
  // SCORM 1.2 commonly reports learner names as "Family, Given".
  // Keep the original LMS attribution stored unchanged; normalize only the visible nickname.
  const comma=display.indexOf(',');
  const given=comma>=0?display.slice(comma+1).trim():display;
  const family=comma>=0?display.slice(0,comma).trim():display;
  const first=given.split(/\s+/u).filter(Boolean)[0];
  const surname=comma>=0?family.split(/\s+/u).filter(Boolean)[0]:given.split(/\s+/u).filter(Boolean).at(-1);
  if(!first)return role==='white'?'Player White':'Player Black';
  const initial=surname&&surname!==first?' '+Array.from(surname)[0].toUpperCase()+'.':'';
  return first.slice(0,32)+initial;
 }
 seatClass(user,m){
  const activityId=m.white_id===user.id?m.activity_id:m.black_id===user.id?(m.black_activity_id||m.activity_id):null;
  if(!activityId)return null;
  return this.db.prepare('SELECT class_id FROM learning_activities WHERE id=?').get(activityId)?.class_id||null;
 }
 alias(userId,activityId){
  const row=this.db.prepare('SELECT m.alias FROM learning_members m JOIN learning_activities a ON a.class_id=m.class_id WHERE a.id=? AND m.user_id=?').get(activityId,userId);
  if(row?.alias)return row.alias;
  return this.db.prepare('SELECT display_name name FROM users WHERE id=?').get(userId)?.name||'Player';
 }
 cleanupClass(user,m){
  if(!this.teacher(user)||m.status!=='waiting'||m.black_id)return null;
  const a=this.db.prepare('SELECT class_id FROM learning_activities WHERE id=?').get(m.activity_id);
  try{if(a){this.learning.membership(user,a.class_id,true);return a.class_id;}}catch{}return null;
 }
 permanentlyUnavailable(m){
  for(const id of [m.white_id,m.mode==='multiplayer'?m.black_id:null].filter(Boolean)){
   if(!this.db.prepare('SELECT 1 FROM users WHERE id=?').get(id))return true;
   if(this.db.prepare('SELECT revoked FROM learning_direct_participants WHERE user_id=?').get(id)?.revoked)return true;
   if(this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='learning_chess_public_participants'").get()&&this.db.prepare('SELECT revoked FROM learning_chess_public_participants WHERE user_id=?').get(id)?.revoked)return true;
  }return false;
 }
 archiveClass(user,m){
  if(!this.teacher(user)||m.status!=='active'||!this.permanentlyUnavailable(m))return null;
  for(const activityId of [m.activity_id,m.black_activity_id].filter(Boolean)){
   const activity=this.db.prepare('SELECT class_id FROM learning_activities WHERE id=?').get(activityId);
   try{if(activity){this.learning.membership(user,activity.class_id,true);return activity.class_id;}}catch{}
  }return null;
 }
 archiveUnavailable(user,classId,matchId,input){
  if(!this.teacher(user))error(403,'Teacher access required.');this.learning.membership(user,classId,true);
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==1||!Number.isSafeInteger(input.revision)||input.revision<0)error(400,'Only the current match revision is accepted.');
  this.learning.adaptive?.writable();
  return this.store.tx(()=>{
   const m=this.row(matchId);if(!m)error(404,'Game not found.');
   const allowed=this.db.prepare('SELECT 1 FROM learning_activities WHERE class_id=? AND id IN (?,?)').get(classId,m.activity_id,m.black_activity_id);
   if(!allowed)error(404,'Game not found in this class.');
   if(m.status!=='active'||m.revision!==input.revision||!this.permanentlyUnavailable(m))error(409,'Only an active game with a permanently revoked participant can be archived. Refresh first.');
   const changed=this.db.prepare("UPDATE learning_chess_matches SET status='finished',result=NULL,reason='unavailable archived',turn_started_at=NULL,draw_offer=NULL,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND status='active'").run(new Date().toISOString(),m.id,m.revision);
   if(!changed.changes)error(409,'The game changed.');
   this.learning.event(user,m.activity_id,'chess.unavailable.archive',m.id,{revision:m.revision,source:'teacher',noResult:true});
   this.learning.adaptive?.recordCompleted(m.id);return this.render(this.row(m.id),user);
  });
 }
 render(m,viewer){
  const moves=JSON.parse(m.moves_json),position=this.position(m),state=position.state,names=this.names(m,viewer);
  const cleanupClassId=this.cleanupClass(viewer,m),archiveClassId=this.archiveClass(viewer,m),transformClassId=this.editedPositions.authorizedClass(viewer,m),closeClassId=this.editedPositions.authorizedClass(viewer,m,true);
  let adaptive;
  if(m.mode==='computer'&&m.white_id===viewer.id&&['adaptive','adaptive-coach','adaptive-practice'].includes(m.difficulty)){
   try{adaptive=this.learning.adaptive?.lastDecision(viewer,m.activity_id,m.id,{teacher:this.teacher(viewer)})||null;}
   catch(e){if(![401,403,404].includes(e.status))throw e;}
  }
  return {id:m.id,status:m.status,mode:m.mode||'multiplayer',result:m.result,reason:m.reason,
   timeControl:m.time_control||'none',clocks:this.clock(m),drawOffer:m.draw_offer===viewer.id?'you':m.draw_offer?'opponent':null,drawClaims:m.status==='active'?position.claims:{repetition:false,fiftyMove:false},
   legalMoves:m.status==='active'?legal(state).map(uci):[],inCheck:checked(state),difficulty:m.difficulty||'beginner',personality:m.personality||'dynamic',
   ...(adaptive!==undefined?{adaptive}:{}),
   positionVersion:this.positionEdits(m).at(-1)?.revision||0,...this.takeover.project(m,viewer),fen:fen(state),turn:state.t===1?'white':'black',moves,sanMoves:position.sanMoves.slice(),revision:m.revision,
   createdAt:m.created_at,updatedAt:m.updated_at,white:names.white,black:names.black,
   humanColor:m.mode==='computer'?(m.human_color||'white'):null,myColor:m.white_id===viewer.id?(m.mode==='computer'?(m.human_color||'white'):'white'):m.black_id===viewer.id?'black':null,
   canJoin:m.status==='waiting'&&m.white_id!==viewer.id&&this.queueFresh(m)&&this.seatAvailable(m,'white'),
   // Activity identifiers stay private to the teacher operator API.
   ...(this.teacher(viewer)?{activityId:m.activity_id,seatClassId:this.seatClass(viewer,m),queueFresh:m.status==='waiting'?this.queueFresh(m):null,canCancelQueue:!!cleanupClassId,cleanupClassId,canArchiveUnavailable:!!archiveClassId,archiveClassId,canTransform:!!transformClassId,transformClassId,canClose:!!closeClassId,closeClassId}:{}),
  };
 }
 get(user,activityId,matchId,{teacher=false}={}){
  this.authorize(user,activityId,false,{teacher});
  const m=this.row(matchId);
  if(!m||!teacher&&(!this.isSeat(m,user)||!this.seatInActivity(m,user,activityId)))error(404,'Chess match not found.');
  return this.render(m,user);
 }
 list(user,activityId,{teacher=false}={}){
  this.authorize(user,activityId,false,{teacher});
  const mine=this.db.prepare("SELECT * FROM learning_chess_matches WHERE (white_id=? AND activity_id=?) OR (black_id=? AND COALESCE(black_activity_id,activity_id)=?) ORDER BY CASE WHEN status='finished' THEN 1 ELSE 0 END,updated_at DESC,id DESC LIMIT 100").all(user.id,activityId,user.id,activityId);
  // The instance admits at most 250 open games. Inspect that whole bounded
  // candidate set before freshness/access filtering, including heartbeat revivals.
  const waiting=this.db.prepare("SELECT * FROM learning_chess_matches WHERE status='waiting' AND white_id<>? ORDER BY updated_at DESC,id DESC LIMIT 250").all(user.id).filter(m=>this.seatAvailable(m,'white')&&this.queueFresh(m));
  return [...new Map([...mine,...waiting].map(m=>[m.id,m])).values()].map(m=>this.render(m,user));
 }
 teacherList(user){
  if(!this.teacher(user))error(403,'Teacher access required.');
  // All 250 admitted open games remain visible ahead of up to 100 recent results.
  const rows=[...this.db.prepare("SELECT * FROM learning_chess_matches WHERE status IN ('waiting','active') ORDER BY updated_at DESC,id DESC LIMIT 250").all(),...this.db.prepare("SELECT * FROM learning_chess_matches WHERE status='finished' ORDER BY updated_at DESC,id DESC LIMIT 100").all()];
  return rows.map(m=>this.render(m,user));
 }
 teacherTotals(user){
  if(!this.teacher(user))error(403,'Teacher access required.');
  const totals={waiting:0,active:0,finished:0,mineWaiting:0,mineActive:0,mineFinished:0};
  for(const row of this.db.prepare('SELECT status,COUNT(*) n FROM learning_chess_matches GROUP BY status').all())totals[row.status]=row.n;
  const names={waiting:'mineWaiting',active:'mineActive',finished:'mineFinished'};
  for(const row of this.db.prepare('SELECT status,COUNT(*) n FROM learning_chess_matches WHERE white_id=? OR black_id=? GROUP BY status').all(user.id,user.id))totals[names[row.status]]=row.n;
  return totals;
 }
 cancelQueue(user,classId,matchId,input){
  if(!this.teacher(user))error(403,'Teacher access required.');this.learning.membership(user,classId,true);
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==1||!Object.hasOwn(input,'revision')||!Number.isSafeInteger(input.revision)||input.revision<0)error(400,'Only the current queue revision is accepted.');
  return this.store.tx(()=>{
   const m=this.row(matchId);if(!m)error(404,'Waiting request was not found.');
   const a=this.learning.activity(user,m.activity_id,true);if(a.class_id!==classId)error(404,'Waiting request was not found in this class.');
   if(m.status!=='waiting'||m.black_id||m.revision!==input.revision)error(409,'The queue changed. Refresh before removing it.');
   const change=this.db.prepare("UPDATE learning_chess_matches SET status='finished',result='draw',reason='queue cancelled',turn_started_at=NULL,draw_offer=NULL,revision=revision+1,updated_at=? WHERE id=? AND status='waiting' AND black_id IS NULL AND revision=?").run(new Date().toISOString(),m.id,input.revision);
   if(!change.changes)error(409,'The queue changed. Refresh before removing it.');
   this.learning.event(user,m.activity_id,'chess.queue.cancel',m.id,{revision:input.revision,source:'teacher'});
   return this.render(this.row(m.id),user);
  });
 }
 progress(user,activityId){
  const rows=this.db.prepare('SELECT * FROM learning_chess_matches WHERE (white_id=? AND activity_id=?) OR (black_id=? AND COALESCE(black_activity_id,activity_id)=?)').all(user.id,activityId,user.id,activityId);
  return Math.min(5,rows.reduce((total,m)=>{const n=JSON.parse(m.moves_json).length,inherited=this.db.prepare('SELECT inherited_plies FROM learning_chess_continuations WHERE match_id=?').get(m.id)?.inherited_plies||0,count=plies=>m.mode==='solo'?plies:m.mode==='computer'&&m.human_color==='black'?Math.floor(plies/2):m.white_id===user.id?Math.ceil(plies/2):Math.floor(plies/2);return total+count(n)-count(inherited);},0));
 }
 leaderboard(viewer,activityId=null,{teacher=false,...filters}={}){
  if(teacher){
   if(!this.teacher(viewer))error(403,'Teacher access required.');
  }else this.authorize(viewer,activityId,false);
  return this.standings(viewer,{teacher,...filters});
 }
 standings(viewer,{teacher=false,from='',to='',offset=0,limit=100}={}){
  const number=value=>typeof value==='string'&&/^(0|[1-9][0-9]{0,5})$/.test(value)?Number(value):value;
  offset=number(offset);limit=number(limit);
  const date=value=>typeof value==='string'&&(!value||/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value);
  if(!date(from)||!date(to)||from&&to&&from>to||!Number.isSafeInteger(offset)||offset<0||offset>100000||!Number.isSafeInteger(limit)||limit<1||limit>100)error(400,'Use valid date filters and a bounded leaderboard page.');
  const revision=this.db.prepare('SELECT revision FROM learning_chess_standings_version WHERE id=1').get().revision,key=from+'|'+to;
  let cached=this.standingsCache.get(key);
  if(!cached||cached.revision!==revision){
   let dateWhere='';const dateArgs=[];
   if(from){dateWhere+=' AND updated_at>=?';dateArgs.push(from+'T00:00:00.000Z');}
   if(to){dateWhere+=' AND updated_at<?';dateArgs.push(new Date(Date.parse(to)+86400000).toISOString());}
  const emptyPractice=()=>({started:0,active:0,games:0,wins:0,losses:0,draws:0,stopped:0,winRate:0});
  const players=new Map(),ensure=(id,activity)=>{
   if(!players.has(id))players.set(id,{id,sourceActivityId:activity,games:0,wins:0,losses:0,draws:0,mateWins:0,forfeitWins:0,timeoutWins:0,mateLosses:0,forfeitLosses:0,timeoutLosses:0,movesTotal:0,winMovesTotal:0,mateMovesTotal:0,fastestMate:null,currentWinStreak:0,bestWinStreak:0});
   const p=players.get(id);if(activity)p.sourceActivityId=activity;return p;
  };
  const games=this.db.prepare("SELECT id,activity_id,black_activity_id,white_id,black_id,result,reason,json_array_length(moves_json) plies FROM learning_chess_matches WHERE status='finished' AND mode='multiplayer' AND black_id IS NOT NULL AND result IN ('white','black','draw') AND reason NOT IN ('queue cancelled','queue expired','inactive game','move limit') "+dateWhere+" ORDER BY updated_at,id").all(...dateArgs);
  for(const game of games)for(const seat of ['white','black']){
   const p=ensure(game[seat+'_id'],seat==='white'?game.activity_id:game.black_activity_id||game.activity_id),moves=seat==='white'?Math.ceil(game.plies/2):Math.floor(game.plies/2);
   p.games++;p.movesTotal+=moves;
   const category=game.reason==='checkmate'?'mate':game.reason==='resignation'||game.reason==='forfeit'?'forfeit':game.reason==='timeout'?'timeout':null;
   if(game.result===seat){p.wins++;p.winMovesTotal+=moves;p.currentWinStreak++;p.bestWinStreak=Math.max(p.bestWinStreak,p.currentWinStreak);if(category)p[category+'Wins']++;if(category==='mate'){p.mateMovesTotal+=moves;p.fastestMate=p.fastestMate===null?moves:Math.min(p.fastestMate,moves);}}
   else{p.currentWinStreak=0;if(game.result==='draw')p.draws++;else{p.losses++;if(category)p[category+'Losses']++;}}
  }
  for(const row of this.db.prepare("SELECT white_id,activity_id,mode,status,result,reason,human_color FROM learning_chess_matches WHERE mode IN ('computer','solo') AND json_array_length(moves_json)>0"+dateWhere).all(...dateArgs)){
   const p=ensure(row.white_id,row.activity_id);p.practice=(p.practice||0)+1;p[row.mode]=(p[row.mode]||0)+1;const stats=p[row.mode+'Stats']||emptyPractice();stats.started++;
   if(row.status==='active')stats.active++;else if(['practice ended','inactive game','unavailable archived'].includes(row.reason))stats.stopped++;else if(row.status==='finished'){stats.games++;stats[row.result==='draw'?'draws':row.result===(row.mode==='computer'?(row.human_color||'white'):'white')?'wins':'losses']++;}
   stats.winRate=stats.games?Math.round(100*stats.wins/stats.games):0;p[row.mode+'Stats']=stats;
  }
   const average=(total,count)=>count?Math.round(total/count*10)/10:null;
   const rows=[...players.values()].map(p=>{
    const playerKey='Player-'+crypto.createHash('sha256').update(p.id).digest('hex').slice(0,8).toUpperCase();
    const {movesTotal,winMovesTotal,mateMovesTotal,...stats}=p;
    return {...stats,playerKey,winRate:p.games?Math.round(100*p.wins/p.games):0,avgGameMoves:average(movesTotal,p.games),avgMovesPerWin:average(winMovesTotal,p.wins),avgMovesToMate:average(mateMovesTotal,p.mateWins),practice:p.practice||0,computer:p.computer||0,solo:p.solo||0,computerStats:p.computerStats||emptyPractice(),soloStats:p.soloStats||emptyPractice()};
   }).sort((a,b)=>b.mateWins-a.mateWins||b.wins-a.wins||b.games-a.games||b.winRate-a.winRate||a.playerKey.localeCompare(b.playerKey));
   cached={revision,rows,rankedPlayers:rows.filter(p=>p.games>0).length};
   if(this.standingsCache.size>=8&&!this.standingsCache.has(key))this.standingsCache.delete(this.standingsCache.keys().next().value);
   this.standingsCache.set(key,cached);
  }
  const project=(p,index)=>{
   let label=this.publicName(p.id,p.sourceActivityId,'white');
   if(teacher){try{const a=this.db.prepare('SELECT class_id FROM learning_activities WHERE id=?').get(p.sourceActivityId);if(a){this.learning.membership(viewer,a.class_id,true);label=this.alias(p.id,p.sourceActivityId);}}catch{}}
   const {id,sourceActivityId,...stats}=p;return {rank:index+1,...stats,computerStats:{...stats.computerStats},soloStats:{...stats.soloStats},label,me:id===viewer.id};
  };
  const ownIndex=viewer.id?cached.rows.findIndex(p=>p.id===viewer.id):-1;
  return {players:cached.rows.slice(offset,offset+limit).map((p,i)=>project(p,offset+i)),ownRank:ownIndex<0?null:project(cached.rows[ownIndex],ownIndex),totalPlayers:cached.rows.length,rankedPlayers:cached.rankedPlayers,pagination:{offset,limit,nextOffset:offset+limit<cached.rows.length?offset+limit:null},filters:{from,to},rules:'Checkmate wins rank first. Total wins include separately labeled forfeits and time-outs. Move averages count each player’s own moves. Practice results are separate.',identity:'LMS-reported player accounts are not verified unique people.'};
 }
 displayLeaderboard(){
  const board=this.standings({id:null}),value={players:board.players.filter(p=>p.games>0).map(({rank,playerKey,label,games,wins,losses,draws,winRate,mateWins,forfeitWins,timeoutWins,mateLosses,forfeitLosses,timeoutLosses,avgGameMoves,avgMovesPerWin,avgMovesToMate,fastestMate,currentWinStreak,bestWinStreak})=>({rank,playerKey,label,games,wins,losses,draws,winRate,mateWins,forfeitWins,timeoutWins,mateLosses,forfeitLosses,timeoutLosses,avgGameMoves,avgMovesPerWin,avgMovesToMate,fastestMate,currentWinStreak,bestWinStreak})),totalPlayers:board.rankedPlayers,updatedAt:new Date().toISOString()};
  return value;
 }
 heartbeat(user,activityId,{teacher=false}={}){
  this.authorize(user,activityId,false,{teacher});
  this.db.prepare('INSERT INTO learning_chess_presence(activity_id,user_id,last_seen) VALUES(?,?,?) ON CONFLICT(activity_id,user_id) DO UPDATE SET last_seen=excluded.last_seen').run(activityId,user.id,Date.now());
  return {connected:true};
 }
 connected(user){
  if(!this.teacher(user))error(403,'Teacher access required.');
  const rows=this.db.prepare('SELECT p.activity_id,p.user_id,p.last_seen,a.class_id FROM learning_chess_presence p JOIN learning_activities a ON a.id=p.activity_id WHERE p.last_seen>=? ORDER BY p.last_seen DESC LIMIT 200').all(Date.now()-35000);
  return rows.map(r=>{
   let name=this.publicName(r.user_id,r.activity_id,'white')+' (other class)';
   if(r.user_id===user.id)name='You';
   else try{this.learning.membership(user,r.class_id,true);name=this.alias(r.user_id,r.activity_id);}catch{}
   return {name,lastSeen:r.last_seen};
  });
 }
 create(user,activityId,{teacher=false,mode='multiplayer',difficulty, timeControl='none',requestId=null,skipQueue=false,humanColor='white',personality='dynamic',[BLACK_OPENING]:opening=null}={}){
  if(difficulty===undefined)difficulty=mode==='computer'?'adaptive':'beginner';
  if(!['white','black'].includes(humanColor)||humanColor==='black'&&mode!=='computer')error(400,'Choose a valid computer practice color.');
  if(typeof personality!=='string'||!Object.hasOwn(require('./learning-chess-adaptive-decision').PERSONALITIES,personality)||personality!=='dynamic'&&(mode!=='computer'||!['adaptive','adaptive-coach','adaptive-practice'].includes(difficulty)))error(400,'Choose an adaptive computer personality, or Dynamic for fixed levels.');
  this.authorize(user,activityId,true,{teacher});
  if(!require('./learning-chess-ai').LEVELS.includes(difficulty))error(400,'Choose an available computer level.');
  if(!['multiplayer','computer','solo'].includes(mode))error(400,'Choose multiplayer, computer, or solo practice.');
  if(!Object.hasOwn(TIME_CONTROLS,timeControl)||mode==='solo'&&timeControl!=='none')error(400,'Choose an available time control. Solo practice is untimed.');
  if(requestId!==null&&(typeof requestId!=='string'||!/^[-a-f0-9]{36}$/.test(requestId)))error(400,'A valid game request ID is required.');
  if(mode==='computer'&&humanColor==='black'&&!opening)return this.createComputerBlack(user,activityId,{teacher,mode,difficulty,timeControl,requestId,humanColor,personality});
  return this.store.tx(()=>{
   this.expireClocks();const fingerprint=JSON.stringify([activityId,mode,difficulty,timeControl,...(humanColor==='black'?['black']:[]),...(personality!=='dynamic'?['personality',personality]:[])]);
   if(requestId){const old=this.db.prepare('SELECT * FROM learning_chess_requests WHERE user_id=? AND request_id=?').get(user.id,requestId);if(old){if(old.fingerprint!==fingerprint)error(409,'This game request was already used with different settings.');return this.render(this.row(old.match_id),user);}}
   else{const old=this.db.prepare("SELECT * FROM learning_chess_matches WHERE mode=? AND time_control=? AND human_color=? AND personality=? AND status IN ('waiting','active') AND ((white_id=? AND activity_id=?) OR (black_id=? AND COALESCE(black_activity_id,activity_id)=?)) LIMIT 1").get(mode,timeControl,humanColor,personality,user.id,activityId,user.id,activityId);if(old)return this.render(old,user);}
   this.capacity(user);
   const remember=m=>{if(requestId)this.db.prepare('INSERT INTO learning_chess_requests(user_id,request_id,match_id,fingerprint) VALUES(?,?,?,?)').run(user.id,requestId,m.id,fingerprint);return this.render(m,user);};
   // Server-only class-event pairing skips the universal queue. Public routes
   // never forward this option; the event service joins both consenting seats
   // atomically before the waiting row can become externally visible.
   if(mode==='multiplayer'&&!skipQueue){
    const available=this.db.prepare("SELECT * FROM learning_chess_matches WHERE mode='multiplayer' AND time_control=? AND status='waiting' AND white_id<>? ORDER BY created_at,id").all(timeControl,user.id).find(m=>this.seatAvailable(m,'white')&&this.queueFresh(m));
    if(available){const stamp=new Date().toISOString();const change=this.db.prepare("UPDATE learning_chess_matches SET black_id=?,black_activity_id=?,status='active',turn_started_at=?,revision=revision+1,updated_at=? WHERE id=? AND status='waiting' AND black_id IS NULL").run(user.id,activityId,timeControl==='none'?null:Date.now(),stamp,available.id);if(!change.changes)error(409,'Match queue changed. Try again.');this.learning.event(user,activityId,'chess.join',available.id,{matchedFromQueue:true});return remember(this.row(available.id));}
   }
   if(this.db.prepare("SELECT COUNT(*) n FROM learning_chess_matches WHERE status IN ('waiting','active')").get().n>=250)error(429,'Chess service is at capacity.');
   const id=crypto.randomUUID(),stamp=new Date().toISOString(),status=mode==='multiplayer'?'waiting':'active',base=TIME_CONTROLS[timeControl][0];
   this.db.prepare('INSERT INTO learning_chess_matches(id,activity_id,white_id,black_id,status,moves_json,created_at,updated_at,mode,difficulty,time_control,white_ms,black_ms,turn_started_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,activityId,user.id,mode==='solo'?user.id:null,status,'[]',stamp,stamp,mode,difficulty,timeControl,base||null,base||null,status==='active'&&base?Date.now():null);
   if(humanColor==='black')this.db.prepare('UPDATE learning_chess_matches SET human_color=? WHERE id=?').run('black',id);
   if(personality!=='dynamic')this.db.prepare('UPDATE learning_chess_matches SET personality=? WHERE id=?').run(personality,id);
   this.learning.adaptive?.trackMatch(id);
   if(opening){play(START,[],opening.move);this.db.prepare('UPDATE learning_chess_matches SET moves_json=? WHERE id=?').run(JSON.stringify([opening.move]),id);if(opening.adaptive&&difficulty==='adaptive-practice')this.db.prepare('UPDATE learning_chess_adaptive_provenance SET start_decision_json=? WHERE match_id=?').run(JSON.stringify(opening.adaptive),id);if(opening.applied)this.learning.adaptive.saveDecision(id,opening.applied);}
   this.learning.event(user,activityId,'chess.create',id,{mode,difficulty,timeControl});return remember(this.row(id));
  });
 }
 async createComputerBlack(user,activityId,options){
  const {teacher,difficulty,timeControl,requestId,personality='dynamic'}=options;
  const fingerprint=JSON.stringify([activityId,'computer',difficulty,timeControl,'black',...(personality!=='dynamic'?['personality',personality]:[])]);
  const key=user.id+':'+(requestId||fingerprint),pending=this.pendingOpenings.get(key);
  if(pending){if(pending.fingerprint!==fingerprint)error(409,'This game request was already used with different settings.');return pending.promise;}
  const existing=()=>{
   if(requestId){const request=this.db.prepare('SELECT * FROM learning_chess_requests WHERE user_id=? AND request_id=?').get(user.id,requestId);if(request){if(request.fingerprint!==fingerprint)error(409,'This game request was already used with different settings.');return this.row(request.match_id);}}
   else return this.db.prepare("SELECT * FROM learning_chess_matches WHERE white_id=? AND activity_id=? AND mode='computer' AND human_color='black' AND time_control=? AND personality=? AND status='active' LIMIT 1").get(user.id,activityId,timeControl,personality);
  };
  const prior=existing();if(prior)return this.render(prior,user);this.capacity(user);
  if(this.db.prepare("SELECT COUNT(*) n FROM learning_chess_matches WHERE status IN ('waiting','active')").get().n>=250)error(429,'Chess service is at capacity.');
  const promise=(async()=>{
   this.learning.adaptive.writable();const fresh=this.learning.adaptive.authorize(user,activityId,{teacher});this.authorize(fresh,activityId,true,{teacher});
   let adaptive,applied;if(['adaptive','adaptive-coach','adaptive-practice'].includes(difficulty)){const own=this.learning.adaptive.own(fresh.id,activityId);adaptive={band:own.band,style:require('./learning-chess-adaptive-decision').PERSONALITIES[personality]||(own.eligibleGames>=3?own.style:this.learning.adaptive.aggregateStyle()),humanColor:'black',confidence:own.confidence};applied=require('./learning-chess-adaptive-decision').resolveAdaptive(START,adaptive,difficulty);}
   this.computer??=new(require('./learning-chess-ai').ChessComputer)();const move=await this.computer.choose(START,difficulty,{moves:[],adaptive,actorId:fresh.id+':'+activityId});play(START,[],move);
   this.learning.adaptive.writable();const current=this.learning.adaptive.authorize(user,activityId,{teacher});this.authorize(current,activityId,true,{teacher});
   return this.create(current,activityId,{...options,[BLACK_OPENING]:{move,adaptive,applied}});
  })();this.pendingOpenings.set(key,{fingerprint,promise});
  try{return await promise;}finally{this.pendingOpenings.delete(key);}
 }
 leave(user,activityId,matchId,revision,{teacher=false}={}){
  this.authorize(user,activityId,true,{teacher});this.expireClocks();
  if(!Number.isSafeInteger(revision)||revision<0)error(400,'Current match revision required.');
  return this.store.tx(()=>{
   const m=this.row(matchId);
   if(!m||m.status==='finished'||!this.isSeat(m,user))error(409,'Match is no longer active.');
   if(m.revision!==revision)error(409,'Match state changed. Refresh before leaving.');
   const permitted=m.white_id===user.id&&m.activity_id===activityId||
    m.black_id===user.id&&(m.black_activity_id||m.activity_id)===activityId;
   if(!permitted)error(403,'Match belongs to another assignment.');
   const cancel=m.status==='waiting',winner=m.white_id===user.id?'black':'white',result=cancel||m.mode!=='multiplayer'||!canMate(this.state(m),winner==='white'?1:-1)?'draw':winner;
   const reason=cancel?'queue cancelled':m.mode==='multiplayer'?'resignation':'practice ended';
   this.db.prepare("UPDATE learning_chess_matches SET status='finished',result=?,reason=?,turn_started_at=NULL,draw_offer=NULL,revision=revision+1,updated_at=? WHERE id=? AND revision=?")
    .run(result,reason,new Date().toISOString(),matchId,revision);
   this.learning.event(user,activityId,'chess.leave',matchId,{reason});
   this.learning.adaptive?.recordCompleted(matchId);
   return this.render(this.row(matchId),user);
  });
 }
 join(user,activityId,matchId,{teacher=false}={}){
  this.authorize(user,activityId,true,{teacher});
  return this.store.tx(()=>{
   const row=this.row(matchId);
   if(!row||row.status!=='waiting'||row.mode!=='multiplayer'||row.white_id===user.id||!this.queueFresh(row)||!this.seatAvailable(row,'white'))error(409,'Match unavailable.');
   this.capacity(user);
   const stamp=new Date().toISOString();
   const change=this.db.prepare("UPDATE learning_chess_matches SET black_id=?,black_activity_id=?,status='active',turn_started_at=?,revision=revision+1,updated_at=? WHERE id=? AND status='waiting' AND black_id IS NULL").run(user.id,activityId,row.time_control==='none'?null:Date.now(),stamp,matchId);
   if(!change.changes)error(409,'Another player joined first.');
   this.learning.event(user,activityId,'chess.join',matchId,{otherActivity:row.activity_id});
   return this.render(this.row(matchId),user);
  });
 }
 hint(user,activityId,matchId,input,{teacher=false}={}){
  this.authorize(user,activityId,true,{teacher});
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==1||!Object.hasOwn(input,'revision')||!Number.isSafeInteger(input.revision)||input.revision<0)error(400,'Only the current match revision is accepted.');
  const m=this.row(matchId);
  if(!m||!this.seatInActivity(m,user,activityId))error(404,'Your practice match was not found.');
  if(m.mode!=='solo'&&m.mode!=='computer')error(403,'Position explanations are available only in your own practice games.');
  if(m.status!=='active'||m.revision!==input.revision)error(409,'Practice position changed. Refresh first.');
  if(!this.seatAvailable(m,'white'))error(409,'Your practice assignment is unavailable.');
  const state=this.state(m);
  if(m.mode==='computer'&&(state.t!==(m.human_color==='black'?-1:1)||this.pendingSearch.has(m.id+':'+m.revision)))error(409,'Wait for your computer opponent to finish.');
  // No game or grade mutation; record only private assistance provenance.
  const now=performance.now();for(const [id,bucket]of this.hintRates)if(now-bucket.at>=60000)this.hintRates.delete(id);
  let bucket=this.hintRates.get(user.id);
  if(!bucket){if(this.hintRates.size>=512)error(429,'Practice explanations are busy. Try again shortly.');bucket={at:now,count:0};this.hintRates.set(user.id,bucket);}
  if(bucket.count>=12)error(429,'Take a moment to explore the examples before requesting more.');bucket.count++;
  // Lazy load avoids the coach's intentional dependency on these chess rules.
  const hint=require('./learning-chess-coach').explainPosition(fen(state));
  this.learning.adaptive?.markAssisted(m.id);
  return {matchId:m.id,revision:m.revision,hint};
 }
 draw(user,activityId,matchId,input,{teacher=false}={}){
  this.authorize(user,activityId,true,{teacher});this.expireClocks();
  if(!Number.isSafeInteger(input?.revision)||input.revision<0)error(400,'Current match revision required.');
  return this.store.tx(()=>{
   const m=this.row(matchId);if(!m||m.status!=='active'||!this.seatInActivity(m,user,activityId))error(404,'Your active chess match was not found.');if(m.revision!==input.revision)error(409,'The board changed. Refresh first.');
   if(!this.seatAvailable(m,'white')||m.mode==='multiplayer'&&!this.seatAvailable(m,'black'))error(409,'A player assignment is paused, closed, or unavailable.');
   const position=this.position(m),state=position.state;let reason=null,offer=m.draw_offer;
   if(input.action==='claim'){
    if(m.mode==='computer'?state.t!==(m.human_color==='black'?-1:1):m.mode!=='solo'&&(state.t===1?m.white_id:m.black_id)!==user.id)error(403,'Only the player to move may claim a draw.');
    let claims=position.claims;if(input.move!==undefined){const next=legal(state).find(x=>uci(x)===input.move);if(!next)error(409,'The intended move is not legal.');claims=claimable([...this.editedPositions.activeHistory(m),apply(state,next)]);}
    if(input.kind==='repetition'&&claims.repetition)reason='threefold repetition';else if(input.kind==='fifty-move'&&claims.fiftyMove)reason='fifty-move rule';else error(409,'This position does not support that draw claim.');
   }else{
    if(m.mode!=='multiplayer'||position.plies<2)error(409,'Draw agreements require both players to have moved.');
    if(input.action==='offer')offer=user.id;
    else if(input.action==='accept'&&offer&&offer!==user.id)reason='agreement';
    else if(input.action==='decline'&&offer&&offer!==user.id)offer=null;
    else error(409,'There is no opponent draw offer to answer.');
   }
   this.db.prepare("UPDATE learning_chess_matches SET status=?,result=?,reason=?,draw_offer=?,turn_started_at=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?").run(reason?'finished':'active',reason?'draw':null,reason,reason?null:offer,reason?null:m.turn_started_at,new Date().toISOString(),m.id,m.revision);
   this.learning.event(user,activityId,'chess.draw',matchId,{action:input.action,reason});if(reason)this.learning.adaptive?.recordCompleted(matchId);return this.render(this.row(matchId),user);
  });
 }
 move(user,activityId,matchId,requested,revision,{teacher=false}={}){
  this.expireClocks();const receivedAt=Date.now();
  if(!Number.isSafeInteger(revision)||revision<0)error(400,'Current match revision required.');
  const prepare=()=>{
   this.authorize(user,activityId,true,{teacher});
   const m=this.row(matchId);
   if(!m||m.status!=='active'||!this.isSeat(m,user))error(404,'Active chess match not found.');
   // A participant can only act through their original scoped assignment bearer.
   const permitted=(m.white_id===user.id&&m.activity_id===activityId)||
    (m.black_id===user.id&&(m.black_activity_id||m.activity_id)===activityId);
   if(!permitted)error(403,'This match belongs to a different assignment session.');
   if(m.revision!==revision)error(409,'The board changed. Refresh before moving.');
   if(!this.seatAvailable(m,'white')||m.mode==='multiplayer'&&!this.seatAvailable(m,'black'))error(409,'A player assignment is paused, closed, or unavailable.');
   const prior=JSON.parse(m.moves_json);
   if(prior.length>=20000)error(409,'Maximum match length reached.');
   const whiteTurn=prior.length%2===0;
   if(m.mode==='multiplayer'&&(whiteTurn?m.white_id:m.black_id)!==user.id)error(403,'It is not your turn.');
   if(m.mode==='computer'&&whiteTurn!==(m.human_color!=='black'))error(409,'Computer turn is already in progress.');
   const initial=this.playFrom(m,requested),moves=[...prior,requested];let state=initial;
   return {m,moves,state};
  };
  const initial=prepare();let appliedDecision;
  const commit=computerMove=>this.store.tx(()=>{
   // Search owns no SQLite transaction. Recheck access and revision after it.
   const prepared=prepare(),{m,moves}=prepared;let {state}=prepared;const clock=this.clock(m,receivedAt);
   if(clock){const moving=JSON.parse(m.moves_json).length%2?'black':'white';if(clock[moving]<=0)error(409,'Your clock has expired.');clock[moving]+=clock.increment;}
   if(m.mode==='computer'&&state.outcome.status==='active'){
    const computerSide=m.human_color==='black'?'white':'black',humanSide=m.human_color||'white';
    if(clock&&clock[computerSide]<=Date.now()-receivedAt){clock[computerSide]=0;state.outcome={status:'finished',result:canMate(parse(state.fen),humanSide==='white'?1:-1)?humanSide:'draw',reason:'timeout'};}
    else{state=this.playFrom(m,computerMove,[requested]);moves.push(computerMove);if(clock)clock[computerSide]=clock[computerSide]-(Date.now()-receivedAt)+clock.increment;}
   }
   const offer=state.outcome.status==='active'&&m.draw_offer===user.id?m.draw_offer:null;
   const changed=this.db.prepare('UPDATE learning_chess_matches SET moves_json=?,status=?,result=?,reason=?,white_ms=?,black_ms=?,turn_started_at=?,draw_offer=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?')
    .run(JSON.stringify(moves),state.outcome.status,state.outcome.result,state.outcome.reason,clock?.white??m.white_ms,clock?.black??m.black_ms,clock&&state.outcome.status==='active'?Date.now():null,offer,new Date().toISOString(),matchId,revision);
   if(!changed.changes)error(409,'The board changed.');
   this.learning.event(user,activityId,'chess.move',matchId,{ply:moves.length,ended:state.outcome.status==='finished'});
   if(appliedDecision)this.learning.adaptive.saveDecision(matchId,appliedDecision);
   if(state.outcome.status==='finished')this.learning.adaptive?.recordCompleted(matchId);
   return this.render(this.row(matchId),user);
  });
  if(initial.m.mode==='computer'&&initial.state.outcome.status==='active'){
   this.computer??=new(require('./learning-chess-ai').ChessComputer)();
   const adaptive=['adaptive','adaptive-coach','adaptive-practice'].includes(initial.m.difficulty)?this.learning.adaptive.decision(user,activityId,initial.m,initial.moves,{teacher}):undefined;
   if(adaptive)appliedDecision=require('./learning-chess-adaptive-decision').resolveAdaptive(initial.state.fen,adaptive,initial.m.difficulty);
   const key=matchId+':'+revision;if(this.pendingSearch.has(key))error(409,'This computer move is already being processed.');this.pendingSearch.set(key,receivedAt);
   return this.computer.choose(initial.state.fen,initial.m.difficulty||'beginner',{...this.engineHistory(initial.m,initial.moves),adaptive,actorId:user.id+':'+activityId}).then(commit).finally(()=>this.pendingSearch.delete(key));
  }
  return commit(null);
 }
}

function playHistory(moves){
 let s=parse();for(const move of moves){const m=legal(s).find(x=>uci(x)===move);if(!m)error(409,'Chess history invalid.');s=apply(s,m);}return s;
}
module.exports={ChessMatches,START,parse,fen,legal,apply,uci,play,outcome,checked,attacked,claimable,historyOf,canMate,lockedPawns,TIME_CONTROLS,error};
