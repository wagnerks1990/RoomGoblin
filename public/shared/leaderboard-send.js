'use strict';
(()=>{
 let active=null;
 const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 async function request(path,method='GET',body){
  const response=await fetch(path,{method,credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-RoomGoblin-Learning':'1'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  const result=await response.json();if(!response.ok||result.ok===false)throw Error(result.error||'Display request failed.');return result;
 }
 async function open({title,board,beforeSend,notice=()=>{}}){
  if(active)return;const dialog=node('dialog');active=dialog;
  dialog.style.cssText='max-width:620px;width:calc(100% - 40px);border:1px solid #64748b;border-radius:14px;padding:24px;background:#142136;color:#f3f6fc';
  const heading=node('h2','Send '+title+' to displays'),status=node('p','Loading displays…'),targets=node('fieldset'),legend=node('legend','Choose displays'),actions=node('div');
  heading.id='rg-leaderboard-send-title';dialog.setAttribute('aria-labelledby',heading.id);
  const send=node('button','Send to selected displays'),cancel=node('button','Cancel');send.type=cancel.type='button';send.disabled=true;
  const view=node('select');view.setAttribute('aria-label','Board view');
  if(board.kind==='mariokart'){view.add(new Option('Leaderboard, players & stats','standings'));view.add(new Option('Leaderboard + live game','live'));view.value=board.view||'standings';}
  const label=node('label','View ');label.append(view);
  targets.append(legend);actions.style.cssText='display:flex;gap:12px;margin-top:20px';actions.append(send,cancel);
  const help=node('p','Displays use their local RoomGoblin address. Boards are silent. Existing announcements and display reservations retain priority.');help.style.cssText='color:#c6d2e5';
  status.setAttribute('role','status');dialog.append(heading,...(board.kind==='mariokart'?[label]:[]),targets,help,status,actions);document.body.append(dialog);
  const opener=document.activeElement;dialog.addEventListener('close',()=>{if(active===dialog)active=null;dialog.remove();opener?.focus();});
  cancel.onclick=()=>dialog.close();dialog.showModal();
  let busy=false;
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  try{
   const data=await request('/api/v1/devices');if(active!==dialog)return;
   const rows=Object.entries(data.devices||{}).filter(([,d])=>d.enabled!==false);
   for(const [id,device]of rows){const row=node('label'),input=node('input');input.type='checkbox';input.value=id;row.style.cssText='display:block;padding:8px';row.append(input,document.createTextNode(' '+(device.name||id)+' · '+(data.status?.[id]?.online?'online':'offline')));targets.append(row);}
   status.textContent=rows.length?'Select one or more displays.'+(board.kind==='mariokart'?' Sending publishes this event’s read-only views if needed.':''):'No enabled displays are configured.';send.disabled=!rows.length;
  }catch(error){status.textContent=error.message;}
  send.onclick=async()=>{
   if(busy)return;const selected=[...targets.querySelectorAll('input:checked')].map(input=>input.value);
   if(!selected.length){status.textContent='Select at least one display.';return;}
   busy=true;send.disabled=cancel.disabled=targets.disabled=view.disabled=true;
   try{
    const next={...board,...(board.kind==='mariokart'?{view:view.value}:{})},path=RoomGoblinLeaderboard.pathFor(next);
    if(beforeSend)await beforeSend(next);
    const latest=await request('/api/v1/devices');
    if(selected.some(id=>!latest.devices?.[id]||latest.devices[id].enabled===false))throw Error('A selected display changed. Close and reopen the picker.');
    const result=await request('/api/v1/commands','POST',{type:'display.web',target:selected,payload:{url:new URL(path,location.origin).href,leaderboard:next,localDirect:true,muted:true,volume:0,fit:'contain'}});
    if(result.skipped)throw Error('The board was not sent. Refresh the display status before retrying.');
    const offline=selected.filter(id=>!latest.status?.[id]?.online);
    const message='Board sent to '+selected.map(id=>latest.devices[id].name||id).join(', ')+'.'+(offline.length?' Offline displays will load it when they reconnect.':'');
    notice(message,result);dialog.close();
   }catch(error){status.textContent=error.message;notice(error.message);}
   finally{busy=false;send.disabled=cancel.disabled=targets.disabled=view.disabled=false;}
  };
 }
 window.RoomGoblinLeaderboardSend={open};
})();
