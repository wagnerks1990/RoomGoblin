'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');

test('XML validation rejects a large nameless attribute within a bounded worker lifetime',()=>{
 const result=spawnSync(process.execPath,['-e',`
  const assert=require('node:assert/strict');
  const {XMLValidator,XMLParser}=require('fast-xml-parser');
  const malformed='<a '+' '.repeat(200000)+'=>';
  assert.notEqual(XMLValidator.validate(malformed),true);
  assert.throws(()=>new XMLParser().parse(malformed,true));
  assert.equal(XMLValidator.validate('<result><score>1</score></result>'),true);
  assert.deepEqual(new XMLParser().parse('<result><score>1</score></result>',true),{result:{score:1}});
 `],{encoding:'utf8',timeout:10000});
 assert.ifError(result.error);
 assert.equal(result.status,0,result.stderr);
});
