#!/usr/bin/env node
'use strict';
// Local authoring tool: game assets stay in the user's reviewed ZIP, outside Git.
const fs=require('node:fs'),path=require('node:path'),Zip=require('adm-zip');
const [template,connection,output]=process.argv.slice(2);
if(!template||!connection||!output)throw Error('Usage: node tools/configure-kart-scorm.cjs template.zip connection.json output.zip');
if(path.resolve(template)===path.resolve(output)||fs.existsSync(output))throw Error('Choose a new output path; existing packages are preserved.');
const cfg=JSON.parse(fs.readFileSync(connection,'utf8')),u=new URL(cfg.origin);
if(!((u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname))&&u.origin===cfg.origin)||!/^[a-f0-9-]{36}$/.test(cfg.activityId)||!/^[a-f0-9]{64}$/.test(cfg.enrollmentKey)||cfg.build!=='mk64js-v0.0.17-rg1')throw Error('Use a downloaded Mario Kart connection file.');
const z=new Zip(template);if(z.getEntries().length>10000||!z.getEntry('kart-client.js')||!z.getEntry('game/kart-bridge.js')||!z.getEntry('imsmanifest.xml'))throw Error('Use the Mario Kart RoomGoblin template ZIP.');
z.addFile('kart-config.js',Buffer.from('window.ROOMGOBLIN_KART='+JSON.stringify({origin:cfg.origin,activityId:cfg.activityId,enrollmentKey:cfg.enrollmentKey,build:cfg.build}).replace(/</g,'\\u003c')+';\n'));
z.writeZip(output);console.log('Configured SCORM package: '+path.resolve(output));
