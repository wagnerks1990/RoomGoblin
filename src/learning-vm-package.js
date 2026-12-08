"use strict";
const fs=require('node:fs'),path=require('node:path');
const escape=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
function createPackage(activity,connection,publicDir){
 const zip=new(require('adm-zip'))();
 for(const name of ['index.html','app.js','style.css'])zip.addFile(name,fs.readFileSync(path.join(publicDir,'vm-scorm',name)));
 const root=path.dirname(require.resolve('@xterm/xterm/package.json'));
 for(const [name,source] of [['xterm.js','lib/xterm.js'],['xterm.css','css/xterm.css'],['XTERM-LICENSE.txt','LICENSE']])zip.addFile(name,fs.readFileSync(path.join(root,source)));
 zip.addFile('config.js',Buffer.from('window.ROOMGOBLIN_VM='+JSON.stringify({...connection,activityId:activity.id,title:activity.title}).replace(/</g,'\\u003c')+';'));
 const files=zip.getEntries().map(e=>e.entryName);
 zip.addFile('imsmanifest.xml',Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><manifest identifier="RG-VM-${activity.id}" version="1.0" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"><metadata><schema>ADL SCORM</schema><schemaversion>1.2</schemaversion></metadata><organizations default="ORG"><organization identifier="ORG"><title>${escape(activity.title)}</title><item identifier="ITEM" identifierref="SCO"><title>${escape(activity.title)}</title></item></organization></organizations><resources><resource identifier="SCO" type="webcontent" adlcp:scormtype="sco" href="index.html">${files.map(n=>`<file href="${n}"/>`).join('')}</resource></resources></manifest>`));return zip.toBuffer();
}
module.exports={createPackage};
