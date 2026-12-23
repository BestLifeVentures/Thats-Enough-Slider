import { randomInt } from 'node:crypto';
import { energetic,jobs,continuous,DIFFICULTY,REFERENCE_CHAPTERS,lengthFactor,LIVE_WORK } from './energy.mjs';

// A finite, server-owned catalog of believable assets. These are mechanical test
// opportunities, not character lore. Each session selects a subset; AI never mints
// places, stock, progress, or a new safety objective.
const ALTERNATIVES=[
 {id:'service-launch',name:'Service launch',source:'ferry',npc:'mechanic',description:'A maintenance launch can be prepared for a small supervised departure.',resource:'equipment',work:4},
 {id:'coastal-patrol',name:'Coastal patrol',source:'rescue',npc:'radio',description:'A nearby patrol crew may arrange a coordinated pickup if contact is established.',resource:'equipment',work:4},
 {id:'survey-airstrip',name:'Survey airstrip',source:'air',npc:'pilot',description:'A secondary survey landing site may support a small transfer after local clearance.',resource:'supplies',work:5},
 {id:'community-hall',name:'Community hall',source:'shelter',npc:'director',description:'A reinforced inland community hall may be made available as a protected refuge.',resource:'supplies',work:4},
 {id:'workboat',name:'Harbor workboat',source:'ferry',npc:'captain',description:'A working harbor crew may make an additional supervised transport option available.',resource:'equipment',work:5},
 {id:'inland-station',name:'Inland station',source:'shelter',npc:'director',description:'An inland station may offer protected space when its contingency arrangements are secured.',resource:'supplies',work:5}
];
const CONDITIONS=[
 {source:'ferry',delta:7,text:'Harbor inspections are making vessel-related work more difficult this round.'},
 {source:'rescue',delta:8,text:'The radio connection is intermittent; coordinating a coastal pickup is more difficult.'},
 {source:'air',delta:8,text:'Visibility is reduced; arranging air transfer is more difficult this round.'},
 {source:'shelter',delta:-5,text:'Local volunteers have made inland refuge preparations easier this round.'},
 {source:'rescue',delta:-6,text:'The radio operator has a clearer connection, making rescue coordination easier.'},
 {source:'ferry',delta:-5,text:'A harbor crew has time to help, making vessel preparations easier this round.'},
 {source:'air',delta:-5,text:'A clearer weather window is making air arrangements easier.'},
 {source:'shelter',delta:6,text:'Local refuge inspections are slowing inland safety arrangements.'}
];
// Pilot pacing: larger routes and longer sessions need proportionally more
// readiness. Keep enough AP available for discovery, negotiation and personal
// development rather than allowing one early work burst to trivialize safety.
export const apFor=n=>n<=4?4:n<=8?3:2;
export function requiredReadiness(room,capacity,base,discovered=false){
 // Continuous play: the table's difficulty sets the work, and the session's length moves it less than in proportion.
 const n=room.players.length,rounds=continuous(room)?REFERENCE_CHAPTERS:room.rounds,share=((n>=9?.5:n>=5?.45:.38)+(rounds-4)*.02)*(continuous(room)?(DIFFICULTY[room.difficulty]??1)*lengthFactor(room.duration)*LIVE_WORK:1);
 // With energy everyone gets about the same number of jobs a round, whatever the table size.
 return Math.max(base,Math.round(capacity*(energetic(room)?jobs():apFor(n))*rounds*share*(discovered?.85:1)));
}
// A finished way out can still be stretched, slowly, to carry up to two more people.
export const seatCost=route=>Math.max(3,Math.ceil(route.required/(route.baseCapacity??route.capacity)));
export const canAddPlace=route=>(route.placesAdded??0)<2;
export function addPlaceWork(route,amount){
 route.baseCapacity??=route.capacity;route.placeWork=(route.placeWork??0)+amount;
 if(route.placeWork<seatCost(route)||!canAddPlace(route))return 0;
 route.placeWork-=seatCost(route);route.placesAdded=(route.placesAdded??0)+1;route.capacity++;return 1;
}
const copy=o=>structuredClone(o);
function shuffled(items,rng){const a=[...items];for(let i=a.length-1;i>0;i--){const j=rng(0,i+1);[a[i],a[j]]=[a[j],a[i]];}return a}
export function initializeWorld(room,rng=randomInt){
 const count=room.players.length;
 const candidates=shuffled(ALTERNATIVES,rng).slice(0,3).map(a=>{
   const capacity=Math.max(1,Math.min(4,Math.ceil(count/4)+rng(0,2)-1));
   return {...copy(a),capacity,required:requiredReadiness(room,capacity,a.work+rng(0,2),true),opened:false};
 });
 // One condition per chapter. A long game has more chapters than there are conditions, so they come round again.
 const mixed=shuffled(CONDITIONS,rng),conditions=Array.from({length:room.rounds},(_,i)=>copy(mixed[i%mixed.length]));
 const stock=Object.fromEntries(room.npcs.map(n=>[n.id,{supplies:rng(0,3),equipment:rng(0,3)}]));
 // Include finite public resources in each session even if some individual NPCs have none.
 stock.mechanic.equipment=Math.max(2,stock.mechanic.equipment);
 stock.director.supplies=Math.max(2,stock.director.supplies);
 // What is lying about for anyone who goes looking. It is finite: once found, it is gone.
 stock.island={supplies:Math.max(2,count),equipment:Math.max(2,Math.ceil(count/2)+1)};
 room.world={version:1,candidates,conditions,stock};
 for(const route of room.routes)route.resourceAssist=['ferry','rescue'].includes(route.id)?'equipment':'supplies';
 return room.world;
}
export const worldCondition=(room,round=room.round)=>room.world?.conditions?.[round-1]??null;
export function conditionDifficulty(room,route){const c=worldCondition(room);return c&&(c.routeId?c.routeId===route.id:c.source===(route.source??route.id))?c.delta:0}
export function adaptNextCondition(room,completedRound){
 if(!room.world||completedRound>=room.rounds)return;
 const ongoing=room.routes.filter(r=>r.progress<r.required);
 const planned=r=>room.players.filter(p=>p.plan===r.id).length;
 const gain=r=>room.players.reduce((sum,p)=>sum+p.events.filter(e=>e.type==='contribution'&&e.round===completedRound&&e.target===r.id).reduce((a,e)=>a+e.gain,0),0);
 // Prefer the actual coordination pressure created by players' choices. Only
 // a single local modifier is active; existing progress, capacity and deadlines
 // never change. Otherwise use the original seeded forecast for the round.
 // A turn the game master announced for this round is kept: it was promised to the table.
 if(room.world.conditions[completedRound]?.fromMaster)return;
 const busy=ongoing.filter(r=>planned(r)>r.capacity).sort((a,b)=>(planned(b)-b.capacity)-(planned(a)-a.capacity)||a.id.localeCompare(b.id))[0];
 if(busy){
   room.world.conditions[completedRound]={routeId:busy.id,source:busy.source??busy.id,delta:5,text:'More people plan on the '+busy.name+' than it can hold, and the arguing makes work there harder this round.'};
   return;
 }
 const improved=ongoing.filter(r=>gain(r)>=2).sort((a,b)=>gain(b)-gain(a)||a.id.localeCompare(b.id))[0];
 if(improved)room.world.conditions[completedRound]={routeId:improved.id,source:improved.source??improved.id,delta:-4,text:'The good work on the '+improved.name+' makes the next jobs there easier this round.'};
}
const knowledgeId=a=>'opportunity-'+a.id;
export function knownOpportunities(room,p){
 // Yours, or told to the whole table: either way you may act on it.
 return (room.world?.candidates??[]).filter(a=>!a.opened&&(p.knowledge.some(k=>k.id===knowledgeId(a))||room.public?.some(k=>k.id===knowledgeId(a)))).map(a=>({id:knowledgeId(a),name:a.name,description:a.description,capacity:a.capacity,required:a.required,resource:a.resource,source:a.source,npc:a.npc}));
}
export function findKnownOpportunity(room,p,target){return knownOpportunities(room,p).find(a=>a.id===target)}
export function discoverOpportunity(room,p,route){
 // A discovery is an official private record, and existing information exchange
 // transfers access to the same record, not an independent copy of the asset.
 const a=(room.world?.candidates??[]).find(a=>!a.opened&&a.source===(route.source??route.id)&&!p.knowledge.some(k=>k.id===knowledgeId(a)));
 if(!a)return null;
 const entry={id:knowledgeId(a),title:a.name+' opportunity',text:a.description+' Potential places: '+a.capacity+'. Preparation needed: '+a.required+' readiness. '+a.resource+' can assist. You can attempt to organize the '+a.name+' into a new safety option.',source:'Verified local lead',route:a.id};
 p.knowledge.push(entry);return entry;
}
export function openOpportunity(room,p,target,eventId){
 const known=findKnownOpportunity(room,p,target);if(!known)return null;
 const a=room.world.candidates.find(x=>knowledgeId(x)===target);
 if(!a||a.opened||room.routes.some(r=>r.id===a.id))return null;
 a.opened=true;
 const route={id:a.id,name:a.name,description:a.description,source:a.source,npc:a.npc,required:a.required,capacity:a.capacity,resourceAssist:a.resource,progress:0,contributors:{},dynamic:true};
 room.routes.push(route);
 room.ledger.push({type:'route-opened',id:eventId,round:room.round,route:route.id,sourceOpportunity:target,by:p.id});
 return route;
}
export function localStock(room,npcId){return room.world?.stock?.[npcId]??null}
export function collectResource(room,npcId,resource){
 const stock=localStock(room,npcId);if(!stock||!['equipment','supplies'].includes(resource)||stock[resource]<1)return false;
 stock[resource]--;return true;
}
