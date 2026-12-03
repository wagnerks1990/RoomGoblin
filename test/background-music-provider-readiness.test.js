"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {PlaybackRecovery,mediaSelection,checkRadioSource}=require("../src/background-music");
const source=fs.readFileSync(require.resolve("../src/server.js"),"utf8").replace(/\r\n/g,"\n");
function extract(name){const a=source.indexOf("async function "+name+"("),b=source.indexOf("\n}",a);assert.ok(a>0&&b>a);return source.slice(a,b+2)}
function fixture(){
  let unavailable=true;
  const calls=[],runtime={sessionGeneration:0,activePlayerId:"prior",activeMedia:{uri:"other://radio/1"}},recovery=new PlaybackRecovery({now:()=>100000});
  const ctx=vm.createContext({Date,maApiGeneration:0,mediaSelection,checkRadioSource,backgroundMusicRuntime:runtime,backgroundMusicRecovery:recovery,
    backgroundMusicStartBusy:false,backgroundMusicPriorityBlocked:()=>false,backgroundMusicPlayerProbe:{at:0},
    backgroundMusicSchedule:()=>({playerId:"speaker",favoriteId:"favorite",volume:20}),
    backgroundMusicFavoriteById:()=>({id:"favorite",uri:"provider://radio/1",name:"Station",mediaType:"radio"}),
    backgroundMusicActualPlayerState:async()=>({found:true,available:true}),
    musicAssistantCommand:async(command,args)=>{calls.push({command,args});if(command==="music/item_by_uri"){
      if(unavailable)throw Object.assign(Error("private upstream detail"),{upstreamRejected:true,upstreamCode:2});
      return {available:true};
    }}});
  vm.runInContext(extract("backgroundMusicStart"),ctx);
  return {ctx,runtime,recovery,calls,ready(){unavailable=false}};
}

test("unavailable provider sends no stop, volume or playback mutations and preserves the prior session",async()=>{
  const h=fixture();await assert.rejects(h.ctx.backgroundMusicStart(),e=>e.status===409&&e.sourceUnavailable&&!e.mayHaveExecuted&&!e.message.includes("private"));
  assert.deepEqual(h.calls.map(c=>c.command),["music/item_by_uri"]);
  assert.equal(h.runtime.activePlayerId,"prior");assert.equal(h.runtime.activeMedia.uri,"other://radio/1");
  assert.match(h.runtime.lastError,/provider status and sign-in/);
  assert.equal(h.recovery.attempts,1);assert.equal(h.recovery.retryAt,115000);assert.equal(h.recovery.awaitingUntil,0);
});

test("a later scheduled check starts the original station after provider recovery",async()=>{
  const h=fixture();h.runtime.activePlayerId=null;h.runtime.activeMedia=null;
  await assert.rejects(h.ctx.backgroundMusicStart());h.ready();
  await h.ctx.backgroundMusicStart({reason:"schedule-player-idle"});
  assert.equal(h.runtime.activeMedia.uri,"provider://radio/1");assert.equal(h.runtime.activeFavoriteId,"favorite");
  assert.equal(h.runtime.lastError,null);assert.equal(h.runtime.playing,false);
  assert.deepEqual(h.calls.map(c=>c.command),["music/item_by_uri","music/item_by_uri","players/cmd/volume_set","players/cmd/volume_mute","player_queues/play_media"]);
});

for(const interruption of ["stop","priority","connection"])test(`${interruption} during station lookup prevents subsequent mutations`,async()=>{
  const h=fixture();h.ctx.musicAssistantCommand=async(command)=>{
    h.calls.push({command});
    if(interruption==="stop"){h.runtime.sessionGeneration++;h.runtime.manualStopped=true}
    else if(interruption==="priority")h.ctx.backgroundMusicPriorityBlocked=()=>true;
    else h.ctx.maApiGeneration++;
    return {available:true};
  };
  await assert.rejects(h.ctx.backgroundMusicStart(),/playback changed/);
  assert.deepEqual(h.calls.map(c=>c.command),["music/item_by_uri"]);assert.equal(h.runtime.activePlayerId,"prior");
  if(interruption!=="priority")assert.equal(h.recovery.attempts,0);
});

for(const code of [1,2,6])test(`station preflight gives actionable safe guidance for upstream error ${code}`,async()=>{
  await assert.rejects(checkRadioSource({uri:"provider://radio/1"},async()=>{throw Object.assign(Error("private details"),{upstreamRejected:true,upstreamCode:code})}),e=>e.sourceUnavailable&&e.upstreamCode===code&&!e.message.includes("private"));
});

test("station preflight retains unknown and transport errors rather than inventing a login diagnosis",async()=>{
  for(const error of [Object.assign(Error("timeout"),{mayHaveExecuted:true}),Object.assign(Error("denied"),{upstreamRejected:true,upstreamCode:23})]){
    await assert.rejects(checkRadioSource({uri:"provider://radio/1"},async()=>{throw error}),e=>e===error);
  }
});

test("unavailable or missing resolved stations fail closed",async()=>{
  for(const item of [null,undefined,{available:false}])await assert.rejects(checkRadioSource({uri:"provider://radio/1"},async()=>item),e=>e.sourceUnavailable);
});

test("HTTP streams and other media keep their existing command path",async()=>{
  for(const uri of ["https://example.test/radio/live","provider://track/1","provider://album/1"]){
    await checkRadioSource({uri},async()=>assert.fail("unexpected station preflight"));
  }
});
