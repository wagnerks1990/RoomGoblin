"use strict";
// Private, assignment-scoped relay. Racing simulation and finishes are client reported.
const crypto=require('node:crypto');
const {WebSocketServer}=require('ws');
const UUID='[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const socketRoute=new RegExp(`^/api/v1/learning/direct/activities/(${UUID})/kart/socket$`);
const courses=['luigi','moomoo','koopa','kalimari','toad','frappe','choco','mario','wario','sherbet','royal','bowser','dk','yoshi','banshee','rainbow'];
const chars=['mario','luigi','peach','toad','yoshi','donkeykong','wario','bowser'];
const items=['banana','banana_bunch','green_shell','triple_green_shell','red_shell','triple_red_shell','blue_shell','mushroom','double_mushroom','triple_mushroom','super_mushroom','star','boo','thunder_bolt','fake_item_box'];
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
const firstName=value=>{const name=String(value||'Driver').trim();return (name.includes(',')?name.slice(name.indexOf(',')+1).trim():name).split(/\s+/)[0].slice(0,30)||'Driver';};
class LearningKart{
 constructor(learning,{available=()=>true,clock=Date.now}={}){
  this.learning=learning;this.db=learning.db;this.available=available;this.clock=clock;this.lobbyWaitMs=15000;this.rooms=new Map();this.queues=new Map();this.sockets=new Set();
  this.db.exec(`CREATE TABLE IF NOT EXISTS learning_kart_events(id TEXT PRIMARY KEY,activity_id TEXT NOT NULL REFERENCES learning_activities(id),title TEXT NOT NULL,course TEXT NOT NULL,cc INTEGER NOT NULL,seats INTEGER NOT NULL,enabled INTEGER NOT NULL DEFAULT 1);
   CREATE TABLE IF NOT EXISTS learning_kart_heats(id TEXT PRIMARY KEY,event_id TEXT NOT NULL REFERENCES learning_kart_events(id),status TEXT NOT NULL,created_at INTEGER NOT NULL,started_at INTEGER);
   CREATE TABLE IF NOT EXISTS learning_kart_seats(heat_id TEXT NOT NULL REFERENCES learning_kart_heats(id),user_id TEXT NOT NULL REFERENCES users(id),seat INTEGER NOT NULL,alias TEXT NOT NULL,finish_ms INTEGER,status TEXT NOT NULL DEFAULT 'waiting',PRIMARY KEY(heat_id,user_id),UNIQUE(heat_id,seat));`);
  // Restart never resumes a partially simulated race or invents its results.
  this.db.exec("UPDATE learning_kart_heats SET status='aborted' WHERE status IN ('lobby','loading','racing'); UPDATE learning_kart_seats SET status='dnf' WHERE status IN ('waiting','racing')");
  this.wss=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false});
  this.portal=new(require('./learning-kart-portal').KartPortal)(this);
  this.timer=setInterval(()=>this.tick(),1000);this.timer.unref();
 }
 activity(user,id,teacher=false){const a=this.learning.activity(user,id,teacher||user.kartTeacher===true);if(!teacher&&!user.kartTeacher)this.learning.writable(a);return a;}
 event(user,activityId,id,teacher=false){this.activity(user,activityId,teacher);const e=this.db.prepare('SELECT * FROM learning_kart_events WHERE id=? AND activity_id=?').get(id,activityId);if(!e)fail(404,'Race event not found.');return e;}
 list(user,id,teacher=false){this.activity(user,id,teacher);return this.db.prepare('SELECT * FROM learning_kart_events WHERE activity_id=? ORDER BY rowid DESC').all(id).map(e=>({...e,heat:this.heat(e.id),queued:this.queues.get(e.id)?.length||0,board:this.board(e.id)}));}
 heat(id){const h=this.db.prepare('SELECT * FROM learning_kart_heats WHERE event_id=? ORDER BY rowid DESC LIMIT 1').get(id);return h?{...h,seats:this.db.prepare('SELECT seat,alias,status,finish_ms FROM learning_kart_seats WHERE heat_id=? ORDER BY seat').all(h.id)}:null;}
 board(id){return this.db.prepare("SELECT s.alias,s.finish_ms,h.id heatId,e.course,e.cc FROM learning_kart_seats s JOIN learning_kart_heats h ON h.id=s.heat_id JOIN learning_kart_events e ON e.id=h.event_id WHERE e.id=? AND h.status='finished' AND s.status='finished' ORDER BY s.finish_ms LIMIT 100").all(id);}
 create(user,id,input){
  const a=this.activity(user,id,true);if(a.template_id!=='scorm-connector-v1')fail(409,'Use a SCORM assignment for kart racing.');
  if(!courses.includes(input.course)||![100,150].includes(input.cc)||![2,4].includes(input.seats)||typeof input.title!=='string'||!input.title.trim()||input.title.length>80||/[<>\x00-\x1f]/.test(input.title))fail(400,'Choose a race title, course, 100/150cc and two/four seats.');
  if(this.db.prepare('SELECT COUNT(*) n FROM learning_kart_events WHERE activity_id=?').get(id).n>=50)fail(409,'Event limit reached.');
  const eventId=crypto.randomUUID();this.db.prepare('INSERT INTO learning_kart_events(id,activity_id,title,course,cc,seats) VALUES(?,?,?,?,?,?)').run(eventId,id,input.title.trim(),input.course,input.cc,input.seats);this.learning.event(user,id,'kart.create',eventId);return eventId;
 }
 defaultEvent(user,id){this.activity(user,id);const existing=this.db.prepare('SELECT * FROM learning_kart_events WHERE activity_id=? ORDER BY rowid DESC').all(id);if(existing.length){const e=existing.find(e=>e.enabled);if(!e)fail(409,'Your teacher has disabled classroom racing.');return e.id;}const a=this.learning.activity(user,id);if(a.template_id!=='scorm-connector-v1')fail(409,'Use a SCORM game assignment.');const eventId=crypto.randomUUID();this.db.prepare('INSERT INTO learning_kart_events(id,activity_id,title,course,cc,seats) VALUES(?,?,?,?,?,?)').run(eventId,id,'Classroom Mario Kart 64','luigi',100,4);this.learning.event(user,id,'kart.auto-create',eventId);return eventId;}
 action(user,id,eventId,action){
  const e=this.event(user,id,eventId,true),r=this.rooms.get(eventId);
  if(action==='open'){
   if(this.rooms.size>=32)fail(429,'Concurrent heat limit reached.');
   if(r)fail(409,'End the current heat first.');
   if(!e.enabled)fail(409,'Event disabled.');
   this.openRoom(e);
  }else if(action==='start'){
   if(!r||r.status!=='lobby'||r.members.size<2)fail(409,'At least two connected players are required.');
   this.start(r);
  }else if(action==='end'||action==='disable'){
   if(r)this.end(r,'aborted',false);for(const m of this.queues.get(eventId)||[])m.ws.close(1000,'Teacher ended event');this.queues.delete(eventId);if(action==='disable')this.db.prepare('UPDATE learning_kart_events SET enabled=0 WHERE id=?').run(eventId);
  }else fail(400,'Unknown race action.');
  this.learning.event(user,id,'kart.'+action,eventId);return this.heat(eventId);
 }
 players(r){return [...r.members.values()].map(m=>({id:m.seat,name:m.alias,char:m.char}));}
 openRoom(e){if(this.rooms.size>=32||this.db.prepare('SELECT COUNT(*) n FROM learning_kart_heats WHERE event_id=?').get(e.id).n>=1000)fail(429,'Heat capacity reached.');const id=crypto.randomUUID();this.db.prepare("INSERT INTO learning_kart_heats(id,event_id,status,created_at) VALUES(?,?,'lobby',?)").run(id,e.id,this.clock());const r={id,event:e,status:'lobby',members:new Map(),created:this.clock()};this.rooms.set(e.id,r);return r;}
 seat(r,m){const seat=[1,2,3,4].find(n=>!r.members.has(n));m.seat=seat;m.room=r;m.alias=m.firstName+' · P'+seat;m.ready=false;m.mesh=false;m.crossings=-1;m.done=false;m.assisted=false;
  this.db.prepare('DELETE FROM learning_kart_seats WHERE heat_id=? AND (seat=? OR user_id=?)').run(r.id,seat,m.userId);
  this.db.prepare('INSERT INTO learning_kart_seats(heat_id,user_id,seat,alias) VALUES(?,?,?,?)').run(r.id,m.userId,seat,m.alias);r.members.set(seat,m);this.room(r);if(r.members.size===r.event.seats)this.start(r);
 }
 queue(e,m){const q=this.queues.get(e.id)||[];if(q.length>=64)fail(429,'Race queue is full.');q.push(m);this.queues.set(e.id,q);m.queued=e.id;this.queueStatus(e.id);}
 queueStatus(id){const q=this.queues.get(id)||[];q.forEach((m,i)=>this.send(m.ws,{t:'queued',position:i+1,message:'Queued for the next heat · position '+(i+1)}));}
 promote(r){const q=this.queues.get(r.event.id)||[];while(q.length&&r.status==='lobby'&&r.members.size<r.event.seats){const m=q.shift();m.queued=null;if(m.ws.readyState!==1)continue;try{this.authorize(m.activityId,m.token);this.seat(r,m);}catch{m.ws.close(1008,'Race connection unavailable');}}this.queueStatus(r.event.id);}
 start(r){if(r.status!=='lobby'||r.members.size<2)return;const taken=new Set();for(const m of r.members.values()){m.char=taken.has(m.char)?chars.find(c=>!taken.has(c)):m.char;taken.add(m.char);}r.status='loading';r.loading=this.clock();this.db.prepare("UPDATE learning_kart_heats SET status='loading' WHERE id=?").run(r.id);for(const m of r.members.values())this.send(m.ws,{t:'start',code:r.event.id,you:m.seat,players:this.players(r),course:r.event.course,seed:0});}
 send(ws,m){if(ws.readyState!==1)return;if(ws.bufferedAmount>65536){ws.close(1008,'Slow connection');return;}ws.send(JSON.stringify(m));}
 broadcast(r,m,except){for(const member of r.members.values())if(member!==except)this.send(member.ws,m);this.portal.broadcast(r,m);}
 room(r){for(const m of r.members.values())this.send(m.ws,{t:'room',you:m.seat,host:Math.min(...r.members.keys()),code:r.event.id,players:this.players(r),max:r.event.seats,countdown:-1});}
 authorize(id,token){if(!this.available())fail(423,'Racing temporarily unavailable.');const u=this.portal.teacher(id,token,'play')||this.learning.direct.authorize(id,token);this.activity(u,id);return u;}
 connectionFor(userId){
  for(const rows of this.portal.bench.values())for(const m of rows)if(m.userId===userId)return m;
  for(const r of this.rooms.values())for(const m of r.members.values())if(m.userId===userId)return m;
  for(const rows of this.queues.values())for(const m of rows)if(m.userId===userId)return m;
  return null;
 }
 replaceWaiting(prior,member,eventId){
  const id=prior.queued||prior.benched;if(id!==eventId)return false;
  const benched=!!prior.benched,rows=(benched?this.portal.bench:this.queues).get(id),index=rows?.indexOf(prior);
  if(index===undefined||index<0)return false;
  member.connectionId=prior.connectionId;member[benched?'benched':'queued']=id;rows[index]=member;
  prior.queued=null;prior.benched=null;prior.disconnected=true;prior.ws.close(1000,'Stale connection replaced');
  if(benched)this.send(member.ws,{t:'bench',message:'Reconnected to available players. Your teacher can add you to a heat.'});else this.queueStatus(id);
  return true;
 }
 upgrade(req,socket,head){const target=socketRoute.exec(req.url||'');if(!target||!this.available()||this.sockets.size>=128)return false;
  this.wss.handleUpgrade(req,socket,head,ws=>this.connect(ws,target[1]));return true;
 }
 connect(ws,activityId){
  this.sockets.add(ws);let member=null,room=null,watching=null;const authTimer=setTimeout(()=>ws.close(1008,'Authentication required'),5000);authTimer.unref();
  let count=0,window=this.clock();
  ws.on('error',()=>{});
  ws.on('message',(raw,isBinary)=>{
   try{
    if(member?.disconnected)return;
    if(this.clock()-window>=1000){window=this.clock();count=0;}if(++count>80||isBinary)fail(429,'Race packet limit.');
    const m=JSON.parse(raw);if(!m||typeof m!=='object'||Array.isArray(m))fail(400,'Invalid packet.');
    if(watching){this.portal.watchMessage(watching,m);return;}
    if(!member&&m.t==='watch'){watching=this.portal.watch(ws,activityId,m);clearTimeout(authTimer);return;}
    if(!member){
     if(m.t!=='auth'||!chars.includes(m.char))fail(401,'Private race connection required.');
     const user=this.authorize(activityId,m.token),e=this.event(user,activityId,m.eventId);room=this.rooms.get(e.id);
     if(!e.enabled)fail(409,'Event disabled.');
     const prior=this.connectionFor(user.id);
     if(prior&&!prior.disconnected&&prior.ws.readyState===1&&this.clock()-prior.last<=15000)fail(409,'Already connected to a classroom heat. Close the other game window before joining again.');
     member={ws,connectionId:crypto.randomUUID(),firstName:(user.kartTeacher?'Teacher ':'')+firstName(user.displayName),char:m.char,userId:user.id,token:m.token,activityId,last:this.clock()};
     clearTimeout(authTimer);
     if(prior&&this.replaceWaiting(prior,member,e.id))return;
     if(prior){prior.disconnected=true;this.depart(prior.room,prior);prior.ws.close(1000,'Stale connection replaced');}
     room=this.rooms.get(e.id);if(!room)room=this.openRoom(e);
     if(room.status==='lobby'&&room.members.size<e.seats)this.seat(room,member);else this.queue(e,member);return;
    }
    this.authorize(activityId,member.token);member.last=this.clock();room=member.room;
    if(m.t==='ping'){this.send(ws,{t:'pong'});return;}
    if(member.queued||member.benched)fail(409,'Wait for your next heat.');
    if(m.t==='ready'){
     if(room.status==='loading'){member.ready=true;if(!room.meshSent&&[...room.members.values()].every(p=>p.ready)){room.meshSent=true;this.broadcast(room,{t:'mesh'});}}return;
    }
    if(m.t!=='data'||!m.msg||typeof m.msg!=='object')fail(400,'Invalid race message.');
    const p=m.msg;
    if(p.t==='ready'){
     if(room.status!=='loading'||!room.meshSent)return;
     member.mesh=true;if([...room.members.values()].every(v=>v.mesh)){
      room.status='racing';room.started=this.clock();this.db.prepare("UPDATE learning_kart_heats SET status='racing',started_at=? WHERE id=?").run(room.started,room.id);this.db.prepare("UPDATE learning_kart_seats SET status='racing' WHERE heat_id=?").run(room.id);this.broadcast(room,{t:'data',from:0,msg:{t:'go'}});
     }return;
    }
    // The server starts the race; a client host cannot force an early countdown.
    if(p.t==='go')return;
    if(room.status!=='racing'||member.done) return;
    if(!['p','item'].includes(p.t)||p.id!==undefined)fail(400,'Unsupported race packet.');
    const fields=p.t==='p'?['s','d','psi','v','y','air','dr','b','sp','sv','c','f','tu','tl']:['s','d'];
    for(const [key,value] of Object.entries(p))if(!['t','item','assisted',...fields].includes(key)||fields.includes(key)&&(!Number.isFinite(value)||Math.abs(value)>10000000))fail(400,'Invalid pose.');
    if(p.t==='item'&&!items.includes(p.item))fail(400,'Invalid item.');
    if(p.t==='p'){
     if(!['s','d','psi','v','y','c','f'].every(k=>Number.isFinite(p[k]))||!Number.isInteger(p.c)||p.c< -1000||p.c>3||p.c>member.crossings+1)fail(400,'Invalid lap sequence.');
     member.crossings=Math.max(member.crossings,p.c);if(p.assisted===true)member.assisted=true;
     if(p.f>=0){const ms=Math.round(p.f*1000),elapsed=this.clock()-room.started;
      if(p.c!==3||ms<10000||ms>1800000||ms>elapsed+3000||member.assisted)fail(400,'Finish is not eligible for standings.');
      member.done=true;this.db.prepare("UPDATE learning_kart_seats SET status='finished',finish_ms=? WHERE heat_id=? AND user_id=? AND finish_ms IS NULL").run(ms,room.id,member.userId);
     }
     this.portal.pose(room,member.seat,p);
    }
    this.broadcast(room,{t:'data',from:member.seat,msg:p},member);
    if([...room.members.values()].every(p=>p.done))this.end(room,'finished');
   }catch(error){const expected=[400,401,403,404,409,423,429].includes(error.status);this.send(ws,{t:'error',status:expected?error.status:500,message:expected?String(error.message).slice(0,200):'Race connection rejected. Reopen the classroom race or ask the teacher.'});ws.close(1008,'Race connection rejected');}
  });
  ws.on('close',()=>{clearTimeout(authTimer);this.sockets.delete(ws);if(watching)this.portal.watchers.delete(watching);if(member){member.disconnected=true;if(!this.closed&&this.available())this.depart(member.room,member);}});
 }
 depart(room,member){if(this.portal.departBench(member))return;if(member.queued){const id=member.queued;this.queues.set(id,(this.queues.get(id)||[]).filter(m=>m!==member));member.queued=null;this.queueStatus(id);return;}if(room?.members.get(member.seat)!==member)return;room.members.delete(member.seat);if(!member.done)this.db.prepare("UPDATE learning_kart_seats SET status='dnf' WHERE heat_id=? AND user_id=?").run(room.id,member.userId);if(room.status==='lobby'){if(!room.members.size){this.end(room,'aborted');return;}this.room(room);this.promote(room);}else if(['loading','racing'].includes(room.status)){this.broadcast(room,{t:'left',id:member.seat,why:'disconnected'});if(room.status==='loading'||room.members.size<2)this.end(room,'aborted');else if(room.status==='racing'&&[...room.members.values()].every(m=>m.done))this.end(room,'finished');}}
 end(r,status,rotate=true){if(this.rooms.get(r.event.id)!==r)return;r.status=status;this.portal.ended(r,status);this.rooms.delete(r.event.id);this.db.prepare('UPDATE learning_kart_heats SET status=? WHERE id=?').run(status,r.id);this.db.prepare("UPDATE learning_kart_seats SET status='dnf' WHERE heat_id=? AND status IN ('waiting','racing')").run(r.id);this.broadcast(r,{t:'ended',status,board:this.board(r.event.id)});for(const m of r.members.values())m.ws.close(1000,'Heat ended');if(rotate&&(this.queues.get(r.event.id)||[]).length){try{this.promote(this.openRoom(r.event));}catch{for(const m of this.queues.get(r.event.id)||[])m.ws.close(1008,'Heat capacity reached');this.queues.delete(r.event.id);}}}
 tick(){if(!this.available())return;this.portal.tick();for(const q of this.queues.values())for(const m of [...q]){if(m.disconnected){this.depart(null,m);continue;}try{this.authorize(m.activityId,m.token);if(this.clock()-m.last>15000)throw Error();}catch{m.ws.close(1008,'Race connection expired');}}for(const r of this.rooms.values()){for(const m of r.members.values()){if(m.disconnected){this.depart(r,m);continue;}try{this.authorize(m.activityId,m.token);if(this.clock()-m.last>15000)throw Error();}catch{m.ws.close(1008,'Race connection expired');}}if(r.status==='lobby'&&r.members.size>=2&&this.clock()-r.created>=this.lobbyWaitMs)this.start(r);if(r.status==='lobby'&&this.clock()-r.created>1800000||r.status==='loading'&&this.clock()-r.loading>120000||r.status==='racing'&&this.clock()-r.started>1800000)this.end(r,'aborted');}}
 close(){this.closed=true;clearInterval(this.timer);for(const ws of this.sockets)ws.terminate();this.portal.close();this.wss.close();}
}
module.exports={LearningKart,socketRoute,courses};
