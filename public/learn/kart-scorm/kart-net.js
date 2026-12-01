// Adapter for the v0.0.17 Net interface. Parent owns the private WSS connection.
export class Net extends EventTarget {
 constructor(){super();this.state='idle';this.players=[];this.myId=null;this.hostId=null;this.closed=false;}
 get isOnline(){return this.state!=='idle';}
 // RoomGoblin owns GO; VS has no CPU karts requiring a client host.
 get hostIsMe(){return false;}
 quickMatch(options){
  this.closed=false;
  try{this.channel=parent.RoomGoblinKart.open(options,m=>{
   if(this.closed)return;
   if(m.you!==undefined)this.myId=m.you;
   if(m.players)this.players=m.players;
   if(m.host!==undefined)this.hostId=m.host;
   if(m.t==='room')this.state='lobby';
   if(m.t==='start')this.state='loading';
   if(m.t==='mesh')this.state='racing';
   if(m.t==='queued'||m.t==='bench'){this.state='queued';this.dispatchEvent(new CustomEvent('error',{detail:{message:m.message}}));}
   this.dispatchEvent(new CustomEvent(m.t,{detail:m}));
  });}catch{this.dispatchEvent(new CustomEvent('error',{detail:{message:'Reopen the classroom race from the activity.'}}));}
 }
 send(msg){this.channel?.send({t:'data',msg});}
 ready(){this.channel?.send({t:'ready'});}
 rejoin(){this.dispatchEvent(new CustomEvent('error',{detail:{message:'Ask the teacher to open a new heat.'}}));}
 leave(){this.closed=true;this.state='idle';this.channel?.close();this.channel=null;}
}
