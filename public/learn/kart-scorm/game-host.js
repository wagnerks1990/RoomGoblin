'use strict';
const $=selector=>document.querySelector(selector);
let api=null,initialized=false,finished=false,mode='',state={v:1},started=false;
const storageKey='roomgoblin.kart.game.'+(window.ROOMGOBLIN_KART?.activityId||'unconfigured');
let guest;try{guest=sessionStorage.getItem(storageKey+'.guest');if(!guest){guest=crypto.randomUUID();sessionStorage.setItem(storageKey+'.guest',guest);}}catch{guest=crypto.randomUUID();}
for(let w=window,i=0;i<12;i++){try{if(w.API){api=w.API;break;}if(w.parent===w)break;w=w.parent;}catch{break;}}
function call(method,key,value){try{if(api)return api[method](key,value);}catch{return 'false';}if(method==='LMSGetValue')return key==='cmi.core.student_id'?'guest-'+guest:key==='cmi.core.student_name'?'Guest Driver':'';return 'true';}
function save(){
 if(finished)return true;
 const raw=JSON.stringify(state);if(raw.length>4096)return false;
 try{sessionStorage.setItem(storageKey,raw);}catch{}
 if(!api||!initialized)return true;
 return String(call('LMSSetValue','cmi.suspend_data',raw))==='true'&&String(call('LMSSetValue','cmi.core.exit','suspend'))==='true'&&String(call('LMSCommit',''))==='true';
}
function pause(){try{$('#game').contentWindow.kartPause?.();}catch{}}
function resume(){try{$('#game').contentWindow.kartResume?.();}catch{}}
function canContinuePlaying(){return started;}
function continuePlaying(){if(!started||mode==='graded'&&!$('#game').getAttribute('src'))return;$('#overlay').hidden=true;if(!$('#game').getAttribute('src'))$('#game').src='game/index.html?graphics=240&3d=2d';resume();}
function start(multiplayer){
 if(api&&!initialized&&!finished){if(String(call('LMSInitialize',''))!=='true'){$('#lms-status').textContent='LMS initialization failed. Reopen this activity.';return;}initialized=true;}
 if(!started){let raw=initialized?call('LMSGetValue','cmi.suspend_data'):null;try{raw=raw||sessionStorage.getItem(storageKey);const saved=JSON.parse(raw);if(saved?.v===1)state=saved;}catch{}started=true;}
 mode=multiplayer?'graded':'solo';continuePlaying();
 if(multiplayer){$('#lms-status').textContent='Connecting to RoomGoblin. Up to four players per heat; extra drivers queue for the next heat.';window.RoomGoblinKart?.match();}
 else $('#kart-solo')?.click();
}
$('#join-next').onclick=()=>{if(window.RoomGoblinKart?.active){$('#lms-status').textContent='Already connected to the race or next-heat queue. Keep this page open.';return;}start(true);};
$('#multiplayer').onclick=()=>start(true);$('#solo-start').onclick=()=>start(false);
if(window.ROOMGOBLIN_KART?.teacher)addEventListener('load',()=>start(true));
$('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#track').requestFullscreen();}catch{$('#lms-status').textContent='Fullscreen is unavailable in this LMS frame. Use a separate window.';}};
$('#save').onclick=()=>{pause();if(!save()){$('#lms-status').textContent='Connection progress could not be saved. Keep this window open and retry.';return;}if(initialized&&!finished&&String(call('LMSFinish',''))==='true')finished=true;$('#lms-status').textContent='Connection progress saved. No grade or question score was sent.';};
addEventListener('message',e=>{if(e.source!==$('#game').contentWindow||e.data?.type!=='kart-ready')return;$('#game-status').textContent='Game loaded · up to 4 online drivers';if(document.hidden||!$('#overlay').hidden)pause();else resume();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(started)resume();});
addEventListener('beforeunload',()=>{save();if(initialized&&!finished)call('LMSFinish','');});
