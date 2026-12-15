"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {ClassroomHubStorage}=require('../src/storage');
function fixture(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'rg-action-enabled-')),options={dataDir:root,dbFile:path.join(root,'test.db'),masterKeyFile:path.join(root,'missing')};let store=new ClassroomHubStorage(options);t.after(()=>{store?.db.close();fs.rmSync(root,{recursive:true,force:true})});return {get store(){return store},reopen(){store.db.close();store=new ClassroomHubStorage(options);return store}}}
function event(id='saved'){return {id,name:'Saved automation',enabled:true,time:'10:00',targets:['tv1'],primaryEnabled:false,actionSequence:[{id:'first',enabled:false,action:'display.media',targets:['tv1'],useEventTargets:false,payload:{videos:['one.mp4','two.mp4'],autoplay:false,collectionLoop:true,playEntireVideo:false,videoSeconds:60},executionMode:'loop',delaySeconds:35,repeatDelaySeconds:90},{id:'second',enabled:false,action:'display.clear',targets:['tv2'],useEventTargets:false,payload:{}},{id:'third',action:'tv.power',targets:['tv3'],payload:{state:'off'}}]}}
function save(store,events){store.writeNormalized('automations',{version:3,events})}
function downgrade(store){store.db.exec('DELETE FROM schema_migrations WHERE version=12;ALTER TABLE automation_actions DROP COLUMN enabled;')}
test('disabled primary and secondary settings survive actual database close and reopen',t=>{
 const f=fixture(t);save(f.store,[event()]);const value=f.reopen().readNormalized('automations');const e=value.events[0];assert.deepEqual(e.actionSequence.map(a=>a.enabled),[false,false,true]);assert.equal(e.primaryEnabled,false);assert.deepEqual(e.actionSequence[0].payload,event().actionSequence[0].payload);assert.equal(e.actionSequence[0].delaySeconds,35);assert.equal(e.actionSequence[0].repeatDelaySeconds,90);assert.equal(e.actionSequence[0].executionMode,'loop');assert.deepEqual(e.actionSequence[1].targets,['tv2']);
 e.actionSequence[0].enabled=true;e.actionSequence[1].enabled=true;save(f.store,[e]);const reenabled=f.reopen().readNormalized('automations').events[0];assert.deepEqual(reenabled.actionSequence.map(a=>a.enabled),[true,true,true]);assert.equal(reenabled.primaryEnabled,true);
});
test('legacy primaryEnabled false round trips without a canonical sequence',t=>{
 const f=fixture(t);save(f.store,[{id:'legacy',action:'display.clear',targets:['tv1'],primaryEnabled:false,actions:[{enabled:false,action:'display.clear',targets:['tv2']}]}]);const e=f.reopen().readNormalized('automations').events[0];assert.deepEqual(e.actionSequence.map(a=>a.enabled),[false,false]);assert.equal(e.primaryEnabled,false);
});
test('v12 migration recovers explicit JSON evidence and defaults legacy actions enabled',t=>{
 const f=fixture(t),s=f.store;save(s,[event('mirror'),event('canonical'),event('legacy')]);downgrade(s);
 s.db.prepare('UPDATE automations SET data_json=? WHERE id=?').run(JSON.stringify({id:'mirror',primaryEnabled:false}),'mirror');
 s.db.prepare('UPDATE automations SET data_json=? WHERE id=?').run(JSON.stringify({id:'canonical',primaryEnabled:true,actionSequence:[{enabled:false},{enabled:true},{enabled:false}]}),'canonical');
 s.db.prepare('UPDATE automations SET data_json=? WHERE id=?').run(JSON.stringify({id:'legacy',actions:[{enabled:false}]}),'legacy');
 const migrated=f.reopen();const all=Object.fromEntries(migrated.readNormalized('automations').events.map(e=>[e.id,e]));assert.deepEqual(all.mirror.actionSequence.map(a=>a.enabled),[false,true,true]);assert.deepEqual(all.canonical.actionSequence.map(a=>a.enabled),[false,true,false]);assert.deepEqual(all.legacy.actionSequence.map(a=>a.enabled),[true,false,true]);assert.equal(migrated.validateSchemaMigrations().version,12);
 const before=migrated.db.prepare('SELECT * FROM schema_migrations WHERE version=12').get();f.reopen();assert.deepEqual(f.store.db.prepare('SELECT * FROM schema_migrations WHERE version=12').get(),before);assert.deepEqual(f.store.readNormalized('automations').events, Object.values(all));
});
test('a failed automation save rolls back existing enabled settings and targets',t=>{
 const f=fixture(t);save(f.store,[event()]);const before=f.store.readNormalized('automations');const broken=event('broken');broken.actionSequence[0].targets=['tv1','tv1'];assert.throws(()=>save(f.store,[broken]),/UNIQUE/);assert.deepEqual(f.reopen().readNormalized('automations'),before);
});
test('a failed migration rolls back both column creation and version record',t=>{
 const f=fixture(t),s=f.store;save(s,[event()]);downgrade(s);s.db.exec("CREATE TRIGGER reject_action_update BEFORE UPDATE ON automation_actions BEGIN SELECT RAISE(ABORT,'injected migration failure'); END;");assert.throws(()=>s.applyAutomationActionEnabledMigration(),/injected migration failure/);assert.equal(s.db.prepare('PRAGMA table_info(automation_actions)').all().some(c=>c.name==='enabled'),false);assert.equal(s.db.prepare('SELECT COUNT(*) n FROM automation_actions').get().n,3);assert.equal(s.db.prepare('SELECT COUNT(*) n FROM schema_migrations WHERE version=12').get().n,0);s.db.exec('DROP TRIGGER reject_action_update');s.applyAutomationActionEnabledMigration();assert.equal(s.readNormalized('automations').events[0].primaryEnabled,false);
});

test('an omitted canonical primary flag retains explicit compatibility mirror while explicit true wins',t=>{
 const f=fixture(t),value=event();delete value.actionSequence[0].enabled;save(f.store,[value]);let e=f.reopen().readNormalized('automations').events[0];assert.equal(e.primaryEnabled,false);assert.equal(e.actionSequence[0].enabled,false);e.primaryEnabled=false;e.actionSequence[0].enabled=true;save(f.store,[e]);e=f.reopen().readNormalized('automations').events[0];assert.equal(e.primaryEnabled,true);assert.equal(e.actionSequence[0].enabled,true);
});
