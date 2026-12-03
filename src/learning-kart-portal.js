'use strict';
const crypto=require('node:crypto');
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
class KartPortal{
 constructor(kart){this.kart=kart;this.learning=kart.learning;this.db=kart.db;this.tickets=new Map();this.watchers=new Set();this.bench=new Map();this.poses=new Map();this.publicItems=new Map();this.publicSequence=0;}
 credential(user,id,role){
  if(!this.kart.available())fail(423,'Racing temporarily unavailable.');
  if(!['play','watch'].includes(role)||!this.learning.teacherCapability(user))fail(403,'Teacher access required.');
  this.learning.activity(user,id,true);
  const session=this.db.prepare('SELECT id FROM user_sessions WHERE id=? AND user_id=? AND expires_at>?').get(user.sessionId||'',user.id,new Date(this.kart.clock()).toISOString());
  if(!session)fail(401,'Sign in to the teacher portal again.');
  for(const [key,t] of this.tickets)if(t.expires<=this.kart.clock())this.tickets.delete(key);
  const existing=[...this.tickets.values()].find(t=>t.userId===user.id&&t.sessionId===session.id&&t.activityId===id&&t.role===role&&t.expires>this.kart.clock()+3600000);
  if(existing)return {token:existing.token,expiresAt:new Date(existing.expires).toISOString()};
  if(this.tickets.size>=256)fail(429,'Teacher connection capacity reached.');
  const token=crypto.randomBytes(32).toString('hex');this.tickets.set(hash(token),{token,userId:user.id,sessionId:session.id,activityId:id,role,expires:this.kart.clock()+4*3600000});
  return {token,expiresAt:new Date(this.kart.clock()+4*3600000).toISOString()};
 }
 teacher(id,token,role){
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return null;
  const t=this.tickets.get(hash(token));if(!t)return null;
  if(t.activityId!==id||t.role!==role||t.expires<=this.kart.clock())fail(401,'Teacher connection expired.');
  const row=this.db.prepare('SELECT u.id,u.username,u.display_name displayName,u.role,u.profile_id profileId,u.enabled,s.id sessionId FROM users u JOIN user_sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND u.enabled=1 AND s.expires_at>?').get(t.userId,t.sessionId,new Date(this.kart.clock()).toISOString());
  if(!row||!this.learning.store.authEnabled()||!this.learning.teacherCapability(row))fail(401,'Teacher connection unavailable.');
  const a=this.learning.activity(row,id,true);
  if(role==='play'&&(!a.open||a.close_at&&this.kart.clock()>=Date.parse(a.close_at)||this.learning.portal.command(id).paused))fail(409,'Racing is closed or paused.');
  return {...row,kartTeacher:true};
 }
 watch(ws,id,input){
  const user=this.teacher(id,input.token,'watch');if(!user)fail(401,'Private teacher watch connection required.');
  const e=this.kart.event(user,id,input.eventId,true),r=this.kart.rooms.get(e.id);
  this.watchAccess(user,id,e);
  if(!r||r.status!=='racing'||this.watchers.size>=16)fail(409,'Choose an active race to watch.');
  const w={ws,activityId:id,token:input.token,room:r,last:this.kart.clock()};this.watchers.add(w);
  const players=this.kart.players(r),you=players[0]?.id;
  this.kart.send(ws,{t:'start',you,code:e.id,players,course:e.course,seed:0});this.kart.send(ws,{t:'mesh'});this.kart.send(ws,{t:'data',from:0,msg:{t:'go'}});
  for(const [from,msg] of this.poses.get(r.id)||[])this.kart.send(ws,{t:'data',from,msg});
  return w;
 }
 watchAccess(user,id,e){const a=this.learning.activity(user,id,true);if(!e.enabled||!a.open||a.close_at&&this.kart.clock()>=Date.parse(a.close_at)||this.learning.portal.command(id).paused)fail(409,'Racing is closed or paused.');}
 watchMessage(w,m){const user=this.teacher(w.activityId,w.token,'watch');if(!this.kart.available()||!user||m.t!=='ping')fail(403,'Watch connections are read only.');this.watchAccess(user,w.activityId,this.kart.event(user,w.activityId,w.room.event.id,true));w.last=this.kart.clock();this.kart.send(w.ws,{t:'pong'});}
 pose(r,seat,p){const poses=this.poses.get(r.id)||new Map();poses.set(seat,{...p});this.poses.set(r.id,poses);}
 broadcast(r,m){if(m.t==='data'&&m.msg?.t==='item'){const items=this.publicItems.get(r.id)||[];items.push({sequence:++this.publicSequence,from:m.from,msg:{...m.msg}});if(items.length>32)items.shift();this.publicItems.set(r.id,items);}for(const w of this.watchers)if(w.room===r)this.kart.send(w.ws,m);}
 ended(r,status){this.broadcast(r,{t:'ended',status});for(const w of this.watchers)if(w.room===r)w.ws.close(1000,'Heat ended');this.poses.delete(r.id);this.publicItems.delete(r.id);}
 departBench(m){if(!m.benched)return false;const id=m.benched;this.bench.set(id,(this.bench.get(id)||[]).filter(x=>x!==m));m.benched=null;return true;}
 hasPlayer(id){return [...this.bench.values()].some(rows=>rows.some(m=>m.userId===id));}
 queueEdit(user,id,eventId,input){
  const e=this.kart.event(user,id,eventId,true),q=this.kart.queues.get(eventId)||[],b=this.bench.get(eventId)||[];
  if(!e.enabled)fail(409,'Event disabled.');
  const qi=q.findIndex(m=>m.connectionId===input.entryId),bi=b.findIndex(m=>m.connectionId===input.entryId);
  if(input.action==='move'){
   if(qi<0||!Number.isInteger(input.position)||input.position<1||input.position>q.length)fail(400,'Choose a waiting driver and valid queue position.');
   const [m]=q.splice(qi,1);q.splice(input.position-1,0,m);this.kart.queueStatus(eventId);
  }else if(input.action==='remove'){
   if(qi<0||b.length>=64)fail(409,'Waiting driver unavailable.');
   const [m]=q.splice(qi,1);m.queued=null;m.benched=eventId;b.push(m);this.bench.set(eventId,b);this.kart.send(m.ws,{t:'bench',message:'Teacher moved you to available players. Stay connected to be added to a heat.'});this.kart.queueStatus(eventId);
  }else if(input.action==='add'){
   if(bi<0||q.length>=64)fail(409,'Choose a connected available player.');
   const m=b[bi];this.kart.authorize(id,m.token);if(m.ws.readyState!==1)fail(409,'Player disconnected.');b.splice(bi,1);m.benched=null;
   let r=this.kart.rooms.get(eventId);if(!r)r=this.kart.openRoom(e);
   if(r.status==='lobby'&&r.members.size<e.seats)this.kart.seat(r,m);else this.kart.queue(e,m);
  }else fail(400,'Choose add, remove or move.');
  this.learning.event(user,id,'kart.queue.'+input.action,eventId,{entryId:input.entryId,position:input.position??null});
 }
 stats(eventId){return this.db.prepare(`WITH ranked AS (
  SELECT s.*,h.status heat_status,RANK() OVER(PARTITION BY h.id ORDER BY CASE WHEN s.finish_ms IS NULL THEN 1 ELSE 0 END,s.finish_ms) place
  FROM learning_kart_seats s JOIN learning_kart_heats h ON h.id=s.heat_id WHERE h.event_id=? AND h.status IN ('finished','aborted'))
  SELECT MIN(alias) alias,COUNT(*) races,SUM(CASE WHEN status='finished' AND heat_status='finished' THEN 1 ELSE 0 END) finishes,
  SUM(CASE WHEN status='dnf' THEN 1 ELSE 0 END) dnf,
  SUM(CASE WHEN status='finished' AND heat_status='finished' AND place=1 THEN 1 ELSE 0 END) wins,
  SUM(CASE WHEN status='finished' AND heat_status='finished' AND place<=3 THEN 1 ELSE 0 END) podiums,
  MIN(CASE WHEN status='finished' AND heat_status='finished' THEN finish_ms END) bestMs
  FROM ranked GROUP BY user_id ORDER BY wins DESC,finishes DESC,bestMs LIMIT 100`).all(eventId);}
 published(id){return this.learning.store.getPreference('learning.kart.public.'+id,false)===true;}
 publish(user,id,eventId,enabled){this.kart.event(user,id,eventId,true);if(typeof enabled!=='boolean')fail(400,'Choose whether to publish this event.');this.learning.store.setPreference('learning.kart.public.'+eventId,enabled);this.learning.event(user,id,'kart.board.publish',eventId,{enabled});}
 publicEvent(id){
  if(typeof id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))fail(404,'Race board not found.');
  const e=this.db.prepare('SELECT * FROM learning_kart_events WHERE id=? AND enabled=1').get(id);
  if(!this.kart.available())fail(423,'Racing temporarily unavailable.');
  if(!this.learning.store.authEnabled()||!e||!this.published(id)||!this.learning.direct.available(e.activity_id))fail(404,'Race board is not published.');
  const a=this.db.prepare('SELECT open,close_at FROM learning_activities WHERE id=?').get(e.activity_id);
  if(!a?.open||a.close_at&&this.kart.clock()>=Date.parse(a.close_at))fail(404,'Race board is not published.');
  return e;
 }
 publicCatalog(){
  if(!this.kart.available())fail(423,'Racing temporarily unavailable.');
  const rows=this.db.prepare("SELECT e.id FROM learning_kart_events e JOIN system_preferences p ON p.key='learning.kart.public.'||e.id AND p.value_json='true' WHERE e.enabled=1 ORDER BY e.rowid DESC LIMIT 100").all();
  const events=[];
  for(const row of rows){try{const e=this.publicEvent(row.id);events.push({id:e.id,title:e.title,course:e.course,cc:e.cc});}catch(error){if(error.status!==404)throw error;}}
  return events;
 }
 publicBoard(id){
  const e=this.publicEvent(id),r=this.kart.rooms.get(id),paused=this.learning.portal.command(e.activity_id).paused;
  const project=m=>({alias:m.alias||m.firstName,character:m.char,seat:m.seat});
  return {event:{title:e.title,course:e.course,cc:e.cc,seats:e.seats},results:this.kart.board(id),stats:this.stats(id),live:{status:paused?'paused':r?.status||'waiting',heatId:r?.id||null,players:r?[...r.members.values()].filter(m=>m.ws.readyState===1).map(project):[],queued:(this.kart.queues.get(id)||[]).filter(m=>m.ws.readyState===1).length,available:(this.bench.get(id)||[]).filter(m=>m.ws.readyState===1).length},clientReported:true};
 }
 publicSnapshot(id){
  const e=this.publicEvent(id),r=this.kart.rooms.get(id);
  if(this.learning.portal.command(e.activity_id).paused)fail(409,'Racing is paused.');
  return {event:{title:e.title,course:e.course,cc:e.cc,seats:e.seats},heat:r?.status==='racing'?{id:r.id,players:this.kart.players(r),poses:[...(this.poses.get(r.id)||[])].map(([from,msg])=>({from,msg})),items:this.publicItems.get(r.id)||[]}:null};
 }

 monitor(user,id){
  const a=this.kart.activity(user,id,true),project=m=>({entryId:m.connectionId,alias:m.alias||m.firstName,character:m.char,connected:m.ws.readyState===1,seat:m.seat||null});
  return {activity:{id:a.id,title:a.title},boardOrigin:this.learning.platform.settings().publicOrigin||null,events:this.kart.list(user,id,true).map(e=>{const r=this.kart.rooms.get(e.id);return {...e,published:this.published(e.id),stats:this.stats(e.id),startedAt:r?.started||null,players:r?[...r.members.values()].map(project):[],queue:(this.kart.queues.get(e.id)||[]).map(project),available:(this.bench.get(e.id)||[]).map(project),watchers:[...this.watchers].filter(w=>w.room===r).length};})};
 }
 tick(){if(!this.kart.available())return;for(const w of this.watchers){try{const user=this.teacher(w.activityId,w.token,'watch');if(!user||this.kart.clock()-w.last>15000)throw Error();this.watchAccess(user,w.activityId,this.kart.event(user,w.activityId,w.room.event.id,true));}catch{w.ws.close(1008,'Watch connection expired');}}for(const rows of this.bench.values())for(const m of [...rows]){if(m.disconnected){this.departBench(m);continue;}try{this.kart.authorize(m.activityId,m.token);if(this.kart.clock()-m.last>15000)throw Error();}catch{m.ws.close(1008,'Player connection expired');}}for(const [key,t] of this.tickets)if(t.expires<=this.kart.clock())this.tickets.delete(key);}
 close(){this.tickets.clear();this.watchers.clear();this.bench.clear();this.poses.clear();this.publicItems.clear();}
}
module.exports={KartPortal};
