"use strict";

(function installReceiverMediaPlane(){
  if(!/^\/display\//.test(location.pathname)||location.protocol!=="http:")return;
  if(window.__ROOMGOBLIN_MEDIA_PLANE_INSTALLED__)return;
  const MEDIA_PORT=String(window.ROOMGOBLIN_MEDIA_PORT||3020);
  const descriptor=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,"src");
  if(!descriptor?.set||!descriptor?.get||!descriptor.configurable)return;
  window.__ROOMGOBLIN_MEDIA_PLANE_INSTALLED__=true;
  const originalSet=descriptor.set,originalGet=descriptor.get;
  const fallback=new WeakMap(),sourceKeys=new WeakMap(),confirmedPlayback=new WeakSet();
  function sourceKey(value){try{const url=new URL(value,location.href);url.searchParams.delete("access_token");return url.href}catch{return value}}
  function route(value){
    try{
      const u=new URL(String(value||""),location.href);
      if(u.origin!==location.origin||!u.pathname.startsWith("/media/"))return String(value||"");
      const media=new URL(u.toString());
      media.port=MEDIA_PORT;
      return media.toString();
    }catch{return String(value||"")}
  }
  Object.defineProperty(HTMLMediaElement.prototype,"src",{
    configurable:true,enumerable:descriptor.enumerable,
    get(){return originalGet.call(this)},
    set(value){
      const original=String(value||""),routed=route(original);
      if(routed!==original){
        // New clips and confirmed playback renew the one-shot fallback budget.
        // Token-only retries before playback share the same budget, preserving
        // the renderer's bound on consecutive failed authorization renewals.
        const key=sourceKey(original);
        if(sourceKeys.get(this)!==key||confirmedPlayback.has(this))delete this.dataset.rgMediaPlaneFallbackUsed;
        sourceKeys.set(this,key);confirmedPlayback.delete(this);
        fallback.set(this,original);
        if(!this.dataset.rgMediaPlaneFallbackBound){
          this.dataset.rgMediaPlaneFallbackBound="1";
          this.addEventListener("playing",()=>confirmedPlayback.add(this));
          this.addEventListener("error",()=>{
            const prior=fallback.get(this);if(!prior||this.dataset.rgMediaPlaneFallbackUsed)return;
            this.dataset.rgMediaPlaneFallbackUsed="1";
            fallback.delete(this);
            originalSet.call(this,prior);
            try{this.load()}catch{}
          });
        }
      }else fallback.delete(this);
      return originalSet.call(this,routed);
    }
  });
})();

if(!window.ControlHubBranding&&!document.querySelector('script[src="/shared/branding.js"]')){
  const branding=document.createElement("script");
  branding.src="/shared/branding.js";
  document.head.append(branding);
}

if(location.pathname==="/controller/display.html"&&!document.querySelector('script[src="/shared/manual-media-volume.js"]')){
  const mediaVolume=document.createElement("script");
  mediaVolume.src="/shared/manual-media-volume.js";
  document.head.append(mediaVolume);
}

(function installMorningAnnouncementStability(){
  if(!/^\/display\//.test(location.pathname)||window.__CLASSROOM_HUB_MORNING_STREAM_STABILITY__)return;
  window.__CLASSROOM_HUB_MORNING_STREAM_STABILITY__=true;
  const events=[];
  const stream={active:false,key:"",state:"idle",lastEvent:null,lastEventAt:null,lastPlayerUpdate:null,lastError:null,reassertionsSuppressed:0,takeoverClearsSuppressed:0,player:null};
  function safeTelemetryUrl(value){try{const u=new URL(String(value||""),location.origin);return `${u.origin}${u.pathname}`}catch{return ""}}
  function record(kind,detail={},quiet=false){
    const item={at:new Date().toISOString(),kind,...detail};
    events.push(item);if(events.length>60)events.shift();
    stream.lastEvent=kind;stream.lastEventAt=item.at;
    if(detail.error)stream.lastError=String(detail.error);
    if(!quiet)try{console.info("[ClassroomHub MorningStream]",kind,detail)}catch{}
  }
  function mediaKey(payload={}){return JSON.stringify({url:String(payload.url||""),volume:Number(payload.volume??1),muted:!!payload.muted,fit:String(payload.fit||"cover"),contentKind:String(payload.contentKind||"")})}
  function inspectServerMessage(raw){
    if(typeof raw!=="string")return {suppress:false};
    let message;try{message=JSON.parse(raw)}catch{return {suppress:false}}
    if(message?.type==="hello.ack"){
      const media=message?.state?.media;
      if(media?.contentKind==="morning-announcements"){
        stream.active=true;stream.key=mediaKey(media);stream.state="playing-or-connecting";
        record("receiver-state-restored",{url:safeTelemetryUrl(media.url)});
      }else{stream.active=false;stream.key="";stream.state="idle";record("receiver-state-cleared",{},true)}
      return {suppress:false};
    }
    if(message?.type!=="command")return {suppress:false};
    const command=message.command||{},payload=command.payload||{};
    if(command.type==="display.clear"){
      const reason=String(payload.reason||"");
      if(reason==="morning-announcements-release"){
        stream.active=false;stream.key="";stream.state="released";record("announcement-release",{reason});
        return {suppress:false};
      }
      if(reason==="morning-announcements-takeover"&&stream.active){
        stream.takeoverClearsSuppressed++;
        record("duplicate-takeover-clear-suppressed",{count:stream.takeoverClearsSuppressed});
        return {suppress:true};
      }
      if(reason!=="morning-announcements-takeover"&&stream.active){stream.active=false;stream.key="";stream.state="cleared"}
      return {suppress:false};
    }
    if(command.type==="display.web"&&payload.contentKind==="morning-announcements"){
      const key=mediaKey(payload);
      if(stream.active&&stream.key===key){
        stream.reassertionsSuppressed++;
        record("duplicate-stream-reassert-suppressed",{count:stream.reassertionsSuppressed});
        return {suppress:true};
      }
      stream.active=true;stream.key=key;stream.state="starting";
      record("announcement-stream-command",{url:safeTelemetryUrl(payload.url),volume:Number(payload.volume??1)});
    }
    return {suppress:false};
  }
  const descriptor=Object.getOwnPropertyDescriptor(WebSocket.prototype,"onmessage");
  if(descriptor?.set&&descriptor?.get&&descriptor.configurable){
    const assigned=new WeakMap();
    Object.defineProperty(WebSocket.prototype,"onmessage",{
      configurable:true,enumerable:descriptor.enumerable,
      get(){return assigned.get(this)?.original??descriptor.get.call(this)},
      set(handler){
        if(typeof handler!=="function"){assigned.delete(this);return descriptor.set.call(this,handler)}
        const wrapped=function(event){
          const decision=inspectServerMessage(event?.data);
          if(decision.suppress)return;
          return handler.call(this,event);
        };
        assigned.set(this,{original:handler,wrapped});
        return descriptor.set.call(this,wrapped);
      }
    });
    record("websocket-command-filter-installed",{},true);
  }else record("websocket-command-filter-unavailable",{error:"WebSocket onmessage accessor is not configurable"});

  const originalSend=WebSocket.prototype.send;
  WebSocket.prototype.send=function(data){
    if(typeof data==="string"){
      try{
        const message=JSON.parse(data);
        if(message?.type==="heartbeat"&&message.meta){
          const {key:_privateMediaKey,...publicStream}=stream;
          message.meta.stream={...publicStream,player:stream.player?{...stream.player,url:safeTelemetryUrl(stream.player.url),source:safeTelemetryUrl(stream.player.source)}:null,events:events.slice(-12)};
          data=JSON.stringify(message);
        }
      }catch{}
    }
    return originalSend.call(this,data);
  };

  window.addEventListener("message",event=>{
    if(event.origin!==location.origin)return;
    const data=event.data||{};
    if(data.type!=="classroom-hub.antmedia.telemetry")return;
    const raw=data.telemetry||{},update={...raw,url:safeTelemetryUrl(raw.url),source:safeTelemetryUrl(raw.source)};
    stream.player={...(stream.player||{}),...update};
    stream.lastPlayerUpdate=new Date().toISOString();
    if(update.state)stream.state=String(update.state);
    if(update.error)stream.lastError=String(update.error);
    record("player-telemetry",{event:update.event||null,state:update.state||null,error:update.error||null,url:update.url||null});
  });
  window.ClassroomStreamDiagnostics=()=>({stream:{...stream,player:stream.player?{...stream.player}:null},events:[...events]});
})();

function addKyleAttribution(){
  if(document.querySelector("[data-kyle-attribution]"))return;
  const footer=document.createElement("footer");
  const renderer=/\/(display|document-viewer|antmedia-player)(\/|$)/.test(location.pathname);
  footer.className=`app-attribution${renderer?" app-attribution--overlay":""}`;
  footer.dataset.kyleAttribution="true";
  footer.append("Built by ");
  const link=document.createElement("a");
  link.href="https://github.com/wagnerks1990";
  link.target="_blank";
  link.rel="author noopener noreferrer";
  link.textContent="Kyle Wagner";
  footer.append(link);
  document.body.append(footer);
}

if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",addKyleAttribution,{once:true});
else addKyleAttribution();
