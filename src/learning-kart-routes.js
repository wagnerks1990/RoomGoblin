'use strict';
const path=require('node:path');
const publicPage='/mariokart/leaderboard';
const publicApi='/api/v1/mariokart/leaderboard/';
const uuid='[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
function publicRoute(method,value){if(method!=='GET'||typeof value!=='string'||value.includes('%')||value.includes('\\'))return null;if([publicPage,publicPage+'/'].includes(value))return {file:'mariokart/board.html'};if(value===publicPage+'/board.js')return {file:'mariokart/board.js'};if(value===publicPage+'/board.css')return {file:'mariokart/board.css'};const m=new RegExp('^'+publicApi+'('+uuid+')$').exec(value);return m?{eventId:m[1]}:null;}
function registerKartPages(app,{learning,kart,publicDir,requestUser,isPublicRequest,teacher,wrap}){
 const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
 app.use((req,res,next)=>{let normalized;try{normalized=path.posix.normalize(decodeURIComponent(req.path).replace(/\\/g,'/').replace(/\/{2,}/g,'/'));}catch{return next();}if(/^\/learn\/mariokart(?:\/|$)/i.test(normalized)&&normalized!==req.path)return res.sendStatus(404);next();});
 app.use('/learn/mariokart',(req,res,next)=>{if(isPublicRequest(req))return res.sendStatus(404);const user=requestUser(req);if(!learning.store.authEnabled()||!user||!teacher(user))return res.redirect(302,'/learn');res.setHeader('Cache-Control','no-store');next();});
 const files=[['/learn/mariokart','mariokart/index.html'],['/learn/mariokart/','mariokart/index.html'],['/learn/mariokart/app.js','mariokart/app.js'],['/learn/mariokart/style.css','mariokart/style.css'],['/learn/mariokart/watch','mariokart/watch.html'],['/learn/mariokart/watch.js','mariokart/watch.js'],['/learn/mariokart/play/app.js','kart-scorm/game-host.js'],['/learn/mariokart/play/kart-client.js','kart-scorm/kart-client.js'],['/learn/mariokart/play/style.css','kart-scorm/game-host.css']];
 if(publicDir)for(const [route,file]of files)app.get(route,(req,res)=>res.sendFile(path.join(publicDir,file)));
 if(publicDir)app.get('/learn/mariokart/board',wrap((req,res)=>{kart.event(requestUser(req),req.query.activity,req.query.event,true);res.sendFile(path.join(publicDir,'mariokart/board.html'));}));
 if(publicDir){
  app.get('/learn/mariokart/play/',wrap((req,res)=>{learning.activity(requestUser(req),req.query.activity,true);const params=new URLSearchParams({activity:req.query.activity,...(req.query.event?{event:req.query.event}:{})});const html=require('node:fs').readFileSync(path.join(publicDir,'kart-scorm/game-host.html'),'utf8').replace('src="kart-config.js"','src="kart-config.js?'+params.toString().replace(/&/g,'&amp;')+'"');res.type('html').send(html);}));
  app.get('/learn/mariokart/play/kart-config.js',wrap((req,res)=>{const user=requestUser(req),id=req.query.activity;learning.activity(user,id,true);if(req.query.event)kart.event(user,id,req.query.event,true);const origin=learning.platform.settings().publicOrigin;if(!origin)fail(409,'Configure the student Assignment API first.');res.type('js').send('window.ROOMGOBLIN_KART='+JSON.stringify({teacher:true,origin,activityId:id,eventId:req.query.event||null,build:'mk64js-v0.0.17-rg1'}).replace(/</g,'\\u003c')+';');}));
  // Reviewed local asset tree only, inside persistent data. Never proxy arbitrary URLs.
  const root=path.join(learning.store.dataDir,'learning-kart','mk64js-v0.0.17-rg1','game');
  for(const prefix of ['/learn/mariokart/game','/learn/mariokart/play/game'])app.use(prefix,require('express').static(root,{dotfiles:'deny',fallthrough:false,index:false,redirect:false}));
 }
 app.use(wrap((req,res,next)=>{const route=publicRoute(req.method,req.path);if(!route)return next();res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');if(route.eventId)return res.json({ok:true,...kart.portal.publicBoard(route.eventId)});return publicDir?res.sendFile(path.join(publicDir,route.file)):res.sendStatus(404);}));
}
function registerKartApi(app,{api,learning,kart,requireTeacher,wrap}){
 const prefix=api+'/teacher/activities/:id/kart';
 app.get(api+'/teacher/kart',requireTeacher,wrap((req,res)=>{const activities=[];for(const c of learning.portal.catalog(req.learner))for(const a of learning.db.prepare("SELECT id,title,(SELECT COUNT(*) FROM learning_kart_events e WHERE e.activity_id=learning_activities.id) eventCount FROM learning_activities WHERE class_id=? AND template_id='scorm-connector-v1' ORDER BY created_at DESC").all(c.id))activities.push({...a,classId:c.id,classTitle:c.title});activities.sort((a,b)=>b.eventCount-a.eventCount||a.title.localeCompare(b.title));res.json({ok:true,activities});}));
 app.get(prefix+'/monitor',requireTeacher,wrap((req,res)=>res.json({ok:true,...kart.portal.monitor(req.learner,req.params.id)})));
 app.post(prefix+'/default-event',requireTeacher,wrap((req,res)=>res.json({ok:true,id:kart.defaultEvent(req.learner,req.params.id)})));
 app.post(prefix+'/credential',requireTeacher,wrap((req,res)=>res.json({ok:true,...kart.portal.credential(req.learner,req.params.id,req.body.role),origin:learning.platform.settings().publicOrigin})));
 app.post(prefix+'/events/:eventId/queue',requireTeacher,wrap((req,res)=>{kart.portal.queueEdit(req.learner,req.params.id,req.params.eventId,req.body);res.json({ok:true});}));
 app.put(prefix+'/events/:eventId/leaderboard',requireTeacher,wrap((req,res)=>{kart.portal.publish(req.learner,req.params.id,req.params.eventId,req.body.enabled);res.json({ok:true});}));
}
module.exports={registerKartPages,registerKartApi,publicRoute,publicPage,publicApi};
