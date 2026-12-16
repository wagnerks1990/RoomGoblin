'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),scene=require('../public/shared/scene');
test('overlay visibility uses absolute occurrence phase, including repeat boundaries and reload',()=>{
 const anchor=2000000,timing={anchorAt:anchor,delaySeconds:10,durationSeconds:20,repeatEverySeconds:300};
 for(const [seconds,visible]of [[0,false],[10,true],[29,true],[30,false],[309,false],[310,true],[330,false],[610,true]])assert.equal(scene.visibilityAt(timing,anchor+seconds*1000),visible,String(seconds));
 assert.equal(scene.visibilityAt({...timing,repeatEverySeconds:0},anchor+610000),false);
 assert.equal(scene.visibilityAt({...timing,durationSeconds:0},anchor+610000),true);
 assert.equal(scene.visibilityAt({...timing,anchorAt:NaN},anchor),false);
});
test('independent timers and period labels preserve bounded fixed font choices',()=>{
 const normalized=scene.normalize({data:{startAt:2000000,endAt:2120000,periodName:'Period 4'},layers:[{id:'t',type:'widget',widget:'timer',fontFamily:'mono'},{id:'p',type:'widget',widget:'period',fontFamily:'url(unsafe)'}]});
 assert.equal(scene.widgetText(normalized.layers[0],normalized.data,2065000),'01:05');
 assert.equal(scene.widgetText(normalized.layers[1],normalized.data,2065000),'Period 4');
 assert.equal(normalized.layers[0].fontFamily,'mono');assert.equal(normalized.layers[1].fontFamily,'sans');
 assert.equal(scene.widgetText({widget:'countdown'},normalized.data,2065000),'00:55');
});

test('text backplates require explicit boolean and safe colors without changing legacy defaults',()=>{
 const value=scene.normalize({layers:[{id:'on',type:'text',backplate:true,fill:'#123456aa'},{id:'old',type:'text'},{id:'string',type:'widget',backplate:'true'}]});
 assert.equal(value.layers[0].backplate,true);assert.equal(value.layers[0].fill,'#123456aa');assert.equal(value.layers[1].backplate,false);assert.equal(value.layers[2].backplate,false);
 assert.throws(()=>scene.normalize({layers:[{id:'bad',type:'text',backplate:true,fill:'url(https://invalid.example)'}]}),/hex color/);
});
