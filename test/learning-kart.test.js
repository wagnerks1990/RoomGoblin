'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {WebSocket}=require('ws');
const {fixture}=require('./helpers/learning-fixture');
const {createStudentGateway,allowedPath}=require('../src/learning-public');
async function setup(t){
 const f=await fixture();const activityId=f.learning.portal.createAssignment(f.admin,f.classId,{title:'Kart CFU',points:50});
 f.learning.platform.configure(f.admin,activityId,{points:50});const key=f.learning.direct.issue(f.admin,activityId);
 f.store.setPreference('learning.platform',{publicEnabled:true,publicOrigin:'https://students.example.test'});
 const gateway=createStudentGateway({app:f.app,store:f.store,kart:f.learning.kart,isStopping:()=>false});
 await new Promise(r=>gateway.listen(0,'127.0.0.1',r));
 const sockets=[];t.after(async()=>{for(const s of sockets)s.terminate();await new Promise(r=>gateway.close(r));await f.close();});
 const base='/api/v1/learning/teacher/activities/'+activityId+'/kart';
 const create=async(input={})=>{const r=await f.rawRequest(f.admin,base+'/events','POST',{title:'Private heat',course:'luigi',cc:100,seats:2,...input});assert.equal(r.status,200);return r.body.id;};
 const action=(event,action)=>f.rawRequest(f.admin,base+'/events/'+event+'/'+action,'POST',{});
 async function enroll(name='Driver Lastname') {const token=crypto.randomBytes(32).toString('hex');const r=await f.rawRequest(null,'/api/v1/learning/direct/activities/'+activityId+'/enroll','POST',{participantToken:token,reportedId:crypto.randomUUID(),name},{Authorization:'RoomGoblin-Assignment '+key});assert.equal(r.status,200);return token;}
 async function socket(token,eventId,extra={},path='/api/v1/learning/direct/activities/'+activityId+'/kart/socket'){
  const ws=new WebSocket('ws://127.0.0.1:'+gateway.address().port+path,{headers:{Host:'students.example.test','X-Forwarded-Proto':'https'}});sockets.push(ws);ws.messages=[];ws.on('message',raw=>ws.messages.push(JSON.parse(raw)));ws.on('error',()=>{});
  await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject);});ws.send(JSON.stringify({t:'auth',token,eventId,char:'mario',...extra}));return ws;
 }
 async function wait(ws,type){for(let i=0;i<200;i++){const n=ws.messages.findIndex(m=>m.t===type);if(n>=0)return ws.messages.splice(n,1)[0];await new Promise(r=>setTimeout(r,5));}throw Error('Missing '+type+': '+JSON.stringify(ws.messages));}
 return {...f,activityId,base,create,action,enroll,socket,wait,gateway};
}
const pose=(c,f=-1)=>({t:'data',msg:{t:'p',s:100,d:0,psi:0,v:10,y:0,c,f}});
const send=(ws,m)=>ws.send(JSON.stringify(m));
async function ready(f,event,seats=2){
 await f.action(event,'open');const sockets=[];for(let i=0;i<seats;i++){const ws=await f.socket(await f.enroll('Driver'+i+' PRIVATE-LAST'),event);await f.wait(ws,'room');sockets.push(ws);}
 assert.equal(f.learning.kart.heat(event).status,'loading');
 for(const ws of sockets){await f.wait(ws,'start');send(ws,{t:'ready'});}
 for(const ws of sockets){await f.wait(ws,'mesh');send(ws,{t:'data',msg:{t:'ready'}});}
 for(const ws of sockets){const m=await f.wait(ws,'data');assert.equal(m.msg.t,'go');}
 return sockets;
}
test('kart teacher ownership, exact learner allowlist, configuration and freeze',async t=>{
 const f=await setup(t);assert.equal((await f.rawRequest(f.a,f.base+'/events','POST',{})).status,403);
 assert.equal((await f.rawRequest(f.admin,f.base+'/events','POST',{title:'bad',course:'unknown',cc:100,seats:2})).status,400);
 const event=await f.create();assert.equal((await f.action(event,'start')).status,409);
 assert.equal(allowedPath('GET','/api/v1/learning/direct/activities/'+f.activityId+'/kart/events'),true);
 assert.equal(allowedPath('POST','/api/v1/learning/direct/activities/'+f.activityId+'/kart/events'),true);
 assert.equal(allowedPath('GET',f.base+'/events'),false);
 f.freeze(true);assert.equal((await f.action(event,'open')).status,423);f.freeze(false);
 const cfg=(await f.rawRequest(f.admin,f.base+'/connection','POST',{})).body.config;assert.equal(cfg.activityId,f.activityId);assert.equal(cfg.origin,'https://students.example.test');assert.equal(cfg.build,'mk64js-v0.0.17-rg1');
});
test('kart runs two private players through readiness, relays poses and persists deduplicated standings',async t=>{
 const f=await setup(t),event=await f.create(),sockets=await ready(f,event);let now=Date.now();f.learning.kart.clock=()=>now;now+=20000;
 for(const ws of sockets){for(const c of [0,1,2,3])send(ws,pose(c));}
 send(sockets[0],pose(3,18));send(sockets[0],pose(3,18));send(sockets[1],pose(3,19));
 await f.wait(sockets[1],'ended');const heat=f.learning.kart.heat(event);assert.equal(heat.status,'finished');assert.equal(heat.seats.length,2);assert.equal(f.learning.kart.board(event).length,2);
 const projected=JSON.stringify(f.learning.kart.board(event));assert(!/PRIVATE-LAST|user_id|token|score|answers/.test(projected));assert.equal(f.store.db.prepare('SELECT COUNT(*) n FROM learning_signals WHERE activity_id=?').get(f.activityId).n,0);
});
test('kart four seats share one start and an isolated event cannot receive their relay',async t=>{
 const f=await setup(t),event=await f.create({seats:4}),other=await f.create();await f.action(other,'open');const outsider=await f.socket(await f.enroll(),other);await f.wait(outsider,'room');
 const sockets=await ready(f,event,4);send(sockets[0],pose(0));const m=await f.wait(sockets[3],'data');assert.equal(m.from,1);assert.equal(m.msg.c,0);await new Promise(r=>setTimeout(r,25));assert(!outsider.messages.some(m=>m.t==='data'));assert.equal((await f.action(event,'end')).status,200);
});
test('kart denies cross-assignment, revoked and closed participants, and code-only rejoin',async t=>{
 const f=await setup(t),event=await f.create();await f.action(event,'open');const token=await f.enroll();
 const bad=await f.socket('0'.repeat(64),event);assert.equal((await f.wait(bad,'error')).t,'error');
 const other=f.learning.portal.createAssignment(f.admin,f.classId,{title:'Other',points:50});
 const wrong=await f.socket(token,event,{},'/api/v1/learning/direct/activities/'+other+'/kart/socket');await f.wait(wrong,'error');
 const ws=await f.socket(token,event);await f.wait(ws,'room');f.learning.db.prepare('UPDATE learning_direct_participants SET revoked=1 WHERE activity_id=?').run(f.activityId);send(ws,{t:'ping'});await f.wait(ws,'error');
 const token2=await f.enroll();f.learning.settings(f.admin,f.activityId,{open:false});const closed=await f.socket(token2,event);await f.wait(closed,'error');
});
test('kart rejects malformed laps and assisted finishes, with no standings from aborted heats',async t=>{
 const f=await setup(t),event=await f.create(),sockets=await ready(f,event);send(sockets[0],pose(3,20));await f.wait(sockets[0],'error');await new Promise(r=>setTimeout(r,30));assert.equal(f.learning.kart.heat(event).status,'aborted');assert.equal(f.learning.kart.board(event).length,0);
 const sockets2=await ready(f,event);for(const c of [0,1,2,3])send(sockets2[0],{...pose(c),msg:{...pose(c).msg,assisted:true}});send(sockets2[0],pose(3,20));await f.wait(sockets2[0],'error');
});
test('kart gateway never accepts native control sockets, encoded paths or query credentials',async t=>{
 const f=await setup(t);for(const path of ['/ws','/api/v1/learning/direct/activities/'+f.activityId+'/kart/socket?token=private','/api/v1/learning/direct/activities/'+f.activityId+'/kart/%73ocket']){
  const status=await new Promise(resolve=>{const ws=new WebSocket('ws://127.0.0.1:'+f.gateway.address().port+path,{headers:{Host:'students.example.test','X-Forwarded-Proto':'https'}});ws.on('unexpected-response',(_,res)=>{res.resume();resolve(res.statusCode);});ws.on('error',()=>{});});assert.equal(status,404);
 }
});
test('kart freeze defers disconnect writes and restart abandons unfinished simulation',async t=>{
 const f=await setup(t),event=await f.create(),sockets=await ready(f,event);f.freeze(true);sockets[0].terminate();await new Promise(r=>setTimeout(r,20));assert.equal(f.learning.kart.heat(event).seats[0].status,'racing');f.freeze(false);f.learning.kart.tick();assert.equal(f.learning.kart.heat(event).status,'aborted');
 await f.action(event,'open');f.learning.kart.close();const {LearningKart}=require('../src/learning-kart');const restarted=new LearningKart(f.learning);assert.equal(restarted.heat(event).status,'aborted');restarted.close();
});
test('students create four-player heats automatically and FIFO queued drivers rotate between heats',async t=>{
 const f=await setup(t),event=await f.create({seats:4}),sockets=[];
 for(let i=0;i<4;i++){const ws=await f.socket(await f.enroll('Driver'+i),event);await f.wait(ws,'room');sockets.push(ws);}
 assert.equal(f.learning.kart.heat(event).status,'loading');
 for(const ws of sockets){await f.wait(ws,'start');send(ws,{t:'ready'});}
 for(const ws of sockets){await f.wait(ws,'mesh');send(ws,{t:'data',msg:{t:'ready'}});}
 for(const ws of sockets)await f.wait(ws,'data');
 const queued1=await f.socket(await f.enroll('Next One'),event),queued2=await f.socket(await f.enroll('Next Two'),event);
 assert.equal((await f.wait(queued1,'queued')).position,1);assert.equal((await f.wait(queued2,'queued')).position,2);
 const previous=f.learning.kart.heat(event).id;
 // Replacements never enter a running grid. Ending that simulation promotes the queue.
 sockets[0].terminate();sockets[1].terminate();sockets[2].terminate();
 const seat1=await f.wait(queued1,'room'),seat2=await f.wait(queued2,'room');assert.equal(seat1.you,1);assert.equal(seat2.you,2);
 assert.notEqual(f.learning.kart.heat(event).id,previous);assert.equal(f.learning.kart.heat(event).seats.length,2);assert.equal(f.learning.kart.heat(event).status,'lobby');
 const next=f.learning.kart.rooms.get(event);next.created-=16000;f.learning.kart.tick();assert.equal(f.learning.kart.heat(event).status,'loading');
});
test('default student event is max four players, scoped, idempotent and cannot override disabled events',async t=>{
 const f=await setup(t),token=await f.enroll();const headers={Authorization:'Bearer '+token};
 const path='/api/v1/learning/direct/activities/'+f.activityId+'/kart/events';
 const first=await f.rawRequest(null,path,'POST',{},headers);assert.equal(first.status,200);const again=await f.rawRequest(null,path,'POST',{seats:100,course:'attacker'},headers);assert.equal(first.body.id,again.body.id);
 const event=f.learning.kart.list(f.admin,f.activityId,true)[0];assert.equal(event.seats,4);assert.equal(event.course,'luigi');
 await f.action(event.id,'disable');assert.equal((await f.rawRequest(null,path,'POST',{},headers)).status,409);
});
test('Schoology surname-first names expose only given name in room aliases',async t=>{
 const f=await setup(t),event=await f.create(),ws=await f.socket(await f.enroll('PRIVATE-SURNAME, Given Middle'),event);
 const room=await f.wait(ws,'room');assert.equal(room.players[0].name,'Given · P1');assert(!JSON.stringify(f.learning.kart.list(f.admin,f.activityId,true)).includes('PRIVATE-SURNAME'));
});

test('stale queued reconnect retains FIFO position while healthy duplicate connections stay denied',async t=>{
 const f=await setup(t),event=await f.create(),racers=await ready(f,event);clearInterval(f.learning.kart.timer);
 const token=await f.enroll('Queued One'),old=await f.socket(token,event);await f.wait(old,'queued');
 const second=await f.socket(await f.enroll('Queued Two'),event);await f.wait(second,'queued');
 const queue=f.learning.kart.queues.get(event),entry=queue[0].connectionId;queue[0].last-=16000;
 const replacement=await f.socket(token,event);assert.equal((await f.wait(replacement,'queued')).position,1);
 assert.equal(f.learning.kart.queues.get(event)[0].connectionId,entry);assert.equal(f.learning.kart.queues.get(event).length,2);
 await new Promise(r=>setTimeout(r,20));assert.equal(f.learning.kart.queues.get(event).length,2);
 const duplicate=await f.socket(token,event);const error=await f.wait(duplicate,'error');assert.match(error.message,/Already connected/);
 assert.equal(f.learning.kart.queues.get(event)[0].ws.readyState,1);assert.equal(racers.length,2);
});
test('stale bench reconnect preserves teacher removal rather than silently entering the queue',async t=>{
 const f=await setup(t),event=await f.create();await ready(f,event);clearInterval(f.learning.kart.timer);
 const token=await f.enroll(),old=await f.socket(token,event);await f.wait(old,'queued');
 const member=f.learning.kart.queues.get(event)[0];f.learning.kart.portal.queueEdit(f.admin,f.activityId,event,{action:'remove',entryId:member.connectionId});await f.wait(old,'bench');member.last-=16000;
 const replacement=await f.socket(token,event);await f.wait(replacement,'bench');
 assert.equal(f.learning.kart.portal.bench.get(event)[0].connectionId,member.connectionId);assert.equal(f.learning.kart.queues.get(event).length,0);
 await new Promise(r=>setTimeout(r,20));assert.equal(f.learning.kart.portal.bench.get(event).length,1);
});
test('a stale racing connection becomes DNF and rejoins the queue without replacing a live grid seat',async t=>{
 const f=await setup(t),event=await f.create({seats:4});await ready(f,event,4);clearInterval(f.learning.kart.timer);
 const room=f.learning.kart.rooms.get(event),member=[...room.members.values()][0],token=member.token;member.last-=16000;
 const replacement=await f.socket(token,event);assert.equal((await f.wait(replacement,'queued')).position,1);
 assert.equal(f.learning.kart.rooms.get(event).id,room.id);assert.equal(room.members.size,3);assert.equal(f.learning.kart.heat(event).seats.find(s=>s.seat===member.seat).status,'dnf');
});
test('disconnecting the last unfinished racer completes the remaining finished grid and promotes the queue',async t=>{
 const f=await setup(t),event=await f.create({seats:4}),racers=await ready(f,event,4);clearInterval(f.learning.kart.timer);let now=Date.now()+20000;f.learning.kart.clock=()=>now;
 const queued=await f.socket(await f.enroll('Next Driver'),event);await f.wait(queued,'queued');const old=f.learning.kart.heat(event).id;
 for(const ws of racers.slice(0,3)){for(const c of [0,1,2,3])send(ws,pose(c));send(ws,pose(3,18));}
 for(let i=0;i<100&&![...f.learning.kart.rooms.get(event).members.values()].slice(0,3).every(m=>m.done);i++)await new Promise(r=>setTimeout(r,5));
 racers[3].terminate();const ended=await f.wait(racers[0],'ended');assert.equal(ended.status,'finished');await f.wait(queued,'room');
 assert.notEqual(f.learning.kart.heat(event).id,old);assert.equal(f.learning.kart.board(event).length,3);assert.equal(f.learning.kart.heat(event).status,'lobby');
});
test('readiness is phase-ordered and duplicate acknowledgements cannot restart or disconnect a running heat',async t=>{
 const f=await setup(t),event=await f.create(),a=await f.socket(await f.enroll(),event);await f.wait(a,'room');const b=await f.socket(await f.enroll(),event);await f.wait(b,'start');await f.wait(a,'start');
 send(a,{t:'data',msg:{t:'ready'}});send(b,{t:'data',msg:{t:'ready'}});await new Promise(r=>setTimeout(r,25));assert.equal(f.learning.kart.heat(event).status,'loading');
 for(const ws of [a,b])send(ws,{t:'ready'});for(const ws of [a,b])await f.wait(ws,'mesh');
 send(a,{t:'ready'});send(b,{t:'ready'});await new Promise(r=>setTimeout(r,20));assert(!a.messages.some(m=>m.t==='mesh'));assert(!b.messages.some(m=>m.t==='mesh'));
 for(const ws of [a,b])send(ws,{t:'data',msg:{t:'ready'}});for(const ws of [a,b])await f.wait(ws,'data');
 for(const ws of [a,b]){send(ws,{t:'ready'});send(ws,{t:'data',msg:{t:'ready'}});}await new Promise(r=>setTimeout(r,25));
 assert.equal(f.learning.kart.heat(event).status,'racing');assert.equal(a.readyState,1);assert.equal(b.readyState,1);assert(!a.messages.some(m=>m.t==='error'));
});

test('a driver leaving during loading invalidates the announced grid and promotes waiting drivers into a new heat',async t=>{
 const f=await setup(t),event=await f.create({seats:4}),racers=[];
 for(let i=0;i<4;i++){const ws=await f.socket(await f.enroll(),event);await f.wait(ws,'room');racers.push(ws);}
 for(const ws of racers)await f.wait(ws,'start');const old=f.learning.kart.heat(event).id;
 const next=await f.socket(await f.enroll(),event);await f.wait(next,'queued');racers[0].terminate();
 assert.equal((await f.wait(racers[1],'ended')).status,'aborted');await f.wait(next,'room');assert.notEqual(f.learning.kart.heat(event).id,old);
 assert.equal(f.learning.kart.board(event).length,0);assert.equal(f.learning.kart.heat(event).seats.length,1);
});
test('revoked private credentials cannot take over a stale queued membership',async t=>{
 const f=await setup(t),event=await f.create();await ready(f,event);clearInterval(f.learning.kart.timer);
 const token=await f.enroll(),old=await f.socket(token,event);await f.wait(old,'queued');const member=f.learning.kart.queues.get(event)[0];member.last-=16000;
 f.learning.db.prepare('UPDATE learning_direct_participants SET revoked=1 WHERE user_id=?').run(member.userId);
 const rejected=await f.socket(token,event);assert.equal((await f.wait(rejected,'error')).status,401);
 assert.equal(f.learning.kart.queues.get(event)[0],member);assert.equal(member.ws.readyState,1);
 f.learning.kart.tick();await new Promise(r=>setTimeout(r,25));assert.equal(f.learning.kart.queues.get(event).length,0);
});

test('writer freeze blocks stale reconnect replacement and internal relay errors stay generic',async t=>{
 const f=await setup(t),event=await f.create();await ready(f,event);clearInterval(f.learning.kart.timer);
 const token=await f.enroll(),old=await f.socket(token,event);await f.wait(old,'queued');const member=f.learning.kart.queues.get(event)[0];member.last-=16000;
 f.freeze(true);await assert.rejects(f.socket(token,event),/404/);assert.equal(f.learning.kart.queues.get(event)[0],member);f.freeze(false);
 const original=f.learning.kart.authorize;f.learning.kart.authorize=()=>{throw Error('SYNTHETIC_PRIVATE_STORAGE_DETAIL');};
 const bad=await f.socket(token,event);const error=await f.wait(bad,'error');assert.equal(error.status,500);assert(!error.message.includes('SYNTHETIC_PRIVATE_STORAGE_DETAIL'));f.learning.kart.authorize=original;
});

test('a shared-school burst admits 24 distinct learners with four racers and 20 FIFO queue entries',async t=>{
 const f=await setup(t),event=await f.create({seats:4}),tokens=Array.from({length:24},()=>crypto.randomBytes(32).toString('hex'));
 const origin='http://127.0.0.1:'+f.gateway.address().port,path='/api/v1/learning/direct/activities/'+f.activityId;
 const headers={Host:'students.example.test','X-Forwarded-Proto':'https','CF-Connecting-IP':'198.51.100.7',Origin:'https://schoology.example.test',Connection:'close','X-RoomGoblin-Learning':'1','Content-Type':'application/json'};
 const fetch=async(url,options={})=>new Promise((resolve,reject)=>{const req=require('node:http').request(url,{method:options.method||'GET',headers:options.headers},res=>{let data='';res.on('data',chunk=>data+=chunk);res.on('end',()=>resolve({status:res.statusCode,headers:{get:key=>res.headers[key.toLowerCase()]},json:async()=>JSON.parse(data)}));});req.on('error',reject);req.end(options.body);});
 const preflight=await fetch(origin+path+'/enroll',{method:'OPTIONS',headers:{...headers,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type,x-roomgoblin-learning'}});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),'*');
 const responses=await Promise.all(tokens.map((token,i)=>fetch(origin+path+'/enroll',{method:'POST',headers:{...headers,Authorization:'RoomGoblin-Assignment '+f.store.getSecret(f.learning.direct.key(f.activityId))},body:JSON.stringify({participantToken:token,reportedId:'synthetic-burst-'+i,name:'Driver '+i})})));
 for(const response of responses){assert.equal(response.status,200);assert.equal(response.headers.get('access-control-allow-origin'),'*');await response.json();}
 const listings=await Promise.all(tokens.map(token=>fetch(origin+path+'/kart/events',{headers:{...headers,Authorization:'Bearer '+token}})));
 for(const response of listings){assert.equal(response.status,200);assert.equal((await response.json()).events[0].seats,4);}
 const sockets=await Promise.all(tokens.map(token=>f.socket(token,event)));
 for(let i=0;i<1000&&(f.learning.kart.queues.get(event)?.length||0)<20;i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(f.learning.kart.rooms.get(event).members.size,4);assert.equal(f.learning.kart.queues.get(event).length,20);
 assert.equal(new Set(f.learning.kart.queues.get(event).map(m=>m.userId)).size,20);
 const racers=[...f.learning.kart.rooms.get(event).members.values()].map(m=>sockets[tokens.indexOf(m.token)]);assert.equal(racers.length,4);for(const ws of racers)await f.wait(ws,'start');
 for(const ws of racers)send(ws,{t:'ready'});for(const ws of racers){await f.wait(ws,'mesh');send(ws,{t:'data',msg:{t:'ready'}});}for(const ws of racers)assert.equal((await f.wait(ws,'data')).msg.t,'go');
 assert.equal(f.learning.kart.heat(event).status,'racing');assert.equal(f.learning.db.prepare('SELECT COUNT(*) n FROM learning_direct_participants WHERE activity_id=?').get(f.activityId).n,24);
});
