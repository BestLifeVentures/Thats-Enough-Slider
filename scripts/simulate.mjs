// Plays whole games with practice players and prints what happened, so a rule change can be measured.
// Same seed, same games:  node scripts/simulate.mjs [games per table=200] [seed=1]
// Old point rules instead of energy:  JIVE_RULES=1 node scripts/simulate.mjs
import {createRoom,startRoom,resolveRound,useRandom} from '../src/engine.mjs';
import {addBot,playBot,seatBots} from '../src/bots.mjs';
const games=Number(process.argv[2]??200),seed=Number(process.argv[3]??1);
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function play(players,duration,rnd){
 useRandom((a,b)=>b===undefined?Math.floor(rnd()*a):a+Math.floor(rnd()*(b-a)));
 const room=createRoom({code:'SIM',hostName:'',duration,fast:true,screen:true});
 for(let i=0;i<players;i++)addBot(room);startRoom(room);
 while(room.phase==='connect'){for(const p of room.players)playBot(room,p,rnd);if(room.round===room.rounds)seatBots(room);resolveRound(room,{roll:()=>rnd()*100})}
 return room;
}
const rows=[];
for(const duration of [30,45,60])for(const players of [3,4,5,6,8,10,12]){
 const rnd=mulberry(seed*100003+duration*131+players);let safe=0,all=0,helper=0,helpers=0,selfish=0,selfishes=0,used=0,could=0,moves=0,turns=0;
 for(let g=0;g<games;g++){const room=play(players,duration,rnd);const out=room.results.filter(x=>x.escaped).length;safe+=out;all+=out===players?1:0;
  for(const x of room.results){const p=room.players.find(q=>q.id===x.playerId);if(p.selfish){selfish+=x.score;selfishes++}else{helper+=x.score;helpers++}
   const spent=p.events.filter(e=>e.type==='action').reduce((s,e)=>s+e.ap,0);used+=spent;could+=p.events.filter(e=>e.type==='action').length?room.rounds*(room.rules>=2?100:players<=4?4:players<=8?3:2):0;moves+=p.events.filter(e=>e.type==='action').length;turns+=room.rounds}}
 rows.push({minutes:duration,players,'everyone safe %':Math.round(all/games*100),'players safe %':Math.round(safe/(games*players)*100),'helper score':+(helper/helpers).toFixed(1),'selfish score':selfishes?+(selfish/selfishes).toFixed(1):null,'energy used %':Math.round(used/could*100),'moves a round':+(moves/turns).toFixed(1)});
}
useRandom();console.table(rows);console.log('games per table:',games,'· seed:',seed,'· total games:',games*rows.length);
