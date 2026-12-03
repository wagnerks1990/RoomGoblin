'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/learn/kart-scorm/kart-client.js'),'utf8');
const turn=()=>new Promise(resolve=>setImmediate(resolve));
async function until(predicate){const deadline=Date.now()+5000;while(Date.now()<deadline){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,5));}throw Error('Client did not reach expected state.');}
function fixture(){
 const nodes=new Map(),calls=[];let saves=true;
 function element(){return {textContent:'',src:'',children:[],append(...items){this.children.push(...items);for(const x of items)if(x.id)nodes.set('#'+x.id,x);},replaceChildren(...items){this.children=items;},setAttribute(){}};}
 for(const id of ['.dashboard .buttons','.dashboard','#lms-status','#game'])nodes.set(id,element());
 const context=vm.createContext({URL,AbortSignal,TextEncoder,crypto:crypto.webcrypto,Date,Option:class{},
  window:{ROOMGOBLIN_KART:{origin:'https://students.example.test',activityId:'12345678-1234-1234-1234-123456789abc',enrollmentKey:'a'.repeat(64),build:'mk64js-v0.0.17-rg1'}},
  document:{hidden:false,createElement:element,querySelector:selector=>nodes.get(selector)},$:(selector)=>nodes.get(selector),
  mode:'graded',finished:false,state:{v:1},save:()=>saves,call:(_,key)=>key==='cmi.core.student_id'?'synthetic-driver':'Given Surname',
  canContinuePlaying:()=>true,continuePlaying(){},pause(){},localStorage:{getItem:()=>null},setInterval(){return 1;},clearInterval(){},addEventListener(){},
  fetch(url,options){let resolve;const promise=new Promise(r=>resolve=r);calls.push({url,options,reply(value){resolve({ok:true,json:async()=>value});}});return promise;}
 });vm.runInContext(source,context);
 return {context,nodes,calls,setSave(value){saves=value;},match(){context.window.RoomGoblinKart.match();}};
}
const events={events:[{id:'12345678-1234-1234-1234-123456789abd',title:'Race',course:'luigi',cc:100,seats:4,enabled:true,board:[]}]};
test('delayed enrollment cannot switch a driver back to multiplayer after solo is chosen',async()=>{
 const f=fixture();f.match();await until(()=>f.calls.length===1);
 f.nodes.get('#kart-solo').onclick();const solo=f.nodes.get('#game').src;
 f.calls[0].reply({ok:true});await turn();await turn();
 assert.equal(f.calls.length,1);assert.equal(f.nodes.get('#game').src,solo);assert(!solo.includes('players='));
});
test('delayed event listing cannot join a heat after the multiplayer intent changes',async()=>{
 const f=fixture();f.match();await until(()=>f.calls.length===1);f.calls[0].reply({ok:true});await until(()=>f.calls.length===2);
 f.nodes.get('#kart-solo').onclick();f.calls[1].reply(events);await turn();await turn();
 assert(!f.nodes.get('#game').src.includes('players='));assert.match(f.nodes.get('#kart-board').textContent,/Solo play selected/);
});
test('failed LMS saves never mark a private credential as enrolled or skip the next enrollment attempt',async()=>{
 const f=fixture();f.setSave(false);f.nodes.get('#classroom-race').onclick();await until(()=>f.nodes.get('#kart-board').textContent.includes('Save the private race credential'));
 assert.equal(f.calls.length,0);assert.match(f.nodes.get('#kart-board').textContent,/Save the private race credential/);
 f.setSave(true);f.nodes.get('#classroom-race').onclick();await until(()=>f.calls.length===1);
 assert(f.calls[0].url.endsWith('/enroll'));assert.match(f.calls[0].options.headers.Authorization,/^RoomGoblin-Assignment /);
 f.calls[0].reply({ok:true});await until(()=>f.calls.length===2);f.calls[1].reply(events);await turn();
});
