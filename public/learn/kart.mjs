import {node,field,choices,table} from './ui.mjs';
export async function kartPanel(ui,activity,host,ctx){
 const base='/teacher/activities/'+activity.id+'/kart';
 const data=await ui.api(base+'/events');ui.assert(ctx);if(!host.isConnected)return;
 host.replaceChildren(node('h3','Mario Kart classroom races'),node('p','Students choose Multiplayer to create or join heats automatically. Up to four drivers race; additional drivers queue and rotate between heats. Finishes are client-reported. This standalone game has no questions or grade reporting.'));
 const form=node('form'),title=field(form,'Event title','text','Classroom race',{maxLength:80,required:true}),course=field(form,'Course','select'),cc=field(form,'Engine class','select'),seats=field(form,'Maximum drivers','select');
 choices(course,data.courses.map(id=>({id,label:id})));choices(cc,[{id:'100',label:'100cc'},{id:'150',label:'150cc'}]);choices(seats,[{id:'4',label:'4 drivers (game maximum)'},{id:'2',label:'2 drivers (test heat)'}]);
 ui.save(form,'Create private event',async()=>{await ui.api(base+'/events','POST',{title:title.value,course:course.value,cc:Number(cc.value),seats:Number(seats.value)});await kartPanel(ui,activity,host,ctx);},ctx,{refresh:false});host.append(form);
 host.append(ui.button('Download kart connection file',async()=>{const result=await ui.api(base+'/connection','POST',{});ui.assert(ctx);const url=URL.createObjectURL(new Blob([JSON.stringify(result.config,null,2)],{type:'application/json'})),a=node('a');a.href=url;a.download='roomgoblin-kart-connection.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);ui.notice('Use this file with tools/configure-kart-scorm.cjs and the Mario Kart RoomGoblin template ZIP. It grants assignment enrollment only.');}));
 host.append(ui.button('Refresh races & leaderboard',()=>kartPanel(ui,activity,host,ctx)));
 for(const event of data.events){
  const box=node('section');box.append(node('h4',event.title),node('p',`${event.course} · ${event.cc}cc · ${event.seats} drivers · ${event.queued} queued · ${event.enabled?'Enabled':'Disabled'}`));
  if(event.heat){box.append(node('p','Heat: '+event.heat.status),table(event.heat.seats,[['Driver',x=>x.alias],['Status',x=>x.status],['Time',x=>x.finish_ms===null?'—':(x.finish_ms/1000).toFixed(3)+'s']]));}
  for(const [action,label] of [['open','Open next heat'],['start','Start connected drivers'],['end','End heat'],['disable','Disable event']])box.append(ui.button(label,async()=>{await ui.api(base+'/events/'+event.id+'/'+action,'POST',{});await kartPanel(ui,activity,host,ctx);},{disabled:!event.enabled}));
  box.append(node('h4','Client-reported leaderboard'),table(event.board,[['Driver',x=>x.alias],['Time',x=>(x.finish_ms/1000).toFixed(3)+'s'],['Heat',x=>x.heatId.slice(0,8)]]));host.append(box);
 }
}
