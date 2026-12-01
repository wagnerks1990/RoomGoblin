'use strict';
// Local-only benchmark of the fixed reviewed executable. No network, learner
// records, production requests, runtime downloads or engine-setting overrides.
const {performance}=require('node:perf_hooks');
const {ChessComputer}=require('../src/learning-chess-ai');
const {LEVELS}=require('../src/learning-chess-stockfish-profiles');
const {ADAPTIVE_LEVELS}=require('../src/learning-chess-adaptive-decision');
const {START,parse,legal,uci,apply,checked}=require('../src/learning-chess');
const POSITIONS=Object.freeze([
 {id:'initial-position',fen:START},
 {id:'queen-supported-mate',fen:'7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',mate:true},
 {id:'exposed-queen-on-file',fen:'4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1',target:'d2d5'},
 {id:'rook-pawn-endgame',fen:'8/5pk1/6p1/3R4/8/6P1/5PK1/8 w - - 0 30'},
]);
async function benchmark(){
 if(process.platform!=='linux')throw Error('Run this local benchmark in Linux/WSL with the already installed reviewed Stockfish executable.');
 if(process.argv.length>2)throw Error('This benchmark accepts no engine, network, position or identity arguments.');
 const engine=new ChessComputer({stockfishEnabled:true}),rows=[];const started=performance.now();
 try{
  for(const difficulty of [...LEVELS,...ADAPTIVE_LEVELS])for(const position of POSITIONS){
   const state=parse(position.fen),choices=legal(state),at=performance.now();
   const move=await engine.choose(position.fen,difficulty,{actorId:'local-benchmark',...(ADAPTIVE_LEVELS.includes(difficulty)?{adaptive:{band:2,style:'balanced'}}:{})});
   const elapsedMs=Math.round(performance.now()-at),selected=choices.find(candidate=>uci(candidate)===move);
   if(!selected)throw Error('Engine returned an illegal benchmark move.');
   const next=apply(state,selected),mate=checked(next)&&legal(next).length===0;
   rows.push({difficulty,position:position.id,move,legal:true,elapsedMs,...(position.mate?{mateInOneSolved:mate}:{}),...(position.target?{tacticalCaptureFound:move===position.target}:{})});
  }
 }finally{engine.close();await engine.drain();}
 const summary=[...LEVELS,...ADAPTIVE_LEVELS].map(difficulty=>{const samples=rows.filter(row=>row.difficulty===difficulty),times=samples.map(row=>row.elapsedMs).sort((a,b)=>a-b);return {difficulty,positions:samples.length,legalMoves:samples.filter(row=>row.legal).length,medianMs:Math.round((times[1]+times[2])/2),maxMs:Math.max(...times),mateInOneSolved:samples.find(row=>row.mateInOneSolved!==undefined)?.mateInOneSolved,tacticalCaptureFound:samples.find(row=>row.tacticalCaptureFound!==undefined)?.tacticalCaptureFound};});
 return {benchmark:'RoomGoblin local engine capability sample',elapsedMs:Math.round(performance.now()-started),positions:POSITIONS.map(({id})=>id),samples:rows.length,passed:rows.every(row=>row.legal)&&summary.every(row=>row.mateInOneSolved),summary,rows,limits:'Four original positions per level; single sequential run on this host. Timings include native process startup. This is not an Elo estimate, strength ranking, classroom load test or guarantee of optimal moves. Adaptive starts from band 2 with balanced style; normal position-based adjustments remain enabled.'};
}
if(require.main===module)benchmark().then(result=>{console.log(JSON.stringify(result,null,2));if(!result.passed)process.exitCode=1;}).catch(error=>{console.error('Local engine benchmark failed: '+error.message);process.exitCode=1;});
module.exports={benchmark,POSITIONS};
