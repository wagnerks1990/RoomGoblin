'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/learn/mariokart/public-watch.js'),'utf8');
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
 let now=100,id=0;const requests=[],timers=new Map(),animations=new Map(),messages=[],events=[],nodes=new Map();
 const element=()=>({style:{},textContent:'',remove(){this.removed=true;}});
 const body={children:[],append(n){this.children.push(n);},replaceChildren(n){this.children=[n];}};
 const game={karts:[{},{}],views:[{rect:[],cam:{updateProjectionMatrix(){}}},{hud:element()}]};
 const window={Image:class{},__game:game,dispatchEvent(){},requestAnimationFrame(fn){const key=++id;animations.set(key,fn);return key;},cancelAnimationFrame(key){animations.delete(key);}};
 const context=vm.createContext({window,parent:{postMessage:m=>messages.push(m)},location:{search:'?event=12345678-1234-1234-1234-123456789abc&watchId=1'},innerWidth:1000,innerHeight:500,URLSearchParams,Event,AbortSignal,performance:{now:()=>now},
  document:{body,getElementById:key=>nodes.get(key),createElement:()=>{const n=element();Object.defineProperty(n,'id',{set(key){nodes.set(key,n);}});return n;},createElementNS:element},
  setTimeout(fn,delay){const key=++id;timers.set(key,{fn,delay});return key;},clearTimeout(key){timers.delete(key);},addEventListener(){},
  fetch(url,options){return new Promise((resolve,reject)=>requests.push({url,options,reply(status,value){resolve({ok:status===200,status,json:async()=>value});},reject}));}
 });vm.runInContext(source,context);
 const snapshot={event:{title:'Race',course:'luigi'},heat:{id:'heat',players:[{id:1},{id:2}],poses:[],items:[]}};
 return {window,game,requests,timers,animations,messages,events,body,snapshot,now(value){now=value;},open(){return window.RoomGoblinKart.open({},m=>events.push(m));},poll(){const [key,timer]=timers.entries().next().value;timers.delete(key);timer.fn();return timer.delay;}};
}
test('public viewer retries transient failures in place, backs off and clears denied access immediately',async()=>{
 const f=fixture();f.open();assert.equal(f.requests.length,1);assert.equal(f.requests[0].options.credentials,'omit');
 f.requests[0].reply(200,f.snapshot);await turn();assert.equal(f.game.views.length,1);assert(f.game.karts.every(k=>k.remote&&!k.isPlayer));
 assert.equal(f.poll(),150);f.requests[1].reply(503,{error:'Temporary'});await turn();assert.equal(f.messages.length,0);
 assert.equal(f.poll(),500);f.now(9200);f.requests[2].reject(Error('Network'));await turn();assert.equal(f.messages.length,0);
 const cover=f.body.children.at(-1);assert.match(cover.textContent,/Live race reconnecting/);
 assert.equal(f.poll(),1000);f.requests[3].reply(200,f.snapshot);await turn();assert.equal(cover.removed,true);assert.equal(f.events.filter(m=>m.t==='start').length,1);
 assert.equal(f.poll(),150);f.requests[4].reply(404,{error:'Not published'});await turn();assert.equal(f.messages.length,1);assert.equal(f.body.children[0].textContent,'Not published');assert.equal(f.timers.size,0);
});
test('animation batching limits rendering without duplicating callbacks and stops after viewer closure',()=>{
 const f=fixture();let count=0;const draw=()=>{count++;f.window.requestAnimationFrame(draw);};
 f.window.requestAnimationFrame(draw);
 for(const now of [0,16,33,50,66]){const [id,callback]=f.animations.entries().next().value;f.animations.delete(id);callback(now);assert.equal(f.animations.size,1);}
 assert.equal(count,3);f.open().close();assert.equal(f.animations.size,0);assert.equal(f.window.requestAnimationFrame(draw),0);
});
