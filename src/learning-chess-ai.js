'use strict';
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {parse,legal,apply,uci,checked}=require('./learning-chess');
const LEGACY_LEVELS=Object.freeze(['beginner','standard','advanced']);
const {LEVELS:STRONG_LEVELS}=require('./learning-chess-stockfish-profiles');
const {ADAPTIVE_LEVELS}=require('./learning-chess-adaptive-decision');
const LEVELS=Object.freeze([...LEGACY_LEVELS,...STRONG_LEVELS,...ADAPTIVE_LEVELS]);
const values={p:100,n:320,b:335,r:500,q:900,k:0};
function selectMove(position,difficulty){
 if(!LEGACY_LEVELS.includes(difficulty))throw Error('Invalid chess level');
 const s=parse(position),start=performance.now(),budget=difficulty==='advanced'?180:80,maxNodes=difficulty==='advanced'?18000:5000;
 let nodes=0;const stop=Symbol('budget');
 const evaluate=s=>{let score=0;for(let i=0;i<128;i++){if(i&0x88){i+=7;continue;}const p=s.b[i];if(p==='.')continue;const sign=p===p.toUpperCase()?1:-1,type=p.toLowerCase(),central=7-Math.abs((i&7)-3.5)-Math.abs((i>>4)-3.5);score+=sign*(values[type]+(type==='k'?0:central*4)+(type==='p'?(sign===1?6-(i>>4):(i>>4)-1)*6:0));}return score*s.t;};
 const order=(s,list)=>list.sort((a,b)=>((values[s.b[b[1]].toLowerCase()]||0)+(values[b[2]]||0))-((values[s.b[a[1]].toLowerCase()]||0)+(values[a[2]]||0))||uci(a).localeCompare(uci(b)));
 function search(s,depth,alpha,beta,ply){
  if(++nodes>maxNodes||performance.now()-start>budget)throw stop;
  const moves=legal(s);if(!moves.length)return checked(s)?-100000+ply:0;if(!depth)return evaluate(s);
  let best=-Infinity;for(const m of order(s,moves)){const value=-search(apply(s,m),depth-1,-beta,-alpha,ply+1);best=Math.max(best,value);alpha=Math.max(alpha,value);if(alpha>=beta)break;}return best;
 }
 const candidates=order(s,legal(s));if(!candidates.length)throw Error('No computer move');let chosen=candidates[0];
 if(difficulty==='beginner')return uci(chosen);
 for(let depth=1;depth<=(difficulty==='advanced'?3:2);depth++){
  let next=chosen,best=-Infinity;
  try{for(const move of candidates){const value=-search(apply(s,move),depth-1,-Infinity,Infinity,1);if(value>best){best=value;next=move;}}chosen=next;}catch(e){if(e!==stop)throw e;break;}
 }
 return uci(chosen);
}
class ChessComputer{
 constructor({stockfishEnabled=process.env.ROOMGOBLIN_STOCKFISH==='1',stockfish}={}){this.active=0;this.closed=false;this.workers=new Set();this.queue=[];this.actors=new Set();this.requests=new Set();this.stockfish=stockfish||new(require('./learning-chess-stockfish').StockfishComputer)({enabled:stockfishEnabled});}
 analyze(position,options={}){return options.actorId?this.enqueue(options,'review',()=>this.runAnalysis(position,options)):this.runAnalysis(position,options);}
 choose(position,difficulty,options={}){return options.actorId?this.enqueue(options,'gameplay',()=>this.runChoose(position,difficulty,options)):this.runChoose(position,difficulty,options);}
 status(){return {running:Math.max(this.active,this.workers.size+(this.stockfish.jobs?.size||0)),queued:this.queue.length,capacity:2,queueLimit:32,queueWaitMs:4000};}
 enqueue(options,priority,work){
  if(typeof options.actorId!=='string'||!options.actorId||options.actorId.length>256)return Promise.reject(Object.assign(Error('Use a server-owned engine participant.'),{status:400}));
  if(options.signal!==undefined&&!(options.signal instanceof AbortSignal))return Promise.reject(Object.assign(Error('Use a server-owned cancellation signal.'),{status:400}));
  if(this.closed||options.signal?.aborted)return Promise.reject(Object.assign(Error('Computer request cancelled. Your board is unchanged.'),{status:503}));
  if(this.queue.length>=32||this.queue.some(job=>job.actor===options.actorId))return Promise.reject(Object.assign(Error('Your computer request is already waiting, or the queue is full. Try again shortly.'),{status:429}));
  let job;const promise=new Promise((resolve,reject)=>{
   job={actor:options.actorId,priority,work,resolve,reject,signal:options.signal,timer:null,cancel:null};
   job.cancel=()=>{const index=this.queue.indexOf(job);if(index<0)return;this.queue.splice(index,1);this.cleanupJob(job);reject(Object.assign(Error('Computer request cancelled. Your board is unchanged.'),{status:503}));this.pump();};
   job.timer=setTimeout(()=>{const index=this.queue.indexOf(job);if(index<0)return;this.queue.splice(index,1);this.cleanupJob(job);reject(Object.assign(Error('Computer queue wait expired. Your board is unchanged; try again shortly.'),{status:429}));this.pump();},4000);job.timer.unref?.();
   options.signal?.addEventListener('abort',job.cancel,{once:true});this.queue.push(job);
  });
  this.requests.add(promise);const finished=()=>this.requests.delete(promise);promise.then(finished,finished);this.pump();return promise;
 }
 cleanupJob(job){clearTimeout(job.timer);job.signal?.removeEventListener('abort',job.cancel);}
 pump(){
  if(this.closed)return;
  while(Math.max(this.active,this.workers.size+(this.stockfish.jobs?.size||0))<2){
   let index=this.queue.findIndex(job=>job.priority==='gameplay'&&!this.actors.has(job.actor));
   if(index<0)index=this.queue.findIndex(job=>!this.actors.has(job.actor));if(index<0)return;
   const [job]=this.queue.splice(index,1);this.cleanupJob(job);this.actors.add(job.actor);
   let running;try{running=job.work();}catch(error){running=Promise.reject(error);}
   Promise.resolve(running).then(job.resolve,job.reject).finally(()=>{
    this.actors.delete(job.actor);this.pump();
    // A failed native caller can settle before its process closes. Do not reuse
    // that CPU slot early; wake again when retained children have really exited.
    if(this.queue.length&&this.stockfish.jobs?.size)this.stockfish.drain().then(()=>this.pump(),()=>{});
   });
  }
 }
 async runAnalysis(position,options={}){
  if(this.closed)throw Object.assign(Error('Computer players are shutting down.'),{status:503});
  if(Math.max(this.active,this.workers.size+(this.stockfish.jobs?.size||0))>=2)throw Object.assign(Error('Computer players are busy. Try again shortly.'),{status:429});
  this.active++;try{return await this.stockfish.analyze(position,options);}finally{this.active--;this.pump();}
 }
 async runChoose(position,difficulty,options={}){
  if(!LEVELS.includes(difficulty))throw Object.assign(Error('Choose an available computer level.'),{status:400});
  if(this.closed)throw Object.assign(Error('Computer players are shutting down.'),{status:503});
  // A cancelled native process still owns capacity until its close event, even
  // if its caller has already received an error and the request has unwound.
  if(Math.max(this.active,this.workers.size+(this.stockfish.jobs?.size||0))>=2)throw Object.assign(Error('Computer players are busy. Try your move again shortly.'),{status:429});
  this.active++;let worker,timer,abort;
  try{
   if(STRONG_LEVELS.includes(difficulty)||ADAPTIVE_LEVELS.includes(difficulty))return await this.stockfish.choose(position,difficulty,options);
   worker=new Worker(__filename,{workerData:{position,difficulty},resourceLimits:{maxOldGenerationSizeMb:48,maxYoungGenerationSizeMb:8,stackSizeMb:4}});
   this.workers.add(worker);
   return await new Promise((resolve,reject)=>{
    const unavailable=()=>reject(Object.assign(Error('Computer move was not completed. Your board is unchanged; try again.'),{status:503}));
    abort=unavailable;options.signal?.addEventListener('abort',abort,{once:true});if(options.signal?.aborted){unavailable();return;}
    timer=setTimeout(unavailable,2500);worker.once('error',unavailable);worker.once('exit',code=>{if(code!==0)unavailable();});
    worker.once('message',move=>typeof move==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)?resolve(move):unavailable());
   });
  }finally{clearTimeout(timer);if(abort)options.signal?.removeEventListener('abort',abort);if(worker){await worker.terminate();this.workers.delete(worker);}this.active--;this.pump();}
 }
 close(){this.closed=true;for(const job of [...this.queue])job.cancel();this.stockfish.close();for(const worker of this.workers)worker.terminate();}
 async drain(){await Promise.allSettled([...this.requests]);await this.stockfish.drain();await Promise.all([...this.workers].map(worker=>new Promise(resolve=>{if(worker.threadId===-1)resolve();else worker.once('exit',resolve);})));}
}
if(!isMainThread){try{parentPort.postMessage(selectMove(workerData.position,workerData.difficulty));}catch{process.exitCode=1;}}
module.exports={ChessComputer,LEVELS,LEGACY_LEVELS,selectMove};
