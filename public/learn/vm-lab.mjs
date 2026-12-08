import {node,field} from './ui.mjs';
export async function vmPanel(ui,item,host,ctx){
 const base='/teacher/activities/'+item.id,s=await ui.api(base+'/vm-settings');ui.assert(ctx);if(!host.isConnected)return;
 host.replaceChildren(node('h3','Ubuntu VM pilot'),node('p','Two VMs maximum across the pilot. Each learner gets a private VM and generated credentials. Guests have no network connection. This activity does not assign grades.'));
 if(!s.configured){host.append(node('p','An administrator must configure the dedicated Proxmox connection before enabling this lab.'));return;}
 const form=node('form'),enabled=field(form,'Enable automatic VM launch','checkbox',s.enabled);
 ui.save(form,'Save VM availability',()=>ui.api(base+'/vm-settings','PUT',{enabled:enabled.checked}),ctx);host.append(form);
 host.append(ui.button('Download Ubuntu VM SCORM',async()=>{
  const r=await fetch('/api/v1/learning'+base+'/vm-package',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-RoomGoblin-Learning':'1'},body:'{}'});
  if(!r.ok)throw Error((await r.json()).error);const blob=await r.blob();ui.assert(ctx);const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download='RoomGoblin-Ubuntu-VM-SCORM.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
 }));
 const test=node('a','Open my teacher VM test');test.href='/learn/vm-scorm/index.html?activity='+encodeURIComponent(item.id);test.target='_blank';test.rel='noopener noreferrer';host.append(test);
 const {instances}=await ui.api(base+'/vm-instances');ui.assert(ctx);
 for(const instance of instances){const row=node('div');row.append(node('p',instance.id.slice(0,8)+' · '+instance.state),ui.button('End and delete this pilot VM',async()=>{if(!confirm('Permanently delete this pilot VM and its files?'))return;await ui.api(base+'/vm-instances/'+instance.id+'/end','POST',{});await vmPanel(ui,item,host,ctx);}));host.append(row);}
}
