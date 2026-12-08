"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),https=require('node:https'),{EventEmitter}=require('node:events');
const {ProxmoxPilot,validateConfig}=require('../src/learning-vm-proxmox');
const config={origin:'https://pve.example.test:8006',node:'pilot-node',storage:'pilot-storage',pool:'pilot-pool',template:9000,firstId:22000,lastId:22002,tokenId:'pilot@pve!service',tokenSecret:'synthetic-private-secret-for-test',ca:'-----BEGIN CERTIFICATE----- synthetic'};
const row={vmid:22000,name:'rg-lab-synthetic',marker:'RoomGoblin VM pilot synthetic'};
// Exercise the actual request encoder without DNS, sockets or provider access.
function transport(t,respond=()=>({status:200,data:null})){
 const calls=[];
 t.mock.method(https,'request',(url,options,receive)=>{
  const req=new EventEmitter();req.setTimeout=()=>req;req.destroy=error=>req.emit('error',error);
  req.end=body=>{const call={url:new URL(url),options,body};calls.push(call);queueMicrotask(()=>{
   const result=respond(call),res=new EventEmitter();res.statusCode=result.status??200;res.setEncoding=()=>{};res.destroy=()=>res.emit('error',Error('response destroyed'));receive(res);
   res.emit('data',result.raw??JSON.stringify({data:result.data}));res.emit('end');
  });};return req;
 });return calls;
}

test('provider requires HTTPS, a trusted CA, a dedicated token and a template outside the bounded pilot range',()=>{
 assert.deepEqual(validateConfig(config),config);
 for(const patch of [{origin:'http://pve.example.test:8006'},{origin:'https://user:password@pve.example.test:8006'},{origin:config.origin+'/'},{ca:''},{tokenId:'root@pam'},{tokenSecret:'short'},{firstId:99},{lastId:22010},{template:22001},{template:-1},{template:1000000000},{firstId:999999999,lastId:1000000000},{firstId:22003,lastId:22002},{firstId:22000.5}])assert.throws(()=>validateConfig({...config,...patch}));
});

test('HTTPS requests retain chain/hostname verification and keep API authentication in the header',async t=>{
 const calls=transport(t,()=>({data:{ok:true}})),p=new ProxmoxPilot(config);
 assert.deepEqual(await p.request('GET','/cluster/resources?type=vm'),{ok:true});
 const c=calls[0];assert.equal(c.url.origin,config.origin);assert.equal(c.url.pathname,'/api2/json/cluster/resources');assert.equal(c.url.search,'?type=vm');assert.equal(c.options.rejectUnauthorized,true);assert.equal(c.options.ca,config.ca);assert.equal(c.options.checkServerIdentity,undefined);assert.equal(c.options.headers.Authorization,'PVEAPIToken='+config.tokenId+'='+config.tokenSecret);assert(!c.url.href.includes(config.tokenSecret));
});

test('PVE DELETE parameters use the query string, with no ignored request body',async t=>{
 const calls=transport(t,()=>({data:'UPID:synthetic'})),p=new ProxmoxPilot(config);
 await p.request('DELETE',p.base(row.vmid),{purge:1});const c=calls[0];assert.equal(c.options.method,'DELETE');assert.equal(c.url.searchParams.get('purge'),'1');assert.equal(c.body,'');assert.equal(c.options.headers['Content-Length'],undefined);
});

test('configuration writes encode reserved characters in the per-VM guest password correctly',async t=>{
 const calls=transport(t),p=new ProxmoxPilot(config),password='synthetic+A&B=% guest';
 await p.request('PUT',p.base(row.vmid)+'/config',{ciuser:'student',cipassword:password,delete:'net0'});
 const c=calls[0],body=new URLSearchParams(c.body);assert.equal(c.url.search,'');assert.equal(body.get('cipassword'),password);assert.equal(body.get('delete'),'net0');assert.equal(c.options.headers['Content-Length'],Buffer.byteLength(c.body));
});

test('non-success and malformed provider replies fail without projecting private upstream text',async t=>{
 const calls=transport(t,()=>({status:403,raw:'private provider diagnostics'})),p=new ProxmoxPilot(config);
 await assert.rejects(p.request('GET',p.base(row.vmid)+'/config'),e=>e.statusCode===403&&!e.message.includes('private'));assert.equal(calls.length,1);
 t.mock.restoreAll();transport(t,()=>({raw:'not JSON'}));await assert.rejects(p.request('GET',p.base(row.vmid)+'/config'),/Invalid Proxmox response/);
});

test('VM paths reject IDs outside the pilot range while permitting source reads',()=>{
 const p=new ProxmoxPilot(config);assert.match(p.base(config.template),/\/9000$/);assert.match(p.base(config.firstId),/\/22000$/);
 for(const id of [config.firstId-1,config.lastId+1,'22000',22000.5,NaN])assert.throws(()=>p.base(id),/outside pilot range/);
});

test('cleanup refuses source templates and altered or unrelated VM ownership before any mutation',async t=>{
 for(const guest of [{...row,template:1},{...row,description:'unrelated'},{...row,description:row.marker,name:'unrelated'}]){
  const calls=transport(t,()=>({data:guest})),p=new ProxmoxPilot(config);await assert.rejects(p.remove(row),/ownership check failed/);assert.equal(calls.length,1);assert.equal(calls[0].options.method,'GET');t.mock.restoreAll();
 }
});

test('creation configures private guest credentials and verifies removal of every cloned NIC before the first boot',async t=>{
 const cloned={name:row.name,description:row.marker,net0:'virtio=synthetic,bridge=first',net7:'virtio=synthetic,bridge=second'};
 const calls=transport(t,c=>{
  const path=c.url.pathname;
  if(path.endsWith('/cluster/resources'))return {data:[]};
  if(path.endsWith('/qemu/9000/config'))return {data:{template:1,serial0:'socket'}};
  if(path.endsWith('/qemu/22000/config')&&c.options.method==='GET')return {data:{...cloned}};
  if(path.endsWith('/qemu/22000/config')&&c.options.method==='PUT'){for(const key of new URLSearchParams(c.body).get('delete').split(','))delete cloned[key];return {data:null};}
  if(path.includes('/tasks/'))return {data:{status:'stopped',exitstatus:'OK'}};
  if(c.options.method==='POST')return {data:'UPID:synthetic'};
  return {data:null};
 }),p=new ProxmoxPilot(config),password='per-clone-synthetic-password';await p.create(row,password);
 const mutations=calls.filter(c=>c.options.method!=='GET');assert.equal(mutations.length,3);
 assert.equal(mutations[0].url.pathname,'/api2/json/nodes/pilot-node/qemu/9000/clone');
 const clone=new URLSearchParams(mutations[0].body);assert.equal(clone.get('newid'),'22000');assert.equal(clone.get('full'),'1');assert.equal(clone.get('pool'),config.pool);assert.equal(clone.get('description'),row.marker);
 assert.equal(mutations[1].options.method,'PUT');const guest=new URLSearchParams(mutations[1].body);assert.equal(guest.get('cipassword'),password);assert.equal(guest.get('ciuser'),'student');assert.deepEqual(guest.get('delete').split(',').sort(),['net0','net7']);assert.equal(guest.get('onboot'),'0');
 assert.equal(mutations[2].url.pathname,'/api2/json/nodes/pilot-node/qemu/22000/status/start');assert(!mutations.some(c=>c.options.method==='PUT'&&c.url.pathname.endsWith('/9000/config')));
 const configWrite=calls.indexOf(mutations[1]),boot=calls.indexOf(mutations[2]);assert(calls.slice(configWrite+1,boot).some(c=>c.options.method==='GET'&&c.url.pathname.endsWith('/qemu/22000/config')));assert(!Object.keys(cloned).some(k=>/^net\d+$/.test(k)));
});

test('a successful configuration acknowledgement cannot start a VM whose NIC is still present',async t=>{
 const calls=transport(t,c=>{
  const path=c.url.pathname;
  if(path.endsWith('/cluster/resources'))return {data:[]};
  if(path.endsWith('/qemu/9000/config'))return {data:{template:1,serial0:'socket'}};
  if(path.endsWith('/qemu/22000/config')&&c.options.method==='GET')return {data:{name:row.name,description:row.marker,net7:'virtio=synthetic,bridge=remaining'}};
  if(path.includes('/tasks/'))return {data:{status:'stopped',exitstatus:'OK'}};
  return {data:c.options.method==='POST'?'UPID:synthetic':null};
 }),p=new ProxmoxPilot(config);
 await assert.rejects(p.create(row,'per-clone-synthetic-password'),/network isolation could not be verified/);
 const mutations=calls.filter(c=>c.options.method!=='GET');assert.equal(mutations.length,2);assert.equal(new URLSearchParams(mutations[1].body).get('delete'),'net7');assert(!calls.some(c=>c.url.pathname.endsWith('/status/start')));
});

test('an occupied destination stops creation before sending clone or configuration requests',async t=>{
 const calls=transport(t,()=>({data:[{vmid:row.vmid}]})),p=new ProxmoxPilot(config);await assert.rejects(p.create(row,'synthetic-password'),/already in use/);assert.equal(calls.length,1);assert.equal(calls[0].options.method,'GET');
});

test('clone destinations outside the bounded range or equal to the source are rejected before any provider request',async t=>{
 const calls=transport(t),p=new ProxmoxPilot(config);
 for(const vmid of [config.template,config.firstId-1,config.lastId+1,'22000'])await assert.rejects(p.create({...row,vmid},'synthetic-password'));
 assert.equal(calls.length,0);
});

test('failed clone tasks do not continue to guest configuration or boot',async t=>{
 const calls=transport(t,c=>c.url.pathname.endsWith('/cluster/resources')?{data:[]}:c.url.pathname.endsWith('/9000/config')?{data:{template:1,serial0:'socket'}}:c.url.pathname.includes('/tasks/')?{data:{status:'stopped',exitstatus:'ERROR'}}:{data:'UPID:synthetic'}),p=new ProxmoxPilot(config);
 await assert.rejects(p.create(row,'synthetic-password'),/did not complete/);assert.equal(calls.filter(c=>c.options.method!=='GET').length,1);assert(!calls.some(c=>c.url.pathname.endsWith('/status/start')));
});
