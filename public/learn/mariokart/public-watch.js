'use strict';
// Standalone renderer: no parent-window API, login, or gameplay writes.
(()=>{
 // Receiver sandboxes deliberately deny browser storage. Spectators need only
 // ephemeral presentation settings, never the upstream game's device identity.
 const memoryStorage=()=>{const values=new Map();return {getItem:key=>values.has(String(key))?values.get(String(key)):null,setItem:(key,value)=>values.set(String(key),String(value)),removeItem:key=>values.delete(String(key)),clear:()=>values.clear(),key:index=>[...values.keys()][index]??null,get length(){return values.size;}};};
 for(const name of ['localStorage','sessionStorage'])Object.defineProperty(window,name,{configurable:true,value:memoryStorage()});
 Object.defineProperty(document,'cookie',{configurable:true,get:()=>'',set(){}});
 // Mute final outputs without suspending clocks or changing the native context.
 if(window.AudioNode&&window.AudioDestinationNode){const connect=AudioNode.prototype.connect,outputs=new WeakMap();AudioNode.prototype.connect=function(destination,...args){if(destination instanceof AudioDestinationNode){let output=outputs.get(destination);if(!output){output=destination.context.createGain();output.gain.value=0;connect.call(output,destination);outputs.set(destination,output);}return connect.call(this,output,...args);}return connect.call(this,destination,...args);};}
 const NativeImage=window.Image;window.Image=class extends NativeImage{constructor(...args){super(...args);this.crossOrigin='anonymous';}};
 const create=document.createElement.bind(document),createNS=document.createElementNS.bind(document);
 document.createElement=(tag,...args)=>{const element=create(tag,...args);if(String(tag).toLowerCase()==='img')element.crossOrigin='anonymous';return element;};
 document.createElementNS=(ns,tag,...args)=>{const element=createNS(ns,tag,...args);if(String(tag).toLowerCase()==='img')element.crossOrigin='anonymous';return element;};
 // A TV needs one race camera, not four simultaneous split-screen renders.
 // Batch animation callbacks at 30 Hz without changing the game's real clock.
 const nativeFrame=window.requestAnimationFrame.bind(window),cancelFrame=window.cancelAnimationFrame.bind(window),frames=new Map();
 let frameId=0,animation=null,lastFrame=-Infinity;
 function animate(now){animation=null;if(now-lastFrame>=(stale?1000:1000/30)-1){lastFrame=now;const batch=[...frames];frames.clear();for(const [,callback]of batch)callback(now);}if(frames.size&&animation===null)animation=nativeFrame(animate);}
 window.requestAnimationFrame=callback=>{if(stopped)return 0;const id=++frameId;frames.set(id,callback);if(animation===null)animation=nativeFrame(animate);return id;};
 window.cancelAnimationFrame=id=>{frames.delete(id);if(!frames.size&&animation!==null){cancelFrame(animation);animation=null;}};
 const params=new URLSearchParams(location.search),event=params.get('event');
 let stopped=false,pending=false,timer=null,receive=null,heat=null,sequence=0,players=[],failures=0,lastSuccess=0,stale=null;
 function status(message){let label=document.getElementById('spectator-status');if(!label){label=document.createElement('div');label.id='spectator-status';label.style.cssText='position:fixed;top:0;left:0;right:0;z-index:10000;padding:6px 12px;background:#09101acc;color:white;font:14px system-ui;pointer-events:none';document.body.append(label);}if(label.textContent!==message)label.textContent=message;}
 function stop(message){
  if(stopped)return;stopped=true;clearTimeout(timer);if(animation!==null)cancelFrame(animation);animation=null;frames.clear();
  if(message){const label=document.createElement('p');label.textContent=message;document.body.replaceChildren(label);}
  if(parent!==window)parent.postMessage({type:'kart-watch-stopped',watchId:params.get('watchId')},'*');
 }
 async function poll(){
  if(stopped||pending||!receive)return;pending=true;
  try{
   const response=await fetch('/api/v1/mariokart/leaderboard/'+event+'/live',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8000)});
   const value=await response.json();if(!response.ok)throw Object.assign(Error(value.error||'Live view unavailable.'),{status:response.status});
   if(stopped)return;
   if(!value.heat){stop('Waiting for the next heat.');return;}
   const next=value.heat;
   if(heat!==next.id){
    if(heat){stop('Connecting to the next heat.');return;}
    heat=next.id;players=next.players.map(p=>p.id);
    receive({t:'start',you:players[0],code:event,players:next.players,course:value.event.course,seed:0});
    receive({t:'mesh'});
    for(const kart of window.__game.karts){kart.remote=true;kart.isPlayer=false;}
    const views=window.__game.views;
    for(const view of views.splice(1))view.hud?.remove();
    if(views[0]){views[0].rect=[0,0,1,1];views[0].cam.aspect=innerWidth/innerHeight;views[0].cam.updateProjectionMatrix();}
    window.dispatchEvent(new Event('resize'));
    receive({t:'data',from:0,msg:{t:'go'}});
    sequence=next.items.at(-1)?.sequence||0;
   }
   const connected=next.players.map(p=>p.id);
   for(const id of players)if(!connected.includes(id))receive({t:'left',id,why:'disconnected'});
   players=connected;
   for(const pose of next.poses)receive({t:'data',from:pose.from,msg:pose.msg});
   for(const item of next.items)if(item.sequence>sequence){receive({t:'data',from:item.from,msg:item.msg});sequence=item.sequence;}
   failures=0;lastSuccess=performance.now();stale?.remove();stale=null;
   status('LIVE · '+value.event.title+' · read-only spectator');
  }catch(error){
   if(stopped)return;
   if([400,401,403,404,409,410,423].includes(error.status)){stop(error.message);return;}
   failures++;status('Connection interrupted · reconnecting to the live race…');
   // Keep the loaded scene across transient failures; cover stale race data after
   // eight seconds. A fresh sample removes the cover without reloading assets.
   if(!lastSuccess||performance.now()-lastSuccess>=8000){if(!stale){stale=document.createElement('div');stale.style.cssText='position:fixed;inset:0;z-index:10001;background:#09101a;color:white;display:grid;place-items:center;font:18px system-ui';document.body.append(stale);}stale.textContent='Live race reconnecting…';}
  }finally{pending=false;if(!stopped)timer=setTimeout(poll,failures?Math.min(4000,500*2**Math.min(failures-1,3)):150);}

 }
 window.RoomGoblinKart={open(options,callback){receive=callback;poll();return {send(){},close(){stop();}};}};

 addEventListener('pagehide',()=>stop());
})();
