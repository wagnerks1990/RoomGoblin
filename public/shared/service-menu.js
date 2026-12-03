/* Shared operator navigation. Feature handlers and destination authorization stay with their owners. */
(()=>{
 'use strict';
 if(window.top!==window)return;
 function mount(){
  if(document.body.dataset.servicesMounted)return;
  document.body.dataset.servicesMounted='true';
  const controller=document.getElementById('workspaceSidebar');
  const routes=[
   ['Room controls','/controller/','classroom.read','Room controls'],
   ['Display content','/controller/display.html','classroom.control','Room controls'],
   ['Lab computers','/controller/veyon.html','lab.read','Room controls'],
   ['Windows Lab Agent','/controller/lab.html','lab.read','Room controls'],
   ['Teacher workspace','/learn','teacher','Teaching & play'],
   ['Chess','/learn/chess','teacher','Teaching & play'],
   ['Mario Kart','/learn/mariokart','teacher','Teaching & play'],
   ['Public chess','/learn/chess-public','teacher','Teaching & play'],
   ['Managed displays','/managed-displays/','admin','Administration']
  ];
  const path=location.pathname.replace(/\/$/,'');
  let sidebar=controller,content,mobileBar,menuButton,backdrop,closeButton,search,empty;
  const mobile=matchMedia('(max-width:1000px)');
  function element(tag,className,text){const n=document.createElement(tag);if(className)n.className=className;if(text)n.textContent=text;return n;}
  function link(label,href){const n=element('a','',label);n.href=href;if(path===href.replace(/\/$/,''))n.setAttribute('aria-current','page');return n;}
  if(!controller){
   // Reparent existing controls/dialogs without rebuilding them or their sessions.
   content=element('div','rg-service-content');
   while(document.body.firstChild)content.append(document.body.firstChild);
   sidebar=element('aside','rg-service-sidebar');sidebar.id='serviceSidebar';sidebar.setAttribute('aria-label','RoomGoblin navigation');
   closeButton=element('button','rg-service-close','Close navigation');closeButton.type='button';sidebar.append(closeButton);
   const brand=link('','/controller/');brand.className='rg-service-brand';brand.setAttribute('aria-label','RoomGoblin home');
   const logo=element('img');logo.src='/brand/roomgoblin_app_192x192.png';logo.alt='';logo.width=40;logo.height=40;brand.append(logo,element('span','','RoomGoblin'));sidebar.append(brand);
   const searchLabel=element('label','rg-service-search','Find a workspace');search=element('input');search.type='search';search.placeholder='Search navigation…';search.autocomplete='off';searchLabel.append(search);sidebar.append(searchLabel);
   const nav=element('nav');nav.setAttribute('aria-label','Main navigation');
   for(const title of ['Room controls','Teaching & play','AI & media','Administration']){
    const group=element('section','rg-service-group');group.dataset.serviceGroup='';group.append(element('h2','',title));group.hidden=true;
    if(title==='AI & media'){group.dataset.serviceToolsGroup='';const box=element('div');box.dataset.serviceTools='';group.append(box);}
    for(const [label,href,permission,category]of routes){if(category!==title)continue;const a=link(label,href);a.dataset.servicePermission=permission;a.hidden=true;group.append(a);}
    nav.append(group);
   }
   sidebar.append(nav);empty=element('p','rg-service-empty','No matching workspaces.');empty.hidden=true;sidebar.append(empty);
   sidebar.append(element('div','rg-service-footer','Run the room. Manage the lab.'));
   mobileBar=element('div','rg-service-mobilebar');menuButton=element('button','','Menu');menuButton.type='button';menuButton.setAttribute('aria-controls',sidebar.id);menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Open navigation');mobileBar.append(menuButton,element('span','','RoomGoblin'));
   backdrop=element('button','rg-service-backdrop');backdrop.type='button';backdrop.hidden=true;backdrop.setAttribute('aria-label','Close navigation');
   document.body.append(sidebar,mobileBar,content,backdrop);document.body.classList.add('rg-service-layout');
   const destinations=new Set(routes.map(r=>r[1].replace(/\/$/,'')));
   for(const a of content.querySelectorAll('header a')){
    if(['ai-chat','media-studio'].includes(a.id)){a.dataset.serviceShortcut='';continue;}
    if(!a.hasAttribute('href'))continue;
    const url=new URL(a.href,location.href);
    if(url.origin===location.origin&&destinations.has(url.pathname.replace(/\/$/,'')))a.dataset.serviceShortcut='';
   }
   for(const nav of content.querySelectorAll('header nav'))if(nav.children.length&&[...nav.children].every(n=>n.hasAttribute('data-service-shortcut')))nav.dataset.serviceEmpty='';
   menuButton.addEventListener('click',()=>{
    if(document.body.classList.contains('rg-service-open')){close(true);return;}
    document.body.classList.add('rg-service-open');menuButton.setAttribute('aria-expanded','true');content.inert=true;mobileBar.inert=true;backdrop.hidden=false;closeButton.focus();
   });
   closeButton.addEventListener('click',()=>close(true));backdrop.addEventListener('click',()=>close(true));
   sidebar.addEventListener('click',event=>{if(mobile.matches&&event.target.closest('a'))close();});
   search.addEventListener('input',filter);mobile.addEventListener('change',()=>close());window.addEventListener('roomgoblin:modalopen',()=>close());
   document.addEventListener('keydown',event=>{
    if(!document.body.classList.contains('rg-service-open'))return;
    if(event.key==='Escape'){event.preventDefault();close(true);return;}
    if(event.key==='Tab'){
     const items=[...sidebar.querySelectorAll('button,input,a')].filter(n=>!n.hidden&&!n.disabled&&n.getClientRects().length);
     const first=items[0],last=items.at(-1);
     if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
     else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    }
   });
  }
  const links=[...sidebar.querySelectorAll('[data-service-permission]')],tools=sidebar.querySelector('[data-service-tools]'),toolsGroup=sidebar.querySelector('[data-service-tools-group]');
  function close(restore=false){if(!content)return;document.body.classList.remove('rg-service-open');menuButton.setAttribute('aria-expanded','false');content.inert=false;mobileBar.inert=false;backdrop.hidden=true;if(restore)menuButton.focus();}
  function filter(){
   if(controller){window.dispatchEvent(new Event('roomgoblin:serviceschange'));return;}
   const query=search.value.trim().toLowerCase();let visible=0;
   for(const a of sidebar.querySelectorAll('nav a')){const match=a.textContent.toLowerCase().includes(query);a.style.display=match?'':'none';if(match&&!a.hidden)visible++;}
   for(const group of sidebar.querySelectorAll('[data-service-group]'))group.hidden=![...group.querySelectorAll('a')].some(a=>!a.hidden&&a.style.display!=='none');
   empty.hidden=visible>0;
  }
  let revision=0;
  const can=(user,permission)=>{const caps=Array.isArray(user?.capabilities)?user.capabilities:[];if(!user)return false;if(permission==='admin')return user.role==='admin';if(permission==='teacher')return user.profileId!=='learning-student'&&(caps.includes('*')||caps.includes('classroom.control'));return caps.includes('*')||caps.includes(permission);};
  function clear(){for(const a of links)a.hidden=true;tools.replaceChildren();toolsGroup.hidden=true;filter();}
  async function json(url){const r=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Service links unavailable');return r.json();}
  async function refresh(clearFirst=true){
   const current=++revision;if(clearFirst)clear();let authenticated=false;
   try{
    const {user}=await json('/api/v1/auth/status');if(current!==revision)return;authenticated=true;
    tools.replaceChildren();toolsGroup.hidden=true;if(!user)close();
    for(const a of links)a.hidden=!can(user,a.dataset.servicePermission);filter();
    if(!can(user,'teacher'))return;
    const result=await json('/api/v1/learning/platform/tools');if(current!==revision)return;
    for(const [key,label]of [['aiChatUrl','AI chat'],['mediaStudioUrl','Images & media']]){
     const value=result.tools?.[key];if(!value)continue;let url;try{url=new URL(value);}catch{continue;}
     if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)continue;
     const a=link(label,url.href);a.target='_blank';a.rel='noopener noreferrer';tools.append(a);
    }
    toolsGroup.hidden=!tools.children.length;filter();
   }catch{if(current===revision&&!authenticated){close();clear();}}
  }
  window.addEventListener('roomgoblin:services-clear',()=>{revision++;close();clear();});
  window.addEventListener('roomgoblin:authchange',refresh);window.addEventListener('roomgoblin:toolschange',refresh);
  window.addEventListener('focus',()=>refresh(false));window.addEventListener('pageshow',refresh);refresh();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
