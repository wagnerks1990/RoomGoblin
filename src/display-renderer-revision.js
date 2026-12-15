"use strict";
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const REVISION_MARKER='__ROOMGOBLIN_RENDERER_REVISION__';
function displayRendererSnapshot(root){
  const page=fs.readFileSync(path.join(root,'public/display/index.html'),'utf8');
  const attribution=fs.readFileSync(path.join(root,'public/shared/attribution.js'));
  const revision=crypto.createHash('sha256').update('display/index.html\0').update(page).update('\0shared/attribution.js\0').update(attribution).digest('hex');
  if(!page.includes(REVISION_MARKER))throw Error('Display renderer revision marker is missing');
  const html=page.replaceAll(REVISION_MARKER,revision).replaceAll('src="/shared/attribution.js"',`src="/shared/attribution.js?v=${revision}"`);
  return Object.freeze({revision,html});
}
function displayRendererNeedsRefresh(clientVersion,clientRevision,version,revision){return String(clientVersion||'')!==version||String(clientRevision||'')!==revision}
module.exports={displayRendererSnapshot,displayRendererNeedsRefresh};
