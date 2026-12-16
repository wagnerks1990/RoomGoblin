"use strict";
(() => {
  const clone=x=>structuredClone(x),uid=p=>`${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,11)}`;
  const names={"display.text":"Screen design / text","display.media":"Image, video or document","display.url":"Website","display.clear":"Clear screen","display.timer.class-end":"Class countdown","tv.power":"TV power","govee.power":"Lighting power","govee.color":"Lighting color","govee.brightness":"Lighting brightness","govee.temp":"Lighting temperature","govee.scene":"Lighting scene"};
  let config={overlays:[]},configError="",today="",query="",filter="all",selectedTab="automations";
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
  function button(parent,text,fn,cls=""){const b=el("button",text,cls);b.type="button";b.addEventListener("click",fn);parent.append(b);return b}
  function field(parent,label,value,{type="text",options,min,max}={}){
    const wrap=el("label",label),input=el(options?"select":type==="textarea"?"textarea":"input");
    input.setAttribute("aria-label",label);
    if(options)options.forEach(([value,text])=>{const o=el("option",text);o.value=value;input.append(o)});else if(type!=="textarea")input.type=type;
    if(type==="checkbox")input.checked=!!value;else input.value=value??"";
    if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;wrap.append(input);parent.append(wrap);return input;
  }
  function checks(parent,label,choices,selected){const group=el("fieldset"),legend=el("legend",label),inputs=[];group.append(legend);group.className="studioChecks";for(const [value,name] of choices){const wrap=el("label"),input=el("input");input.type="checkbox";input.value=String(value);input.checked=selected.map(String).includes(String(value));wrap.append(input,document.createTextNode(name));group.append(wrap);inputs.push(input)}parent.append(group);const read=()=>inputs.filter(i=>i.checked).map(i=>i.value);read.node=group;return read}
  function modal(title,subtitle=""){
    const dialog=el("dialog",undefined,"studioDialog"),header=el("header"),intro=el("div"),heading=el("h2",title),body=el("div",undefined,"studioDialogBody"),footer=el("footer"),status=el("div",undefined,"studioStatus");
    heading.id=uid("dialog-heading");dialog.setAttribute("aria-labelledby",heading.id);intro.append(heading,el("p",subtitle));header.append(intro);button(header,"Close",()=>dialog.close());status.setAttribute("role","status");footer.append(status);dialog.append(header,body,footer);document.body.append(dialog);dialog.addEventListener("close",()=>dialog.remove());dialog.showModal();return {dialog,body,footer,status};
  }
  const send=(url,body,method="POST")=>api(url,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  async function currentSchedulerDate(){
    const data=await api("/api/v1/automation-control"),clock=data.clock;
    const stamp=typeof clock?.schedulerTime==="string"?new Date(clock.schedulerTime):null;
    if(!stamp||!Number.isFinite(stamp.getTime())||!clock.timezone)throw Error("The current planning date is unavailable. Try Today only again.");
    let parts;
    try{parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:clock.timezone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(stamp).map(part=>[part.type,part.value]))}
    catch{throw Error("The current planning date is unavailable. Try Today only again.")}
    today=`${parts.year}-${parts.month}-${parts.day}`;return today;
  }
  const dates=value=>String(value||"").split(/[\s,]+/).filter(Boolean);
  const weekdays=[[0,"Sun"],[1,"Mon"],[2,"Tue"],[3,"Wed"],[4,"Thu"],[5,"Fri"],[6,"Sat"]];
  const targetDomain=action=>action==="tv.power"?"tv":action.startsWith("govee.")?"lighting":"display";
  function targetChoices(action,existing=[]){
    const lights=action.startsWith("govee."),choices=[["all",lights?"All lights":"All displays"]];
    if(action==="tv.power")choices.push(["hdmi-all","All HDMI outputs"],["hdbt-all","All HDBT outputs"]);
    const devices=lights?(S.govee?.devices||S.govee?.govee?.devices||{}):(S.displayDevices||{});
    for(const [id,d] of Object.entries(devices))choices.push([id,d.name||id]);
    for(const id of existing)if(!choices.some(c=>c[0]===id))choices.push([id,id]);return choices;
  }
  function sequence(e){return clone(e.actionSequence?.length?e.actionSequence:[{enabled:e.primaryEnabled!==false,id:e.primaryActionId||uid("action"),action:e.action||"display.text",targets:e.targets||["all"],useEventTargets:false,payload:e.payload||{},executionMode:e.primaryExecutionMode||"once",delaySeconds:e.primaryDelaySeconds||0,repeatCount:e.primaryRepeatCount||1,repeatDelaySeconds:e.primaryRepeatDelaySeconds||0,continueOnError:e.continueOnError!==false},...(e.actions||[])])}
  function scheduleSummary(e){
    if(e.blockIds?.length)return `${e.blockIds.length} timetable blocks · follows their resolved times`;
    const cls=(e.classIds?.length?e.classIds:[e.classId]).filter(Boolean).map(id=>S.classes.find(c=>c.id===id)?.name||"Saved class");
    const base=cls.length?`${cls.join(", ")} · ${e.classTimeReference||"start"}${Number(e.classTimeOffsetMinutes)?` ${e.classTimeOffsetMinutes>0?"+":""}${e.classTimeOffsetMinutes} min`:""}`:`${e.time} · ${e.scheduleMode==="dates"?`${e.includeDates?.length||0} dates`:e.scheduleMode==="schoolcycle"?(e.cycleDays||[]).join(", ")||"School cycle":e.scheduleMode==="alternating"?`Alternate ${e.alternatePhase}`:(e.days||[]).map(d=>weekdays[d]?.[1]).join(", ")}`;
    const w=e.scheduleWindow||{};return base+(w.startDate||w.endDate?` · ${w.startDate||"now"} → ${w.endDate||"ongoing"}`:"")+(w.repeatEveryMinutes?` · every ${w.repeatEveryMinutes} min until ${w.endTime}`:"");
  }
  const host=el("div",undefined,"automationStudio");host.id="automationStudio";
  const legacy=document.getElementById("automationEditorTitle").closest(".grid2"),legacyDialog=el("dialog",undefined,"studioDialog");legacyDialog.id="automationCompatibilityEditor";
  const legacyHeader=el("header");legacyHeader.append(el("h2","Device action details"));button(legacyHeader,"Close",()=>legacyDialog.close());legacyDialog.append(legacyHeader,legacy);document.body.append(legacyDialog);
  document.getElementById("schedules").append(host);
  const originalLoad=window.loadSchedules;
  window.loadSchedules=async function(){await originalLoad();try{await currentSchedulerDate()}catch{today=new Date(S.scheduler?.utcTime||Date.now()).toLocaleDateString("en-CA",{timeZone:S.scheduler?.timezone||undefined})}try{const data=await api("/api/v1/planning/studio");config=data.config;configError=""}catch(error){configError=error.message}render()};
  // The classic payload editor remains an explicit specialist tool, not a second
  // everyday form. Its stable handlers still support imported device options.
  function render(){
    host.replaceChildren();if(configError)host.append(el("p",`Shared layer settings unavailable: ${configError}. Reload before editing shared layers.`,"bad"));const nav=el("div",undefined,"studioTabs");host.append(nav);button(nav,"Automations",()=>{selectedTab="automations";render()},selectedTab==="automations"?"selected":"");button(nav,"Shared layers",()=>{selectedTab="overlays";render()},selectedTab==="overlays"?"selected":"");button(nav,"Display & widget settings",settings);
    const tools=el("div",undefined,"studioListTools"),search=field(tools,"Search automations or layers",query,{type:"search"});search.addEventListener("input",()=>{query=search.value;renderCards(cards)});const picker=field(tools,"Show",filter,{options:[["all","All"],["enabled","Enabled"],["disabled","Disabled"],["temporary","Temporary"]]});picker.addEventListener("change",()=>{filter=picker.value;renderCards(cards)});button(tools,selectedTab==="overlays"?"+ Shared layer":"+ Automation",()=>selectedTab==="overlays"?editOverlay():editEvent(),"primary");host.append(tools);
    if(selectedTab==="automations")RoomGoblinAudioControls.mount(host);
    const cards=el("div",undefined,"studioCards");host.append(cards);renderCards(cards);
  }
  function renderCards(parent){
    parent.replaceChildren();const items=selectedTab==="overlays"?config.overlays:S.automations;
    const shown=items.filter(e=>(!query||`${e.name} ${scheduleSummary(e)}`.toLowerCase().includes(query.toLowerCase()))&&(filter==="all"||filter==="temporary"&&(e.scheduleMode==="dates"||e.scheduleWindow?.startDate||e.scheduleWindow?.endDate)||filter==="enabled"&&e.enabled!==false||filter==="disabled"&&e.enabled===false));
    for(const e of shown){const card=el("article",undefined,"studioCard"),top=el("div",undefined,"studioCardHeading"),badge=el("span",e.enabled!==false?"Enabled":"Paused",`studioBadge ${e.enabled!==false?"enabled":""}`);top.append(el("h3",e.name),badge);card.append(top);
      if(selectedTab==="overlays"){card.append(el("p",e.automationIds.length?`${e.automationIds.length} selected automations`:"All display automations"),el("p",`${e.scene.layers.length} layers · preserves underlying content`));button(card,"Edit shared layer",()=>editOverlay(e))}
      else {card.append(el("p",scheduleSummary(e)),el("p",sequence(e).map(a=>`${names[a.action]||a.action}${a.enabled===false?" (disabled)":""}`).join(" → "),"studioActionSummary"));const controls=el("div",undefined,"toolbar");button(controls,"Edit",()=>editEvent(e));button(controls,"Duplicate",()=>editEvent({...clone(e),id:"",name:`${e.name} copy`,actionSequence:sequence(e).map(a=>({...a,id:uid("action")}))}));button(controls,e.enabled===false?"Enable":"Pause",async()=>{try{await send(`/api/v1/automations/${encodeURIComponent(e.id)}`,{...e,enabled:e.enabled===false},"PUT");await loadSchedules()}catch(error){notify(error.message,"error")}});button(controls,"Run now",()=>runAutomation(e.id));card.append(controls)}parent.append(card);
    }
    if(!shown.length)parent.append(el("div",selectedTab==="overlays"?"No shared layers yet. Add an announcement, logo, timer, or information strip that accompanies other automations.":"No matching automations. Create a routine, a class-linked action, or a temporary schedule.","studioEmpty"));
  }
  function editEvent(original=null){
    const editing=!!original?.id,e=clone(original||{name:"",enabled:true,time:"07:45",scheduleMode:"weekly",days:[1,2,3,4,5],targets:["all"],useClassTargets:true,action:"display.text",payload:{text:"Welcome"}});if(!editing)e.id=uid("auto");let actions=sequence(e),review=null,datePending=false,previewGeneration=0,saving=false;
    const m=modal(editing?`Edit ${e.name}`:"New automation","Choose when it runs, then build the ordered actions. Preview is local; Run now sends commands to real devices.");
    const tabs=el("div",undefined,"studioTabs"),panes={};m.body.append(tabs);
    for(const [key,label] of [["when","When"],["actions","Actions"],["targets","Targets & layers"],["timer","Overlays"]]){const pane=el("section",undefined,"studioEditorPane");pane.hidden=key!=="when";panes[key]=pane;button(tabs,label,()=>{for(const [k,p]of Object.entries(panes))p.hidden=k!==key});m.body.append(pane)}
    const name=field(panes.when,"Automation name",e.name),enabled=field(panes.when,"Enabled",e.enabled!==false,{type:"checkbox"}),time=field(panes.when,"First run / fixed time",e.time,{type:"time"});
    const classes=checks(panes.when,"Link to classes (optional)",S.classes.map(c=>[c.id,c.name]),e.classIds?.length?e.classIds:[e.classId].filter(Boolean));
    const blockChoices=(S.scheduleProfile.planning?.timetables||[]).flatMap(t=>t.blocks.map(b=>[b.id,`${t.name} · ${b.label||b.period||b.kind} · ${b.startTime}–${b.endTime}`]));
    const blocks=checks(panes.when,"Follow timetable blocks (lunch, transition, assembly)",blockChoices,e.blockIds||[]);
    const ref=field(panes.when,"Class boundary",e.classTimeReference||"start",{options:[["start","At class start"],["end","At class end"]]}),offset=field(panes.when,"Offset in minutes",e.classTimeOffsetMinutes||0,{type:"number",min:-720,max:720});
    const mode=field(panes.when,"Recurrence",e.scheduleMode||"weekly",{options:[["weekly","Weekdays"],["schoolcycle","School cycle"],["dates","Specific dates"],["alternating","Alternating groups"]]});
    const days=checks(panes.when,"Weekdays",weekdays,e.days||[1,2,3,4,5]),cycles=checks(panes.when,"Cycle days",(S.scheduleProfile.cycleDays||[]).map(x=>[x,`Cycle ${x}`]),e.cycleDays||[]),include=field(panes.when,"Specific dates (one per line)",(e.includeDates||[]).join("\n"),{type:"textarea"}),phase=field(panes.when,"Alternating group",e.alternatePhase||"A",{options:[["A",S.scheduleProfile.dayGroups?.[0]?.label||"A"],["B",S.scheduleProfile.dayGroups?.[1]?.label||"B"]]});
    const window=e.scheduleWindow||{},start=field(panes.when,"Active from (optional)",window.startDate||"",{type:"date"}),end=field(panes.when,"Active through (optional)",window.endDate||"",{type:"date"});const todayButton=button(panes.when,"Today only",async()=>{
      if(datePending||saving)return;
      const previous=[start.value,end.value];datePending=true;invalidate();todayButton.disabled=preview.disabled=true;m.status.textContent="Loading the current planning date…";
      try{
        const value=await currentSchedulerDate();if(!m.dialog.open)return;
        if(start.value!==previous[0]||end.value!==previous[1]){m.status.textContent="Your date edits were kept. Choose Today only again to replace them.";return}
        start.value=end.value=value;invalidate();
      }catch(error){if(m.dialog.open)m.status.textContent=error.message}
      finally{datePending=false;todayButton.disabled=preview.disabled=saving}
    });
    const exclude=field(panes.when,"Skip these dates",(window.excludedDates||[]).join("\n"),{type:"textarea"}),repeat=field(panes.when,"Repeat every minutes (0 = once)",window.repeatEveryMinutes||0,{type:"number",min:0,max:720}),repeatEnd=field(panes.when,"Last repeating run",window.endTime||"",{type:"time"});
    function recurrence(){const linked=classes().length>0||blocks().length>0;time.closest("label").hidden=linked;ref.closest("label").hidden=offset.closest("label").hidden=!linked;mode.closest("label").hidden=linked;days.node.hidden=linked||mode.value!=="weekly";cycles.node.hidden=linked||mode.value!=="schoolcycle";include.closest("label").hidden=linked||mode.value!=="dates";phase.closest("label").hidden=linked||mode.value!=="alternating";repeat.closest("label").hidden=repeatEnd.closest("label").hidden=linked;if(linked){repeat.value="0";repeatEnd.value=""}}
    blocks.node.addEventListener("change",recurrence);classes.node.addEventListener("change",recurrence);mode.addEventListener("change",recurrence);recurrence();
    const targetAction=actions[0]?.action||e.action||"display.text";let targetsDomain=targetDomain(targetAction);let targets=checks(panes.targets,"Default targets",targetChoices(targetAction,e.targets||[]),e.targets||["all"]);const useClass=field(panes.targets,"Use each linked class's display targets",e.useClassTargets!==false,{type:"checkbox"});
    const policy=field(panes.targets,"Shared layers",e.overlayPolicy||"inherit",{options:[["inherit","Follow global layer rules"],["selected","Only selected shared layers"],["off","No shared layers"]]}),overlayIds=checks(panes.targets,"Selected shared layers",config.overlays.map(o=>[o.id,o.name]),e.overlayIds||[]);
    const layerSelection=()=>overlayIds.node.hidden=policy.value!=="selected";policy.addEventListener("change",layerSelection);layerSelection();
    panes.timer.classList.add("overlayWorkspace");const mainTimer=el("details",undefined,"overlayMainTimer");mainTimer.append(el("summary","Main countdown & staged effects"));panes.timer.append(mainTimer);const timer=e.timerOverlay||{},timerOn=field(mainTimer,"Add timer overlay",!!timer.enabled,{type:"checkbox"}),timerSource=field(mainTimer,"Timer source",timer.source||"class-end",{options:[["class-end","Class or timetable block end"],["duration","Fixed duration"],["end-time","End at a clock time"]]}),minutes=field(mainTimer,"Duration (minutes)",Number(timer.durationSeconds||600)/60,{type:"number",min:0,max:1440}),timerLabel=field(mainTimer,"Timer label",timer.label||"%class_short% · Time remaining"),timerEnd=field(mainTimer,"Countdown ends at",timer.endTime||"",{type:"time"}),position=field(mainTimer,"Timer position",timer.position||"bottom",{options:[["top","Top"],["center","Center"],["bottom","Bottom"]]}),size=field(mainTimer,"Timer size",timer.fontSize||64,{type:"number",min:12,max:220}),timerColor=field(mainTimer,"Timer text color",timer.textColor||"#ffffff",{type:"color"}),priority=field(mainTimer,"Conflict priority (-100 to 100)",e.priority||0,{type:"number",min:-100,max:100});
    async function saveTimerPresets(rows){
      if(configError)throw Error('Reload widget settings before saving timer presets');
      const next={...clone(config),timerPresets:rows},preview=await send('/api/v1/planning/studio/preview',{config:next,date:today,time:'12:00'});
      config=(await send('/api/v1/planning/studio',{config:next,previewHash:preview.previewHash},'PUT')).config;
    }
    const effectsHost=el('section'),effectsEditor=createTimerEffectsEditor(effectsHost,timer.effects,{
      base:()=>({fontSize:Number(size.value),label:timerLabel.value,position:position.value,textColor:timerColor.value}),
      presets:()=>config.timerPresets||[],
      savePreset:async(name,effects)=>{const rows=config.timerPresets||[],prior=rows.find(p=>p.name.toLowerCase()===name.toLowerCase());await saveTimerPresets([...rows.filter(p=>p.id!==prior?.id),{id:prior?.id||uid('timer'),name,effects}])},
      deletePreset:async id=>saveTimerPresets((config.timerPresets||[]).filter(p=>p.id!==id))
    });
    mainTimer.append(effectsHost);m.dialog.addEventListener('close',()=>effectsEditor.dispose());
    function timerFields(){const on=timerOn.checked;effectsHost.hidden=!on;for(const input of [timerSource,timerLabel,position,size,timerColor])input.closest("label").hidden=!on;minutes.closest("label").hidden=!on||timerSource.value!=="duration";timerEnd.closest("label").hidden=!on||timerSource.value!=="end-time"}
    timerOn.addEventListener("change",timerFields);timerSource.addEventListener("change",timerFields);timerFields();
    const advanced=el("details");advanced.append(el("summary","Advanced conflict settings"));advanced.append(priority.closest("label"));panes.timer.append(advanced);
    const extraOverlays=createAutomationOverlayEditor(panes.timer,e.displayOverlays,{el,field,button,changed:()=>invalidate()});m.dialog.addEventListener("close",()=>extraOverlays.dispose());
    const actionList=el("div",undefined,"studioSequence");panes.actions.append(actionList);button(panes.actions,"+ Add action",()=>editAction(null,actions.length,actions[0]?.action).then(action=>{if(action){actions.push(action);renderActions();invalidate()}}),"primary");
    function renderActions(){const firstDomain=targetDomain(actions[0]?.action||"display.text");if(firstDomain!==targetsDomain){const replacement=checks(panes.targets,"Default targets",targetChoices(actions[0].action),[]);targets.node.replaceWith(replacement.node);targets=replacement;targetsDomain=firstDomain}actionList.replaceChildren();actions.forEach((action,index)=>{const card=el("article",undefined,"studioActionCard");card.append(el("span",String(index+1),"studioStep"),el("h3",names[action.action]||action.action),el("p",action.action==="display.text"&&action.payload.scene?`${action.payload.scene.layers.length} canvas layers`:action.payload.text?.slice(0,100)||action.payload.storedName||action.payload.url||"Device command"),el("p",`${action.executionMode||"once"} · delay ${action.delaySeconds||0}s`));const tools=el("div",undefined,"toolbar");card.append(el("p",action.enabled===false?"Disabled : saved settings are retained":"Enabled"));button(tools,action.enabled===false?"Enable action":"Disable action",()=>{action.enabled=action.enabled===false;renderActions();invalidate()});button(tools,"Edit action",async()=>{const updated=await editAction(action,index,actions[0]?.action);if(updated){actions[index]=updated;renderActions();invalidate()}});button(tools,"Duplicate",()=>{actions.splice(index+1,0,{...clone(action),id:uid("action")});renderActions();invalidate()});button(tools,"Move up",()=>swap(index,index-1));button(tools,"Move down",()=>swap(index,index+1));button(tools,"Remove",()=>{actions.splice(index,1);renderActions();invalidate()});card.append(tools);actionList.append(card)})}
    function swap(a,b){if(b<0||b>=actions.length)return;[actions[a],actions[b]]=[actions[b],actions[a]];renderActions();invalidate()}
    function body(){if(datePending)throw Error("Wait for the current planning date before previewing or saving");if(!name.value.trim())throw Error("Name the automation");if(!actions.length)throw Error("Add at least one action");const linked=classes(),blockIds=blocks(),selected=targets(),seq=clone(actions);if(linked.length&&blockIds.length)throw Error("Choose classes or timetable blocks, not both");if(seq.some(a=>a.enabled!==false&&(a===seq[0]||a.useEventTargets!==false))&&!selected.length&&(!linked.length||!useClass.checked))throw Error("Choose targets or link a class");seq[0].targets=selected;seq[0].useEventTargets=false;for(const [i,a]of seq.entries())if(a.enabled!==false&&i>0&&targetDomain(a.action)!==targetDomain(seq[0].action)&&!a.targets?.length&&!(linked.length&&useClass.checked&&targetDomain(a.action)==="display"&&linked.every(id=>S.classes.some(c=>c.id===id&&c.defaultTargets?.length))))throw Error(`Choose explicit targets for action ${i+1}; it controls a different device type`);
      return {...e,id:e.id||undefined,name:name.value.trim(),enabled:enabled.checked,time:time.value,scheduleMode:mode.value,days:days().map(Number),cycleDays:cycles(),includeDates:dates(include.value),alternatePhase:phase.value,anchorDate:e.anchorDate||S.scheduleProfile.anchorDate||"",blockIds,classIds:linked,classId:linked[0]||"",classTimeReference:ref.value,classTimeOffsetMinutes:Number(offset.value),useClassTargets:useClass.checked,targets:selected,action:seq[0].action,payload:seq[0].payload,actionSequence:seq,scheduleWindow:{startDate:start.value,endDate:end.value,excludedDates:dates(exclude.value),repeatEveryMinutes:Number(repeat.value),endTime:repeatEnd.value},overlayPolicy:configError?(e.overlayPolicy||"inherit"):policy.value,overlayIds:configError?(e.overlayIds||[]):overlayIds(),priority:Number(priority.value),displayOverlays:extraOverlays.read(),timerOverlay:timerOn.checked?{...timer,enabled:true,source:timerSource.value,endTime:timerEnd.value,durationSeconds:Number(minutes.value)*60,label:timerLabel.value,position:position.value,fontSize:Number(size.value),textColor:timerColor.value,effects:effectsEditor.read()}:null};
    }
    const preview=button(m.footer,"Preview & validate",async()=>{
      if(saving)return;
      const generation=++previewGeneration;review=null;save.disabled=true;
      try{
        const draft=body(),json=JSON.stringify(draft),result=await send("/api/v1/automations/draft/simulate",draft);
        if(!m.dialog.open||generation!==previewGeneration)return;
        if(datePending||JSON.stringify(body())!==json){invalidate();return}
        if(result.ok===false)throw Error(result.conflicts?.map(c=>`${c.otherName} (${c.date} ${c.time})`).join("; ")||"Resolve scheduling conflicts before saving");
        review=json;save.disabled=false;m.status.textContent=`Ready to save · ${actions.length} actions · ${result.resolved?.targets?.length||0} targets${result.warnings?.length?` · ${result.warnings.length} warnings`:""}. No device commands sent.`;
      }catch(error){if(m.dialog.open&&generation===previewGeneration){m.status.textContent=error.message;save.disabled=true;review=null}}
    });
    const save=button(m.footer,"Save automation",async()=>{
      if(saving)return;
      try{
        const draft=body();if(JSON.stringify(draft)!==review)throw Error("Preview the changed draft again");
        saving=true;previewGeneration++;setSaving(true);m.status.textContent="Saving automation…";
        await send(editing?`/api/v1/automations/${encodeURIComponent(e.id)}`:"/api/v1/automations",draft,editing?"PUT":"POST");
        m.dialog.close();await loadSchedules();notify("Automation saved. No device commands sent.","success");
      }catch(error){review=null;save.disabled=true;m.status.textContent=!editing&&error.message==="Automation ID already exists"?"This draft already exists. Close this editor and reload automations to check the earlier save.":error.message}
      finally{if(saving){saving=false;setSaving(false)}}
    },"primary");save.disabled=true;
    function setSaving(pending){m.body.inert=pending;m.body.setAttribute("aria-busy",String(pending));for(const control of m.footer.querySelectorAll("button"))control.disabled=pending;preview.disabled=todayButton.disabled=pending||datePending;save.disabled=true}
    function invalidate(){previewGeneration++;review=null;save.disabled=true;m.status.textContent="Unsaved changes. Preview before saving."}
    m.body.addEventListener("input",invalidate);m.body.addEventListener("change",invalidate);renderActions();
    button(m.footer,"Detailed device editor",()=>{if(saving)return;if(!editing){notify("Save this automation first to open detailed imported device options.");return}m.dialog.close();legacyDialog.showModal();editAutomation(e.id)});
    if(editing)button(m.footer,"Delete automation",async()=>{if(saving||!confirm(`Delete automation "${e.name}"?`))return;saving=true;previewGeneration++;review=null;setSaving(true);try{await api(`/api/v1/automations/${encodeURIComponent(e.id)}`,{method:"DELETE"});m.dialog.close();await loadSchedules()}catch(error){m.status.textContent=error.message}finally{saving=false;setSaving(false)}},"danger");
  }
  async function editAction(original,index,primaryAction="display.text"){
    return new Promise(resolve=>{
      let action=clone(original||{id:uid("action"),action:"display.text",payload:{text:"Your message"},targets:[],useEventTargets:index>0,executionMode:"once",delaySeconds:0,continueOnError:true}),accepted=false;
      const m=modal(`Action ${index+1}`,"Display actions show content. Device actions control power or lighting. Your ordered sequence keeps its existing execution rules.");
      const type=field(m.body,"Action type",action.action,{options:Object.entries(names)}),fields=el("div",undefined,"studioActionFields");m.body.append(fields);const actionEnabled=field(m.body,"Action enabled",action.enabled!==false,{type:"checkbox"}),duration=field(m.body,"Wait before action (seconds)",action.delaySeconds||0,{type:"number",min:0,max:3600}),execution=field(m.body,"Execution",action.executionMode||"once",{options:[["once","Run once"],["repeat","Finite repeat"],["loop","Continual / native media loop"]]}),repeats=field(m.body,"Repeat count",action.repeatCount||2,{type:"number",min:1,max:100}),repeatDelay=field(m.body,"Repeat delay (seconds)",action.repeatDelaySeconds||0,{type:"number",min:0,max:3600}),continueOnError=field(m.body,"Continue after an error",action.continueOnError!==false,{type:"checkbox"}),targetPane=el("div");m.body.append(targetPane);const executionNote=el("p");m.body.append(executionNote);const updateExecution=()=>{repeats.disabled=execution.value!=="repeat";executionNote.textContent=execution.value==="once"?"Run once starts this action once. Repeat count is ignored. A video collection can still advance through every video and loop on the display.":"Execution repeats the action in the automation sequence; collection looping is controlled separately on the display."};execution.addEventListener("change",updateExecution);updateExecution();let inherit,targets;
      function targetFields(){targetPane.replaceChildren();if(index===0){targetPane.append(el("p","Choose Action 1 targets in the automation’s Targets & layers tab."))}const canInherit=targetDomain(action.action)===targetDomain(primaryAction);inherit=field(targetPane,"Use automation targets",canInherit&&action.useEventTargets!==false,{type:"checkbox"});inherit.disabled=!canInherit;if(!canInherit&&index>0)targetPane.append(el("p","This action controls another device type. Select its targets explicitly."));targets=checks(targetPane,"Action targets",targetChoices(action.action,action.targets||[]),action.targets||[]);const targetNote=el("p","Uses the automation targets, including linked class defaults when enabled. Saved action targets become available when inheritance is turned off.");targetPane.append(targetNote);const updateTargets=()=>{targets.node.disabled=inherit.checked;targetNote.hidden=!inherit.checked};inherit.addEventListener("change",updateTargets);updateTargets();if(index===0)targetPane.querySelectorAll("label,fieldset").forEach(n=>n.hidden=true)}
      function payloadFields(){
        fields.replaceChildren();const p=action.payload;
        const bind=(label,key,opts={})=>{if(p[key]===undefined&&opts.default!==undefined)p[key]=opts.default;const input=field(fields,label,p[key]??opts.default??"",opts);input.addEventListener("input",()=>p[key]=opts.type==="checkbox"?input.checked:opts.type==="number"||opts.type==="range"?Number(input.value):input.value);return input};
        if(action.action==="display.text"){
          const summary=el("p",p.scene?`${p.scene.layers.length} layers in the canvas scene`:"Text action · compatible with existing displays");fields.append(summary);
          button(fields,p.scene?"Open scene studio":"Design this screen",async()=>{try{const scene=await editPlanningScene(p.scene||RoomGoblinScene.fromText(p));if(scene){p.scene=scene;payloadFields()}}catch(error){m.status.textContent=error.message}},"primary");
          if(p.scene)for(const layer of p.scene.layers||[])if(layer.widget==='sports-board'){
            fields.append(el('h4','Sports audio'));
            RoomGoblinAudioControls.settings(fields,{volume:layer.sportsVolume??1,muted:layer.sportsAudio!==true,change:audio=>{layer.sportsVolume=audio.volume;layer.sportsAudio=!audio.muted}});
          }
          if(p.scene){button(fields,"Use plain text instead",()=>{if(confirm("Remove the canvas design from this action?")){delete p.scene;payloadFields()}})}
          else {bind("Title","title");bind("Message","text",{type:"textarea"});bind("Subtitle","subtitle");bind("Background","background",{type:"color",default:"#101d2c"});bind("Text color","color",{type:"color",default:"#ffffff"});bind("Text size","size",{type:"number",min:12,max:180,default:64})}
        }else if(action.action==="display.media"){
          const collectionMode=field(fields,"Video collection",Array.isArray(p.videos),{type:"checkbox"});
          collectionMode.addEventListener("change",()=>{if(collectionMode.checked)p.videos=(S.mediaFiles||[]).some(f=>f.storedName===p.storedName&&f.type==="video")?[p.storedName]:[];else delete p.videos;payloadFields()});
          if(Array.isArray(p.videos)){
            const files=(S.mediaFiles||[]).filter(f=>f.type==="video");for(const name of p.videos)if(!files.some(f=>f.storedName===name))files.push({storedName:name,originalName:name+" (saved video)"});
            const selected=checks(fields,"Videos (played in selection order)",files.map(f=>[f.storedName,f.originalName||f.storedName]),p.videos);selected.node.classList.add("videoCollectionPicker");
            selected.node.addEventListener("change",()=>{const values=selected();p.videos=[...p.videos.filter(v=>values.includes(v)),...values.filter(v=>!p.videos.includes(v))].slice(0,100);p.storedName=p.videos[0]||""});
            const order=el("div",undefined,"videoCollectionOrder");fields.append(order);
            const renderOrder=()=>{order.replaceChildren();p.videos.forEach((name,i)=>{const row=el("div",`${i+1}. ${files.find(f=>f.storedName===name)?.originalName||name}`,"toolbar");button(row,"Move up",()=>{if(i){[p.videos[i-1],p.videos[i]]=[p.videos[i],p.videos[i-1]];p.storedName=p.videos[0];renderOrder()}});order.append(row)})};renderOrder();selected.node.addEventListener("change",renderOrder);
            bind("Auto play","autoplay",{type:"checkbox",default:true});bind("Loop video collection","collectionLoop",{type:"checkbox",default:false});const entire=bind("Play entire video before advancing","playEntireVideo",{type:"checkbox",default:true}),seconds=bind("Seconds per video when entire video is off","videoSeconds",{type:"number",min:1,max:86400,default:30});const timingNote=el("p","Full-video playback advances when each video ends; the seconds setting is ignored.");fields.append(timingNote);const updateTiming=()=>{seconds.disabled=entire.checked;timingNote.hidden=!entire.checked};entire.addEventListener("change",updateTiming);updateTiming();
            RoomGoblinAudioControls.settings(fields,{volume:p.volume??1,muted:!!p.muted,change:audio=>Object.assign(p,audio)});
          }else{
          const media=bind("Uploaded media","storedName",{options:[["","Choose media"],...(S.mediaFiles||[]).map(f=>[f.storedName,f.originalName||f.storedName])]});
          media.addEventListener("change",()=>{p.storedName=media.value;payloadFields()});
          const file=(S.mediaFiles||[]).find(f=>f.storedName===p.storedName),kind=file?.type||(/\.(mp4|webm|mov|m4v)$/i.test(p.storedName||"")?"video":/\.(pdf|pptx?|docx?)$/i.test(p.storedName||"")?"document":"image");
          if(["image","video"].includes(kind))bind("Image / video fit","fit",{options:[["contain","Fit completely (no crop)"],["cover","Fill and crop edges"]],default:"contain"});
          if(kind==="video"){
            RoomGoblinAudioControls.settings(fields,{volume:p.volume??1,muted:!!p.muted,change:audio=>Object.assign(p,audio)});bind("Start at seconds","startAtSeconds",{type:"number",min:0,max:86400,default:0});bind("Stop at seconds (0 = end)","endAtSeconds",{type:"number",min:0,max:86400,default:0});bind("Playback speed","playbackRate",{type:"number",min:.25,max:4,default:1}).step="0.25";
          }else if(["pdf","presentation","document"].includes(kind)){
            bind("Starting page","page",{type:"number",min:1,max:10000,default:1});bind("Advance page every milliseconds (0 = manual)","autoAdvanceMs",{type:"number",min:0,max:3600000,default:0});
          }

          }
        }else if(action.action==="display.url"){bind("Website address","url",{type:"url"});bind("Direct local display access","localDirect",{type:"checkbox",default:true});RoomGoblinAudioControls.settings(fields,{volume:p.volume??1,muted:!!p.muted,change:audio=>Object.assign(p,audio)});fields.append(el("p","Website sound controls require a compatible embedded player."))}
        else if(action.action==="display.timer.class-end"){bind("Timer label","label",{default:"%class_short% · Time remaining"});bind("Font size","fontSize",{type:"number",min:12,max:220,default:64});bind("Text color","textColor",{type:"color",default:"#ffffff"})}
        else if(["tv.power","govee.power"].includes(action.action))bind("Power","state",{options:[["on","On"],["off","Off"]],default:"on"});
        else if(action.action==="govee.color")bind("Color","color",{type:"color",default:"#ffffff"});
        else if(action.action==="govee.brightness")bind("Brightness (%)","level",{type:"number",min:1,max:100,default:100});
        else if(action.action==="govee.temp")bind("White temperature (K)","kelvin",{type:"number",min:2000,max:9000,default:4000});
        else if(action.action==="govee.scene")bind("Lighting scene name","scene");
        else fields.append(el("p","Clears the selected displays. Shared layers follow this automation's layer policy."));
        if(action.action.startsWith("display.")&&action.action!=="display.clear")bind("Clear previous content first","clearBefore",{type:"checkbox",default:true});
      }
      type.addEventListener("change",()=>{const previousDomain=targetDomain(action.action);action.action=type.value;const nextDomain=targetDomain(action.action);if(previousDomain!==nextDomain){action.targets=[];action.useEventTargets=false}action.payload={};payloadFields();targetFields()});payloadFields();targetFields();
      button(m.footer,"Use action",()=>{try{if(action.action==="display.text"&&action.payload.scene)action.payload.scene=RoomGoblinScene.normalize(action.payload.scene);if(actionEnabled.checked&&Array.isArray(action.payload.videos)&&!action.payload.videos.length)throw Error("Choose at least one video");const selected=targets();if(actionEnabled.checked&&index>0&&(!inherit.checked)&&!selected.length)throw Error("Choose action targets");action={...action,enabled:actionEnabled.checked,targets:index===0?(action.targets||[]):selected,useEventTargets:index>0&&inherit.checked,delaySeconds:Number(duration.value),executionMode:execution.value,repeatCount:Number(repeats.value),repeatDelaySeconds:Number(repeatDelay.value),continueOnError:continueOnError.checked};accepted=true;m.dialog.close();resolve(action)}catch(error){m.status.textContent=error.message}},"primary");m.dialog.addEventListener("close",()=>{if(!accepted)resolve(null)});
    });
  }
  function editOverlay(original=null){
    if(configError){notify("Reload shared layer settings before editing.","error");return}
    const overlay=clone(original||{id:uid("overlay"),name:"Shared announcement",enabled:true,automationIds:[],excludedAutomationIds:[],classIds:[],cycleDays:[],days:[0,1,2,3,4,5,6],scene:{transparent:true,layers:[{id:uid("layer"),type:"text",name:"Announcement",text:"Your announcement",x:5,y:88,w:90,h:8,fontSize:48,color:"#ffffff",bold:true}]}}),m=modal(original?`Edit ${overlay.name}`:"New shared layer","These layers accompany the selected automations without replacing or restarting their content. Rules are evaluated each time a display action runs.");let review=null,previewGeneration=0,saving=false;
    const name=field(m.body,"Layer rule name",overlay.name),enabled=field(m.body,"Enabled",overlay.enabled,{type:"checkbox"}),ids=checks(m.body,"Apply to automations (none = all)",S.automations.map(e=>[e.id,e.name]),overlay.automationIds),excluded=checks(m.body,"Exclude automations",S.automations.map(e=>[e.id,e.name]),overlay.excludedAutomationIds),classes=checks(m.body,"Only these classes (none = all)",S.classes.map(c=>[c.id,c.name]),overlay.classIds),days=checks(m.body,"Weekdays",weekdays,overlay.days),cycles=checks(m.body,"Cycle days (none = all)",(S.scheduleProfile.cycleDays||[]).map(x=>[x,x]),overlay.cycleDays);
    const w=overlay.scheduleWindow||{},start=field(m.body,"Active from",w.startDate||"",{type:"date"}),end=field(m.body,"Active through",w.endDate||"",{type:"date"}),startTime=field(m.body,"Daily start (optional)",overlay.startTime||"",{type:"time"}),endTime=field(m.body,"Daily end (optional)",overlay.endTime||"",{type:"time"});
    button(m.body,"Design shared layer",async()=>{const scene=await editPlanningScene(overlay.scene,{transparent:true});if(scene){overlay.scene=scene;invalidate();m.status.textContent=`${scene.layers.length} layers ready. Preview the rule.`}},"primary");
    const date=field(m.body,"Preview date",today,{type:"date"}),time=field(m.body,"Preview time","12:00",{type:"time"}),results=el("div",undefined,"studioRuleResults");m.body.append(results);
    function draft(){const next=clone(config),rule={...overlay,name:name.value,enabled:enabled.checked,automationIds:ids(),excludedAutomationIds:excluded(),classIds:classes(),days:days().map(Number),cycleDays:cycles(),scheduleWindow:{...w,startDate:start.value,endDate:end.value},startTime:startTime.value,endTime:endTime.value};const index=next.overlays.findIndex(o=>o.id===overlay.id);if(index>=0)next.overlays[index]=rule;else next.overlays.push(rule);return next}
    button(m.footer,"Preview rule",async()=>{
      if(saving)return;
      const generation=++previewGeneration;review=null;save.disabled=true;
      try{
        const next=draft(),json=JSON.stringify(next),r=await send("/api/v1/planning/studio/preview",{config:next,date:date.value,time:time.value});
        if(!m.dialog.open||generation!==previewGeneration)return;
        if(JSON.stringify(draft())!==json){invalidate();return}
        results.replaceChildren(...r.matches.filter(e=>e.layers.length).map(e=>el("p",`${e.name} → ${e.layers.join(", ")}`)));
        if(!results.childElementCount)results.append(el("p","No automations match at this date/time."));
        review={json,hash:r.previewHash};save.disabled=false;m.status.textContent="Preview ready. No commands sent.";
      }catch(error){if(m.dialog.open&&generation===previewGeneration){invalidate();m.status.textContent=error.message}}
    });
    const save=button(m.footer,"Save shared layer",async()=>{
      if(saving)return;
      try{
        const next=draft();if(review?.json!==JSON.stringify(next))throw Error("Preview the changed rule again");
        saving=true;previewGeneration++;setSaving(true);m.status.textContent="Saving shared layer…";
        const r=await send("/api/v1/planning/studio",{config:next,previewHash:review.hash},"PUT");
        config=r.config;m.dialog.close();render();notify("Shared layer saved. It will accompany the next matching display action.","success");
      }catch(error){invalidate();m.status.textContent=error.message}
      finally{if(saving){saving=false;setSaving(false)}}
    },"primary");save.disabled=true;
    function setSaving(pending){m.body.inert=pending;m.body.setAttribute("aria-busy",String(pending));for(const control of m.footer.querySelectorAll("button"))control.disabled=pending;save.disabled=true}
    function invalidate(){previewGeneration++;review=null;save.disabled=true;results.replaceChildren();m.status.textContent="Unsaved changes. Preview the rule before saving."}m.body.addEventListener("input",invalidate);m.body.addEventListener("change",invalidate);
    if(original)button(m.footer,"Remove rule",async()=>{if(saving||!confirm(`Remove shared layer "${overlay.name}"?`))return;saving=true;previewGeneration++;review=null;setSaving(true);try{const next=clone(config);next.overlays=next.overlays.filter(o=>o.id!==overlay.id);const preview=await send("/api/v1/planning/studio/preview",{config:next,date:date.value,time:time.value});config=(await send("/api/v1/planning/studio",{config:next,previewHash:preview.previewHash},"PUT")).config;m.dialog.close();render()}catch(error){m.status.textContent=error.message}finally{saving=false;setSaving(false)}},"danger");
  }
  function settings(){
    if(configError){notify("Reload shared layer settings before editing.","error");return}
    const m=modal("Display & widget settings","Scenes use a 1920 × 1080 logical canvas, scaled to fit the receiver without cropping. Images default to Fit completely. Live widgets remain inside their own fitted layers."),w=config.weather||{};
    m.body.append(el("h3","Optional weather"),el("p","Weather uses Open-Meteo. Enabling it sends only these coordinates to that provider. Responses are cached; unavailable weather never stops automations."));
    const enabled=field(m.body,"Enable weather",w.enabled,{type:"checkbox"}),label=field(m.body,"Location label",w.label||""),latitude=field(m.body,"Latitude",w.latitude??"",{type:"number",min:-90,max:90}),longitude=field(m.body,"Longitude",w.longitude??"",{type:"number",min:-180,max:180}),unit=field(m.body,"Temperature unit",w.unit||"celsius",{options:[["celsius","Celsius"],["fahrenheit","Fahrenheit"]]});latitude.step=longitude.step="any";
    button(m.footer,"Save widget settings",async()=>{try{const next={...clone(config),weather:{...w,enabled:enabled.checked,label:label.value,latitude:latitude.value,longitude:longitude.value,unit:unit.value}},preview=await send("/api/v1/planning/studio/preview",{config:next,date:today,time:"12:00"});config=(await send("/api/v1/planning/studio",{config:next,previewHash:preview.previewHash},"PUT")).config;m.dialog.close();notify("Widget settings saved","success")}catch(error){m.status.textContent=error.message}},"primary");
  }
  // Do not open an editor while the background refresh initializes legacy data.
  const newButtons=[...document.querySelectorAll('#schedules button')].filter(b=>b.getAttribute("onclick")==="newAutomation()"&&!legacyDialog.contains(b));
  for(const b of newButtons){b.removeAttribute("onclick");b.addEventListener("click",()=>editEvent())}
  window.addEventListener("roomgoblin:authchange",()=>{if(!userCan("automation.manage"))document.querySelectorAll("dialog.studioDialog[open],dialog.sceneEditor[open]").forEach(d=>d.close())});
  render();
  window.applySceneToExistingAutomation=async(scene,{name="Display screen",overlay=false}={})=>{
    if(!userCan("schedule.manage")||!userCan("automation.manage"))throw Error("Schedule and automation permissions are required");
    const safeScene=RoomGoblinScene.normalize(scene);
    await loadSchedules();
    if(!userCan("schedule.manage")||!userCan("automation.manage"))throw Error("Schedule and automation permissions are required");
    const events=clone(S.automations).map(e=>({...e,actionSequence:sequence(e)})),m=modal("Add to existing automation","Choose a saved routine. This opens a draft for review; nothing is saved or sent to displays here.");
    if(!events.length){m.body.append(el("p","No saved automations are available. Create an automation first."));return}
    const selected=field(m.body,"Existing automation","",{options:[["","Choose an automation"],...events.map(e=>[e.id,e.name+(e.enabled===false?" (paused)":"")])]}),
      method=field(m.body,"Apply as",overlay?"overlay":"append",{options:overlay?[["overlay","Weather overlay over existing content"]]:[["append","Add a screen after the existing actions"],["replace","Replace one existing display action"]]}),
      slot=field(m.body,"Display action to replace","",{options:[]});
    m.body.append(el("p",overlay?"The shared weather layer keeps the routine's content playing. Its existing schedule and receiver targets are unchanged.":"Schedules, receiver targets and other actions are kept. Actions run in sequence: review delays and execution modes before saving, especially if an earlier action repeats continually."));
    const visual=a=>["display.text","display.media","display.url"].includes(a.action);
    const open=button(m.footer,overlay?"Review shared weather layer":"Open automation draft",()=>{
      try{
        if(!userCan("schedule.manage")||!userCan("automation.manage"))throw Error("Schedule and automation permissions are required");
        const event=events.find(e=>e.id===selected.value);if(!event)throw Error("Choose an existing automation");
        const actions=sequence(event);
        if(overlay){
          if(configError)throw Error("Reload shared layer settings before editing");
          if(!actions.some(visual))throw Error("Choose an automation with display content");
          if(event.overlayPolicy&&event.overlayPolicy!=="inherit")throw Error("This automation uses a custom shared-layer policy. Set Targets & layers to Follow global layer rules before adding this shared weather layer.");
          m.dialog.close();showPage("schedules");editOverlay({id:uid("overlay"),name,enabled:true,automationIds:[event.id],excludedAutomationIds:[],classIds:[],cycleDays:[],days:[0,1,2,3,4,5,6],scene:safeScene});return;
        }
        if(method.value==="replace"){
          const index=actions.findIndex(a=>a.id===slot.value&&visual(a));if(index<0)throw Error("Choose a display action to replace");
          actions[index]={...actions[index],action:"display.text",payload:{scene:safeScene,clearBefore:true},executionMode:"once",repeatCount:1};
        }else{
          const prior=actions.find(visual),inherit=targetDomain(actions[0]?.action||"")==="display"&&(!prior||prior.useEventTargets!==false);
          actions.push({id:uid("action"),action:"display.text",payload:{scene:safeScene,clearBefore:true},targets:clone(prior?.targets||(inherit?event.targets:[])||[]),useEventTargets:inherit,executionMode:"once",delaySeconds:0,repeatCount:1,repeatDelaySeconds:0,continueOnError:true});
        }
        m.dialog.close();showPage("schedules");editEvent({...event,actionSequence:actions});
      }catch(error){m.status.textContent=error.message}
    },"primary");
    function update(){
      const event=events.find(e=>e.id===selected.value),previous=slot.value;
      slot.replaceChildren();for(const [index,a]of (event?sequence(event):[]).entries())if(visual(a)){const o=el("option",`Action ${index+1} · ${names[a.action]}${a.payload?.title?" · "+a.payload.title:""}`);o.value=a.id;slot.append(o)}
      if([...slot.options].some(o=>o.value===previous))slot.value=previous;
      slot.closest("label").hidden=method.value!=="replace";open.disabled=!event||(method.value==="replace"&&!slot.options.length);m.status.textContent="";
    }
    selected.addEventListener("change",update);method.addEventListener("change",update);update();
  };
  window.startWeatherAutomation=scene=>{if(!userCan("schedule.manage")||!userCan("automation.manage"))throw Error("Schedule and automation permissions are required");showPage("schedules");editEvent({name:"Weather forecast",enabled:true,time:"14:45",scheduleMode:"weekly",days:[1,2,3,4,5],targets:[],useClassTargets:false,action:"display.text",payload:{scene}})};
  window.startSportsAutomation=scene=>{if(!userCan("schedule.manage")||!userCan("automation.manage"))throw Error("Schedule and automation permissions are required");showPage("schedules");editEvent({name:"Sports board",enabled:true,time:"14:45",scheduleMode:"weekly",days:[1,2,3,4,5],targets:[],useClassTargets:false,action:"display.text",payload:{scene}})};
  window.startWeatherOverlay=scene=>{if(!userCan("schedule.manage")||!userCan("automation.manage"))throw Error("Schedule and automation permissions are required");showPage("schedules");editOverlay({id:uid("overlay"),name:"Weather overlay",enabled:true,automationIds:[],excludedAutomationIds:[],classIds:[],cycleDays:[],days:[0,1,2,3,4,5,6],scene})};
})();
