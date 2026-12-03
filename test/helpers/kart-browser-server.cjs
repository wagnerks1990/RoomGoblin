'use strict';
// Synthetic loopback-only integration harness. Never imported by the application.
const express=require('express'),path=require('node:path'),fs=require('node:fs');
const {fixture}=require('./learning-fixture');
const {createStudentGateway}=require('../../src/learning-public');
(async()=>{
 const f=await fixture(),source=path.resolve(process.argv[2]);
 const activityId=f.learning.portal.createAssignment(f.admin,f.classId,{title:'Synthetic kart CFU',points:50});f.learning.platform.configure(f.admin,activityId,{points:50});const key=f.learning.direct.issue(f.admin,activityId);
 const gateway=createStudentGateway({app:f.app,store:f.store,kart:f.learning.kart,allowLoopbackHttp:true});await new Promise(r=>gateway.listen(0,'127.0.0.1',r));const port=gateway.address().port;
 f.store.setPreference('learning.platform',{publicEnabled:true,publicOrigin:'https://localhost:'+port});
 const eventId=f.learning.kart.create(f.admin,activityId,{title:'Synthetic classroom race',course:'luigi',cc:100,seats:Number(process.argv[3])||4});f.learning.kart.lobbyWaitMs=60000;
 const assetRoot=path.join(f.store.dataDir,'learning-kart','mk64js-v0.0.17-rg1');fs.mkdirSync(assetRoot,{recursive:true});fs.symlinkSync(path.join(source,'game'),path.join(assetRoot,'game'),process.platform==='win32'?'junction':'dir');
 const commands=[];
 const operator=(req,res,next)=>{const cookie=String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('classroom_hub_session='));const user=f.store.sessionUser(cookie?.split('=')[1]);if(!user||!f.learning.teacherCapability(user))return res.sendStatus(403);next();};
 const displayDevices={tv1:{name:'TV 1',enabled:true},tv2:{name:'TV 2',enabled:true},disabled:{name:'Disabled screen',enabled:false}};
 f.app.use('/shared',express.static(path.join(__dirname,'../../public/shared')));
 f.app.get('/api/v1/devices',operator,(_,res)=>res.json({ok:true,devices:displayDevices,status:{tv1:{online:true},tv2:{online:false}}}));
 f.app.post('/api/v1/commands',operator,(req,res)=>{try{require('../../public/shared/leaderboard-display').pathFor(req.body.payload.leaderboard);if(req.body.payload.leaderboard.kind==='mariokart')f.learning.kart.portal.publicBoard(req.body.payload.leaderboard.event);if(!Array.isArray(req.body.target)||!req.body.target.length||req.body.target.some(id=>!displayDevices[id]?.enabled))throw Error('Invalid targets');commands.push(req.body);res.json({ok:true,deliveries:{websocket:req.body.target.filter(id=>id==='tv1')},warnings:[]});}catch(error){res.status(400).json({ok:false,error:error.message});}});
 f.app.get('/qa/commands',operator,(_,res)=>res.json({commands}));
 const app=express();app.get('/kart-config.js',(_,res)=>res.type('js').send('window.ROOMGOBLIN_KART='+JSON.stringify({origin:'http://localhost:'+port,activityId,enrollmentKey:key,build:'mk64js-v0.0.17-rg1'})+';'));
 app.get('/qa/state',(_,res)=>res.json({events:f.learning.kart.list(f.admin,activityId,true),participants:f.store.db.prepare('SELECT COUNT(*) n FROM learning_direct_participants').get().n}));
 app.post('/qa/start',(req,res)=>{if(req.get('x-kart-qa')!=='1')return res.sendStatus(403);try{res.json(f.learning.kart.action(f.admin,activityId,eventId,'start'));}catch(e){res.status(e.status||500).json({error:e.message});}});
 app.get('/qa/receiver',(_,res)=>res.type('html').send('<!doctype html><html><body style="margin:0;background:black"><iframe id="screen" style="width:100vw;height:100vh;border:0" sandbox="allow-scripts allow-forms allow-presentation" src="'+f.base+'/mariokart/leaderboard?event='+eventId+'&amp;view=live&amp;display=1"></iframe></body></html>'));
 app.use(express.static(source));const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
 // Isolate public-view rendering from upstream driving physics in this mode.
 if(process.argv[4]==='synthetic-drivers'){
  const {WebSocket}=require('ws'),crypto=require('node:crypto'),drivers=[];
  for(let i=0;i<2;i++){
   const token=crypto.randomBytes(32).toString('hex');f.learning.direct.enroll(activityId,key,{participantToken:token,reportedId:'synthetic-public-'+i,name:'Racer'+i+' PRIVATE-LAST'});
   const ws=new WebSocket('ws://127.0.0.1:'+port+'/api/v1/learning/direct/activities/'+activityId+'/kart/socket',{headers:{Host:'localhost:'+port,'X-Forwarded-Proto':'https'}});
   ws.on('message',raw=>{const m=JSON.parse(raw);if(m.t==='start')ws.send(JSON.stringify({t:'ready'}));if(m.t==='mesh')ws.send(JSON.stringify({t:'data',msg:{t:'ready'}}));});
   await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject);});ws.send(JSON.stringify({t:'auth',token,eventId,char:i?'luigi':'mario'}));drivers.push(ws);
  }
  const began=Date.now();setInterval(()=>{for(const [i,ws]of drivers.entries())if(ws.readyState===1)ws.send(JSON.stringify({t:'data',msg:{t:'p',s:22+i*4+(Date.now()-began)/500,d:0,psi:0,v:2,y:0,air:0,dr:0,b:0,sp:0,sv:0,c:0,f:-1}}));},100).unref();
  for(let i=0;i<100&&f.learning.kart.rooms.get(eventId)?.status!=='racing';i++)await new Promise(resolve=>setTimeout(resolve,20));
  if(f.learning.kart.rooms.get(eventId)?.status!=='racing')throw Error('Synthetic drivers did not start');
 }
 console.log(JSON.stringify({url:'http://127.0.0.1:'+server.address().port,teacherUrl:f.base,socketOrigin:'http://localhost:'+port,activityId,eventId}));
 process.on('SIGINT',()=>process.exit());process.on('SIGTERM',()=>process.exit());
})().catch(e=>{console.error(e);process.exit(1);});
