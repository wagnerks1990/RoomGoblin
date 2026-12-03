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
 const params=new URLSearchParams(location.search),event=params.get('event');
 let stopped=false,pending=false,timer=null,receive=null,heat=null,sequence=0,players=[];
 function status(message){let label=document.getElementById('spectator-status');if(!label){label=document.createElement('div');label.id='spectator-status';label.style.cssText='position:fixed;top:0;left:0;right:0;z-index:10000;padding:6px 12px;background:#09101acc;color:white;font:14px system-ui;pointer-events:none';document.body.append(label);}label.textContent=message;}
 function stop(message){
  if(stopped)return;stopped=true;clearInterval(timer);
  if(message){const label=document.createElement('p');label.textContent=message;document.body.replaceChildren(label);}
  if(parent!==window)parent.postMessage({type:'kart-watch-stopped',watchId:params.get('watchId')},'*');
 }
 async function poll(){
  if(stopped||pending||!receive)return;pending=true;
  try{
   const response=await fetch('/api/v1/mariokart/leaderboard/'+event+'/live',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8000)});
   const value=await response.json();if(!response.ok)throw Error(value.error||'Live view unavailable.');
   if(stopped)return;
   if(!value.heat)throw Error('Waiting for the next heat.');
   const next=value.heat;
   if(heat!==next.id){
    if(heat)throw Error('Connecting to the next heat.');
    heat=next.id;players=next.players.map(p=>p.id);
    receive({t:'start',you:players[0],code:event,players:next.players,course:value.event.course,seed:0});
    receive({t:'mesh'});
    for(const kart of window.__game.karts){kart.remote=true;kart.isPlayer=false;}
    receive({t:'data',from:0,msg:{t:'go'}});
    sequence=next.items.at(-1)?.sequence||0;
   }
   const connected=next.players.map(p=>p.id);
   for(const id of players)if(!connected.includes(id))receive({t:'left',id,why:'disconnected'});
   players=connected;
   for(const pose of next.poses)receive({t:'data',from:pose.from,msg:pose.msg});
   for(const item of next.items)if(item.sequence>sequence){receive({t:'data',from:item.from,msg:item.msg});sequence=item.sequence;}
   status('LIVE · '+value.event.title+' · read-only spectator');
  }catch(error){stop(error.message);}
  finally{pending=false;}
 }
 window.RoomGoblinKart={open(options,callback){receive=callback;poll();timer=setInterval(poll,250);return {send(){},close(){stop();}};}};

 addEventListener('pagehide',()=>stop());
})();
