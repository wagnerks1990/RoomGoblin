"use strict";
function registerVM(app,{api,learning,vm,requireTeacher,requireAdministrator,wrap,publicDir,origin}){
 if(publicDir)for(const [name,file] of [['xterm.js','lib/xterm.js'],['xterm.css','css/xterm.css']])app.get('/learn/vm-scorm/'+name,wrap((req,res)=>res.sendFile(require('node:path').join(require('node:path').dirname(require.resolve('@xterm/xterm/package.json')),file))));
 if(publicDir)app.get('/learn/vm-scorm/config.js',(_req,res)=>res.type('application/javascript').send('/* Native teacher test uses the authenticated session. */'));
 app.put(api+'/teacher/vm-provider',requireTeacher,requireAdministrator,wrap((req,res)=>res.json({ok:true,...vm.configureProvider(req.body)})));
 app.get(api+'/teacher/activities/:id/vm-settings',requireTeacher,wrap((req,res)=>res.json({ok:true,...vm.settings(req.learner,req.params.id)})));
 app.put(api+'/teacher/activities/:id/vm-settings',requireTeacher,wrap((req,res)=>res.json({ok:true,...vm.configure(req.learner,req.params.id,req.body.enabled)})));
 app.get(api+'/teacher/activities/:id/vm-instances',requireTeacher,wrap((req,res)=>{learning.activity(req.learner,req.params.id,true);res.json({ok:true,instances:learning.db.prepare('SELECT id,state,created_at FROM learning_vm_instances WHERE activity_id=?').all(req.params.id)});}));
 app.post(api+'/teacher/activities/:id/vm-instances/:instanceId/end',requireTeacher,wrap(async(req,res)=>{
  res.json({ok:true,...await vm.teacherEnd(req.learner,req.params.id,req.params.instanceId)});
 }));
 app.get(api+'/activities/:id/vm',wrap((req,res)=>res.json({ok:true,vm:vm.state(req.learner,req.params.id)})));
 app.post(api+'/activities/:id/vm/launch',wrap((req,res)=>res.status(202).json({ok:true,vm:vm.start(req.learner,req.params.id)})));
 app.post(api+'/activities/:id/vm/end',wrap(async(req,res)=>res.json({ok:true,...await vm.end(req.learner,req.params.id)})));
 app.post(api+'/activities/:id/vm/console',wrap(async(req,res)=>res.json({ok:true,...await vm.console(req.learner,req.params.id,req.body)})));
 if(publicDir)app.post(api+'/teacher/activities/:id/vm-package',requireTeacher,wrap((req,res)=>{
  const zip=learning.store.tx(()=>{
   const a=learning.activity(req.learner,req.params.id,true),s=vm.settings(req.learner,a.id);
   if(!s.enabled)throw Object.assign(Error('Enable this VM lab before exporting it.'),{status:409});
   const key=learning.direct.issue(req.learner,a.id);
   if(!learning.platform.config(a.id))learning.platform.configure(req.learner,a.id,{points:1});
   const settings=learning.platform.settings(),base=origin(settings.publicOrigin||`${req.protocol}://${req.get('host')}`);
   if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname)&&(!settings.publicEnabled||!settings.publicOrigin))throw Object.assign(Error('Publish the student Assignment API first.'),{status:409});
   return require('./learning-vm-package').createPackage(a,{origin:base,teacherOrigin:origin(`${req.protocol}://${req.get('host')}`),enrollmentKey:key},publicDir);
  });
  res.setHeader('Content-Disposition','attachment; filename="RoomGoblin-Ubuntu-VM-SCORM.zip"');res.type('application/zip').send(zip);
 }));
}
module.exports={registerVM};
