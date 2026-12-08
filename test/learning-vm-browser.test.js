"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'../public/learn/vm-scorm/app.js'),'utf8');
const activityId='11111111-1111-4111-8111-111111111111';

// This evaluates the shipped client with synthetic LMS/DOM/network adapters.
// It is deliberately not presented as real browser or Schoology acceptance.
async function client({discovery='parent',modern=false,saved={},actor='synthetic-learner',commit=true,confirm=true,consoleFailures=0}={}){
 const elements=new Map(),events=new Map(),timers=new Map(),calls=[],runtime=[],terminals=[];let timerId=0;
 const element=id=>{if(!elements.has(id))elements.set(id,{textContent:'',hidden:true,disabled:false});return elements.get(id);};
 const values=new Map([
  [modern?'cmi.learner_id':'cmi.core.student_id',actor],
  [modern?'cmi.learner_name':'cmi.core.student_name','Synthetic Learner'],
  ['cmi.suspend_data',JSON.stringify(saved)]
 ]);
 const api={
  [modern?'Initialize':'LMSInitialize']:()=>{runtime.push({kind:'initialize'});return 'true';},
  [modern?'GetValue':'LMSGetValue']:key=>values.get(key)||'',
  [modern?'SetValue':'LMSSetValue']:(key,value)=>{values.set(key,value);runtime.push({kind:'set',key,value});return 'true';},
  [modern?'Commit':'LMSCommit']:()=>{runtime.push({kind:'commit',saved:values.get('cmi.suspend_data'),exit:values.get(modern?'cmi.exit':'cmi.core.exit')});return String(commit);},
  [modern?'Terminate':'LMSFinish']:()=>{runtime.push({kind:'finish'});return 'true';}
 };
 const frame={};frame.parent=frame;if(discovery!=='none')frame[modern?'API_1484_11':'API']=api;
 const window={ROOMGOBLIN_VM:{origin:'https://student.example.test',teacherOrigin:'https://teacher.example.test',activityId,title:'Synthetic Ubuntu pilot',enrollmentKey:'synthetic-enrollment-capability'},addEventListener:(name,fn)=>events.set(name,fn)};
 window.parent=discovery==='parent'?frame:window;
 if(discovery==='opener'){
  window.opener=frame;
  // A popup may have an inaccessible parent while its opener owns the API.
  Object.defineProperty(window,'parent',{get(){throw Error('Synthetic cross-origin parent');}});
 }
 class Terminal{
  constructor(){terminals.push(this);this.output=[];this.disposed=false;}
  open(){}onData(fn){this.input=fn;}reset(){}focus(){}write(data){this.output.push(Buffer.from(data).toString());}dispose(){this.disposed=true;}
 }
 let now=1000000;
 const context={window,document:{getElementById:element},crypto:webcrypto,TextEncoder,Terminal,Uint8Array,URLSearchParams,Date:class extends Date{static now(){return now;}},
  location:{origin:'https://lms.example.test',search:''},AbortSignal:{timeout:()=>undefined},
  confirm:()=>confirm,atob:s=>Buffer.from(s,'base64').toString('binary'),
  setTimeout:(fn,delay)=>{const id=++timerId;timers.set(id,{fn,delay});return id;},clearTimeout:id=>timers.delete(id),
  fetch:async(url,options)=>{
   const call={url,options,body:options.body===undefined?undefined:JSON.parse(options.body),commits:runtime.filter(x=>x.kind==='commit').length};calls.push(call);
   let body;
   if(url.endsWith('/enroll'))body={ok:true};
   else if(url.endsWith('/vm/launch'))body={ok:true,vm:{id:'synthetic-vm',state:'ready',username:'student',password:'synthetic-guest-password'}};
   else if(url.endsWith('/vm/console')){if(consoleFailures-->0)return {ok:false,json:async()=>({error:'Previous console is closing.'})};body={ok:true,sequence:call.body.sequence,output:[]};}
   else if(url.endsWith('/vm/end'))body={ok:true,ended:true};
   else throw Error('Unexpected synthetic request: '+url);
   return {ok:true,json:async()=>body};
  }};
 await vm.runInNewContext(source,context,{filename:'vm-scorm/app.js'});
 return {calls,runtime,values,elements,events,timers,terminals,async tick(delay=500){const entry=[...timers].find(([,v])=>v.delay===delay);assert(entry,'Expected a scheduled console exchange');timers.delete(entry[0]);now+=delay;await entry[1].fn();}};
}

for(const discovery of ['parent','opener'])test(`VM client discovers the LMS in its ${discovery} and commits a private suspended connection before allocation`,async()=>{
 const f=await client({discovery}),enroll=f.calls.find(c=>c.url.endsWith('/enroll')),launch=f.calls.find(c=>c.url.endsWith('/vm/launch'));
 assert(enroll);assert(launch);assert(enroll.commits>0);assert(launch.commits>0);assert.match(enroll.body.participantToken,/^[a-f0-9]{64}$/);
 const saved=JSON.parse(f.values.get('cmi.suspend_data'));assert.equal(saved.token,enroll.body.participantToken);assert.equal(saved.activity,activityId);assert.equal(saved.actor,'synthetic-learner');
 assert.equal(f.values.get('cmi.core.exit'),'suspend');assert.equal(launch.options.headers.Authorization,'Bearer '+saved.token);assert.equal(launch.options.credentials,'omit');
 assert.equal(f.elements.get('vm-user').textContent,'student');assert.equal(f.elements.get('vm-password').textContent,'synthetic-guest-password');assert.equal(f.elements.get('connect').disabled,true);
 f.events.get('pagehide')();assert.equal(f.runtime.at(-2).kind,'commit');assert.equal(f.runtime.at(-2).exit,'suspend');assert.equal(f.runtime.at(-1).kind,'finish');assert.equal(f.timers.size,0);
});

test('VM client uses SCORM 2004 suspend exit and retains an existing private participant on reopen',async()=>{
 const token='a'.repeat(64),f=await client({modern:true,saved:{activity:activityId,actor:'synthetic-learner',token}});
 assert.equal(f.values.get('cmi.exit'),'suspend');assert.equal(f.calls.find(c=>c.url.endsWith('/enroll')).body.participantToken,token);
 assert.equal(f.calls.find(c=>c.url.endsWith('/vm/launch')).options.headers.Authorization,'Bearer '+token);
 assert(!f.runtime.some(x=>x.kind==='set'&&/^cmi(?:\.core)?\.score/.test(x.key)));
});

test('VM client does not enroll or allocate without an LMS or a successful durable connection save',async()=>{
 const missing=await client({discovery:'none'});assert.equal(missing.calls.length,0);assert.match(missing.elements.get('status').textContent,/Open this SCORM package from Schoology/);
 const unsaved=await client({commit:false});assert.equal(unsaved.calls.length,0);assert.match(unsaved.elements.get('status').textContent,/No VM has been requested/);
 const preview=await client({actor:''});assert.equal(preview.calls.length,0);assert.equal(preview.elements.get('teacher').hidden,false);assert.match(preview.elements.get('teacher').href,/teacher\.example\.test\/learn\/vm-scorm/);
});

test('End lab deletes through the private participant API and persists an ended attempt without allocating on reopen',async()=>{
 const f=await client();await f.elements.get('end').onclick();
 const request=f.calls.find(c=>c.url.endsWith('/vm/end')),saved=JSON.parse(f.values.get('cmi.suspend_data'));
 assert(request);assert.equal(request.options.headers.Authorization,'Bearer '+saved.token);assert.equal(saved.ended,true);assert.equal(f.elements.get('access').hidden,true);assert.equal(f.terminals[0].disposed,true);assert.equal(f.timers.size,0);
 const reopened=await client({saved});assert.equal(reopened.calls.length,0);assert.match(reopened.elements.get('status').textContent,/lab was ended/);
});

test('large Unicode console input is sent in bounded complete-codepoint chunks and a healthy console stays connected',async()=>{
 const f=await client(),input='🧪'.repeat(2300);f.terminals[0].input(input);
 const timerCount=f.timers.size;await f.elements.get('connect').onclick();assert.equal(f.timers.size,timerCount);
 await f.tick();await f.tick();await f.tick();
 const chunks=f.calls.filter(c=>c.url.endsWith('/vm/console')).map(c=>c.body.data).filter(Boolean);
 assert.equal(chunks.length,3);assert.equal(chunks.join(''),input);
 for(const chunk of chunks){assert(Buffer.byteLength(chunk)<=4096);assert(!chunk.includes('\ufffd'));}
 assert.deepEqual(f.calls.filter(c=>c.url.endsWith('/vm/console')).map(c=>c.body.sequence),[0,1,2,3]);
});
test('a stale console reconnects automatically without duplicating the VM or replaying input',async()=>{
 const f=await client({consoleFailures:1});assert.match(f.elements.get('status').textContent,/Reconnecting automatically/);
 f.terminals[0].input('do not replay this');await f.tick(65000);
 const requests=f.calls.filter(c=>c.url.endsWith('/vm/console'));assert.equal(requests.length,2);assert.notEqual(requests[0].body.connection,requests[1].body.connection);assert.deepEqual(requests.map(c=>c.body.sequence),[0,0]);assert.deepEqual(requests.map(c=>c.body.data),['','']);assert.equal(f.calls.filter(c=>c.url.endsWith('/vm/launch')).length,1);assert.equal(f.elements.get('connect').disabled,true);
});
