// Plays whole games with practice players and prints what happened, so a rule change can be measured.
// Practice players work, study and look around. They never negotiate, trade or share, so this measures the work
// side of the game only. It cannot say whether the social game is fun or fair: only people at a table can.
// Same seed, same games:  node scripts/simulate.mjs [games per table=200] [seed=1] [--json]
// Old point rules instead of energy:  JIVE_RULES=1 node scripts/simulate.mjs
// Continuous play (no rounds), on a simulated clock in 5-second steps:  JIVE_RULES=3 node scripts/simulate.mjs
// Difficulty for continuous play:  JIVE_DIFFICULTY=easy|standard|hard
// Who is at the table (continuous play):  JIVE_TABLE=workers (silent, 1 in 3 selfish) | mixed (workers, selfish, dealers, cooperators) | cooperative
// Another size for the work a way out needs:  JIVE_JOBS=4 node scripts/simulate.mjs
import {createRoom,startRoom,resolveRound,useRandom,tick,selectProfile,roster} from '../src/engine.mjs';
import {addBot,playBot,seatBots,playBotsLive} from '../src/bots.mjs';
import {REFILL_A_MINUTE} from '../src/energy.mjs';
const args=process.argv.slice(2),json=args.includes('--json'),nums=args.filter(a=>!a.startsWith('--')),games=Number(nums[0]??200),seed=Number(nums[1]??1);
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function play(players,duration,rnd){
 useRandom((a,b)=>b===undefined?Math.floor(rnd()*a):a+Math.floor(rnd()*(b-a)));
 const live=(Number(process.env.JIVE_RULES)||3)===3,T=1e12,room=createRoom({code:'SIM',hostName:'',duration,fast:!live,screen:true,difficulty:process.env.JIVE_DIFFICULTY,world:process.env.JIVE_WORLD,now:T});
 for(let i=0;i<players;i++)addBot(room);
 const table=process.env.JIVE_TABLE??'workers',mix={workers:null,mixed:['worker','dealer','selfish','cooperator'],cooperative:['cooperator','dealer','cooperator']}[table];
 // Who plays whom is shuffled every game, so each of the ten is seen at every table and in every seat.
 if(live){const pool=roster(room).filter(c=>c.collection!=='Guest').map(c=>c.id);for(let i=pool.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}for(const p of room.players){p.fixtureId=null;p.character=null}room.players.forEach((p,i)=>selectProfile(room,p,pool[i]??'seat-'+(i-pool.length),'Balanced'))}
 if(mix)room.players.forEach((p,i)=>{p.style=mix[i%mix.length];p.selfish=p.style==='selfish'});
 startRoom(room,T);room.needed=room.routes.reduce((s,r)=>s+r.required-r.progress,0);room.seats=room.routes.reduce((s,r)=>s+r.capacity,0);
 if(live){room.minutes=(room.stormAt-T)/60000;for(let t=T;room.phase!=='finished'&&t<T+3*3600000;t+=5000){playBotsLive(room,rnd);tick(room,t,()=>rnd()*100)}return room}
 while(room.phase==='connect'){for(const p of room.players)playBot(room,p,rnd);if(room.round===room.rounds)seatBots(room);resolveRound(room,{roll:()=>rnd()*100})}
 return room;
}
const KIND={advance:'survival',protect:'survival',passage:'survival',activate:'survival',invent:'survival',acquire:'survival',contact:'survival',trade:'survival',develop:'development'};
const BASE=['ferry','rescue','air','shelter'];
const pct=(a,b)=>b?Math.round(a/b*100):0,one=n=>+n.toFixed(1),at=(sorted,q)=>sorted[Math.min(sorted.length-1,Math.floor(q*sorted.length))];
const safety=[],scores=[],energy=[],routes=[],work=[],goals={},cast={};
for(const duration of [30,45,60])for(const players of [3,4,5,6,8,10,12]){
 const rnd=mulberry(seed*100003+duration*131+players);
 let rate=0,grown=0,kept=0,broken=0,all=0,any=0,safe=0,helper=[],selfish=[],done=0,total=0,spent={survival:0,development:0,other:0},had=0,moves=0,turns=0,delivered=0,needed=0,seats=0;
 const ready=Object.fromEntries(BASE.map(k=>[k,0])),left=Object.fromEntries(BASE.map(k=>[k,0]));let leftOther=0,readyOther=0;
 for(let g=0;g<games;g++){
  const room=play(players,duration,rnd),out=room.results.filter(x=>x.escaped).length;
  rate+=room.score?.rate??0;safe+=out;all+=out===players?1:0;any+=out>0?1:0;needed+=room.needed;seats+=room.seats;
  for(const r of room.routes){const fin=r.progress>=r.required;if(BASE.includes(r.id)){if(fin)ready[r.id]++}else if(fin)readyOther++}
  for(const x of room.results){
   const p=room.players.find(q=>q.id===x.playerId);(p.selfish?selfish:helper).push(x.score);
   {const c=cast[p.character.name]??={games:0,safe:0,score:0,moves:0,worked:0,work:0,goals:0,of:0,coin:0};const acts=p.events.filter(e=>e.type==='action');c.games++;c.safe+=x.escaped?1:0;c.score+=x.score;c.moves+=acts.length;c.worked+=acts.filter(e=>['success','exceptional'].includes(e.result)).length;c.work+=p.events.filter(e=>e.type==='contribution').reduce((s,e)=>s+e.gain,0);c.goals+=p.objectives.filter(o=>o.done).length;c.of+=p.objectives.length;c.coin+=p.coin-p.startingCoin}
   done+=p.objectives.filter(o=>o.done).length;total+=p.objectives.length;
   for(const k of ['capabilities','personality','motivations'])for(const [t,v] of Object.entries(p.character[k]))grown+=v-(p.began?.[k]?.[t]??v);
   kept+=p.events.filter(e=>e.type==='fulfilled').length;broken+=p.events.filter(e=>e.type==='broken').length;
   for(const o of p.objectives){goals[o.id]??=[0,0];goals[o.id][0]+=o.done?1:0;goals[o.id][1]++}
   const acts=p.events.filter(e=>e.type==='action');for(const e of acts)spent[KIND[e.intent]??'other']+=e.ap;
   had+=room.rules>=3?100+REFILL_A_MINUTE*room.minutes:room.rounds*(room.rules>=2?100:players<=4?4:players<=8?3:2);moves+=acts.length;turns+=room.rounds;
   delivered+=p.events.filter(e=>e.type==='contribution').reduce((s,e)=>s+e.gain,0);
   if(x.escaped){if(BASE.includes(p.plan))left[p.plan]++;else leftOther++}
  }
 }
 const every=[...helper,...selfish].sort((a,b)=>a-b),mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0,key={minutes:duration,players};
 safety.push({...key,'everyone safe %':pct(all,games),'at least one safe %':pct(any,games),'average % safe':pct(safe,games*players),'average score %':Math.round(rate/games*100)});
 scores.push({...key,'goals done %':pct(done,total),'traits grown':one(grown/(games*players)),'deals kept':kept,'deals broken':broken,'score low (10th)':one(at(every,.1)),'score middle':one(at(every,.5)),'score high (90th)':one(at(every,.9)),'helper average':one(mean(helper)),'selfish average':selfish.length?one(mean(selfish)):null});
 energy.push({...key,'on getting out %':pct(spent.survival,had),'on development %':pct(spent.development,had),'on other %':pct(spent.other,had),'unused %':pct(had-spent.survival-spent.development-spent.other,had),[(process.env.JIVE_RULES??'3')==='3'?'actions a session':'moves a round']:(process.env.JIVE_RULES??'3')==='3'?one(moves/(games*players)):one(moves/turns)});
 routes.push({...key,...Object.fromEntries(BASE.flatMap(k=>[[k+' ready %',pct(ready[k],games)],[k+' leavers %',pct(left[k],safe)]])),'found or invented leavers %':pct(leftOther,safe)});
 work.push({...key,'work needed a player-round':+(needed/turns).toFixed(2),'work done a player-round':+(delivered/turns).toFixed(2),'done / needed %':pct(delivered,needed),'seats per player':+(seats/(games*players)).toFixed(2)});
}
useRandom();
const castRows=Object.entries(cast).filter(([n])=>!/^Guest/.test(n)).map(([character,c])=>({character,games:c.games,'safe %':pct(c.safe,c.games),'score':one(c.score/c.games),'actions':one(c.moves/c.games),'actions that worked %':pct(c.worked,c.moves),'work done':one(c.work/c.games),'goals done %':pct(c.goals,c.of),'coin change':Math.round(c.coin/c.games)}));
const goalRows=Object.entries(goals).map(([goal,[d,t]])=>({goal,'done %':pct(d,t)}));
if(json)console.log(JSON.stringify({games,seed,rules:Number(process.env.JIVE_RULES)||2,safety,scores,energy,routes,work,goals:goalRows,cast:castRows}));
else{for(const [title,rows] of [['WHO GETS OUT',safety],['GOALS AND SCORES (per character)',scores],['WHERE THE ENERGY GOES',energy],['WHICH WAY OUT (ready = finished in that share of games; leavers = share of everyone who got out)',routes],['WORK NEEDED AGAINST WORK DONE (the four starting ways out)',work],['EACH GOAL, ALL TABLES',goalRows],['EACH CHARACTER, ALL TABLES',castRows]]){console.log('\n'+title);console.table(rows)}
 console.log('games per table:',games,'· seed:',seed,'· total games:',games*safety.length,'· practice players only, no negotiation');}
