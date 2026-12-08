"use strict";
(async()=>{
 const $=id=>document.getElementById(id),native=!window.ROOMGOBLIN_VM;
 let cfg=window.ROOMGOBLIN_VM,token='',api,modern=false,saved={},actor='',ended=false,term,consoleTimer,pending='',exchange=null,sequence=0,connection='',busy=false,retryAt=0;
 const note=s=>{if($('status').textContent!==s)$('status').textContent=s;};
 try{
  if(native){const id=new URLSearchParams(location.search).get('activity');if(!/^[a-f0-9-]{36}$/.test(id||''))throw Error('Choose a VM lab from the teacher workspace.');cfg={origin:location.origin,activityId:id,title:'Teacher VM test'};}
  else{
   const starts=[window];try{if(window.opener)starts.push(window.opener);}catch{}
   for(let w of starts){for(let i=0;w&&i<32;i++){try{if(w.API){api=w.API;break;}if(w.API_1484_11){api=w.API_1484_11;modern=true;break;}if(w===w.parent)break;w=w.parent;}catch{break;}}if(api)break;}
   if(!api)throw Error('Open this SCORM package from Schoology.');
   if(![true,'true'].includes(api[modern?'Initialize':'LMSInitialize']('')))throw Error('Schoology could not initialize this lab. Reopen it from the course.');
   const get=k=>api[modern?'GetValue':'LMSGetValue'](k);actor=String(get(modern?'cmi.learner_id':'cmi.core.student_id')||'');
   if(!actor){$('teacher').href=cfg.teacherOrigin+'/learn/vm-scorm/index.html?activity='+encodeURIComponent(cfg.activityId);$('teacher').hidden=false;throw Error('Schoology has not supplied a learner identity for this preview. Use the authenticated teacher test.');}
   try{saved=JSON.parse(get('cmi.suspend_data')||'{}');}catch{}
   if(saved.activity!==cfg.activityId||saved.actor!==actor)saved={};
   if(saved.ended){ended=true;throw Error('This lab was ended and its VM deleted. Ask your teacher before beginning another attempt.');}
   token=/^[a-f0-9]{64}$/.test(saved.token||'')?saved.token:Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
   saved={activity:cfg.activityId,actor,token};
   if(!save())throw Error('Schoology could not save your private connection. No VM has been requested.');
   await call('/enroll','POST',{participantToken:token,reportedId:actor,name:String(get(modern?'cmi.learner_name':'cmi.core.student_name')||'Lab learner')},true);
  }
  $('title').textContent=cfg.title;
  $('connect').onclick=()=>connect();$('end').onclick=()=>end();$('retry').onclick=()=>launch();
  await launch();
 }catch(e){note(e.message);}
 function save(){try{const set=modern?'SetValue':'LMSSetValue';return [true,'true'].includes(api[set](modern?'cmi.exit':'cmi.core.exit','suspend'))&&[true,'true'].includes(api[set]('cmi.suspend_data',JSON.stringify(saved)))&&[true,'true'].includes(api[modern?'Commit':'LMSCommit'](''));}catch{return false;}}
 async function call(suffix,method='GET',body,enroll=false){
  const base=cfg.origin+'/api/v1/learning/'+(native?'':'direct/')+'activities/'+cfg.activityId;
  const r=await fetch(base+suffix,{method,credentials:native?'same-origin':'omit',headers:{'Content-Type':'application/json','X-RoomGoblin-Learning':'1',...(!native?{Authorization:(enroll?'RoomGoblin-Assignment '+cfg.enrollmentKey:'Bearer '+token)}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
  const result=await r.json();if(!r.ok)throw Error(result.error||'The lab connection failed.');return result;
 }
 async function launch(){
  if(ended)return;$('retry').hidden=true;
  try{note('Creating or resuming your private VM…');let v=(await call('/vm/launch','POST',{})).vm;
   while(v.state==='provisioning'){note('Your VM is being prepared. Keep this lab open.');await new Promise(r=>setTimeout(r,2000));v=(await call('/vm')).vm;if(!v)throw Error('The VM reservation is unavailable.');}
   if(v.state!=='ready')throw Error(v.message||'The VM needs teacher review.');
   $('vm-user').textContent=v.username;$('vm-password').textContent=v.password;$('access').hidden=false;note('VM ready. Connecting its console…');await connect();
  }catch(e){note(e.message);$('retry').hidden=false;}
 }
 async function connect(){
  if(busy||connection)return;if(Date.now()<retryAt){note('Wait one minute for the previous console connection to expire, then reconnect.');return;}
  clearTimeout(consoleTimer);$('connect').disabled=true;
  if(!term){term=new Terminal({cols:100,rows:28,convertEol:false,disableStdin:false,theme:{background:'#101d28'}});term.open($('terminal'));term.onData(data=>{if(new TextEncoder().encode(pending+data).length<=32768)pending+=data;else note('Paste is too large. Send smaller sections of text.');});}
  sequence=0;connection=crypto.randomUUID();exchange=null;pending='';term.reset();term.focus();await poll();
 }
 async function poll(){
  if(ended||busy)return;busy=true;
  try{
   if(!exchange){let data='',bytes=0;if(sequence>0)for(const point of pending){const size=new TextEncoder().encode(point).length;if(bytes+size>4096)break;bytes+=size;data+=point;}exchange={connection,sequence,data};pending=pending.slice(data.length);}
   const reply=await call('/vm/console','POST',exchange);for(const chunk of reply.output)term.write(Uint8Array.from(atob(chunk),c=>c.charCodeAt(0)));
   sequence++;exchange=null;note('Console connected. Ubuntu’s first boot can take several minutes. Use the credentials above when its login prompt appears.');consoleTimer=setTimeout(poll,500);
  }catch(e){note(e.message+' Reconnecting automatically in one minute.');retryAt=Date.now()+65000;connection='';$('connect').disabled=false;$('connect').textContent='Reconnect console';consoleTimer=setTimeout(connect,65000);/* Never replay old keystrokes on a new connection. */}
  finally{busy=false;}
 }
 async function end(){
  if(!confirm('Permanently delete this VM and all its files?'))return;
  $('end').disabled=true;clearTimeout(consoleTimer);
  try{await call('/vm/end','POST',{});ended=true;if(!native){saved.ended=true;save();}term?.dispose();$('access').hidden=true;note('Lab ended. Your VM has been deleted.');}
  catch(e){note(e.message);$('end').disabled=false;}
 }
 window.addEventListener('pagehide',()=>{clearTimeout(consoleTimer);if(api)try{save();api[modern?'Terminate':'LMSFinish']('');}catch{}});
})();
