"use strict";
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const REVISION_MARKER='__ROOMGOBLIN_RENDERER_REVISION__';
const RENDERER_ASSETS=['shared/attribution.js','shared/scene.js','shared/scene.css'];
function displayRendererSnapshot(root){
  const page=fs.readFileSync(path.join(root,'public/display/index.html'),'utf8');
  const digest=crypto.createHash('sha256').update('display/index.html\0').update(page);
  for(const asset of RENDERER_ASSETS)digest.update('\0'+asset+'\0').update(fs.readFileSync(path.join(root,'public',asset)));
  const revision=digest.digest('hex');
  if(!page.includes(REVISION_MARKER))throw Error('Display renderer revision marker is missing');
  let html=page.replaceAll(REVISION_MARKER,revision);
  for(const asset of RENDERER_ASSETS)html=html.replaceAll(`"/${asset}"`,`"/${asset}?v=${revision}"`);
  return Object.freeze({revision,html});
}
function displayRendererNeedsRefresh(clientVersion,clientRevision,version,revision){return String(clientVersion||'')!==version||String(clientRevision||'')!==revision}
module.exports={displayRendererSnapshot,displayRendererNeedsRefresh};
