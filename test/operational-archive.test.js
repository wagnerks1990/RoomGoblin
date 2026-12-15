"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const archive=require('../maintenance-agent/operational-archive');
function fixture(t,script){const root=fs.mkdtempSync(path.join(os.tmpdir(),'rg-zip-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const file=path.join(root,'archive.zip');execFileSync('python3',['-c','import zipfile,sys,stat\np=sys.argv[1]\n'+script,file]);return {root,file}}
test('streams ordinary operational archive and exposes bounded manifest only',async t=>{
 const {root,file}=fixture(t,"with zipfile.ZipFile(p,'w') as z:\n z.writestr('backup-manifest.json','{\"scope\":\"operational\"}')\n z.writestr('classroom-hub/data/test.db',b'database')");
 const info=archive.inspect(file);assert.equal(info.manifest.scope,'operational');assert.equal(info.entries[1].header.size,8);assert.throws(()=>info.entries[1].getData(),/streaming/);assert.equal(archive.readEntry(file,'classroom-hub/data/test.db').toString(),'database');
 const target=path.join(root,'out');await archive.extract(file,target);assert.equal(fs.readFileSync(path.join(target,'classroom-hub/data/test.db'),'utf8'),'database');await assert.rejects(archive.extract(file,target),/empty/);
});
for(const [label,names] of [['traversal',['classroom-hub/../escape']],['backslash',['classroom-hub\\escape']],['colon',['classroom-hub/C:escape']],['unexpected',['outside/file']],['case collision',['classroom-hub/A','classroom-hub/a']],['duplicate',['classroom-hub/a','classroom-hub/a']],['implicit case collision',['classroom-hub/A/one','classroom-hub/a/two']],['prefix collision',['classroom-hub/a','classroom-hub/a/b']]])test('rejects '+label,t=>{const {file}=fixture(t,`with zipfile.ZipFile(p,'w') as z:\n for name in ${JSON.stringify(names)}: z.writestr(name,'x')`);assert.throws(()=>archive.inspect(file))});
test('rejects symlink members and symlink destination',async t=>{
 const bad=fixture(t,"with zipfile.ZipFile(p,'w') as z:\n i=zipfile.ZipInfo('classroom-hub/link');i.create_system=3;i.external_attr=(stat.S_IFLNK|0o777)<<16;z.writestr(i,'/tmp')");assert.throws(()=>archive.inspect(bad.file),/Special/);
 const {root,file}=fixture(t,"with zipfile.ZipFile(p,'w') as z: z.writestr('classroom-hub/a','x')");fs.mkdirSync(path.join(root,'real'));fs.symlinkSync(path.join(root,'real'),path.join(root,'link'));await assert.rejects(archive.extract(file,path.join(root,'link')),/real directories/);
});
test('limits expanded size, entry count, manifest size and bounded entry reads',t=>{
 const {file}=fixture(t,"with zipfile.ZipFile(p,'w') as z:\n z.writestr('backup-manifest.json','{}')\n z.writestr('classroom-hub/data/a',b'x'*100)");
 assert.throws(()=>archive.inspect(file,{maxExpandedBytes:99}),/expanded/);assert.throws(()=>archive.inspect(file,{maxEntries:1}),/metadata|entries/);assert.throws(()=>archive.inspect(file,{maxManifestBytes:1}),/Manifest/);assert.throws(()=>archive.readEntry(file,'classroom-hub/data/a',10),/bounded/);
});
test('ZIP64 streams a real entry exceeding 2 GiB without entry buffering',async t=>{
 const {root,file}=fixture(t,"with zipfile.ZipFile(p,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=1,allowZip64=True) as z:\n with z.open('classroom-hub/data/large.db','w',force_zip64=True) as out:\n  block=bytes(1024*1024)\n  for i in range(2049): out.write(block)");
 const info=archive.inspect(file,{maxExpandedBytes:3*1024**3});assert.equal(info.entries[0].header.size,2049*1024**2);assert.ok(fs.statSync(file).size<20*1024**2);assert.throws(()=>archive.inspect(file,{maxExpandedBytes:2*1024**3}),/expanded/);
 const target=path.join(root,'large-out');await archive.extract(file,target,{maxExpandedBytes:3*1024**3});assert.equal(fs.statSync(path.join(target,'classroom-hub/data/large.db')).size,2049*1024**2);
});

test('rejects encrypted ZIP flags and NUL names before extraction',t=>{
 for(const kind of ['encrypted','nul']){
  const {file}=fixture(t,"with zipfile.ZipFile(p,'w') as z: z.writestr('classroom-hub/data/test','x')\ndata=bytearray(open(p,'rb').read())\n"+(kind==='encrypted'?"data[6]|=1;at=data.index(b'PK\\x01\\x02');data[at+8]|=1":"at=data.index(b'PK\\x01\\x02');start=at+46;data[start+5]=0")+"\nopen(p,'wb').write(data)");
  assert.throws(()=>archive.inspect(file));
 }
});

test('inspects a real stored ZIP64 archive exceeding 2 GiB without buffering archive bytes',t=>{
 const {file}=fixture(t,"with zipfile.ZipFile(p,'w',compression=zipfile.ZIP_STORED,allowZip64=True) as z:\n with z.open('classroom-hub/data/large.db','w',force_zip64=True) as out:\n  block=bytes(1024*1024)\n  for i in range(2049): out.write(block)");
 assert.ok(fs.statSync(file).size>2*1024**3);
 const info=archive.inspect(file,{maxArchiveBytes:3*1024**3,maxExpandedBytes:3*1024**3});assert.equal(info.entries[0].header.size,2049*1024**2);
 assert.throws(()=>archive.inspect(file,{maxArchiveBytes:2*1024**3}),/archive-size/);
});
test('rejects symlink archive source',t=>{
 const {root,file}=fixture(t,"with zipfile.ZipFile(p,'w') as z: z.writestr('classroom-hub/a','x')");const link=path.join(root,'archive-link.zip');fs.symlinkSync(file,link);assert.throws(()=>archive.inspect(link));
});

test('rejects source mutation between metadata validation and extraction',t=>{
 const {root,file}=fixture(t,"with zipfile.ZipFile(p,'w') as z: z.writestr('classroom-hub/a','x')");
 const worker=path.resolve('maintenance-agent/operational-archive.py');
 assert.throws(()=>execFileSync('python3',['-c',"import importlib.util,sys\ns=importlib.util.spec_from_file_location('archive',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nz,result=m.validate(sys.argv[2],{})\nwith open(sys.argv[2],'ab') as out: out.write(b'changed')\nm.extract(z,result,sys.argv[3])",worker,file,path.join(root,'out')],{stdio:'pipe'}),/changed during validation/);
 assert.equal(fs.existsSync(path.join(root,'out')),false);
});

test('optional streaming hashes cover files without exposing their contents',t=>{
 const {file}=fixture(t,"with zipfile.ZipFile(p,'w') as z:\n z.writestr('backup-manifest.json','{}')\n z.writestr('classroom-hub/a','integrity')");
 const info=archive.inspect(file,{hashEntries:true});const entry=info.entries.find(e=>e.entryName==='classroom-hub/a');
 assert.equal(entry.header.sha256,require('node:crypto').createHash('sha256').update('integrity').digest('hex'));assert.throws(()=>entry.getData(),/streaming/);assert.equal(info.entries[0].header.sha256,undefined);
});
test('optional streaming hashes reject content tampering through ZIP CRC',t=>{
 const {file}=fixture(t,"with zipfile.ZipFile(p,'w',compression=zipfile.ZIP_STORED) as z: z.writestr('classroom-hub/a','integrity')\ndata=bytearray(open(p,'rb').read());at=data.index(b'integrity');data[at]=ord('X');open(p,'wb').write(data)");
 assert.throws(()=>archive.inspect(file,{hashEntries:true}),/CRC/);
});
