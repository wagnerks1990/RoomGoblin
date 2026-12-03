"use strict";
(()=>{
  const endpoint="/api/v1/admin/music-maintenance",views=[];
  const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node};
  const admin=()=>userCan("admin")&&userCan("*");
  let state=null,busy=false,loading=false,revision=0,auth=0,message="",messageError=false,pollError="",checking=false;
  function action(parent,label,fn){const button=el("button",label);button.type="button";button.addEventListener("click",fn);parent.append(button);return button}
  function checkbox(parent,label){const wrap=el("label"),input=el("input");input.type="checkbox";wrap.append(input,document.createTextNode(" "+label));parent.append(wrap);return input}
  for(const id of ["music","esphome"]){
    const page=document.getElementById(id);if(!page)continue;
    const panel=el("details"),summary=el("summary","Updates & recovery"),content=el("div"),status=el("p"),info=el("p"),devices=el("div"),toolbar=el("div"),host=el("p");
    panel.className="panel";panel.hidden=true;toolbar.className="toolbar";status.setAttribute("role","status");status.setAttribute("aria-live","polite");
    const ma=checkbox(content,"Automatically update Music Assistant to stable releases"),recover=checkbox(content,"Recover an unresponsive Music Assistant service automatically");
    for(const input of [ma,recover])input.parentElement.style.display="block";
    const view={page,panel,status,info,devices,ma,recover,host,rows:new Map(),dirty:false};
    const builds=el("label","Music Assistant build "),build=el("select"),restoreLabel=el("label","Restore saved Music Assistant data from "),restore=el("select"),buildHelp=el("p");
    builds.append(build);restoreLabel.append(restore);builds.style.display="block";
    build.setAttribute("aria-label","Music Assistant build");restore.setAttribute("aria-label","Restore saved Music Assistant data from");
    Object.assign(view,{build,restore,restoreLabel,buildHelp});
    build.addEventListener("change",()=>{view.selectedBuild=build.value;view.selectedRestore="";render()});
    restore.addEventListener("change",()=>{view.selectedRestore=restore.value;render()});
    content.addEventListener("change",()=>{view.dirty=true});
    action(toolbar,"Save maintenance policy",()=>mutate(endpoint,{musicAssistant:ma.checked,recoverMusicAssistant:recover.checked,apollo:[...view.rows].filter(([,row])=>row.auto.checked).map(([id])=>id),playbackOutputs:Object.fromEntries([...view.rows].map(([id,row])=>[id,row.output.value]))},"PUT",()=>{view.dirty=false},"Maintenance policy saved."));
    action(toolbar,"Check stable updates",()=>mutate(endpoint+"/check",{},"POST",()=>{checking=true},"Stable release check requested."));
    view.install=action(toolbar,"Deploy selected Music Assistant build",()=>install("musicAssistant",null,build.value,view));
    content.append(info,host,builds,restoreLabel,buildHelp,devices,toolbar,status);panel.append(summary,content);
    (id==="music"?page.querySelectorAll(".musicPane")[4]:page)?.append(panel);views.push(view);
    panel.addEventListener("toggle",()=>{if(panel.open)refresh()});
  }
  function visible(){return admin()&&!document.hidden&&views.some(v=>v.page.classList.contains("active")&&v.panel.open)}
  function render(){
    for(const v of views){
      v.panel.hidden=!admin();
      if(!state||!admin()){for(const input of v.panel.querySelectorAll("input,button,select"))input.disabled=true;continue}
      if(!v.dirty){v.ma.checked=state.policy.musicAssistant;v.recover.checked=state.policy.recoverMusicAssistant}
      v.info.textContent=`Automatic updates wait for idle playback during ${state.window.start}–${state.window.end} in the appliance time zone. Recovery is limited to three service restarts per day. Link each Apollo to its music output for physical playback checks. Apollo reconnects automatically; firmware delivery is never blindly repeated.`;
      const ma=state.catalog?.musicAssistant,job=state.hostJob;
      v.host.textContent=[ma?.currentVersion?`Music Assistant ${ma.currentVersion}; latest stable ${ma.latestVersion}.`:"Check stable updates to load Music Assistant versions.",ma?.checking?"Checking…":"",ma?.error||"",job?`Last service operation: ${job.stage}${job.version?" · "+job.version:""}. ${job.error||""}`:""].filter(Boolean).join(" ");
      const builds=ma?.builds|| (ma?.latestVersion?[{version:ma.latestVersion,channel:"stable"}]:[]);
      const buildKey=JSON.stringify([builds,ma?.currentVersion]);
      if(v.buildKey!==buildKey){
        v.build.replaceChildren(...builds.map(b=>{const option=el("option",`${b.version} · ${b.channel}${b.version===ma.currentVersion?" · installed":""}`);option.value=b.version;return option}));
        v.build.value=builds.some(b=>b.version===v.selectedBuild)?v.selectedBuild:ma?.latestVersion||"";v.buildKey=buildKey;
      }
      const selected=builds.find(b=>b.version===v.build.value),points=(ma?.restorePoints||[]).filter(p=>selected?.restorePoints?.includes(p.id));
      const restoreKey=JSON.stringify([selected?.version,points]);
      if(v.restoreKey!==restoreKey){
        v.restore.replaceChildren(el("option","Select a restore point"),...points.map(p=>{const option=el("option",`${p.version} · ${new Date(p.createdAt).toLocaleString()}`);option.value=p.id;return option}));v.restore.options[0].value="";
        v.restore.value=points.some(p=>p.id===v.selectedRestore)?v.selectedRestore:"";v.restoreKey=restoreKey;
      }
      v.restoreLabel.hidden=!selected?.requiresRestore;
      v.buildHelp.textContent=selected?.requiresRestore?(points.length?"This older build requires restoring saved data. Changes made after the restore point will be reverted. Your current installation is backed up first for rollback.":"No compatible restore point is available for this older build. It cannot be deployed safely."):"Choose an official stable, beta or release-candidate build. Beta and release-candidate builds may contain defects. Automatic updates continue to follow stable releases.";
      const ids=new Set();
      for(const device of state.devices){
        ids.add(device.id);let row=v.rows.get(device.id);
        if(!row){
          const root=el("div"),auto=checkbox(root,`Automatically update ${device.name}`),detail=el("p"),button=action(root,"Update firmware now",()=>install("apollo",device.id,state?.catalog?.apollo?.version));
          const label=el("label",`Playback health output for ${device.name} `),output=el("select"),health=el("p");health.setAttribute("aria-live","polite");label.append(output);root.append(detail,label,health);v.devices.append(root);row={root,auto,detail,button,output,health};v.rows.set(device.id,row);
        }
        if(!v.dirty)row.auto.checked=state.policy.apollo.includes(device.id);
        const selected=v.dirty?row.output.value:state.policy.outputBindings?.[device.id]?.playerId||"",outputs=[{id:"",name:"Not linked"},...(state.outputs||[])];
        if(selected&&!outputs.some(p=>p.id===selected))outputs.push({id:selected,name:`Saved output (${selected})`});
        const optionsKey=JSON.stringify(outputs);if(row.optionsKey!==optionsKey){row.output.replaceChildren(...outputs.map(p=>{const option=el("option",p.name);option.value=p.id;return option}));row.optionsKey=optionsKey}row.output.value=selected;
        row.detail.textContent=`${device.name}: ${device.online?"connected":"offline"}, firmware ${device.version||"unknown"}. ${device.candidate?"Stable update: "+device.candidate.latestVersion+".":"Stable update information is unavailable."} ${device.job?"Last update: "+device.job.stage+".":""}`;
        row.health.textContent=device.playbackHealth?.message||"";
        row.health.classList.toggle("bad",device.playbackHealth?.state==="relink-required");
        row.button.disabled=busy||state.busy||!device.candidate?.available||device.candidate.latestVersion!==state.catalog?.apollo?.version||["issued","unconfirmed"].includes(device.job?.stage);
      }
      for(const [id,row]of v.rows)if(!ids.has(id)){row.root.remove();v.rows.delete(id)}
      v.status.textContent=(messageError?message:pollError||message)||state.error||"";
      for(const button of v.panel.querySelectorAll(".toolbar button"))button.disabled=busy;
      v.install.disabled=busy||state.busy||!selected||selected.version===ma?.currentVersion||ma?.checking||!!ma?.error||(selected.requiresRestore&&!v.restore.value);
      for(const input of v.panel.querySelectorAll("input,select"))input.disabled=busy;
    }
  }
  async function mutate(url,body,method,done=()=>{},success=""){
    if(busy||!admin())return;busy=true;const owner=auth;revision++;render();
    try{const result=await api(url,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});if(owner!==auth||!admin())return;if(result.policy)state=result;done();message=success;messageError=false;pollError=""}
    catch(error){if(owner===auth&&admin()){message=error.message;messageError=true}}
    finally{busy=false;render();refresh()}
  }
  function install(kind,deviceId,version,view){
    const build=state?.catalog?.musicAssistant?.builds?.find(b=>b.version===version),point=state?.catalog?.musicAssistant?.restorePoints?.find(p=>p.id===view?.restore.value);
    const restore=kind==="musicAssistant"&&build?.requiresRestore;
    if(restore&&!point)return;
    const prompt=kind==="musicAssistant"?`Deploy Music Assistant ${version}? Playback must be idle. ${restore?`Restore saved ${point.version} data from ${new Date(point.createdAt).toLocaleString()}? Changes after that restore point will be reverted. `:""}The current image and data will be backed up first for rollback.`:`Install stable ${version}? Playback must be idle. Apollo will restart and must reconnect before success is reported.`;
    if(!version||!confirm(prompt))return;
    mutate(endpoint+"/install",{kind,deviceId,version,...(restore?{restorePoint:point.id,confirmRestore:"RESTORE_MUSIC_ASSISTANT_SNAPSHOT"}:{})},"POST",()=>{},"Update requested. Keep this status open to verify completion.");
  }
  async function refresh(){
    render();if(!visible()||busy||loading)return;loading=true;const owner=auth,readRevision=revision;
    try{
      const result=await api(checking?endpoint+"/check":endpoint,checking?{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}:undefined);
      if(owner!==auth||readRevision!==revision||!admin())return;
      state=result;pollError="";checking=!!result.catalog?.musicAssistant?.checking;
    }catch(error){if(owner===auth&&readRevision===revision&&admin())pollError=`Connection check failed: ${error.message}. Retrying…`}finally{loading=false;render()}
  }
  window.addEventListener("roomgoblin:authchange",()=>{auth++;revision++;state=null;message="";messageError=false;pollError="";checking=false;for(const v of views){v.dirty=false;v.selectedBuild="";v.selectedRestore="";v.buildKey=null;v.restoreKey=null;v.build.replaceChildren();v.restore.replaceChildren();v.devices.replaceChildren();v.rows.clear();v.host.textContent="";v.status.textContent=""}render();refresh()});
  new MutationObserver(()=>{render();refresh()}).observe(document.querySelector("main")||document.body,{attributes:true,attributeFilter:["class"],subtree:true});
  setInterval(refresh,10000);render();
})();
