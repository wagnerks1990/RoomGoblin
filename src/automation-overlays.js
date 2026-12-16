"use strict";
const scene=require('../public/shared/scene');
function object(value,name){if(!value||typeof value!=='object'||Array.isArray(value))throw Error(`${name} must be an object`);return value}
function seconds(value,fallback,name){const n=value===undefined?fallback:Number(value);if(!Number.isFinite(n)||n<0||n>86400)throw Error(`${name} must be between 0 and 86400 seconds`);return n}
function visibility(value={}){object(value,'Overlay timing');const delaySeconds=seconds(value.delaySeconds,0,'Overlay delay'),durationSeconds=seconds(value.durationSeconds,0,'Overlay duration'),repeatEverySeconds=seconds(value.repeatEverySeconds,0,'Overlay repeat');if(repeatEverySeconds&&(repeatEverySeconds<5||!durationSeconds||durationSeconds>repeatEverySeconds))throw Error('Repeating overlays need a positive duration no longer than their repeat interval');const exitTransition=value.exitTransition||"none";if(!["none","fade","slide","zoom"].includes(exitTransition))throw Error("Choose a valid overlay exit transition");return {delaySeconds,durationSeconds,repeatEverySeconds,exitTransition}}
function normalize(value=[]){
 if(!Array.isArray(value)||value.length>16)throw Error('Use at most 16 automation overlays');
 if(Buffer.byteLength(JSON.stringify(value))>180000)throw Error('Automation overlays are too large');
 const ids=new Set();let layers=0;
 return value.map((item,index)=>{object(item,'Overlay');const id=String(item.id||`overlay-${index+1}`);if(!/^[-\w]{1,80}$/.test(id)||ids.has(id))throw Error('Overlay IDs must be unique');ids.add(id);const timer=object(item.timer||{},'Overlay timer'),source=timer.source||'class-end';if(!['class-end','duration','end-time'].includes(source))throw Error('Choose a valid overlay timer source');const durationSeconds=seconds(timer.durationSeconds,600,'Timer duration');if(source==='duration'&&!durationSeconds)throw Error('Timer duration must be positive');const endTime=String(timer.endTime||'');if(source==='end-time'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime))throw Error('Choose a valid timer deadline');const kind=item.kind||'text';if(!['text','countdown','countup','clock','weather','class','period'].includes(kind))throw Error('Choose a valid overlay kind');const normalizedScene=scene.normalize({...item.scene,transparent:true});layers+=normalizedScene.layers.length;if(layers>80)throw Error('Automation overlays exceed 80 scene layers');return {id,kind,name:String(item.name||'Overlay').slice(0,100),enabled:item.enabled!==false,scene:normalizedScene,timer:{source,durationSeconds,endTime},timing:visibility(item.timing||{})}});
}
function project(items,{anchorAt,expiresAt,now,dateKey,makeScene}){
 return normalize(items).filter(item=>item.enabled).map(item=>{
  const startAt=anchorAt+item.timing.delaySeconds*1000;
  const rendered=makeScene(item.scene);
  let endAt=Number(rendered.data?.endAt)||0;
  if(item.timer.source==='duration')endAt=startAt+item.timer.durationSeconds*1000;
  else if(item.timer.source==='end-time')endAt=new Date(`${dateKey}T${item.timer.endTime}:00`).getTime();
  rendered.data={...rendered.data,startAt,endAt};
  return {id:`local-${item.id}`,expiresAt,scene:rendered,visibility:{anchorAt,...item.timing}};
 });
}
module.exports={normalize,visibility,project};
