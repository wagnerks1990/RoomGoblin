'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const boards=require('../public/shared/leaderboard-display');
const event='12345678-1234-1234-1234-123456789abc';
test('leaderboard selections produce only the exact public chess or Mario Kart paths',()=>{
 assert.equal(boards.pathFor({kind:'chess'}),'/chess/leaderboard');
 assert.equal(boards.pathFor({kind:'mariokart',event,view:'live'}),'/mariokart?event='+event+'&view=live&display=1');
 assert.equal(boards.pathFor({kind:'mariokart',event,view:'standings'}),'/mariokart?event='+event+'&display=1');
 for(const selection of [null,[],{kind:'chess',url:'/controller/'},{kind:'mariokart',event,view:'live',token:'private'},{kind:'mariokart',event:'../../controller',view:'live'},{kind:'mariokart',event,view:'teacher'}])assert.throws(()=>boards.pathFor(selection));
 for(const origin of ['http://receiver.local:3000','https://room.example'])assert.equal(new URL(boards.pathFor({kind:'chess'}),origin).origin,origin);
});
test('dispatch validation rechecks Mario Kart publication and never accepts private routes or opaque URL overrides',()=>{
 const source=fs.readFileSync(require.resolve('../src/server'),'utf8'),start=source.indexOf('function validateCommandForDispatch('),end=source.indexOf('\n}',start)+2;
 let available=true,calls=0;
 const context=vm.createContext({URL_BEARING_DISPLAY_COMMANDS:new Set(['display.web']),safeMediaUrl:value=>new URL(value).href,require,learningRuntime:{kart:{portal:{publicBoard:id=>{calls++;assert.equal(id,event);if(!available)throw Error('Not published');}}}}});
 vm.runInContext(source.slice(start,end),context);
 const command=()=>({type:'display.web',payload:{url:'https://room.example/mariokart',leaderboard:{kind:'mariokart',event,view:'live'}}});
 const result=context.validateCommandForDispatch(command());assert.equal(result.payload.leaderboard.event,event);assert.equal(calls,1);
 available=false;assert.throws(()=>context.validateCommandForDispatch(command()),/Not published/);
 assert.throws(()=>context.validateCommandForDispatch({type:'display.web',payload:{url:'https://room.example',leaderboard:{kind:'chess',path:'/controller/'}}}));
 const chess=context.validateCommandForDispatch({type:'display.web',payload:{url:'https://room.example/chess/leaderboard',leaderboard:{kind:'chess'}}});assert.equal(chess.payload.leaderboard.kind,'chess');
});

test('the actual receiver resolves board commands locally while unrelated sites retain their sandbox',()=>{
 const source=fs.readFileSync(require('node:path').join(__dirname,'../public/display/index.html'),'utf8'),start=source.indexOf('function renderMedia(m){'),end=source.indexOf('\nlet maSendspinPlayer',start);
 const frames=[],context=vm.createContext({RoomGoblinLeaderboard:boards,URL,location:{origin:'http://receiver.local:3000'},preview:false,id:'tv1',badge:{textContent:''},activeWebFrame:null,activeWebSpec:null,
  authorizeAssetUrl:value=>value,authorizeMediaUrl:value=>value,clearMediaPlayback(){},scheduleWebAudioRecovery(){},
  document:{createElement:()=>({style:{},dataset:{},attrs:{},setAttribute(key,value){this.attrs[key]=value;},addEventListener(){}})},media:{appendChild:frame=>frames.push(frame)}});
 vm.runInContext(source.slice(start,end),context);
 context.renderMedia({type:'web',url:'https://remote.example/mariokart',leaderboard:{kind:'mariokart',event,view:'live'},localDirect:true,muted:true,volume:0});
 assert.equal(frames[0].src,'http://receiver.local:3000/mariokart?event='+event+'&view=live&display=1');assert.equal(frames[0].attrs.sandbox,undefined);
 context.renderMedia({type:'web',url:'https://remote.example/mariokart',leaderboard:{kind:'mariokart',event,view:'live'},localDirect:true,muted:true,volume:0,opacity:0.9});
 assert.equal(frames.length,1,'Replayed live-board state retains the existing iframe');assert.equal(frames[0].style.opacity,'0.9');
 context.renderMedia({type:'web',url:'https://remote.example/chess/leaderboard',leaderboard:{kind:'chess'}});assert.equal(frames[1].src,'http://receiver.local:3000/chess/leaderboard');
 context.renderMedia({type:'web',url:'https://unrelated.example/'});assert.equal(frames[2].attrs.sandbox,'allow-scripts allow-forms allow-presentation');
 context.renderMedia({type:'web',url:'https://remote.example/',leaderboard:{kind:'chess',path:'/controller/'}});assert.equal(frames.length,3);assert.match(context.badge.textContent,/rejected invalid leaderboard/);
});
