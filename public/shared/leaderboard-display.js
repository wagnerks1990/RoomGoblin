'use strict';
((root)=>{
 function pathFor(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Choose a leaderboard.');
  if(value.kind==='chess'&&Object.keys(value).every(k=>k==='kind'))return '/chess/leaderboard';
  if(value.kind==='mariokart'&&Object.keys(value).every(k=>['kind','event','view'].includes(k))&&typeof value.event==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value.event)&&['standings','live'].includes(value.view))return '/mariokart?'+new URLSearchParams({event:value.event,...(value.view==='live'?{view:'live'}:{}),display:'1'});
  throw Error('Choose a supported leaderboard and view.');
 }
 const api={pathFor};if(typeof module==='object'&&module.exports)module.exports=api;else root.RoomGoblinLeaderboard=api;
})(globalThis);
