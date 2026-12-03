'use strict';
(async()=>{
 const params=new URLSearchParams(location.search),activity=params.get('activity'),event=params.get('event'),frame=document.getElementById('game'),status=document.getElementById('status');let ws=null,ping=null,stopped=false;
 const say=s=>status.textContent=s;
 const api=async(path,body)=>{const response=await fetch('/api/v1/learning/teacher/activities/'+activity+'/kart/'+path,{method:body?'POST':'GET',credentials:'same-origin',headers:{'Content-Type':'application/json','X-RoomGoblin-Learning':'1'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});const result=await response.json();if(!response.ok)throw Error(result.error||'Watch connection failed.');return result;};
 function stop(){stopped=true;clearInterval(ping);ws?.close();frame.removeAttribute('src');if(parent!==window)parent.postMessage({type:'kart-watch-stopped',watchId:params.get('watchId')},location.origin);}
 try{
  const [credential,monitor]=await Promise.all([api('credential',{role:'watch'}),api('monitor')]);const e=monitor.events.find(x=>x.id===event);if(!e||e.heat?.status!=='racing')throw Error('This heat is not racing.');
  window.RoomGoblinKart={open(options,receive){
   const url=new URL(credential.origin);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.pathname='/api/v1/learning/direct/activities/'+activity+'/kart/socket';ws=new WebSocket(url.href);
   ws.onopen=()=>{ws.send(JSON.stringify({t:'watch',token:credential.token,eventId:event}));ping=setInterval(()=>{if(ws.readyState===1)ws.send(JSON.stringify({t:'ping'}));},4000);};
   ws.onmessage=message=>{const m=JSON.parse(message.data);receive(m);if(m.t==='mesh'){for(const k of frame.contentWindow.__game.karts){k.remote=true;k.isPlayer=false;}}
    if(m.t==='data'&&m.msg?.t==='go')say('LIVE · '+e.title+' · read-only spectator');
    if(m.t==='ended'){say('Heat '+m.status+'. Close the viewer to choose another race.');stop();}
    if(m.t==='error'){say(m.message);stop();}
   };
   ws.onclose=()=>{if(!stopped){say('Watch connection closed. Reopen the viewer to reconnect.');stop();}};ws.onerror=()=>say('Unable to connect to the race relay.');
   return {send(){},close(){stop();}};
  }};
  frame.src='/learn/mariokart/game/index.html?'+new URLSearchParams({track:e.course,cc:e.cc,mode:'vs',players:e.seats,char:'mario',graphics:240,'3d':'2d',jump:'jump'});
 }catch(error){say(error.message);stop();}
 addEventListener('message',message=>{if(message.source===frame.contentWindow&&message.data?.type==='kart-ready')frame.contentWindow.kartResume?.();});
 addEventListener('beforeunload',stop);
 addEventListener('pagehide',stop);
})();
