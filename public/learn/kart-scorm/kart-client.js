/* Private game transport: no grade interception, no remote game assets. */
(function(){
 'use strict';
 const cfg=window.ROOMGOBLIN_KART,button=document.createElement('button'),board=document.createElement('div');
 button.id='classroom-race';button.textContent='Classroom races & leaderboard';button.type='button';
 document.querySelector('.dashboard .buttons').append(button);board.id='kart-board';document.querySelector('.dashboard').append(board);
 const solo=document.createElement('button');solo.type='button';solo.id='kart-solo';solo.textContent='Return to solo play';document.querySelector('.dashboard .buttons').append(solo);
 let identity=null,selected=null,channel=null,socket=null,ping=null,active=false,automatic=true,busy=false,waiting=false,retryAt=0,lastLearner='',intent=0;
 const say=s=>{board.textContent=s;document.querySelector('#lms-status').textContent=s;const connection=document.querySelector('#connection-status');if(connection)connection.textContent=s;};
 const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
 function configured(){try{const u=new URL(cfg.origin);return cfg.build==='mk64js-v0.0.17-rg1'&&u.origin===cfg.origin&&(u.protocol==='https:'||u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname))&&/^[a-f0-9-]{36}$/.test(cfg.activityId)&&(cfg.teacher===true||/^[a-f0-9]{64}$/.test(cfg.enrollmentKey));}catch{return false;}}
 function learner(){return String(call('LMSGetValue','cmi.core.student_id')||'');}
 async function request(suffix,body,assignment=false){
  if(cfg.teacher){const url='/api/v1/learning/teacher/activities/'+cfg.activityId+(suffix==='/kart/events'&&body?'/kart/default-event':suffix);const r=await fetch(url,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-RoomGoblin-Learning':'1'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});const value=await r.json();if(!r.ok)throw Error(value.error||'Teacher connection failed.');return value;}
  const response=await fetch(cfg.origin+'/api/v1/learning/direct/activities/'+cfg.activityId+suffix,{method:body===undefined?'GET':'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json','X-RoomGoblin-Learning':'1',Authorization:assignment?'RoomGoblin-Assignment '+cfg.enrollmentKey:'Bearer '+identity.participantToken},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  const result=await response.json();if(!response.ok)throw Error(result.error||'RoomGoblin is unavailable. Solo play is still available.');return result;
 }
 async function enroll(){
  if(mode!=='graded'||!canContinuePlaying())throw Error('Choose Play multiplayer to join a classroom race.');
  if(finished)throw Error('Relaunch the completed activity to connect. The LMS session has ended. Solo play is still available.');
  if(!configured())throw Error('This template supports solo play. Configure a copy with the RoomGoblin connection file for multiplayer.');
  if(cfg.teacher){if(!identity){const credential=await request('/kart/credential',{role:'play'});identity={participantToken:credential.token};}return;}
  const reportedId=learner();if(!reportedId||reportedId==='false')throw Error('A Schoology learner identity is required.');
  if(lastLearner&&reportedId!==lastLearner){identity=null;stop('Learner changed. Relaunch this activity.');automatic=false;throw Error('Learner changed. Relaunch this activity.');}
  lastLearner=reportedId;if(identity)return;
  const reportedIdHash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(reportedId))));
  const prior=state.kart;
  const candidate=prior?.activityId===cfg.activityId&&prior.reportedIdHash===reportedIdHash&&/^[a-f0-9]{64}$/.test(prior.participantToken)?prior:{activityId:cfg.activityId,reportedIdHash,participantToken:hex(crypto.getRandomValues(new Uint8Array(32)))};
  state.kart=candidate;if(!save())throw Error('Save the private race credential in Schoology before connecting. Retry the LMS save.');
  await request('/enroll',{participantToken:candidate.participantToken,reportedId,name:String(call('LMSGetValue','cmi.core.student_name')||'Driver')},true);
  if(learner()!==reportedId)throw Error('The LMS learner changed. Relaunch this activity.');
  identity=candidate;
 }
 function stop(message){if(socket){const old=socket;socket=null;old.close();}clearInterval(ping);ping=null;active=false;if(message)say(message);}
 function text(tag,value){const n=document.createElement(tag);n.textContent=value;return n;}
 async function showRaces(){
  const owner=intent;
  if(active){stop('You left the race. A running heat records a disconnect.');continuePlaying();}
  try{await enroll();const result=await request('/kart/events');if(owner!==intent)return;board.replaceChildren(text('h3','Classroom races'),text('p','Client-reported finishes. This game sends no grade.'));
   for(const event of result.events){const box=text('section','');box.append(text('h4',event.title),text('p',event.course+' · '+event.cc+'cc · '+(event.heat?.status||'Waiting for teacher')));
    if(event.enabled){
     const driver=document.createElement('select');driver.setAttribute('aria-label','Choose driver');for(const c of ['mario','luigi','peach','toad','yoshi','donkeykong','wario','bowser'])driver.add(new Option(c,c));
     const joinButton=text('button',event.heat?.status==='lobby'?'Join open heat':'Join / queue for next heat');joinButton.onclick=()=>join(event,driver.value);box.append(driver,joinButton);
    }
    const ol=document.createElement('ol');for(const row of event.board)ol.append(text('li',row.alias+' — '+(row.finish_ms/1000).toFixed(3)+'s'));box.append(ol);board.append(box);
   }
   if(!result.events.length)board.append(text('p','Your teacher has not created a race event yet.'));
  }catch(error){if(owner===intent)say(error.message);}
 }
 function join(event,char){automatic=true;selected={...event,char};waiting=true;$('#game').src='game/index.html?track='+event.course+'&cc='+event.cc+'&mode=vs&players='+event.seats+'&char='+char+'&graphics=240&3d=2d&jump=jump';continuePlaying();say('Automatically joining '+event.title+'. Drivers connect and full heats start automatically.');}
 async function autoMatch(){
  if(!automatic||busy||active||waiting||document.hidden||Date.now()<retryAt||mode!=='graded'||!canContinuePlaying()||finished||!configured())return;
  const owner=intent,valid=()=>owner===intent&&automatic&&!document.hidden&&canContinuePlaying()&&!finished;
  busy=true;try{await enroll();if(!valid())return;let result=await request('/kart/events');if(!valid())return;if(!result.events.length){await request('/kart/events',{});result=await request('/kart/events');}if(!valid())return;const event=result.events.find(e=>e.enabled&&(!cfg.eventId||e.id===cfg.eventId));
   let character='mario';try{character=localStorage.getItem('mk64char')||character;}catch{}
   if(event)join(event,character);else{continuePlaying();say('Connected to RoomGoblin. Waiting for an open classroom heat; solo play is available.');}
  }catch(error){if(valid()){say(error.message+' Solo play remains available.');retryAt=Date.now()+15000;identity=null;}}finally{busy=false;}
 }
 button.onclick=()=>{intent++;automatic=false;waiting=false;showRaces();};
 solo.onclick=()=>{if(!canContinuePlaying()){say('Choose Play multiplayer or Play solo to begin.');return;}intent++;automatic=false;waiting=false;stop('Solo play selected. No grade is sent.');selected=null;$('#game').src='game/index.html?graphics=240&3d=2d';continuePlaying();};
 const matchTimer=setInterval(autoMatch,3000);
 window.RoomGoblinKart={get active(){return active;},match(){intent++;automatic=true;retryAt=0;if(!configured()){say('Multiplayer requires a RoomGoblin connection file. This template can play solo.');return;}autoMatch();},stop,open(options,receive){
  if(!selected||!identity||mode!=='graded'||!canContinuePlaying()||options.course!==selected.course||options.mode!=='vs')throw Error('Private race selection required.');
  stop();active=true;waiting=false;
  const url=new URL(cfg.origin);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.pathname='/api/v1/learning/direct/activities/'+cfg.activityId+'/kart/socket';
  const ws=new WebSocket(url.href);socket=ws;
  ws.onopen=()=>{ws.send(JSON.stringify({t:'auth',token:identity.participantToken,eventId:selected.id,char:options.char}));ping=setInterval(()=>{if(ws.readyState===1)ws.send(JSON.stringify({t:'ping'}));},4000);};
  ws.onmessage=e=>{if(socket!==ws)return;let m;try{m=JSON.parse(e.data);}catch{return;}
   if(m.t==='ended'){active=false;say('Heat '+m.status+'. Open Classroom races & leaderboard to view results or join the next heat.');}
   if(m.t==='room')say('Connected · '+m.players.length+'/'+m.max+' drivers. Full heats start immediately; two or three start after a short wait.');
   if(m.t==='start')say('Heat loading · '+m.players.length+' drivers.');
   if(m.t==='data'&&m.msg?.t==='go')say('Race connected · drive your kart. Waiting drivers will rotate into the next heat.');
   if(m.t==='error'||m.t==='queued'||m.t==='bench')say(m.message);receive(m);
  };
  ws.onclose=()=>{if(socket!==ws)return;socket=null;if(cfg.teacher)identity=null;clearInterval(ping);ping=null;active=false;waiting=false;retryAt=Date.now()+5000;say('Race connection closed. Automatically waiting for the next open heat. Solo play remains available.');receive({t:'error',message:'Waiting for the next classroom heat. Solo play is available.'});};
  ws.onerror=()=>say('RoomGoblin connection failed. Solo play remains available.');
  channel={send(m){if(socket===ws&&ws.readyState===1)ws.send(JSON.stringify(m));},close(){if(socket!==ws)return;intent++;automatic=false;waiting=false;selected=null;stop('You left multiplayer. CPU and solo play stay local until you choose multiplayer again.');}};return channel;
 }};
 // Leaving the visible race is explicit DNF; never freeze one peer inside a heat.
 const originalPause=pause;pause=function(){intent++;if(active){automatic=false;stop('You left the race to open an activity screen. Choose Classroom races to reconnect.');}originalPause();};
 addEventListener('beforeunload',()=>{intent++;automatic=false;clearInterval(matchTimer);stop();});
})();
