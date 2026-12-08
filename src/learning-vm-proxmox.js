"use strict";
const https=require('node:https');
const {WebSocket}=require('ws');
const fail=message=>{throw Error(message);};
function validateConfig(c){
 const u=new URL(c.origin);
 if(u.protocol!=='https:'||u.origin!==c.origin||u.username||u.password)fail('Use an HTTPS Proxmox origin.');
 for(const k of ['node','storage','pool'])if(!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/.test(c[k]||''))fail('Invalid provider setting.');
 if(!/^[-\w]+@[-\w]+![-\w]+$/.test(c.tokenId||'')||!/^[-\w]{20,128}$/.test(c.tokenSecret||''))fail('Use a dedicated Proxmox API token.');
 if(!String(c.ca||'').includes('BEGIN CERTIFICATE'))fail('A trusted Proxmox CA certificate is required.');
 if(!Number.isInteger(c.template)||c.template<100||c.template>999999999||!Number.isInteger(c.firstId)||!Number.isInteger(c.lastId)||c.firstId<100||c.lastId>999999999||c.lastId<c.firstId||c.lastId-c.firstId>9||c.template>=c.firstId&&c.template<=c.lastId)fail('Use a separate pilot range of at most ten VM IDs.');
 return {...c};
}
class ProxmoxPilot{
 constructor(config){this.config=validateConfig(config);this.root=new URL(config.origin);this.auth='PVEAPIToken='+config.tokenId+'='+config.tokenSecret;}
 request(method,path,body){
  return new Promise((resolve,reject)=>{
   let data=body?new URLSearchParams(Object.entries(body).map(([k,v])=>[k,String(v)])).toString():'';
   if(method==='DELETE'&&data){path+='?'+data;data='';}
   const req=https.request(new URL('/api2/json'+path,this.root),{method,ca:this.config.ca,rejectUnauthorized:true,headers:{Authorization:this.auth,'Content-Type':'application/x-www-form-urlencoded',...(data?{'Content-Length':Buffer.byteLength(data)}:{})}},res=>{
    let result='';res.setEncoding('utf8');res.on('data',v=>{result+=v;if(result.length>2e6)res.destroy();});res.on('error',reject);
    res.on('end',()=>{if(res.statusCode<200||res.statusCode>=300)return reject(Object.assign(Error('Proxmox request failed.'),{statusCode:res.statusCode}));try{resolve(JSON.parse(result).data);}catch{reject(Error('Invalid Proxmox response.'));}});
   });req.setTimeout(15000,()=>req.destroy(Error('Proxmox request timed out.')));req.on('error',reject);req.end(data);
  });
 }
 base(id){if(!Number.isInteger(id)||id!==this.config.template&&(id<this.config.firstId||id>this.config.lastId))fail('VM outside pilot range.');return '/nodes/'+this.config.node+'/qemu/'+id;}
 async configFor(id){try{return await this.request('GET',this.base(id)+'/config');}catch(e){if(e.statusCode===404||e.statusCode===500){/* PVE missing VM config is 500; never treat an error as allocation permission. */}throw e;}}
 async assertFree(id){const resources=await this.request('GET','/cluster/resources?type=vm');if(resources.some(r=>Number(r.vmid)===id))fail('Pilot VM ID is already in use.');}
 async wait(upid){
  if(typeof upid!=='string'||!upid.startsWith('UPID:'))fail('Missing task acknowledgement.');
  const path='/nodes/'+this.config.node+'/tasks/'+encodeURIComponent(upid)+'/status',deadline=Date.now()+300000;
  while(Date.now()<deadline){const s=await this.request('GET',path);if(s.status==='stopped'){if(s.exitstatus!=='OK')fail('Proxmox task did not complete successfully.');return;}await new Promise(r=>setTimeout(r,1000));}fail('Proxmox task is still pending; do not replay it.');
 }
 async create(row,password){
  this.base(row.vmid);if(row.vmid===this.config.template)fail('The template cannot be a clone destination.');
  await this.assertFree(row.vmid);
  const template=await this.configFor(this.config.template);if(!template.template||template.serial0!=='socket')fail('Use a prepared serial-console Cloud-Init template.');
  await this.wait(await this.request('POST',this.base(this.config.template)+'/clone',{newid:row.vmid,name:row.name,full:1,storage:this.config.storage,pool:this.config.pool,description:row.marker}));
  const cloned=await this.owned(row),nics=Object.keys(cloned).filter(k=>/^net\d+$/.test(k));
  // The first pilot has no guest network interface. Console access is independent
  // of DHCP; enabling student networking requires a separate isolated lab network.
  await this.request('PUT',this.base(row.vmid)+'/config',{ciuser:'student',cipassword:password,...(nics.length?{delete:nics.join(',')}:{}),onboot:0});
  const isolated=await this.owned(row);if(Object.keys(isolated).some(k=>/^net\d+$/.test(k)))fail('Guest network isolation could not be verified.');
  await this.wait(await this.request('POST',this.base(row.vmid)+'/status/start'));
 }
 async owned(row){const c=await this.configFor(row.vmid);if(c.template||c.description!==row.marker||c.name!==row.name)fail('Pilot ownership check failed.');return c;}
 async remove(row){await this.owned(row);const s=await this.request('GET',this.base(row.vmid)+'/status/current');if(s.status==='running')await this.wait(await this.request('POST',this.base(row.vmid)+'/status/stop'));await this.owned(row);await this.wait(await this.request('DELETE',this.base(row.vmid),{purge:1}));}
 async console(row){
  await this.owned(row);
  const p=await this.request('POST',this.base(row.vmid)+'/termproxy',{serial:'serial0'});
  const u=new URL('/api2/json'+this.base(row.vmid)+'/vncwebsocket',this.root);u.protocol='wss:';u.search=new URLSearchParams({port:p.port,vncticket:p.ticket}).toString();
  return await new Promise((resolve,reject)=>{
   const ws=new WebSocket(u,{ca:this.config.ca,rejectUnauthorized:true,headers:{Authorization:this.auth},handshakeTimeout:10000,maxPayload:262144});
   const timer=setTimeout(()=>{ws.terminate();reject(Error('Console handshake timed out.'));},12000);
   ws.once('error',()=>{clearTimeout(timer);reject(Error('Console connection failed.'));});
   ws.once('open',()=>ws.send(p.user+':'+p.ticket+'\n'));
   ws.once('message',data=>{clearTimeout(timer);if(data.subarray(0,2).toString()!=='OK'){ws.terminate();return reject(Error('Console authentication failed.'));}ws.pilotInitialOutput=data.subarray(2);ws.send('1:100:28:');resolve(ws);});
  });
 }
}
module.exports={ProxmoxPilot,validateConfig};
