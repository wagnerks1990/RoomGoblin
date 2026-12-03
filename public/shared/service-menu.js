/* Operator shortcuts only. Destination routes retain their own authorization. */
(()=>{
 'use strict';
 if(window.top!==window||document.querySelector('.rg-service-menu'))return;
 const menu=document.createElement('details');menu.className='rg-service-menu';
 menu.open=matchMedia('(min-width: 900px)').matches;
 const summary=document.createElement('summary');summary.textContent='RoomGoblin services';menu.append(summary);
 const nav=document.createElement('nav');nav.setAttribute('aria-label','RoomGoblin services');menu.append(nav);
 const routes=[
  ['Room controls','/controller/','classroom.read'],
  ['Teacher workspace','/learn','teacher'],
  ['Chess Control Center','/learn/chess','teacher'],
  ['Mario Kart race desk','/learn/mariokart','teacher'],
  ['Public chess','/learn/chess-public','teacher'],
  ['Display content','/controller/display.html','classroom.control'],
  ['Lab computers','/controller/veyon.html','lab.read'],
  ['Windows Lab Agent','/controller/lab.html','lab.read'],
  ['Managed displays','/managed-displays/','admin']
 ];
 const path=location.pathname.replace(/\/$/,'');
 function link(label,href){const a=document.createElement('a');a.textContent=label;a.href=href;if(path===href.replace(/\/$/,''))a.setAttribute('aria-current','page');return a;}
 const links=routes.map(([label,href,permission])=>{const a=link(label,href);a.hidden=true;nav.append(a);return {a,permission};});
 const tools=document.createElement('span');tools.className='rg-service-tools';nav.append(tools);
 document.body.prepend(menu);
 menu.inert=document.body.classList.contains('auth-locked')||document.getElementById('accountModal')?.style.display==='flex';
 let revision=0;
 const can=(user,permission)=>{const caps=user?.capabilities||[];if(!user)return false;if(permission==='admin')return user.role==='admin';if(permission==='teacher')return user.profileId!=='learning-student'&&(caps.includes('*')||caps.includes('classroom.control'));return caps.includes('*')||caps.includes(permission);};
 function clear(){for(const {a}of links)a.hidden=true;tools.replaceChildren();}
 async function json(url){const response=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('Service links unavailable');return response.json();}
 async function refresh(){
  const current=++revision;clear();
  try{
   const {user}=await json('/api/v1/auth/status');if(current!==revision)return;
   for(const {a,permission}of links)a.hidden=!can(user,permission);
   if(!can(user,'teacher'))return;
   const result=await json('/api/v1/learning/platform/tools');if(current!==revision)return;
   for(const [key,label]of [['aiChatUrl','AI chat'],['mediaStudioUrl','Images & media']]){
    const value=result.tools?.[key];if(!value)continue;
    let url;try{url=new URL(value);}catch{continue;}
    if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)continue;
    const a=link(label,url.href);a.target='_blank';a.rel='noopener noreferrer';tools.append(a);
   }
  }catch{/* Optional shortcuts never block the current workspace. */}
 }
 // Retire pending reads immediately when the owning workspace loses its session.
 window.addEventListener('roomgoblin:services-clear',()=>{revision++;clear();});
 window.addEventListener('roomgoblin:authchange',refresh);
 window.addEventListener('focus',refresh);
 window.addEventListener('pageshow',refresh);
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'){menu.open=false;summary.focus();}});
 refresh();
})();
