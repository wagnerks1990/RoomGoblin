"use strict";
(()=>{
 const params=new URLSearchParams(location.search),id=params.get('event');
 const liveView=params.get('view')==='live',tvView=params.get('display')==='1'||window.self!==window.top;
 document.body.classList.toggle('tv-board',tvView);
 const $=id=>document.getElementById(id),node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;};
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
 const courses={luigi:'Luigi Raceway',moomoo:'Moo Moo Farm',koopa:'Koopa Troopa Beach',kalimari:'Kalimari Desert',toad:'Toad’s Turnpike',frappe:'Frappe Snowland',choco:'Choco Mountain',mario:'Mario Raceway',wario:'Wario Stadium',sherbet:'Sherbet Land',royal:'Royal Raceway',bowser:'Bowser’s Castle',dk:'D.K.’s Jungle Parkway',yoshi:'Yoshi Valley',banshee:'Banshee Boardwalk',rainbow:'Rainbow Road'};
 const time=ms=>ms==null?'—':(ms/1000).toFixed(3)+'s';
 let busy=false,heat=null,stopped=false,watchId=0,boardPage=0,lastValue=null,lastSuccess=0,renderSignature='';
 let catalogSignature='';
 $('choose-board').onsubmit=event=>{event.preventDefault();location.assign('/mariokart?'+new URLSearchParams({event:$('race-event').value,...($('race-view').value==='live'?{view:'live'}:{})}));};
 document.body.classList.toggle('with-live',liveView);$('live-panel').hidden=!liveView;
 function clearLive(){watchId++;heat=null;$('live-game').removeAttribute('src');$('live-game').hidden=true;}
 function render(value){
  lastValue=value;syncLive(value);const signature=JSON.stringify([value,boardPage]);if(signature===renderSignature)return;renderSignature=signature;const {event,stats,live}=value;
  $('title').textContent=event.title;$('course').textContent=(courses[event.course]||event.course)+' · '+event.cc+'cc · MARIO KART 64';
  const counts=[['On the grid',live.players.length],['Next heat',live.queued],['Available online',live.available],['Recorded finishes',stats.reduce((n,s)=>n+s.finishes,0)]];
  $('totals').replaceChildren(...counts.map(([label,value])=>{const box=node('div',undefined,'total');box.append(node('strong',value),node('span',label));return box;}));
  const podium=stats.filter(s=>s.finishes>0).slice(0,3);
  $('podium').replaceChildren(...podium.map((s,i)=>{const card=node('div',undefined,'podium-card');card.append(node('span',['1st','2nd','3rd'][i],'rank'),node('strong',s.alias),node('p',s.wins+' wins · '+time(s.bestMs)));return card;}));
  const table=node('table'),head=node('thead'),tr=node('tr');
  for(const label of ['Rank','Driver','Races','Finishes','Wins','Podiums','DNF','Best time'])tr.append(node('th',label));head.append(tr);table.append(head);const body=node('tbody');
  const pageCount=Math.max(1,Math.ceil(stats.length/8));boardPage%=pageCount;
  const offset=tvView?boardPage*8:0,visible=tvView?stats.slice(offset,offset+8):stats;
  visible.forEach((s,i)=>{const row=node('tr');for(const v of [offset+i+1,s.alias,s.races,s.finishes,s.wins,s.podiums,s.dnf,time(s.bestMs)])row.append(node('td',v));body.append(row);});table.append(body);
  $('board').replaceChildren(stats.length?table:node('p','No recorded heats yet. The first completed heat starts the standings.','empty'));
  $('heat-status').textContent=live.status.toUpperCase();
  $('drivers').replaceChildren(...(live.players.length?live.players.map(m=>{const card=node('div',undefined,'driver');card.append(node('strong',m.alias),node('span','Seat '+m.seat+' · '+(m.character||'Driver')));return card;}):[node('p','Waiting for drivers to join multiplayer.','empty')]));
 }
 function syncLive(value){const {event,live}=value;
  if(liveView){
   if(live.status==='racing'&&live.heatId){
    $('live-status').textContent='Read-only game spectator · follows each new heat automatically';
    if(heat!==live.heatId){heat=live.heatId;watchId++;$('live-game').src='/mariokart/leaderboard/watch?'+new URLSearchParams({event:id,watchId:String(watchId),track:event.course,cc:String(event.cc),mode:'vs',players:String(event.seats),char:'mario',graphics:'240','3d':'2d',jump:'jump'});$('live-game').hidden=false;}
   }else{clearLive();$('live-status').textContent=live.status==='loading'?'Drivers are loading. Live game opens when the race starts.':'Waiting for the next race. Standings continue to update.';}
  }
 }
 async function refresh(){
  if(busy||stopped)return;busy=true;
  try{
   if(!id){
    const response=await fetch('/api/v1/mariokart/events',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12000)}),value=await response.json();
    if(!response.ok)throw Error(value.error||'Race boards unavailable.');
    if(stopped)return;$('event-picker').hidden=false;document.querySelector('.race-layout').hidden=true;document.querySelector('.drivers-panel').hidden=true;
    const signature=JSON.stringify(value.events);
    if(signature!==catalogSignature){const selected=$('race-event').value;$('race-event').replaceChildren(...value.events.map(e=>new Option(e.title+' · '+(courses[e.course]||e.course)+' · '+e.cc+'cc',e.id)));if(value.events.some(e=>e.id===selected))$('race-event').value=selected;catalogSignature=signature;}
    $('open-board').disabled=!value.events.length;$('title').textContent='Published classroom races';$('status').textContent=value.events.length?'Choose an event and view. No login is needed.':'No race boards are published. A teacher can publish an event from the race desk.';return;
   }
   if(!uuid.test(id||''))throw Error('Open a board link from the teacher race desk.');
   const url='/api/v1/mariokart/leaderboard/'+id;
   const response=await fetch(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12000)}),result=await response.json();
   if(!response.ok)throw Object.assign(Error(result.error||'Standings unavailable.'),{status:response.status});
   const value=result;
   if(stopped)return;lastSuccess=performance.now();render(value);$('status').textContent='Connected · updated '+new Date().toLocaleTimeString();
  }catch(error){const transient=![400,401,403,404,409,410,423].includes(error.status),preserveLive=liveView&&transient&&$('live-game').getAttribute('src');if(id&&lastValue&&transient&&performance.now()-lastSuccess<15000){$('status').textContent='Connection interrupted · retrying standings…';return;}lastValue=null;renderSignature='';if(!id){catalogSignature='';$('race-event').replaceChildren();$('open-board').disabled=true;}if(!preserveLive)clearLive();for(const key of ['board','podium','drivers','totals'])$(key).replaceChildren();$('title').textContent='Standings unavailable';$('course').textContent='';$('heat-status').textContent='UNAVAILABLE';$('status').textContent=error.message;$('live-status').textContent='Live game unavailable. Waiting to reconnect.';}
  finally{busy=false;}
 }
 addEventListener('message',message=>{if((message.origin===location.origin||message.origin==='null'&&window.origin==='null')&&message.source===$('live-game').contentWindow&&message.data?.type==='kart-watch-stopped'&&message.data.watchId===String(watchId))heat=null;});
 const rotate=setInterval(()=>{if(tvView&&lastValue&&lastValue.stats.length>8){boardPage++;render(lastValue);}},10000);
 refresh();const timer=setInterval(refresh,5000);addEventListener('pagehide',()=>{stopped=true;clearInterval(timer);clearInterval(rotate);clearLive();});
})();
