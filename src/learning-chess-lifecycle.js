'use strict';
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
const UUID=/^[a-f0-9-]{36}$/;
class ChessLifecycle{
 constructor(learning,{chess=learning.chess,available=()=>true}={}){
  this.learning=learning;this.chess=chess;this.store=learning.store;this.db=learning.db;this.available=available;
  this.db.exec(`CREATE TABLE IF NOT EXISTS learning_chess_idle_policies(class_id TEXT PRIMARY KEY REFERENCES learning_classes(id) ON DELETE CASCADE,owner_id TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 0,idle_minutes INTEGER NOT NULL DEFAULT 60,include_existing INTEGER NOT NULL DEFAULT 0,enabled_at TEXT NOT NULL,updated_at TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0);`);
  const columns=new Set(this.db.prepare('PRAGMA table_info(learning_chess_idle_policies)').all().map(x=>x.name));
  if(!columns.has('takeover_enabled'))this.db.exec('ALTER TABLE learning_chess_idle_policies ADD COLUMN takeover_enabled INTEGER NOT NULL DEFAULT 0');
  if(!columns.has('takeover_idle_minutes'))this.db.exec('ALTER TABLE learning_chess_idle_policies ADD COLUMN takeover_idle_minutes INTEGER NOT NULL DEFAULT 20');
 }
 teacher(user,classId){const fresh=user?.id&&this.db.prepare('SELECT id,username,display_name displayName,role,profile_id profileId,enabled FROM users WHERE id=? AND enabled=1').get(user.id);if(!fresh||!this.chess.teacher(fresh))fail(403,'Teacher access required.');this.learning.membership(fresh,classId,true);return fresh;}
 writable(){if(!this.available())fail(423,'Game management is temporarily unavailable while saving or shutting down.');}
 project(row){return {revision:row?.revision??0,enabled:!!row?.enabled,idleMinutes:row?.idle_minutes??60,includeExisting:!!row?.include_existing,takeoverEnabled:!!row?.takeover_enabled,takeoverIdleMinutes:row?.takeover_idle_minutes??20,enabledAt:row?.enabled_at??null,notice:'Automatic closure is optional. Every participating class must opt in, every participant must be absent, and each class inactivity threshold must pass. Existing games are excluded unless explicitly included. A queued game with no opponent never earns a draw. Computer continuation is a separate opt-in policy; the original multiplayer game is preserved.'};}
 get(user,classId){this.teacher(user,classId);return this.project(this.db.prepare('SELECT * FROM learning_chess_idle_policies WHERE class_id=?').get(classId));}
 save(user,classId,input){
  this.teacher(user,classId);this.writable();
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='enabled,idleMinutes,includeExisting,revision,takeoverEnabled,takeoverIdleMinutes'||!Number.isSafeInteger(input.revision)||input.revision<0||typeof input.enabled!=='boolean'||typeof input.includeExisting!=='boolean'||typeof input.takeoverEnabled!=='boolean'||!Number.isSafeInteger(input.idleMinutes)||input.idleMinutes<15||input.idleMinutes>10080||!Number.isSafeInteger(input.takeoverIdleMinutes)||input.takeoverIdleMinutes<5||input.takeoverIdleMinutes>10080)fail(400,'Provide the current revision and complete policy. Auto-close minutes must be 15–10080; computer continuation minutes must be 5–10080.');
  return this.store.tx(()=>{const fresh=this.teacher(user,classId);this.writable();const stamp=new Date().toISOString(),old=this.db.prepare('SELECT * FROM learning_chess_idle_policies WHERE class_id=?').get(classId),enabledAt=old?.enabled&&input.enabled?old.enabled_at:stamp;if(input.revision!==(old?.revision??0))fail(409,'The policy changed. Refresh first.');
   this.db.prepare('INSERT INTO learning_chess_idle_policies(class_id,owner_id,enabled,idle_minutes,include_existing,enabled_at,updated_at,revision,takeover_enabled,takeover_idle_minutes) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(class_id) DO UPDATE SET owner_id=excluded.owner_id,enabled=excluded.enabled,idle_minutes=excluded.idle_minutes,include_existing=excluded.include_existing,enabled_at=excluded.enabled_at,updated_at=excluded.updated_at,revision=excluded.revision,takeover_enabled=excluded.takeover_enabled,takeover_idle_minutes=excluded.takeover_idle_minutes').run(classId,fresh.id,Number(input.enabled),input.idleMinutes,Number(input.includeExisting),enabledAt,stamp,input.revision+1,Number(input.takeoverEnabled),input.takeoverIdleMinutes);
   this.learning.event(fresh,null,'chess.idle.policy',classId,{classId,...input});return this.get(fresh,classId);
  });
 }
 pending(row){return this.chess.pendingSearch.has(row.id+':'+row.revision);}
 finish(row,user,reason,now){
  const queued=row.status==='waiting'&&row.black_id===null&&row.moves_json==='[]';
  if(!queued&&row.status!=='active')return false;
  const changed=this.db.prepare("UPDATE learning_chess_matches SET status='finished',result=?,reason=?,turn_started_at=NULL,draw_offer=NULL,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND status=?").run(queued?null:'draw',queued?'queue cancelled':reason,new Date(now).toISOString(),row.id,row.revision,row.status);
  if(!changed.changes)return false;
  this.learning.event(user,row.activity_id,'chess.lifecycle.close',row.id,{revision:row.revision,reason:queued?'queue cancelled':reason,noResult:queued,source:reason==='idle draw'?'automatic':'teacher'});
  this.learning.adaptive?.recordCompleted(row.id);return true;
 }
 close(user,classId,matchId,input){
  this.teacher(user,classId);this.writable();if(typeof matchId!=='string'||!UUID.test(matchId))fail(404,'Game not found.');
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).join(',')!=='revision'||!Number.isSafeInteger(input.revision)||input.revision<0)fail(400,'Provide only the current revision.');
  this.chess.expireClocks();
  return this.store.tx(()=>{const fresh=this.teacher(user,classId);this.writable();const row=this.chess.row(matchId);
   if(!row||!this.db.prepare('SELECT 1 FROM learning_activities WHERE class_id=? AND id IN (?,?)').get(classId,row.activity_id,row.black_activity_id))fail(404,'Game not found in this class.');
   if(row.revision!==input.revision||!['active','waiting'].includes(row.status)||this.pending(row))fail(409,'The game changed or a computer move is pending. Refresh first.');
   if(!this.finish(row,fresh,'teacher draw',Date.now()))fail(409,'The game changed.');return this.chess.render(this.chess.row(matchId),fresh);
  });
 }
 activePolicy(activityId){
  const policy=this.db.prepare('SELECT p.* FROM learning_chess_idle_policies p JOIN learning_activities a ON a.class_id=p.class_id WHERE a.id=?').get(activityId);if(!policy)return null;
  try{this.teacher({id:policy.owner_id},policy.class_id);}catch{return null;}
  if(![policy.enabled,policy.include_existing,policy.takeover_enabled].every(v=>v===0||v===1)||!Number.isSafeInteger(policy.takeover_idle_minutes)||policy.takeover_idle_minutes<5||policy.takeover_idle_minutes>10080)return null;
  return policy;
 }
 policyFor(activityId,now,row){
  const policy=this.activePolicy(activityId);if(!policy?.enabled)return null;
  if(!Number.isSafeInteger(policy.idle_minutes)||policy.idle_minutes<15||policy.idle_minutes>10080||!Number.isFinite(Date.parse(policy.enabled_at)))return null;
  if(!Number.isFinite(Date.parse(row.created_at))||!policy.include_existing&&Date.parse(row.created_at)<Date.parse(policy.enabled_at))return null;
  if(!Number.isFinite(Date.parse(row.updated_at))||now-Date.parse(row.updated_at)<policy.idle_minutes*60000)return null;
  return policy;
 }
 sweep(now=Date.now()){
  if(!this.available()||!Number.isFinite(now))return {closed:0};
  // Clocks retain precedence over optional inactivity policy.
  this.chess.expireClocks(now);
  let closed=0;const cursor=this.sweepCursor||['',''];
  const candidates=this.db.prepare("SELECT id,updated_at FROM learning_chess_matches WHERE status IN ('active','waiting') AND updated_at<=? AND (updated_at>? OR (updated_at=? AND id>?)) ORDER BY updated_at,id LIMIT 100").all(new Date(now-15*60000).toISOString(),cursor[0],cursor[0],cursor[1]);
   for(const candidate of candidates)this.store.tx(()=>{
    this.writable();const row=this.chess.row(candidate.id);if(!row||!['active','waiting'].includes(row.status)||this.pending(row))return;
    const seats=[[row.white_id,row.activity_id]];if(row.mode==='multiplayer'&&row.black_id)seats.push([row.black_id,row.black_activity_id||row.activity_id]);
    let eligible=true;
    for(const [id,activityId]of seats){const policy=this.policyFor(activityId,now,row);if(!policy){eligible=false;break;}
     // Presence anywhere in the arena means the participant is still here.
     const seen=this.db.prepare('SELECT MAX(last_seen) last_seen FROM learning_chess_presence WHERE user_id=?').get(id)?.last_seen;
     if(seen!==null&&seen!==undefined&&(!Number.isFinite(seen)||now-seen<policy.idle_minutes*60000)){eligible=false;break;}
    }
    if(eligible&&this.finish(row,{id:null},'idle draw',now))closed++;
   });this.sweepCursor=candidates.length===100?[candidates.at(-1).updated_at,candidates.at(-1).id]:null;return {closed};
 }
}
module.exports={ChessLifecycle};
