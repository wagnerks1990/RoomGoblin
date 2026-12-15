"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");

test("controller loads the unified scheduled automation editor",()=>{
  const branding=read("public/shared/branding.js");
  const editor=read("public/controller/automation-v2.js");
  const html=read("public/controller/index.html");
  assert.match(branding,/automation-v2\.js/);
  assert.match(editor,/Build one ordered action sequence/);
  assert.match(editor,/starts another pass only while multiple actions remain eligible/);
  assert.match(editor,/ACTION \$\{i\+1\}/);
  assert.match(html,/automationEventSelect/);
  assert.doesNotMatch(html,/automationEditorEventSelect/);
  assert.match(html,/autoClassPicker/);
  assert.match(html,/multiSelectOptions/);
});

test("controller help does not advertise the retired any-action continuation rule",()=>{
  const app=read("public/controller/app.js");
  const html=read("public/controller/index.html");
  assert.doesNotMatch(app,/returns to Action 1 while any action remains eligible/);
  assert.doesNotMatch(html,/returns to Action 1 while any action is still eligible/);
  assert.match(app,/Another pass starts only while multiple actions remain eligible/);
  assert.match(html,/Another pass starts only while multiple actions remain eligible/);
});

test("every action exposes pass participation controls",()=>{
  const editor=read("public/controller/automation-v2.js");
  assert.match(editor,/Execution<select/);
  assert.match(editor,/Run once/);
  assert.match(editor,/Loop X times/);
  assert.match(editor,/Loop continually/);
  assert.match(editor,/Total Passes/);
  assert.match(editor,/Wait Before Next Loop/);
});

test("media controls are content-aware",()=>{
  const editor=read("public/controller/automation-v2.js");
  assert.match(editor,/selectedMediaType/);
  assert.match(editor,/isVideo/);
  assert.match(editor,/isPaged/);
  assert.match(editor,/isImage/);
  for(const field of ["storedName","fit","autoAdvanceMs","startAtSeconds","endAtSeconds","volume","playbackRate","muted"]){
    assert.match(editor,new RegExp(field));
  }
  assert.match(editor,/Media-specific controls appear only when they apply/);
});

test("canonical event persists one ordered sequence",()=>{
  const editor=read("public/controller/automation-v2.js");
  assert.match(editor,/const SCHEMA_VERSION=3/);
  assert.match(editor,/automationSchemaVersion:SCHEMA_VERSION/);
  assert.match(editor,/actionSequence:canonical/);
});

test("legacy primary widgets are hidden rather than exposed as a second editor",()=>{
  const editor=read("public/controller/automation-v2.js");
  assert.match(editor,/autoAction/);
  assert.match(editor,/autoTargets/);
  assert.match(editor,/autoPayload/);
  assert.match(editor,/style\.display="none"/);
});

test("class schedule links use a compact checkbox dropdown with save and cancel",()=>{
  const app=read("public/controller/app.js");
  const html=read("public/controller/index.html");
  assert.match(html,/Linked Class Schedule\(s\)/);
  assert.match(html,/id="autoClassPicker" class="multiSelect"/);
  assert.match(html,/autoClassSummary/);
  assert.match(html,/id="autoClassIds" class="multiSelectOptions"/);
  assert.match(html,/Save Class Links/);
  assert.match(html,/Clear All/);
  assert.match(html,/Cancel/);
  assert.doesNotMatch(html,/id="autoClassModal"/);
  assert.match(app,/openAutomationClassLinker/);
  assert.match(app,/closeAutomationClassLinker/);
  assert.match(app,/handleAutomationClassPickerToggle/);
  assert.match(app,/automationClassSelectionSnapshot/);
  assert.match(app,/updateAutomationClassLinkSummary/);
});

test("automation editor exposes only Save & Enable and Cancel / New commit controls",()=>{
  const html=read("public/controller/index.html");
  assert.match(html,/Save &amp; Enable/);
  assert.match(html,/Cancel \/ New/);
  assert.doesNotMatch(html,/Save Draft \/ Changes/);
  assert.doesNotMatch(html,/Simulate Draft/);
  assert.doesNotMatch(html,/Run Draft on Real Devices/);
});
const vm=require('node:vm');
test("canonical editor save and reopen preserves disabled actions and ordered collection options",()=>{
  const source=read("public/controller/automation-v2.js").replace('  waitForController();','  globalThis.editorTest={sequenceFromEvent,compileLegacy};');
  const context={window:{},document:{},setTimeout,console};vm.createContext(context);vm.runInContext(source,context);
  const action={id:"video-step",enabled:false,action:"display.media",targets:["tv1"],payload:{videos:["second.mp4","first.mp4"],storedName:"second.mp4",autoplay:false,collectionLoop:true,playEntireVideo:true},executionMode:"once"};
  const opened=context.editorTest.sequenceFromEvent({actionSequence:[action]});
  const saved={...context.editorTest.compileLegacy(opened),actionSequence:opened};
  const reopened=context.editorTest.sequenceFromEvent(JSON.parse(JSON.stringify(saved)));
  assert.equal(reopened[0].enabled,false);assert.equal(saved.primaryEnabled,false);
  assert.deepEqual(JSON.parse(JSON.stringify(reopened[0].payload.videos)),["second.mp4","first.mp4"]);
  for(const key of ['autoplay','collectionLoop','playEntireVideo'])assert.equal(reopened[0].payload[key],action.payload[key]);
  assert.equal(context.editorTest.sequenceFromEvent({actionSequence:[{...action,enabled:undefined}]})[0].enabled,true);
});
