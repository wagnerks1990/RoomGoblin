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
 const app=express();app.get('/kart-config.js',(_,res)=>res.type('js').send('window.ROOMGOBLIN_KART='+JSON.stringify({origin:'http://localhost:'+port,activityId,enrollmentKey:key,build:'mk64js-v0.0.17-rg1'})+';'));
 app.get('/qa/state',(_,res)=>res.json({events:f.learning.kart.list(f.admin,activityId,true),participants:f.store.db.prepare('SELECT COUNT(*) n FROM learning_direct_participants').get().n}));
 app.post('/qa/start',(req,res)=>{if(req.get('x-kart-qa')!=='1')return res.sendStatus(403);try{res.json(f.learning.kart.action(f.admin,activityId,eventId,'start'));}catch(e){res.status(e.status||500).json({error:e.message});}});
 app.use(express.static(source));const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
 console.log(JSON.stringify({url:'http://127.0.0.1:'+server.address().port,teacherUrl:f.base,socketOrigin:'http://localhost:'+port,activityId,eventId}));
 process.on('SIGINT',()=>process.exit());process.on('SIGTERM',()=>process.exit());
})().catch(e=>{console.error(e);process.exit(1);});
