'use strict';

// Public, event-scoped read-only projections. No player or teacher credentials.
const fs=require('node:fs'),path=require('node:path');
const uuid='[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const prefix='/mariokart/leaderboard';
function route(method,value){
 if(method!=='GET'||typeof value!=='string'||value.length>4096||/[\\%\u0000-\u0020]/.test(value)||value.split('/').some(s=>s==='.'||s==='..'||s.startsWith('.')))return null;
 if(['/mariokart','/mariokart/',prefix,prefix+'/'].includes(value))return {file:'mariokart/board.html'};
 const files={'board.js':'board.js','board.css':'board.css','watch.js':'public-watch.js'};
 for(const [url,file]of Object.entries(files))if(value===prefix+'/'+url)return {file:'mariokart/'+file};
 if(value===prefix+'/watch')return {watch:true};
 if(value==='/api/v1/mariokart/events')return {catalog:true};
 const api=new RegExp('^/api/v1/mariokart/leaderboard/('+uuid+')(\/live)?$').exec(value);
 if(api)return {eventId:api[1],snapshot:!!api[2]};
 const asset=new RegExp('^'+prefix+'/('+uuid+')/game/(index\\.html|kart-bridge\\.js|(?:assets|mk64|mk64-hd|title3d|wii)/[A-Za-z0-9_./-]+\\.(?:js|json|png|bin|dae|wav))$').exec(value);
 return asset?{eventId:asset[1],asset:asset[2]}:null;
}
function assetFile(root,relative){
 try{
  const base=fs.realpathSync(root),file=fs.realpathSync(path.join(root,relative));
  if(!file.startsWith(base+path.sep)||!fs.statSync(file).isFile())return null;
  return file;
 }catch{return null;}
}
function headers(res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Referrer-Policy','no-referrer');
 // Read-only published data/assets also work inside a receiver's sandbox.
 res.setHeader('Access-Control-Allow-Origin','*');
 res.setHeader('Cross-Origin-Resource-Policy','cross-origin');
 res.removeHeader('X-Frame-Options');
 // These pages have no login or mutating controls. Teacher pages retain their
 // own frame policy. Nested receiver sandboxes can have opaque origins.
 res.setHeader('Content-Security-Policy',"default-src 'self' data: blob:; base-uri 'self'; object-src 'none'; frame-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'");
}
module.exports={route,assetFile,headers,prefix};
