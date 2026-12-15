"use strict";
const path=require("node:path");
const {execFileSync,execFile}=require("node:child_process");
const {promisify}=require("node:util");
const run=promisify(execFile),worker=path.join(__dirname,"operational-archive.py");
const options={encoding:"utf8",maxBuffer:64*1024*1024,timeout:30000};
function args(mode,file,limits,target){return [worker,mode,path.resolve(file),JSON.stringify(limits||{}),...(target?[path.resolve(target)]:[])]}
function adapt(text){
  const result=JSON.parse(text);
  result.manifestBytes=result.manifestBase64===null?null:Buffer.from(result.manifestBase64,"base64");
  result.entries=result.entries.map(entry=>({...entry,getData(){if(entry.entryName!=="backup-manifest.json")throw Error("Operational entries require streaming extraction");return result.manifestBytes}}));
  return result;
}
function inspect(file,limits={}){return adapt(execFileSync("python3",args("inspect",file,limits),{...options,timeout:limits.hashEntries===true?900000:30000}))}
async function extract(file,target,limits={}){const {stdout}=await run("python3",args("extract",file,limits,target),{...options,timeout:900000});return adapt(stdout)}
function readEntry(file,name,maxBytes=65536,limits={}){const result=JSON.parse(execFileSync("python3",[worker,"read",path.resolve(file),JSON.stringify({...limits,maxReadBytes:maxBytes}),name],options));return Buffer.from(result.dataBase64,"base64")}
module.exports={inspect,extract,readEntry};
