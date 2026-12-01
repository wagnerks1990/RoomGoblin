'use strict';
const prefix='/api/v1/learning/chess-public',page='/learn/chess-public';
const assets=new Set(['board.js','board.css','coach.js','coach.css','vision.js','vision.css','training.js','placement.js','placement.css','puzzle-runs.js','puzzle-runs.css','challenges.js','events.js','review.js','review.css','study.js','study.css','cinematic/view.mjs','cinematic/NOTICE.txt','cinematic/THREE-LICENSE.txt','cinematic/assets/MAKEHUMAN-NOTICE.txt','cinematic/assets/MAKEHUMAN-CC0.txt']);
function route(method,path){
 if(typeof path!=='string'||path.includes('%')||path.includes('\\')||path.split('/').some(x=>x==='.'||x==='..'))return null;
 if(method==='GET'&&(path===page||path===page+'/'))return {file:'chess-public/index.html'};
 if(method==='GET'&&[page+'/app.js',page+'/style.css'].includes(path))return {file:'chess-public/'+path.split('/').at(-1)};
 if(method==='GET'&&path.startsWith(page+'/assets/')&&assets.has(path.slice((page+'/assets/').length)))return {file:'chess/'+path.slice((page+'/assets/').length)};
 if(path===prefix+'/config'&&method==='GET')return {action:'config'};
 if([prefix+'/join',prefix+'/resume'].includes(path)&&method==='POST')return {action:path.split('/').at(-1)};
 if(!path.startsWith(prefix+'/chess'))return null;
 const suffix=path.slice(prefix.length),target=require('./learning-direct').route(method,'/api/v1/learning/direct/activities/00000000-0000-0000-0000-000000000000'+suffix);
 return target?.part==='chess'?{suffix}:null;
}
module.exports={prefix,page,route};
