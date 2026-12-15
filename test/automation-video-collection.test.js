"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const display=fs.readFileSync('public/display/index.html','utf8');
function fixture(options={}){
 const video={load(){this.loads=(this.loads||0)+1}},session={video,playbackOperation:0,spec:{videos:['/media/a.mp4','/media/b.mp4'],url:'/media/a.mp4',...options}};
 const context={activeMediaSession:session,authorizeAssetUrl:url=>url+'?signed',authorizeMediaUrl:url=>url,location:{origin:'http://localhost'}};
 vm.createContext(context);vm.runInContext(display.slice(display.indexOf('function advanceVideoCollection('),display.indexOf('function configureVideoSession(')),context);
 return {video,session,advance:()=>context.advanceVideoCollection(video)};
}
test('collection advances in order with fresh asset authorization and keeps playback options',()=>{
 const {advance,session,video}=fixture({volume:.3,muted:true});assert.equal(advance(),true);assert.equal(video.src,'/media/b.mp4?signed');assert.equal(session.spec.volume,.3);assert.equal(session.spec.muted,true);assert.equal(advance(),false);assert.equal(video.loads,1);
});
test('looping collection returns to first video without rerunning automation',()=>{
 const {advance,session,video}=fixture({collectionLoop:true});advance();assert.equal(advance(),true);assert.equal(video.src,'/media/a.mp4?signed');assert.equal(session.collectionIndex,0);
});
test('stale player cannot advance a replacement session',()=>{
 const {session,advance}=fixture();session.video={};assert.equal(advance(),false);
});
test('full videos advance only on ended, optional clip timing uses playback position',()=>{
 assert.match(display,/current\.videos&&current\.playEntireVideo===false&&video\.currentTime/);
 assert.match(display,/video\.onended=\(\)=>\{if\(!ownsSession\(\)\)return;if\(advanceVideoCollection\(video\)\)return/);
});
const server=fs.readFileSync('src/server.js','utf8');
test('dispatch validates collection bounds, uploaded URLs, flags and timing',()=>{
 const context={displayAudio:{},displayMedia:{},safeMediaUrl:v=>String(v)};vm.createContext(context);
 const start=server.indexOf('function validateCommandForDispatch('),end=server.indexOf('\n// -----------------------------------------------------------------------------',start);
 vm.runInContext('const URL_BEARING_DISPLAY_COMMANDS=new Set(["display.video"]);'+server.slice(start,end),context);
 const validate=p=>context.validateCommandForDispatch({id:'test',type:'display.video',payload:{url:'/media/a.mp4',...p}}).payload;
 assert.throws(()=>validate({videos:[]}),/100/);assert.throws(()=>validate({videos:['https://evil.invalid/a.mp4']}),/uploaded/);
 assert.throws(()=>validate({videos:['/media/a.mp4'],collectionLoop:'true'}),/boolean/);
 assert.throws(()=>validate({videos:['/media/a.mp4'],videoSeconds:Infinity}),/86400/);
 const p=validate({videos:['/media/a.mp4'],collectionLoop:true,playEntireVideo:true});assert.equal(p.loop,false);assert.equal(p.collectionLoop,true);
});
test('collection autoplay resumes following an operator-started first video',()=>{
 const {advance,session}=fixture({autoplay:false});advance();assert.equal(session.spec.autoplay,true);
});
test('replayed collection configuration preserves position and manual-start continuation',()=>{
 const handlers={},calls=[],video={dataset:{},currentTime:19,addEventListener:(name,fn)=>{handlers[name]=fn},load(){},pause(){}};
 const context={activeMediaSession:null,reportMediaStatus(){},startVideoPlayback:async(...args)=>calls.push(args),renewVideoAccess(){},badge:{},id:'test',ws:{readyState:1,send(){}},authorizeAssetUrl:x=>x,authorizeMediaUrl:x=>x,location:{origin:'http://localhost'}};
 vm.createContext(context);const start=display.indexOf('function advanceVideoCollection('),end=display.indexOf('function applyMediaControl(',start);vm.runInContext(display.slice(start,end),context);
 const spec={videos:['/media/a.mp4','/media/b.mp4'],url:'/media/a.mp4',autoplay:false,sessionId:'saved'};
 context.configureVideoSession(video,spec);context.advanceVideoCollection(video);
 // A state poll can reapply the saved autoplay flag between load and canplay.
 context.configureVideoSession(video,{...context.activeMediaSession.spec,autoplay:false});assert.equal(video.currentTime,19);
 video.oncanplay();assert.equal(calls.length,1);assert.equal(calls[0][3],true);
 context.activeMediaSession.operatorPaused=true;video.oncanplay();assert.equal(calls[1][3],false);
});
