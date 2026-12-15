'use strict';
// Synthetic loopback-only full application fixture; never imported in production.
const fs=require('node:fs'),path=require('node:path');
const root=process.argv[2],port=process.argv[3];
process.env.DATA_DIR=root;process.env.DATABASE_FILE=path.join(root,'classroom-control-hub.db');
process.env.MASTER_KEY_FILE=path.join(root,'master.key');process.env.PORT=port;
process.env.BIND_ADDRESS='127.0.0.1';
process.env.CONTROL_TOKEN='synthetic-collection-test';process.env.MQTT_URL='';
process.env.MEDIA_PLANE_ENABLED='false';
const {ClassroomHubStorage}=require('../../src/storage');
const store=new ClassroomHubStorage({dataDir:root,dbFile:process.env.DATABASE_FILE,masterKeyFile:process.env.MASTER_KEY_FILE});
store.writeNormalized('devices',{room:'Synthetic media fixture',devices:{tv7:{name:'Synthetic receiver',enabled:true}},displayGroups:{},lightingGroups:[]});
const admin=store.createFirstAdministrator({username:'synthetic-media-admin',displayName:'Synthetic Media Admin'},{password:'synthetic-test-password'});
fs.writeFileSync(path.join(root,'fixture-session.json'),JSON.stringify(store.createSession(admin)),{mode:0o600});
store.db.close();
require('../../src/server');
