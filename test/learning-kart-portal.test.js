'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {WebSocket}=require('ws'),{fixture}=require('./helpers/learning-fixture'),{createStudentGateway,allowedPath}=require('../src/learning-public');
async function setup(t,seats=2){
 const f=await fixture();const id=f.learning.portal.createAssignment(f.admin,f.classId,{title:'Synthetic kart portal',points:50});const key=f.learning.direct.issue(f.admin,id);f.store.setPreference('learning.platform',{publicEnabled:true,publicOrigin:'https://students.example.test'});
 const event=f.learning.kart.create(f.admin,id,{title:'Race desk test',course:'luigi',cc:100,seats});
 const gateway=createStudentGateway({app:f.app,store:f.store,kart:f.learning.kart});await new Promise(r=>gateway.listen(0,'127.0.0.1',r));const sockets=[];
 t.after(async()=>{for(const ws of sockets)ws.terminate();await new Promise(r=>gateway.close(r));await f.close();});
 const base='/api/v1/learning/teacher/activities/'+id+'/kart';
 const call=(suffix,method='GET',body,u=f.admin)=>f.rawRequest(u,base+suffix,method,body);
 const credential=async role=>{const r=await call('/credential','POST',{role});assert.equal(r.status,200);return r.body.token;};
 async function enroll(name='Given PRIVATE-SURNAME'){const token=crypto.randomBytes(32).toString('hex');const r=await f.rawRequest(null,'/api/v1/learning/direct/activities/'+id+'/enroll','POST',{participantToken:token,reportedId:crypto.randomUUID(),name},{Authorization:'RoomGoblin-Assignment '+key});assert.equal(r.status,200);return token;}
 async function connect(token,type='auth'){const ws=new WebSocket('ws://127.0.0.1:'+gateway.address().port+'/api/v1/learning/direct/activities/'+id+'/kart/socket',{headers:{Host:'students.example.test','X-Forwarded-Proto':'https'}});sockets.push(ws);ws.messages=[];ws.on('message',raw=>ws.messages.push(JSON.parse(raw)));ws.on('error',()=>{});await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject);});ws.send(JSON.stringify({t:type,token,eventId:event,char:'mario'}));return ws;}
 async function wait(ws,type,predicate=()=>true){for(let i=0;i<200;i++){const n=ws.messages.findIndex(m=>m.t===type&&predicate(m));if(n>=0)return ws.messages.splice(n,1)[0];await new Promise(r=>setTimeout(r,5));}throw Error('Missing '+type);}
 async function grid(){const players=[];for(let i=0;i<seats;i++){const ws=await connect(await enroll('Driver'+i+' PRIVATE-SURNAME'));await wait(ws,'room');players.push(ws);}for(const ws of players){await wait(ws,'start');ws.send(JSON.stringify({t:'ready'}));}for(const ws of players){await wait(ws,'mesh');ws.send(JSON.stringify({t:'data',msg:{t:'ready'}}));}for(const ws of players)await wait(ws,'data',m=>m.msg.t==='go');return players;}
 return {...f,id,event,apiBase:base,call,credential,enroll,connect,wait,grid};
}
test('race portal and private assets require teacher login; student gateway exposes only opt-in board paths',async t=>{
 const f=await setup(t);for(const user of [null,f.a]){const r=await fetch(f.base+'/learn/mariokart',{redirect:'manual',headers:user?{cookie:f.cookies[user.id]}:{}});assert.equal(r.status,302);}
 assert.equal((await f.rawRequest(f.admin,'/learn/mariokart')).status,200);f.learning.portal.createAssignment(f.admin,f.classId,{title:'Unrelated SCORM',points:50});const catalog=await f.rawRequest(f.admin,'/api/v1/learning/teacher/kart');assert.equal(catalog.body.activities[0].id,f.id);
 assert.equal((await f.call('/monitor','GET',undefined,f.a)).status,403);
 assert.equal(allowedPath('GET','/learn/mariokart'),false);assert.equal(allowedPath('GET','/learn/mariokart/watch'),false);assert.equal(allowedPath('GET','/learn/mariokart/game/index.html'),false);
 assert.equal(allowedPath('GET','/mariokart/leaderboard'),true);assert.equal(allowedPath('POST','/api/v1/mariokart/leaderboard/'+f.event),false);
 assert.equal(allowedPath('GET','/mariokart/leaderboard/board.css'),true);
 for(const path of ['/learn/mariokart/board','/mariokart/leaderboard/game/index.html','/mariokart/leaderboard/board.css/extra','/mariokart/leaderboard/%62oard.css'])assert.equal(allowedPath('GET',path),false);
 assert.equal(allowedPath('POST','/mariokart/leaderboard/board.css'),false);
 const board='/learn/mariokart/board?activity='+f.id+'&event='+f.event+'&view=live';
 assert.equal((await fetch(f.base+board,{redirect:'manual'})).status,404);
 await f.call('/events/'+f.event+'/leaderboard','PUT',{enabled:true});
 const anonymous=await fetch(f.base+board,{redirect:'manual'});assert.equal(anonymous.status,302);assert.equal(anonymous.headers.get('location'),'/mariokart?event='+f.event+'&view=live');
 assert.equal((await f.rawRequest(null,board)).status,200);
 const other=f.learning.portal.createAssignment(f.admin,f.classId,{title:'Other game',points:50});
 assert.equal((await f.rawRequest(f.admin,board.replace(f.id,other))).status,404);
 const config=await f.rawRequest(f.admin,'/learn/mariokart/play/kart-config.js?activity='+f.id);assert.equal(config.status,200);assert(config.body.toString().includes('"teacher":true'));assert(!config.body.toString().includes('enrollmentKey'));
});
test('teacher joins the real player queue with a session-bound play ticket, without student enrollment or admin authority on the socket',async t=>{
 const f=await setup(t),token=await f.credential('play');assert.equal(await f.credential('play'),token);assert.notEqual(await f.credential('watch'),token);const ws=await f.connect(token);const room=await f.wait(ws,'room');assert(room.players[0].name.startsWith('Teacher '));
 assert.equal(f.learning.db.prepare('SELECT COUNT(*) n FROM learning_direct_participants WHERE activity_id=?').get(f.id).n,0);
 assert.equal((await f.call('/monitor')).body.events[0].players.length,1);
 f.store.deleteSession(f.cookies[f.admin.id].split('=')[1]);ws.send(JSON.stringify({t:'ping'}));await f.wait(ws,'error');
});
test('watch tickets cannot occupy seats, change gameplay or survive teacher session revocation',async t=>{
 const f=await setup(t),players=await f.grid(),token=await f.credential('watch'),ws=await f.connect(token,'watch');await f.wait(ws,'start');await f.wait(ws,'mesh');
 assert.equal(f.learning.kart.rooms.get(f.event).members.size,2);assert.equal((await f.call('/monitor')).body.events[0].watchers,1);
 players[0].send(JSON.stringify({t:'data',msg:{t:'p',s:22,d:0,psi:0,v:1,y:0,c:0,f:-1}}));const pose=await f.wait(ws,'data',m=>m.msg.t==='p');assert.equal(pose.from,1);
 const bad=await f.connect(token);await f.wait(bad,'error');
 ws.send(JSON.stringify({t:'data',msg:{t:'go'}}));await f.wait(ws,'error');assert.equal(f.learning.kart.heat(f.event).status,'racing');
 const second=await f.connect(await f.credential('watch'),'watch');await f.wait(second,'start');f.store.deleteSession(f.cookies[f.admin.id].split('=')[1]);second.send(JSON.stringify({t:'ping'}));await f.wait(second,'error');
});
test('teacher reorders, removes and re-adds connected waiting drivers without altering the running grid',async t=>{
 const f=await setup(t);await f.grid();const a=await f.connect(await f.enroll('Next One')),b=await f.connect(await f.enroll('Next Two'));await f.wait(a,'queued');await f.wait(b,'queued');
 const monitor=()=>f.call('/monitor');let m=(await monitor()).body.events[0];const first=m.queue[0].entryId,last=m.queue[1].entryId;
 assert.equal((await f.call('/events/'+f.event+'/queue','POST',{entryId:last,action:'move',position:1})).status,200);m=(await monitor()).body.events[0];assert.equal(m.queue[0].entryId,last);
 assert.equal((await f.call('/events/'+f.event+'/queue','POST',{entryId:first,action:'remove'})).status,200);await f.wait(a,'bench');m=(await monitor()).body.events[0];assert.equal(m.available[0].entryId,first);assert.equal(m.players.length,2);
 assert.equal((await f.call('/events/'+f.event+'/queue','POST',{entryId:first,action:'add'})).status,200);m=(await monitor()).body.events[0];assert.equal(m.queue.at(-1).entryId,first);assert.equal(m.available.length,0);
 assert.equal((await f.call('/events/'+f.event+'/queue','POST',{entryId:first,action:'move',position:99})).status,400);
 assert.equal((await f.call('/events/'+f.event+'/queue','POST',{entryId:first,action:'remove'},f.a)).status,403);
 f.freeze(true);assert.equal((await f.call('/events/'+f.event+'/queue','POST',{entryId:first,action:'remove'})).status,423);
});
test('public boards are explicitly published and expose reduced stats without private identities or credentials',async t=>{
 const f=await setup(t),players=await f.grid();const publicPath='/api/v1/mariokart/leaderboard/'+f.event;
 assert.equal((await f.rawRequest(null,publicPath)).status,404);assert.equal((await f.call('/events/'+f.event+'/leaderboard','PUT',{enabled:true})).status,200);
 let now=Date.now()+20000;f.learning.kart.clock=()=>now;
 for(const ws of players){for(const c of [0,1,2,3])ws.send(JSON.stringify({t:'data',msg:{t:'p',s:22,d:0,psi:0,v:1,y:0,c,f:-1}}));}
 players.forEach((ws,i)=>ws.send(JSON.stringify({t:'data',msg:{t:'p',s:22,d:0,psi:0,v:1,y:0,c:3,f:18+i}})));await f.wait(players[0],'ended');
 const board=await f.rawRequest(null,publicPath);assert.equal(board.status,200);assert.equal(board.body.stats.length,2);assert.equal(board.body.stats[0].wins,1);assert.equal(board.body.stats[1].podiums,1);
 const json=JSON.stringify(board.body);assert(!/PRIVATE-SURNAME|user_id|userId|token|activity_id|answers|grade/.test(json));
 await f.call('/events/'+f.event+'/leaderboard','PUT',{enabled:false});assert.equal((await f.rawRequest(null,publicPath)).status,404);
});

test('empty lobbies are retired so new arrivals receive a fresh matchmaking wait',async t=>{
 const f=await setup(t,4),ws=await f.connect(await f.enroll());await f.wait(ws,'room');const previous=f.learning.kart.heat(f.event).id;ws.terminate();
 for(let i=0;i<100&&f.learning.kart.rooms.has(f.event);i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(f.learning.kart.rooms.has(f.event),false);assert.equal(f.learning.kart.heat(f.event).status,'aborted');
 const next=await f.connect(await f.enroll());await f.wait(next,'room');assert.notEqual(f.learning.kart.heat(f.event).id,previous);
});

test('published starting grids expose only reduced aliases and counts; active seats are not recorded races',async t=>{
 const f=await setup(t),players=await f.grid();
 const queued=await f.connect(await f.enroll('Queued PRIVATE-SURNAME'));await f.wait(queued,'queued');
 await f.call('/events/'+f.event+'/leaderboard','PUT',{enabled:true});
 const path='/api/v1/mariokart/leaderboard/'+f.event;
 let board=(await f.rawRequest(null,path)).body;
 assert.equal(board.live.status,'racing');assert.equal(board.live.players.length,2);assert.equal(board.live.queued,1);assert.deepEqual(board.stats,[]);
 assert.deepEqual(Object.keys(board.live.players[0]).sort(),['alias','character','seat']);
 assert(!/PRIVATE-SURNAME|userId|entryId|activity_id|token|reportedId/.test(JSON.stringify(board)));
 const entry=(await f.call('/monitor')).body.events[0].queue[0].entryId;
 await f.call('/events/'+f.event+'/queue','POST',{entryId:entry,action:'remove'});await f.wait(queued,'bench');
 board=(await f.rawRequest(null,path)).body;assert.equal(board.live.queued,0);assert.equal(board.live.available,1);
 f.learning.settings(f.admin,f.id,{open:false});assert.equal((await f.rawRequest(null,path)).status,404);
});

test('spectators lose access when the assignment closes, including existing watch tickets',async t=>{
 const f=await setup(t);await f.grid();const token=await f.credential('watch'),watcher=await f.connect(token,'watch');await f.wait(watcher,'start');
 f.learning.settings(f.admin,f.id,{open:false});
 const rejected=await f.connect(token,'watch');await f.wait(rejected,'error');
 watcher.send(JSON.stringify({t:'ping'}));await f.wait(watcher,'error');
});

test('spectator periodic sweep rechecks event availability without waiting for a heartbeat',async t=>{
 const f=await setup(t);await f.grid();const watcher=await f.connect(await f.credential('watch'),'watch');await f.wait(watcher,'start');
 const closed=new Promise(resolve=>watcher.once('close',resolve));
 f.learning.db.prepare('UPDATE learning_kart_events SET enabled=0 WHERE id=?').run(f.event);
 f.learning.kart.portal.tick();await closed;assert.equal(watcher.readyState,WebSocket.CLOSED);
});

test('paused assignments deny new spectators and close existing watchers',async t=>{
 const f=await setup(t);await f.grid();const token=await f.credential('watch'),watcher=await f.connect(token,'watch');await f.wait(watcher,'start');
 const closed=new Promise(resolve=>watcher.once('close',resolve));
 const response=await f.rawRequest(f.admin,'/api/v1/learning/teacher/activities/'+f.id+'/command','PUT',{paused:true,stage:1,hint:'',version:0});assert.equal(response.status,200);
 const rejected=await f.connect(token,'watch');await f.wait(rejected,'error');
 f.learning.kart.portal.tick();await closed;assert.equal(watcher.readyState,WebSocket.CLOSED);
});

test('anonymous live samples contain only reduced race data and revoke immediately',async t=>{
 const f=await setup(t),players=await f.grid(),url='/api/v1/mariokart/leaderboard/'+f.event+'/live';
 assert.equal((await f.rawRequest(null,url)).status,404);
 await f.call('/events/'+f.event+'/leaderboard','PUT',{enabled:true});
 players[0].send(JSON.stringify({t:'data',msg:{t:'p',s:42,d:0,psi:0,v:1,y:0,c:0,f:-1}}));await f.wait(players[1],'data',m=>m.msg.t==='p');
 players[0].send(JSON.stringify({t:'data',msg:{t:'item',item:'banana',s:42,d:0}}));await f.wait(players[1],'data',m=>m.msg.t==='item');
 const sample=await f.rawRequest(null,url);assert.equal(sample.status,200);assert.equal(sample.body.heat.players.length,2);assert.equal(sample.body.heat.poses[0].msg.s,42);assert.equal(sample.body.heat.items.length,1);
 assert(!/PRIVATE-SURNAME|activity_id|userId|user_id|token|grade|answers|entryId/.test(JSON.stringify(sample.body)));
 assert.equal(f.learning.kart.portal.watchers.size,0);assert.equal(f.learning.kart.rooms.get(f.event).members.size,2);
 assert.equal(sample.headers.get('access-control-allow-origin'),'*');assert(!sample.headers.has('access-control-allow-credentials'));
 await f.call('/events/'+f.event+'/leaderboard','PUT',{enabled:false});assert.equal((await f.rawRequest(null,url)).status,404);
});

test('public game assets and standalone renderer stay event-scoped and outside teacher surfaces',async t=>{
 const f=await setup(t),fs=require('node:fs'),path=require('node:path');
 const root=path.join(f.store.dataDir,'learning-kart','mk64js-v0.0.17-rg1','game');fs.mkdirSync(path.join(root,'assets'),{recursive:true});
 fs.writeFileSync(path.join(root,'index.html'),'<html><head></head><body>Reviewed game</body></html>');
 fs.writeFileSync(path.join(root,'assets/index-test.js'),'parent.RoomGoblinKart.open();');
 const asset='/mariokart/leaderboard/'+f.event+'/game/assets/index-test.js',watch='/mariokart/leaderboard/watch?event='+f.event;
 assert.equal((await f.rawRequest(null,asset)).status,404);assert.equal((await f.rawRequest(null,watch)).status,404);
 await f.call('/events/'+f.event+'/leaderboard','PUT',{enabled:true});
 const response=await f.rawRequest(null,asset);assert.equal(response.status,200);assert.equal(response.body.toString(),'window.RoomGoblinKart.open();');
 assert.equal((await f.rawRequest(null,watch)).status,200);
 assert.equal(allowedPath('GET',asset),true);assert.equal(allowedPath('POST',asset),false);
 for(const suffix of ['../secret.json','.env','assets/private.pem','assets/../../index.html','assets/%2e%2e/index.html'])assert.equal(allowedPath('GET','/mariokart/leaderboard/'+f.event+'/game/'+suffix),false);
 assert.equal(allowedPath('GET','/mariokart/leaderboard/watch.js'),true);assert.equal(allowedPath('GET','/api/v1/mariokart/leaderboard/'+f.event+'/live'),true);
 assert.equal(allowedPath('GET','/learn/mariokart/watch'),false);assert.equal(allowedPath('GET','/learn/mariokart/game/index.html'),false);
 f.learning.settings(f.admin,f.id,{open:false});assert.equal((await f.rawRequest(null,asset)).status,404);
});

test('public Mario Kart entry page lists only published, enabled events with current owner access',async t=>{
 const f=await setup(t),url='/api/v1/mariokart/events';
 assert.equal((await f.rawRequest(null,'/mariokart')).status,200);
 assert.equal(allowedPath('GET','/mariokart'),true);assert.equal(allowedPath('GET',url),true);
 assert.deepEqual((await f.rawRequest(null,url)).body.events,[]);
 await f.call('/events/'+f.event+'/leaderboard','PUT',{enabled:true});
 const published=(await f.rawRequest(null,url)).body.events;assert.equal(published.length,1);assert.equal(published[0].id,f.event);
 assert.deepEqual(Object.keys(published[0]).sort(),['cc','course','id','title']);
 f.learning.settings(f.admin,f.id,{open:false});assert.deepEqual((await f.rawRequest(null,url)).body.events,[]);
});
