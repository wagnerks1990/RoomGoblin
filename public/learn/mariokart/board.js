"use strict";
(()=>{
 const params=new URLSearchParams(location.search),id=params.get('event'),activity=params.get('activity');
 const privateView=location.pathname==='/learn/mariokart/board',liveView=privateView&&params.get('view')==='live';
 const $=id=>document.getElementById(id),node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;};
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
 const courses={luigi:'Luigi Raceway',moomoo:'Moo Moo Farm',koopa:'Koopa Troopa Beach',kalimari:'Kalimari Desert',toad:'Toad’s Turnpike',frappe:'Frappe Snowland',choco:'Choco Mountain',mario:'Mario Raceway',wario:'Wario Stadium',sherbet:'Sherbet Land',royal:'Royal Raceway',bowser:'Bowser’s Castle',dk:'D.K.’s Jungle Parkway',yoshi:'Yoshi Valley',banshee:'Banshee Boardwalk',rainbow:'Rainbow Road'};
 const time=ms=>ms==null?'—':(ms/1000).toFixed(3)+'s';
 let busy=false,heat=null,stopped=false,watchId=0;
 document.body.classList.toggle('with-live',liveView);$('live-panel').hidden=!liveView;
 function clearLive(){watchId++;heat=null;$('live-game').removeAttribute('src');$('live-game').hidden=true;}
 function render(value){
  const {event,stats,live}=value;
  $('title').textContent=event.title;$('course').textContent=(courses[event.course]||event.course)+' · '+event.cc+'cc · MARIO KART 64';
  const counts=[['On the grid',live.players.length],['Next heat',live.queued],['Available online',live.available],['Recorded finishes',stats.reduce((n,s)=>n+s.finishes,0)]];
  $('totals').replaceChildren(...counts.map(([label,value])=>{const box=node('div',undefined,'total');box.append(node('strong',value),node('span',label));return box;}));
  const podium=stats.filter(s=>s.finishes>0).slice(0,3);
  $('podium').replaceChildren(...podium.map((s,i)=>{const card=node('div',undefined,'podium-card');card.append(node('span',['1st','2nd','3rd'][i],'rank'),node('strong',s.alias),node('p',s.wins+' wins · '+time(s.bestMs)));return card;}));
  const table=node('table'),head=node('thead'),tr=node('tr');
  for(const label of ['Rank','Driver','Races','Finishes','Wins','Podiums','DNF','Best time'])tr.append(node('th',label));head.append(tr);table.append(head);const body=node('tbody');
  stats.forEach((s,i)=>{const row=node('tr');for(const v of [i+1,s.alias,s.races,s.finishes,s.wins,s.podiums,s.dnf,time(s.bestMs)])row.append(node('td',v));body.append(row);});table.append(body);
  $('board').replaceChildren(stats.length?table:node('p','No recorded heats yet. The first completed heat starts the standings.','empty'));
  $('heat-status').textContent=live.status.toUpperCase();
  $('drivers').replaceChildren(...(live.players.length?live.players.map(m=>{const card=node('div',undefined,'driver');card.append(node('strong',m.alias),node('span','Seat '+m.seat+' · '+(m.character||'Driver')));return card;}):[node('p','Waiting for drivers to join multiplayer.','empty')]));
  if(liveView){
   if(live.status==='racing'&&live.heatId){
    $('live-status').textContent='Read-only game spectator · follows each new heat automatically';
    if(heat!==live.heatId){heat=live.heatId;watchId++;$('live-game').src='/learn/mariokart/watch?'+new URLSearchParams({activity,event:id,watchId:String(watchId)});$('live-game').hidden=false;}
   }else{clearLive();$('live-status').textContent=live.status==='loading'?'Drivers are loading. Live game opens when the race starts.':'Waiting for the next race. Standings continue to update.';}
  }
 }
 async function refresh(){
  if(busy||stopped)return;busy=true;
  try{
   if(!uuid.test(id||'')||privateView&&!uuid.test(activity||''))throw Error('Open a board link from the teacher race desk.');
   const url=privateView?'/api/v1/learning/teacher/activities/'+activity+'/kart/monitor':'/api/v1/mariokart/leaderboard/'+id;
   const response=await fetch(url,{credentials:privateView?'same-origin':'omit',cache:'no-store',signal:AbortSignal.timeout(12000)}),result=await response.json();
   if(!response.ok)throw Error(result.error||'Standings unavailable.');
   let value=result;
   if(privateView){const e=result.events.find(e=>e.id===id);if(!e)throw Error('Race event unavailable.');value={event:e,stats:e.stats,live:{status:e.enabled?e.heat?.status||'waiting':'disabled',heatId:e.heat?.id,players:e.players,queued:e.queue.length,available:e.available.length}};}
   if(stopped)return;render(value);$('status').textContent='Connected · updated '+new Date().toLocaleTimeString();
  }catch(error){clearLive();for(const key of ['board','podium','drivers','totals'])$(key).replaceChildren();$('title').textContent='Standings unavailable';$('course').textContent='';$('heat-status').textContent='UNAVAILABLE';$('status').textContent=error.message;$('live-status').textContent='Live game unavailable. Waiting to reconnect.';}
  finally{busy=false;}
 }
 addEventListener('message',message=>{if(message.origin===location.origin&&message.source===$('live-game').contentWindow&&message.data?.type==='kart-watch-stopped'&&message.data.watchId===String(watchId))heat=null;});
 refresh();const timer=setInterval(refresh,5000);addEventListener('pagehide',()=>{stopped=true;clearInterval(timer);clearLive();});
})();
