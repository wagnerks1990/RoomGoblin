'use strict';
const path=require('node:path');
const publicPage='/mariokart/leaderboard';
const publicApi='/api/v1/mariokart/leaderboard/';
const publicTransport=require('./learning-kart-public');
const publicRoute=publicTransport.route;
function registerKartPages(app,{learning,kart,publicDir,requestUser,isPublicRequest,teacher,wrap}){
 const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
 app.use((req,res,next)=>{let normalized;try{normalized=path.posix.normalize(decodeURIComponent(req.path).replace(/\\/g,'/').replace(/\/{2,}/g,'/'));}catch{return next();}if(/^\/learn\/mariokart(?:\/|$)/i.test(normalized)&&normalized!==req.path)return res.sendStatus(404);next();});
 // Old copied board links are public read-only aliases, not teacher pages.
 app.get('/learn/mariokart/board',wrap((req,res)=>{const e=kart.portal.publicEvent(req.query.event);if(e.activity_id!==req.query.activity)fail(404,'Race board not found.');res.setHeader('Cache-Control','no-store');res.redirect(302,'/mariokart?'+new URLSearchParams({event:e.id,...(req.query.view==='live'?{view:'live'}:{})}));}));
 app.use('/learn/mariokart',(req,res,next)=>{if(isPublicRequest(req))return res.sendStatus(404);const user=requestUser(req);if(!learning.store.authEnabled()||!user||!teacher(user))return res.redirect(302,'/learn');res.setHeader('Cache-Control','no-store');next();});
 const files=[['/learn/mariokart','mariokart/index.html'],['/learn/mariokart/','mariokart/index.html'],['/learn/mariokart/app.js','mariokart/app.js'],['/learn/mariokart/style.css','mariokart/style.css'],['/learn/mariokart/watch','mariokart/watch.html'],['/learn/mariokart/watch.js','mariokart/watch.js'],['/learn/mariokart/play/app.js','kart-scorm/game-host.js'],['/learn/mariokart/play/kart-client.js','kart-scorm/kart-client.js'],['/learn/mariokart/play/style.css','kart-scorm/game-host.css']];
 if(publicDir)for(const [route,file]of files)app.get(route,(req,res)=>res.sendFile(path.join(publicDir,file)));
 if(publicDir){
  app.get('/learn/mariokart/play/',wrap((req,res)=>{learning.activity(requestUser(req),req.query.activity,true);const params=new URLSearchParams({activity:req.query.activity,...(req.query.event?{event:req.query.event}:{})});const html=require('node:fs').readFileSync(path.join(publicDir,'kart-scorm/game-host.html'),'utf8').replace('src="kart-config.js"','src="kart-config.js?'+params.toString().replace(/&/g,'&amp;')+'"');res.type('html').send(html);}));
  app.get('/learn/mariokart/play/kart-config.js',wrap((req,res)=>{const user=requestUser(req),id=req.query.activity;learning.activity(user,id,true);if(req.query.event)kart.event(user,id,req.query.event,true);const origin=learning.platform.settings().publicOrigin;if(!origin)fail(409,'Configure the student Assignment API first.');res.type('js').send('window.ROOMGOBLIN_KART='+JSON.stringify({teacher:true,origin,activityId:id,eventId:req.query.event||null,build:'mk64js-v0.0.17-rg1'}).replace(/</g,'\\u003c')+';');}));
  // Reviewed local asset tree only, inside persistent data. Never proxy arbitrary URLs.
  const root=path.join(learning.store.dataDir,'learning-kart','mk64js-v0.0.17-rg1','game');
  for(const prefix of ['/learn/mariokart/game','/learn/mariokart/play/game'])app.use(prefix,require('express').static(root,{dotfiles:'deny',fallthrough:false,index:false,redirect:false}));
 }
 app.use(['/api/v1/mariokart/leaderboard','/api/v1/mariokart/events'],require('express-rate-limit').rateLimit({windowMs:60000,limit:6000,standardHeaders:true,legacyHeaders:false}));
 app.use(wrap((req,res,next)=>{
  const route=publicRoute(req.method,req.path);if(!route)return next();
  publicTransport.headers(res);
  const root=path.join(learning.store.dataDir,'learning-kart','mk64js-v0.0.17-rg1','game');
  if(route.catalog)return res.json({ok:true,events:kart.portal.publicCatalog()});
  if(route.watch){
   const e=kart.portal.publicEvent(req.query.event),file=publicTransport.assetFile(root,'index.html');
   if(!file)fail(503,'Local race graphics are not installed.');
   const prefix=publicPage+'/'+e.id+'/game/';
   let html=require('node:fs').readFileSync(file,'utf8').replace('<script src="kart-bridge.js"></script>','');
   html=html.replaceAll('<img ','<img crossorigin="anonymous" ').replace('<head>','<head><base href="'+prefix+'"><script src="'+publicPage+'/watch.js"></script>');
   return res.type('html').send(html);
  }
  if(route.asset){
   kart.portal.publicEvent(route.eventId);
   const file=publicTransport.assetFile(root,route.asset);if(!file)fail(404,'Game asset not found.');
   if(route.asset==='index.html')return res.sendStatus(404);
   if(/^assets\/index-[A-Za-z0-9_-]+\.js$/.test(route.asset)){
    const code=require('node:fs').readFileSync(file,'utf8');
    if(!code.includes('parent.RoomGoblinKart'))fail(503,'Unsupported spectator graphics build.');
    return res.type('js').send(code.replaceAll('parent.RoomGoblinKart','window.RoomGoblinKart'));
   }
   return res.sendFile(file);
  }
  if(route.eventId)return res.json({ok:true,...(route.snapshot?kart.portal.publicSnapshot(route.eventId):kart.portal.publicBoard(route.eventId))});
  return publicDir?res.sendFile(path.join(publicDir,route.file)):res.sendStatus(404);
 }));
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
