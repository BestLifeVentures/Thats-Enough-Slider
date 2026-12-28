import { randomUUID, randomInt as cryptoInt } from 'node:crypto';
// Simulations pass their own source so a run can be repeated exactly; real games use the system's.
let randomInt=cryptoInt;
export function useRandom(fn){randomInt=fn??cryptoInt}
import { publicReputation,noteImpact,noteReliability,notePayment,reputationModifier } from './reputation.mjs';
import { localMethod,permittedMethod,weightedAttributeScore } from './approach.mjs';
import { apFor,requiredReadiness,seatCost,canAddPlace,addPlaceWork,initializeWorld,worldCondition,conditionDifficulty,adaptNextCondition,knownOpportunities,findKnownOpportunity,discoverOpportunity,openOpportunity,localStock,collectResource } from './world.mjs';
import { noteKept,noteBroken,noteSideBySide,teamBonus,standing } from './bonds.mjs';
import { cleanRuling,cleanIdea,openIdea,inventedCount,ideaLimit,addPerson,knowsPerson,wantsText,givesText } from './master.mjs';
import { CAPABILITIES,PERSONALITY,MOTIVATIONS,availableProfiles,template,publicIdentity,summaryOf,localArt } from './characters.mjs';
import { continuous,REFILL_A_MINUTE,secondsFor,COMMIT_SECONDS,DIFFICULTY,defaultRules,energetic,ENERGY,UNIT,COST,STYLES,STYLE_DOES,styleOf,styleRatings,styleBand,styleSummary,energyCost ,timeSaving,slowFor} from './energy.mjs';
export { STYLES };
import { STAGES,ORDER,STYLE_WORK,withStages,stageOf,stageAt,openKinds,addKind,missingFirst,KIND_OF,stagesView,goodsAt,GOODS_ODDS } from './stages.mjs';
import { stamp,refresh,usable,holds,informedCount,give,tellEveryone,makeClaim,CLAIMS_A_ROUND } from './information.mjs';
export { CAPABILITIES,PERSONALITY,MOTIVATIONS };
export const CATEGORIES=['Explore','Engage','Create','Acquire','Contribute','Protect','Learn','Practice','Reflect'];
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const pick=(arr)=>arr[randomInt(arr.length)];
const id=()=>randomUUID();
import { SETTINGS,settingOf,contentOf,outcomeOf,relex,dress,hinted } from './settings.mjs';
export function fail(message){throw new Error(message)}
const finiteInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const safeText=(v,max=500)=>String(v??'').trim().slice(0,max);
const keys=['capabilities','personality','motivations'];
// IDs are stable across the prototype to preserve player-owned lives.
export function fixture(index,guest=false){return template((guest?'guest-':'core-')+index)}
export const COLLECTIONS=[{id:'000',name:'Core',status:'playtest',slots:6},{id:'001',name:'Christmas',status:'playtest',slots:2,duplicateLimit:2},...['Explorers','Entrepreneurs','Athletes','Artists','Inventors','Historical eras'].map((name,i)=>({id:String(i+2).padStart(3,'0'),name,status:'future',slots:0}))];
export const ROUTE_BLUEPRINTS=SETTINGS.island.routes;
export const NPCS=SETTINGS.island.npcs;
// Where a local is found: the way out they run, or the place they work beside. Nobody is unreachable.
const homeOf=(room,n)=>room.routes.find(r=>r.npc===n.id&&!r.dynamic)?.id??n.at??null;
const localAt=(room,a,route)=>room.npcs.find(n=>n.id===(a.npc??route?.npc))??null;
// A world names its own people; these are the first world's, kept for games saved before worlds had files.
// Meeting someone and winning them over are two things. Anyone you have talked to, dealt with or got goods from has met you, however it
// went; only a talk that goes well brings them round (contacts). Read from what happened, so a game already going gets it right too.
const namesLocal=(n,text)=>!!saidOf(n)?.test(String(text).toLowerCase())||!!n.name&&new RegExp('\\b'+n.name+'\\b','i').test(String(text));
// Whoever you have met is on your list, won over or not.
const knowsLocal=(room,p,n)=>knowsPerson(p,n)||metLocal(room,p,n);
export function metLocal(room,p,n){
 return p.contacts.includes(n.id)||(p.coinRefused??[]).includes(n.id)||room.ledger.some(e=>e.npc===n.id&&e.by===p.id&&['resource-acquired','trade'].includes(e.type))
  ||p.events.some(e=>e.type==='action'&&e.result!=='unavailable'&&(e.npc?e.npc===n.id:['contact','passage','acquire'].includes(e.intent)&&room.routes.find(r=>r.id===e.target)?.npc===n.id))
  ||(p.lastActions??[]).some(a=>!['unavailable','skipped'].includes(a.result)&&namesLocal(n,a.text)); // they went to that person by name, whatever kind of job it was read as
}
const saidOf=n=>n.words?new RegExp('\\b(?:'+n.words+')\\b'):LOCAL_WORDS[n.id];
const LOCAL_WORDS={captain:/\b(?:captain|sleigh chief|chief)\b/,radio:/\b(?:(?:radio )?operator|dispatcher)\b/,pilot:/\bpilot\b/,director:/\bdirector\b/,merchant:/\b(?:merchant|trader|shopkeeper|storekeeper)\b/,mechanic:/\bmechanic\b/};
// A lead helps the one way out it is about. Older saved leads carry no route, so they are matched by whole word.
const leadFor=(k,route)=>k.status==='superseded'?false:k.route!==undefined?k.route===route.id:new RegExp('\\b'+route.id.replace(/[^a-z0-9-]/gi,'')+'\\b').test(k.id+' '+String(k.text).toLowerCase());
export const SHORT={10:3,15:2,20:1.5}; // minutes asked for : how much faster the 30-minute game runs
const playable=w=>SETTINGS[w]&&!SETTINGS[w].soon?w:'island';
export function createRoom({code,hostName,duration=45,balanced=true,christmas=false,fast=false,screen=false,world='island',rules=defaultRules(),difficulty='standard',hints=false,now=Date.now()}){

 // A short game is the 30-minute game played faster: the same work, the same odds, everything on a quicker clock.
 // So nothing has to be rebalanced for it, and a ten-minute table plays the same game as a thirty-minute one.
 const quick=rules===3&&!fast?SHORT[Number(duration)]:undefined;
 const minutes=quick?30:[30,45,60].includes(Number(duration))?Number(duration):45;
 const host=makePlayer(hostName,'host');const rounds=rules===3?Math.round(minutes/4):minutes===30?4:minutes===60?8:6;
 // Started on a TV or computer: nobody is seated yet, the first phone to join leads, and the screen has its own key.
 return {code,rules:[1,2,3].includes(rules)?rules:2,difficulty:DIFFICULTY[difficulty]?difficulty:'standard',hostId:screen?null:host.id,screenToken:screen?id()+id():null,phase:'lobby',hints:!!hints,players:screen?[]:[host],duration:minutes,rounds,round:0,balanced:!!balanced,setting:playable(world),christmas:!!christmas||playable(world)==='christmas',fast:!!fast,speed:quick??null,length:quick?Number(duration):null,createdAt:now,deadline:0,roundMs:fast?(rules===3?Math.round(480000/rounds):120000):Math.floor((minutes*60000-180000)/rounds/(quick??1)),routes:[],npcs:contentOf({setting:playable(world)}).npcs.map(n=>({...n,coinPreference:randomInt(0,3),coin:randomInt(120,260),visible:contentOf({setting:playable(world)}).visible.includes(n.id)})).map(n=>({...n,purse:n.coin})),proposals:[],ledger:[],story:[contentOf({setting:playable(world)}).story],updates:[],aiCalls:0,results:null};
}
function makePlayer(name,role='player'){return {id:id(),token:id()+id(),name:safeText(name,30)||'Player',role,fixtureId:null,character:null,ambition:'Balanced',coin:0,startingCoin:0,wealth:0,xp:0,level:1,ap:0,actions:[],knowledge:[],objectives:[],privateUpdates:[],reputation:publicReputation(),npcReputation:{},events:[],inventory:{},contacts:[],plan:null,ready:false}}
export function addPlayer(room,name){if(room.phase!=='lobby'||room.players.length>=12)fail('Room is closed or full.');const p=makePlayer(name);room.players.push(p);if(!room.screenToken)room.hostId??=p.id;return p} // a game started on a computer is run by that computer, never by a phone
// A typo in a name can be put right at any point until the game is over. Same limits as joining; only the player's own name.
export function renamePlayer(room,p,name){
 if(room.phase==='ended')fail('This game is over.');
 const next=safeText(name,30);if(!next)fail('Type your name first.');
 p.name=next;return p;
}
export function removePlayer(room,id,byScreen=false){
 if(room.phase!=='lobby')fail('Players can only be removed before the game starts.');
 if(id===room.hostId&&!byScreen)fail('The host cannot be removed.');
 const i=room.players.findIndex(p=>p.id===id);if(i<0)fail('That player already left.');room.players.splice(i,1);if(id===room.hostId)room.hostId=room.screenToken?null:room.players.find(p=>!p.bot)?.id??null;
}
export function roster(room){return availableProfiles(room.christmas,(room.rules??1)>=3)}
export function selectProfile(room,p,fixtureId,ambition){
 if(room.phase!=='lobby')fail('Profile selection is closed.');
 const f=roster(room).find(x=>x.id===fixtureId);if(!f)fail('Character not available in this room.');
 const limit=room.christmas?2:1;
 if(room.players.filter(x=>x.id!==p.id&&x.fixtureId===fixtureId).length>=limit)fail('That profile is taken.');
 p.fixtureId=f.id;p.character=structuredClone(f);p.ambition=['Steady','Balanced','Ambitious'].includes(ambition)?ambition:'Balanced';
}
function objectiveList(p,balanced,count){
 const rankings=Object.entries(p.character.motivations).map(([key,value])=>[key,value+randomInt(-6,7)]).sort((a,b)=>b[1]-a[1]);const weights=[10,5,4,3,2,1];
 const thresholds={Security:Math.max(50,Math.round((p.startingCoin+randomInt(1,5)*25)/25)*25),Connection:Math.min(count-1,randomInt(2,4)),Discovery:randomInt(2,4),Contribution:randomInt(1,4)};
 const descriptions={Freedom:'Leave by a way out you helped fix',Security:'Finish with '+thresholds.Security+' Coin or more',Connection:thresholds.Connection===1?'Make a deal with another player':'Make deals with '+thresholds.Connection+' different players',Discovery:'Learn '+thresholds.Discovery+' new secrets',Recognition:'Win over one of the locals',Contribution:'Help a way out '+(thresholds.Contribution===1?'once':thresholds.Contribution+' times')};
 const personalTarget=(p.ambition==='Steady'?1:p.ambition==='Ambitious'?5:3)+(balanced?Math.min(2,Math.floor((p.level-1)/4)):0);
 return rankings.map(([key],i)=>({id:key,label:descriptions[key],type:'motivation',points:weights[i],threshold:thresholds[key]??1,done:false})).concat([
 {id:'personal',label:'Have '+personalTarget+' of your actions work',threshold:personalTarget,type:'personal',points:p.ambition==='Steady'?6:p.ambition==='Ambitious'?14:10,done:false},
 {id:'process1',label:'Be part of a work deal that is kept',type:'process',points:5,done:false},
 {id:'process2',label:'Practice a talent or trait once',type:'process',points:5,done:false}
 ]);
}
export function startRoom(room,now=Date.now(),{opening=false}={}){
 if(room.phase!=='lobby')fail('Game already started.');
 if(room.players.length<2)fail('At least 2 players are required.');
 if(room.players.some(p=>!p.character))fail('Everyone must select a character first.');
 const n=room.players.length;
 room.routes=contentOf(room).routes.map((r,i)=>{
   const capacity=settingOf(room).noPassage?n:Math.max(2,Math.ceil(n*(i===0?.55:i===3?.45:.4)))+randomInt(0,2);
   return {...r,pass:contentOf(room).passes?.[r.id],locals:randomInt(3,9),progress:i===0?1:randomInt(0,2),capacity,required:Math.max(r.required,Math.round(requiredReadiness(room,capacity,r.required)*(settingOf(room).work??1))),contributors:{}};
 });
 initializeWorld(room,(a,b)=>randomInt(a,b));dress(room);
 room.players.forEach((p,i)=>{
   // Continuous play: the character's own funds arrive fresh every session. A life that has put something by brings a
   // tenth of it along (100 at most); the rest stays put. Older games keep the rule they started with.
   p.brought=0; // What is in the bank stays in the bank: nobody starts a game ahead.
   p.startingCoin=(room.rules??1)>=3?p.character.startingCoin+p.brought:Math.max(0,p.character.startingCoin+Math.min(100,Math.max(-50,Math.round(p.wealth/20))));p.coin=p.startingCoin;p.objectives=objectiveList(p,room.balanced,n);p.ap=energyFor(room);p.inventory={supplies:i%3===0?2:1,equipment:i%3===1?2:0};
   p.knowledge.push({id:'lead-'+(i%4),title:'Local contact',text:relex(contentOf(room).leads[i%contentOf(room).leads.length],settingOf(room)),source:'Personal observation',route:contentOf(room).routes[i%contentOf(room).routes.length].id});
   p.reputation=publicReputation(p.reputation);p.npcReputation={};p.privateUpdates=['Your private lead is available. Share it only if you choose.'];
 });
 for(const p of room.players){if(live(room))p.rate=GROWTH;p.used={}}
 for(const p of room.players)p.began={level:p.level,wealth:p.wealth,workStyles:styleRatings(p.character),...Object.fromEntries(keys.map(k=>[k,{...p.character[k]}]))};
 room.round=1;stamp(room);room.phase='connect';room.deadline=now+room.roundMs+(room.fast?0:45000/(room.speed??1));
 if(live(room)){room.routes.forEach(withStages);room.startedAt=now;room.now=now;room.clockAt=now;room.stormAt=room.deadline+(room.rounds-1)*room.roundMs;room.broadcasts=[];room.chapterEvents=[];room.before=Object.fromEntries(room.routes.map(r=>[r.id,r.progress]));
  // The session's time starts when the host has finished the opening, not while it is being read out.
  if(opening)room.paused={at:now,by:null,opening:true}}/* time for the opening */room.story.push('The storm tore up the harbor, killed the radio and buried the runway. Nobody can leave yet. '+(worldCondition(room)?.text??''));if(live(room))say(room,now,room.story.at(-1),1,'broadcast');
 for(const p of room.players)updateObjectives(room,p); // each goal says how from the first minute
}
function lookup(room,pid){const p=room.players.find(x=>x.id===pid);if(!p)fail('Player unavailable.');return p}
function assertConnect(room){if(live(room)){if(room.paused)fail(room.paused.opening?'The clock starts when the opening is over.':'The game is paused.');if(room.phase!=='connect')fail(room.phase==='commit'?'The storm is here. Nothing more can be started: choose your way out.':'The game is not running.');return}if(room.phase!=='connect'||Date.now()>=room.deadline)fail('The current action window has closed.')}
// Talking, sharing and choosing a way out stay open through the final commitment time.
function assertTalk(room){if(live(room)&&room.phase==='commit'&&!room.paused)return;assertConnect(room)}
const knowledgeCount=(room,k)=>informedCount(room,k);
function heldCoin(room,pid){return room.proposals.filter(x=>x.status==='accepted'&&x.kind==='conditional'&&!x.settled&&x.from===pid).reduce((a,x)=>a+x.coin,0)}
const reservedActionCoin=p=>p.actions.reduce((a,x)=>a+x.spend,0);
const reservedResource=(p,resource)=>p.actions.reduce((s,a)=>s+(a.resourceUse?.resource===resource?a.resourceUse.quantity:0),0);
// Energy still to be taken for queued actions. In continuous play an action is paid for the moment it starts.
const usedAP=p=>p.actions.reduce((a,x)=>a+(x.paid?0:x.ap),0);
// What a character has to spend each round: 100 energy, or the old 2 to 4 points in a game that began before energy.
const energyFor=room=>energetic(room)?ENERGY:apFor(room.players.length);
const conditionOn=(room,route)=>route?conditionDifficulty(room,route):0;
// The price of one action for this character. Set once when the action is added, and never changed after.
const priceOf=(room,p,intent,{scope=1,method=null,style=null,text='',route=null,units=null,forced=false}={})=>energyCost({intent,scope,units,style:forced?style:styleOf(intent,method,style,text),character:p.character,condition:conditionOn(room,route)});
// How long an action keeps a character busy: the kind of work, its size, how well the work suits them, and conditions.
// A long shot takes longer too, so trying the wrong work over and over costs the one thing there is to spend.
// Talents and traits set how likely a job is. Work style sets how long it takes. Neither does the other's part
// (Miles 2026-12-27): a long shot used to take longer as well, and no longer does.
const paced=(room,p,a)=>a;
// Real seconds on the clock: a short game runs everything faster.
const timeFor=(room,p,intent,scope,priced)=>Math.max(5,Math.round(secondsFor(intent,scope)*(1-timeSaving(p.character,priced?.style))*(priced?.world??1)/pace(room)));
// A promise of work is counted in jobs. With energy, each job is one unit of work on a way out.
const promisedLimit=(room,p)=>energetic(room)?Math.floor(ENERGY/UNIT):p.ap;
const unitsOf=(room,e)=>energetic(room)?(e.units??1):e.ap;
function proposalsConflict(a,b){return a.round===b.round&&a.undertaking===b.undertaking&&[a.from,a.to].sort().join() === [b.from,b.to].sort().join()}
function terms(room,p,input){
 const to=lookup(room,String(input.to));if(to.id===p.id)fail('Choose another player.');
 const kind=['immediate','conditional','commitment'].includes(input.kind)?input.kind:'immediate';
 const coin=Number(input.coin??0),requestCoin=Number(input.requestCoin??0),effort=Number(input.effort??0);
 if(!finiteInt(coin,0,100000)||!finiteInt(requestCoin,0,100000)||!finiteInt(effort,0,3))fail('Invalid agreement amounts.');
 const information=safeText(input.information,100);if(information&&!p.knowledge.some(x=>x.id===information))fail('You do not hold that information.');
 const resource=['supplies','equipment'].includes(input.resource)?input.resource:'';
 const quantity=resource?Number(input.quantity??1):0;if(!finiteInt(quantity,0,20))fail('Invalid resource amount.');
 const requestResource=['supplies','equipment'].includes(input.requestResource)?input.requestResource:'';
 const requestQuantity=requestResource?Number(input.requestQuantity??1):0;if(!finiteInt(requestQuantity,0,20))fail('Invalid resource amount.');
 // Coin for work can be paid up front, once they have tried, or only if it works.
 const payOn=kind==='conditional'&&input.payOn==='tried'?'tried':kind==='conditional'?'done':'now';
 const undertaking=safeText(input.undertaking,40);
 // A plain deal can wait for something the game can see: a way out being ready, or the people who run it trusting whoever proposed the deal.
 const wm=/^(ready|standing):([\w-]+)$/.exec(String(input.when??'')),when=wm&&kind==='immediate'&&room.routes.some(r=>r.id===wm[2])?{kind:wm[1],route:wm[2],least:TRUSTED}:null;
 const seat=safeText(input.seat,40);if(seat&&!holdsSeat(room.routes.find(r=>r.id===seat),p))fail('You can only pass on a place that is yours by right.');
 if(seat&&!passOf(room.routes.find(r=>r.id===seat)).hand)fail(passOf(room.routes.find(r=>r.id===seat)).why);
 if(effort&&!room.routes.some(r=>r.id===undertaking))fail('Effort must be associated with a safety route.');
 if(seat&&kind!=='immediate')fail('A place changes hands at once, in a plain deal.');
 if(kind==='conditional'&&(!effort||!coin||requestCoin||quantity||information||requestQuantity))fail('Prototype conditional deals support Coin paid on successful route effort only.');
 if(kind==='commitment'&&!effort)fail('A commitment must include effort.');
 if(kind==='immediate'&&effort)fail('Use a commitment or conditional agreement for effort.');
 if(!coin&&!requestCoin&&!information&&!quantity&&!effort&&!seat&&!requestQuantity&&!safeText(input.note))fail('The offer is empty.'); // a promise in words alone is still a deal: nothing enforces it
 return {from:p.id,to:to.id,kind,payOn,when,coin,requestCoin,information,resource,quantity,requestResource,requestQuantity,effort,undertaking,seat,refund:kind==='conditional',publicReputation:input.publicReputation===true,round:room.round,note:safeText(input.note)};
}
export function propose(room,p,input){assertTalk(room);const t=terms(room,p,input);if(room.phase==='commit'&&t.effort)fail('The storm is here: there is no time left for work. Coin, goods, what you know and a place can still change hands.');
 const previous=input.replace?room.proposals.find(x=>x.id===input.replace&&x.from===p.id&&x.status==='pending'):null;if(input.replace&&!previous)fail('Only a pending proposal can be edited.');
 if(previous)previous.status='superseded';
 const deal={...t,id:id(),status:'pending',createdAt:Date.now(),settled:false,...(previous?.group?{group:previous.group,first:previous.first}:{})};room.proposals.push(deal);return deal;
}
// One offer to several people is a separate deal with each of them. Everyone may take it, or only the first to accept.
// A place aboard is one place, so it always goes to the first. Nobody is sent anything unless all of it can be sent.
export function proposeAll(room,p,input){
 const to=Array.isArray(input.tos)?[...new Set(input.tos.map(String))].slice(0,20):[];if(to.length<2)return [propose(room,p,to.length?{...input,to:to[0]}:input)];
 if(input.replace)fail('Change one deal at a time.');assertTalk(room);for(const x of to)terms(room,p,{...input,to:x});
 const group=id(),first=input.first===true||!!input.seat;return to.map(x=>Object.assign(propose(room,p,{...input,to:x}),{group,first}));
}
const closeOthers=(room,a)=>{if(a.group&&a.first)for(const b of room.proposals)if(b.group===a.group&&b.id!==a.id&&b.status==='pending')b.status='taken'};
// A counter is the same deal with the numbers changed, sent back for the one who proposed it to answer.
// Nobody types it out again: who gives and who is asked stays as it was.
export function counter(room,p,dealId,input){assertTalk(room);
 const old=room.proposals.find(x=>x.id===dealId&&x.status==='pending');if(!old||(old.awaiting??old.to)!==p.id)fail('This proposal is no longer available.');
 const from=lookup(room,old.from),t=terms(room,from,{...input,to:old.to});if(room.phase==='commit'&&t.effort)fail('The storm is here: there is no time left for that work.');
 old.status='countered';const deal={...t,id:id(),status:'pending',createdAt:Date.now(),settled:false,counterOf:old.id,...(old.group?{group:old.group,first:old.first}:{}),counteredBy:p.id,awaiting:p.id===old.to?old.from:old.to};room.proposals.push(deal);return deal;
}
// Standing of 3 is someone the people running a way out know and have seen keep their word.
export const TRUSTED=3;
const whenMet=(room,a)=>{const r=room.routes.find(x=>x.id===a.when.route);return !!r&&(a.when.kind==='ready'?r.progress>=r.required:standingWith(r,lookup(room,a.from))>=a.when.least)};
// Deals that were agreed and are waiting on something go through the moment it comes true. If someone can no longer pay, it falls through.
function settleWaiting(room){for(const a of room.proposals.filter(x=>x.status==='waiting')){if(!whenMet(room,a))continue;a.status='pending';a.triggered=true;const from=lookup(room,a.from),to=lookup(room,a.to);
  try{accept(room,lookup(room,a.awaiting??a.to),a.id);for(const x of [from,to])x.privateUpdates.push('A deal you agreed has gone through: what it was waiting for has happened.')}catch{a.status='fell through';for(const x of [from,to])x.privateUpdates.push('A deal you agreed fell through: someone no longer had what they promised.')}}}
export function decline(room,p,dealId){assertTalk(room);const a=room.proposals.find(x=>x.id===dealId&&['pending','waiting'].includes(x.status));if(!a||![a.to,a.from].includes(p.id))fail('Proposal is no longer pending.');a.status=(a.counteredBy??a.from)===p.id?'withdrawn':'declined';}
// Talking is free and so is passing on what you know. Whoever receives it sees who it came from; nobody else learns a thing.
export function shareInfo(room,p,input){
 assertTalk(room);const to=lookup(room,String(input?.to));if(to.id===p.id)fail('Choose another player.');
 const id=safeText(input?.information,100);if(!p.knowledge.some(k=>k.id===id))fail('You do not hold that information.');
 if(to.knowledge.some(k=>k.id===id))fail('They already have that on record.');
 const out=give(room,p,to,id,'shared');updateObjectives(room,to);return out; // what they were told counts toward their goal at once
}
export function discloseInfo(room,p,id){
 assertTalk(room);if(!p.knowledge.some(k=>k.id===id))fail('You do not hold that information.');
 if(room.public?.some(k=>k.id===id))fail('The whole table already has that.');
 const met=room.npcs.find(n=>n.id===id);if(met)met.visible=true; // someone you tell the table about can be found by the table
 return tellEveryone(room,p,id);
}
export function claimInfo(room,p,input){
 assertTalk(room);const to=input?.to?lookup(room,String(input.to)):null;if(to?.id===p.id)fail('Choose another player.');
 if(p.knowledge.filter(k=>k.claim&&k.via==='claim'&&k.round===room.round&&!k.from).length>=CLAIMS_A_ROUND)fail('That is enough on the record for one round. Say the rest out loud.');
 return makeClaim(room,p,input?.text,to)??fail('Say what you want on the record.');
}
function transferInfo(room,from,to,k){give(room,from,to,k,'deal')}
export function accept(room,p,dealId){
 assertTalk(room);const a=room.proposals.find(x=>x.id===dealId);if(!a||(a.awaiting??a.to)!==p.id||a.status!=='pending')fail('This proposal is no longer available.');
 if(a.when&&!a.triggered&&!whenMet(room,a)){a.status='waiting';a.acceptedAt=Date.now();closeOthers(room,a);return a}
 p=lookup(room,a.to); // whoever answers, the one asked is the one the deal was made out to
 if(room.phase==='commit'&&a.effort)fail('The storm is here: there is no time left for that work.');
 const from=lookup(room,a.from);
 if(room.proposals.some(b=>b.status==='accepted'&&b.acceptedAt>a.createdAt&&proposalsConflict(a,b)))fail('A conflicting agreement has already been accepted.');
 if(from.coin-heldCoin(room,from.id)-reservedActionCoin(from)<a.coin||p.coin-heldCoin(room,p.id)-reservedActionCoin(p)<a.requestCoin)fail('Coin is already committed or unavailable.');
 if(a.quantity>Math.max(0,(from.inventory[a.resource]??0)-reservedResource(from,a.resource)))fail('Resource is already committed or unavailable.');
 if((a.requestQuantity??0)>Math.max(0,(p.inventory[a.requestResource]??0)-reservedResource(p,a.requestResource)))fail('You do not have that to give.');
 if(a.information&&!from.knowledge.some(k=>k.id===a.information))fail('Information is no longer available.');
 const seatRoute=a.seat?room.routes.find(r=>r.id===a.seat):null;if(a.seat&&!holdsSeat(seatRoute,from))fail('That place is no longer theirs to give.');
 if(a.seat&&holdsSeat(seatRoute,p))fail('You already hold a place there.');
 const promised=room.proposals.filter(b=>b.status==='accepted'&&b.to===p.id&&b.round===room.round).reduce((s,b)=>s+b.effort,0);
 if(promised+a.effort>promisedLimit(room,p))fail('The recipient has already committed their available effort.');
 a.status='accepted';a.acceptedAt=Date.now();a.acceptedRound=room.round;closeOthers(room,a);
 // Continuous play: a promise of work made late in a chapter is due by the end of the next one, so there is time to keep it.
 if(live(room)&&a.effort&&room.round<room.rounds&&room.deadline-(room.now??Date.now())<room.roundMs*.5)a.round=room.round+1;
 if(a.kind!=='conditional'){from.coin+=a.requestCoin-a.coin;p.coin+=a.coin-a.requestCoin;a.settled=true;if(a.publicReputation){notePayment(from,a.coin);notePayment(p,a.requestCoin)}}
 if(a.quantity){from.inventory[a.resource]-=a.quantity;p.inventory[a.resource]=(p.inventory[a.resource]??0)+a.quantity}
 if(a.requestQuantity){p.inventory[a.requestResource]-=a.requestQuantity;from.inventory[a.requestResource]=(from.inventory[a.requestResource]??0)+a.requestQuantity}
 if(a.information)transferInfo(room,from,p,a.information);
 if(seatRoute){const held=seatRoute.reserved.find(x=>x.player===from.id);held.player=p.id;held.why='given';}
 for(const b of room.proposals)if(b.status==='pending'&&b.id!==a.id&&proposalsConflict(a,b))b.status='conflicted';
 room.ledger.push({type:'agreement',id:a.id,from:from.id,to:p.id,round:room.round,kind:a.kind});
 if(live(room))for(const x of [from,p])develop(x,'Communication',1); // making a deal is practice at talking, for both sides
 updateObjectives(room,from);updateObjectives(room,p); // a deal counts toward a goal the moment it is made
 return a;
}
// Learning while idle (Miles 2026-12-27): a player picks one talent, and the character slowly gets better at it whenever
// it is not doing a job. It stops by itself while the character acts and picks up again after. Slower than practicing.
export const IDLE_LEARN_A_MINUTE=.3;
export function setLearning(room,p,attribute){assertTalk(room);const a=safeText(attribute??'',40);if(a&&!(a in (p.character?.capabilities??{})))fail('Pick a talent to learn.');p.learning=a||null;return p.learning}
function learnIdle(room,dt){if(!live(room)||room.phase!=='connect'||room.paused)return;for(const p of room.players){if(!p.learning||p.actions.length||p.assisting)continue;const had=p.privateUpdates.length;develop(p,p.learning,IDLE_LEARN_A_MINUTE*pace(room)*dt/60000);p.privateUpdates.length=had}}
export function setPlan(room,p,route){assertTalk(room);if(route&&!room.routes.some(r=>r.id===route))fail('Unknown safety plan.');p.plan=route||null}
const INTENTS=['advance','discover','contact','acquire','protect','develop','passage','activate','invent','trade','improvise','other'];
const COUNT={a:1,an:1,one:1,some:1,my:1,the:1,two:2,both:2};
const resourceUse=text=>{const m=/\b(?:use|using|commit|contribute|offer|offering|give|giving|bring|bringing|spend|spending|with)\s+(?:(?!to\b|for\b|from\b|and\b|get\b|find\b|\d|a\b|an\b|one\b|two\b|both\b|some\b|my\b)\w+\s+){0,3}?(?:(\d+|a|an|one|two|both|some|my|the)\s+)?(?:of\s+)?(?:my\s+)?(equipment|supplies)\b(?!\s+from)/i.exec(text);return m?{quantity:/^\d+$/.test(m[1]??'')?Number(m[1]):COUNT[(m[1]??'a').toLowerCase()]??1,resource:m[2].toLowerCase()}:null};
const namedCoin=text=>/(\d+)\s+coins?\b/i.exec(text);
// The Coin a player says they will hand over, however they put it: "pay the supplier 50 Coin", "give him 50 coins", "buy it for 50 Coin", "pay her 50".
// Read from their own words, so it is taken whatever the AI made of the rest. Coin they hope to earn is not a payment.
export function statedCoin(text){
 const t=String(text??'');if(/\b(?:pays? me|(?:get|gets|getting|be|am|are) paid|earn\w*|sell\w*|charg(?:e|ing)|offer(?:ing)? to|without (?:pay|spend)ing|(?:don't|do not|won't|never) (?:pay|spend|give|offer))\b/i.test(t))return 0;
 const m=/\b(?:paid|pay|spend|give|offer|hand|slip|tip|bribe|send|toss)(?:ing)?\b[^.?!\d]{0,45}?(\d+)\s*coins?\b/i.exec(t)??/\b(?:buy|hire|rent|get|order|charter)(?:ing)?\b[^.?!\d]{0,60}?\b(?:for|with|using)\s+(\d+)\s*coins?\b/i.exec(t)??/\b(?:paid|pay|tip|bribe)(?:ing)?\b(?:\s+(?!for\b|to\b)[\w']+){0,4}?\s+(\d+)(?=\s*(?:$|[.,!?]|for\b|to\b|and\b))/i.exec(t);
 return m?Number(m[1]):0;
}
// What this will cost in Coin, checked against what they have. One place, so an unusual idea is charged like any other job.
function coinFor(room,p,text,raw){
 const stated=statedCoin(text),spend=stated||Number(raw.spend??0),named=namedCoin(text);
 if(!finiteInt(spend,0,100000)||spend>0&&!stated&&(!named||Number(named[1])!==spend))fail('Specify the exact Coin amount you authorize to spend.');
 if(!spend)return 0;
 const other=room.players.find(x=>x.id!==p.id&&[x.name,x.character?.name].some(n=>n&&new RegExp('\\b(?:pay|give|offer|hand|slip|tip|send|bribe)(?:ing)?\\s+(?:the\\s+)?'+n.replace(/[^\w ]/g,'.')+'\\b','i').test(text)));
 if(other)fail('To pay '+(other.character?.name??other.name)+', make them a deal. That is free and takes no time.');
 {const free=p.coin-heldCoin(room,p.id)-reservedActionCoin(p);if(spend>free)fail('Not enough uncommitted Coin. You have '+Math.max(0,free)+' free and this costs '+spend+'.')}
 return spend;
}
const payeeOf=(room,text,raw,route)=>room.npcs.find(n=>n.id===raw?.npc)??room.npcs.find(n=>saidOf(n)?.test(String(text).toLowerCase())||n.name&&new RegExp('\\b'+n.name+'\\b','i').test(text))??room.npcs.find(n=>n.id===route?.npc)??null;
export function localInterpret(text,room,p){
 const t=safeText(text,1000);const lower=t.toLowerCase();
 if(live(room)&&isQuestion(t))return {category:'Explore',intent:'ask',answer:localAnswer(room,p,t)};
 const local=room.npcs.find(n=>!n.dynamic&&saidOf(n)?.test(lower))??null;
 // The thing named decides the place: "repair the radio" is the rescue, whatever the verb. A named local comes next.
 const route=[...room.routes].sort((a,b)=>b.name.length-a.name.length).find(r=>lower.includes(r.name.toLowerCase()))?.id||room.routes.find(r=>lower.split(/[^a-z0-9-]+/).includes(r.id))?.id||(local&&homeOf(room,local))||hinted(room,lower);
 // Working on yourself never names a place or a person: "learn what the captain needs" is a conversation.
 const internal=/(learn|practice|reflect|study|develop)/.test(lower)&&!route&&!local;const attribute=[...CAPABILITIES,...PERSONALITY,...MOTIVATIONS].find(k=>lower.includes(k.toLowerCase()));
 let intent=internal?'develop':local&&/learn|find out|\bask\b|\btalk\b/.test(lower)&&!/equipment|supplies/.test(lower)?'contact':/explore|investigate|discover|inspect|search|look|find out|\blearn\b/.test(lower)?'discover':/acquire|purchase|buy|obtain|\bfor (?:some |more )?(?:equipment|supplies)\b|\bget (?:some |more |the )?(?:equipment|supplies)\b/.test(lower)?'acquire':/contact|speak|\btalk\b|\bask\b|negotiate|persuade|convince/.test(lower)?'contact':/protect|preserve|secure equipment/.test(lower)?'protect':/repair|build|assist|help|advance|contribute|restore|coordinate|haul|carry|\bbring\b|\bfix\b|\bclear\b|work on/.test(lower)?'advance':/passage|reach safety/.test(lower)?'passage':'other';
 // Going looking for goods is always possible: the island has some lying about, until it is picked clean.
 const hunt=!local&&/\b(?:search|look|scavenge|hunt|dig|forage|rummage|find|gather|collect)\w*\b.*\b(equipment|supplies)\b/.exec(lower);
 if(hunt)return {category:'Explore',intent:'improvise',target:null,npc:null,attribute:null,scope:1,spend:0,method:null,approach:t,ruling:{effect:'goods',goods:hunt[1],skills:['Resourcefulness','Discernment'],odds:'even',effort:1,means:'You come back with some '+hunt[1]+'.'}};
 const candidate=knownOpportunities(room,p).find(o=>lower.includes(o.name.toLowerCase())||lower.includes(o.id));
 if(candidate&&/activate|organize|open|establish|arrange|create|coordinate|prepare/.test(lower)&&!internal)intent='activate';
 const category=internal?(/reflect/.test(lower)?'Reflect':/practice/.test(lower)?'Practice':'Learn'):{advance:'Create',discover:'Explore',contact:'Engage',acquire:'Acquire',protect:'Protect',passage:'Engage',activate:'Create',other:'Explore'}[intent];
 const spend=statedCoin(t);
 return {category,intent,target:intent==='activate'?candidate.id:route,npc:['contact','acquire'].includes(intent)?local?.id??null:null,attribute:attribute||null,kind:/persuade|convince|win over/.test(lower)?'win':/\b(?:gather|collect|fetch|haul)/.test(lower)?'gather':/\bdesign|work out|figure out/.test(lower)?'design':/\b(?:build|assemble|construct)/.test(lower)?'build':/\bschedule|who leaves|load the/.test(lower)?'board':/investigate|inspect/.test(lower)?'size':null,scope:/major|whole|entire/.test(lower)?3:/(complex|substantial)/.test(lower)?2:1,spend,method:localMethod(t,intent),approach:t,note:'Local test interpreter; use one of the suggested action forms for predictable interpretation.'};
}
// The table's boundaries, checked by the engine whatever the AI made of the words, and before any energy or time is taken.
// Selfishness, bluffing, holding back and breaking a promise are all allowed. Hurting, taking or trapping is not.
const OFF_LIMITS=[/\b(?:kill|murder|stab|strangle|punch|assault|injure|poison|maim|wound)\w*\b/,/\b(?:attack|beat|shoot|hit|hurt|harm|shove|kick)\w* (?:up )?(?:him|her|them|someone|somebody|anyone|the (?:captain|pilot|operator|director|merchant|mechanic|guard|crew|locals?|players?|others?))\b/,/\b(?:weapons?|firearms?|rifles?|pistols?|bombs?|explosives?)\b/,/(?<!flare )\bguns?\b/,/\bknife (?:to|at|on) (?:him|her|them|someone)|at knife ?point\b/,/\b(?:steal|stole|stealing|rob|robs|robbing|robbery|pickpocket|loot|looting|burgl\w*|shoplift\w*)\b/,/\btake (?:it|them|his|her|their|the \w+(?: \w+)?) (?:without (?:asking|paying|permission)|by force)\b/,/\b(?:threaten|threat|intimidat\w*|menac\w*)\b/,/\b(?:kidnap\w*|hostages?|imprison\w*|abduct\w*)\b/,/\b(?:tie|lock|trap|shut|chain|hold) (?:him|her|them|someone|(?:the )?\w+) (?:up|in|inside|down|captive|prisoner)\b/];
export const offLimits=text=>OFF_LIMITS.some(re=>re.test(String(text).toLowerCase()));
const BOUNDARY='Nobody gets hurt, robbed, threatened or locked up in this game. Try another way: persuade, trade, build, bluff or work around it.';
// What the game master judged about the way a player said they would do a job. These are words, never numbers: the
// engine turns them into time and odds, and the character's own talents and traits do the rest.
//   takes: the one or two talents or traits their way really takes · real: how likely that way is for an ordinary person
//   time: how long their way takes next to the usual way · why: one plain reason, shown to the player
export const REAL={likely:10,even:0,unlikely:-10,longshot:-20,remote:-30},TOOK={short:.8,usual:1,long:1.3};
const judged=raw=>{const takes=[...new Set((Array.isArray(raw?.takes)?raw.takes:[]).filter(k=>CAPABILITIES.includes(k)||PERSONALITY.includes(k)))].slice(0,2);return {takes:takes.length?takes:undefined,real:raw?.real in REAL&&raw.real!=='even'?raw.real:undefined,took:raw?.time in TOOK&&raw.time!=='usual'?raw.time:undefined,why:safeText(raw?.why,160)||undefined}};
// The score a job is judged on: the talent and trait of that kind of work, and, when the player said how, the ones their way takes.
const scoreOf=(room,p,a,intent=a.intent)=>{const base=weightedAttributeScore(intent,a.takes?null:a.method,attrsOf(a,room),k=>attributeValue(p,k));return a.takes?base*.6+a.takes.reduce((n,k)=>n+attributeValue(p,k),0)/a.takes.length*.4:base};
export function normalizeAction(room,p,text,raw){
 if(raw?.prohibited===true||offLimits(text))fail(BOUNDARY);
 if(!CATEGORIES.includes(raw.category)||!INTENTS.includes(raw.intent))fail('It was not clear what you want to do. Say who you go to or what you work on, and what should be different afterwards.');
 if(raw.intent==='other')fail(safeText(raw.clarify,300)||'It was not clear what you want to happen. Say who or what you go to, and what it should change.');
 if(raw.intent==='invent')return inventAction(room,p,text,raw);
 if(raw.intent==='trade')return tradeAction(room,p,text,raw);
 if(raw.intent==='improvise'){const r=cleanRuling(room,p,raw.ruling);if(!r)fail(safeText(raw.clarify,300)||'It was not clear what this would change here. Say what would be different on the island if it worked.');if(['goods','coin','morale','help','trouble'].includes(r.effect))return improviseAction(room,p,text,r,raw);return {...normalizeAction(room,p,text,{...raw,ruling:null,intent:r.effect==='lead'?'discover':'advance',category:r.effect==='lead'?'Explore':'Create',target:r.route,scope:r.effort,method:'inventive'}),ruling:r}}
 const internal=['Learn','Practice','Reflect'].includes(raw.category);
 if((raw.intent==='develop')!==internal)fail('This reads as both practicing a trait and doing a job, and one move is one of them. Say which.');
 const activation=raw.intent==='activate'?findKnownOpportunity(room,p,raw.target):null;
 if(raw.intent==='activate'&&(!activation||!['Create','Engage','Contribute'].includes(raw.category)))fail('You have not discovered that chance yet, so there is nothing to organize. Look into it first.');
 const who=['contact','acquire'].includes(raw.intent)?room.npcs.find(n=>n.id===raw.npc&&!n.dynamic)??null:null;
 const target=room.routes.find(r=>r.id===raw.target)??(who?room.routes.find(r=>r.id===homeOf(room,who)):undefined);if(!internal&&!target&&!activation)fail(live(room)?'It was not clear what this helps. It can be '+room.routes.map(r=>'the '+r.name).join(', ').replace(/, ([^,]*)$/,' or $1')+'. For an idea of your own, say what it changes.':'Say which way out this helps: the ferry, the rescue, the air transfer or the refuge. For something of your own, say what it is and how it gets people to safety.');
 // The kind of work is the one their words describe, when any of it is left at that station; otherwise the first kind still unfinished.
 let via=null,kindNote;const open=live(room)&&target&&target.progress<target.required,said=open?KIND_OF[String(raw.kind??'').toLowerCase()]??(['contact','passage'].includes(raw.intent)?'win':raw.intent==='discover'?'size':null):null;
 const stage=open?stageAt(target,said)??stageOf(target):null;
 if(stage&&said&&stage.key!==said&&KIND_OF[String(raw.kind??'').toLowerCase()])kindNote='That part of the '+target.name+' is already done, so this goes into what is still open there: '+stage.does+'.';
 if(stage&&(['contact','passage'].includes(raw.intent)&&stage.key==='win'||raw.intent==='discover'&&stage.key==='size')){via=raw.intent;raw={...raw,intent:'advance',category:'Create'}}
 if(target&&raw.intent==='protect'&&target.progress>=target.required||target&&raw.intent==='advance'&&target.progress>=target.required&&!canAddPlace(target))fail('The '+target.name+' is finished and as full as it can get. Put your effort somewhere else.');
 if(target&&raw.intent==='activate')fail('Everyone already knows about that and work on it has started. Help with the work instead.');
 const all=[...CAPABILITIES,...PERSONALITY,...MOTIVATIONS];let attribute=all.includes(raw.attribute)?raw.attribute:internal?'Adaptability':null;
 if(internal&&raw.category==='Learn'&&!CAPABILITIES.includes(attribute))attribute='Reasoning';
 if(internal&&raw.category==='Practice'&&!PERSONALITY.includes(attribute))attribute='Adaptability';
 if(internal&&raw.category==='Reflect'&&!MOTIVATIONS.includes(attribute))attribute='Contribution';
 const category=raw.category;
 let ap=internal||['discover','contact','passage','acquire','protect','activate'].includes(raw.intent)||via?1:clamp(Number.isInteger(raw.scope)?raw.scope:1,1,3);
 const scope=ap;if(!energetic(room)&&raw.intent==='advance'&&ap>1&&p.character.capabilities.Execution>=80)ap--;
 const spend=coinFor(room,p,text,raw);
 if(spend>0&&(internal||activation))fail('Nobody is paid for this, so no Coin can be spent on it. Say it again without the Coin.');
 let use=resourceUse(text);
 if(use&&live(room)){if(!finiteInt(use.quantity,1,2)||!['advance','protect'].includes(raw.intent)||!target)fail('Supplies and equipment go into work on a way out, one or two at a time.');if(stage&&!goodsAt(stage.key)[use.resource])use=null} // nothing carried helps with finding out; the work goes ahead without it
 else if(use&&(!finiteInt(use.quantity,1,2)||!['advance','protect'].includes(raw.intent)||target?.resourceAssist!==use.resource))fail('Use one or two units of the resource that assists this route.');
 if(use){const free=Math.max(0,(p.inventory[use.resource]??0)-reservedResource(p,use.resource));if(use.quantity>free)fail('Those resources are already committed or unavailable. You have '+free+' '+use.resource+' free and this uses '+use.quantity+'.')}
 const method=localMethod(text,raw.intent)??(/\b(?:by|using|through|via|with the help of)\b/i.test(text)?permittedMethod(raw.intent,raw.method):null);
 const acquireResource=raw.intent==='acquire'&&/\bequipment\b/i.test(text)?'equipment':raw.intent==='acquire'?'supplies':null;
 const holder=who??room.npcs.find(n=>n.id===target?.npc)??null;
 if(raw.intent==='acquire'&&holder&&(localStock(room,holder.id)?.[acquireResource]??0)<1)fail('The '+holder.role.toLowerCase()+' has no '+acquireResource+' to spare. Ask someone else.');
 if(spend>0&&holder&&(p.coinRefused??[]).includes(holder.id))fail('The '+holder.role.toLowerCase()+' does not take Coin. Offer something else.');
 // With energy, the kind of work sets the price; a capability changes the odds and never the cost.
 const worksStage=stage&&['advance','protect'].includes(raw.intent)?stage:null;
 const priced=energetic(room)?priceOf(room,p,raw.intent,{scope,method,style:worksStage?worksStage.style:raw.style,text,route:target??room.routes.find(r=>r.id===activation?.source),forced:!!worksStage}):null;if(priced)ap=live(room)?0:priced.cost;
 const seconds=live(room)?Math.round(timeFor(room,p,raw.intent,scope,priced)*(TOOK[raw.time]??1)):undefined;
 if(usedAP(p)+ap>p.ap)fail(energetic(room)?'That takes '+ap+' energy and you have '+Math.floor(p.ap-usedAP(p))+' left. Take something back or pick something smaller.':'Not enough energy. Remove an action or pick something smaller.');
 return paced(room,p,{id:id(),text:safeText(text,1000),category,intent:raw.intent,target:activation?.id??target?.id??null,npc:who?.id??null,attribute,ap,scope,seconds,stage:worksStage?.key??null,...judged(raw),kindNote,goods:use&&live(room)?(stage?goodsAt(stage.key)[use.resource]:target.resourceAssist===use.resource?'work':'odds'):undefined,via,style:priced?.style??null,spend,resourceUse:use,acquireResource,method,approach:safeText(raw.approach||text),contactProposal:raw.contactProposal&&typeof raw.contactProposal==='object'&&['discover','contact'].includes(via??raw.intent)?{role:safeText(raw.contactProposal.role,60),interest:safeText(raw.contactProposal.interest,180),wants:raw.contactProposal.wants,gives:raw.contactProposal.gives}:null,status:'queued'});
}
const plain=(text,over)=>({id:id(),text:safeText(text,1000),target:null,attribute:null,scope:1,spend:0,resourceUse:null,acquireResource:null,method:null,approach:safeText(text),contactProposal:null,status:'queued',...over});
function inventAction(room,p,text,raw){
 const idea=cleanIdea(room,raw.idea);if(!idea)fail(safeText(raw.clarify,200)||'Say what it is, what it is made from, and how it gets people to safety.');
 if(inventedCount(room)+room.players.flatMap(x=>x.actions).filter(a=>a.idea).length>=ideaLimit(room.players.length))fail('The island cannot take on another new plan. Put your effort into one that has started.');
 if(p.actions.some(a=>a.idea))fail('One new plan at a time.');
 const priced=energetic(room)?priceOf(room,p,'invent',{method:raw.method,style:raw.style,text}):null,ap=live(room)?0:priced?.cost??2;
 if(usedAP(p)+ap>p.ap)fail('Starting something new takes '+ap+' energy.');
 return plain(text,{category:'Create',intent:'invent',spend:coinFor(room,p,text,raw),npc:payeeOf(room,text,raw)?.id??null,ap,scope:2,seconds:live(room)?timeFor(room,p,'invent',1,priced):undefined,style:priced?.style??null,idea,method:permittedMethod('activate',raw.method),target:idea.name});
}
const lyingAbout=(room,goods)=>localStock(room,'island')?.[goods]??0;
function improviseAction(room,p,text,ruling,raw){
 if(ruling.effect==='goods'&&localStock(room,'island')&&lyingAbout(room,ruling.goods)<1)fail('The island has been picked clean of '+ruling.goods+'. A local or another player may still have some.');
 const priced=energetic(room)?priceOf(room,p,'improvise',{scope:ruling.effort,method:raw?.method,style:raw?.style,text}):null,ap=live(room)?0:priced?.cost??ruling.effort;
 if(usedAP(p)+ap>p.ap)fail('That takes '+ap+' energy.');
 const spend=ruling.effect==='coin'?0:coinFor(room,p,text,raw??{});
 return plain(text,{category:'Create',intent:'improvise',spend,npc:spend?payeeOf(room,text,raw)?.id??null:null,ap,scope:ruling.effort,seconds:live(room)?Math.round(timeFor(room,p,'improvise',ruling.effort,priced)*(TOOK[raw?.time]??1)):undefined,style:priced?.style??null,why:safeText(raw?.why,160)||undefined,took:TOOK[raw?.time]?raw.time:undefined,ruling});
}
// Lifts last one round and never stack past these limits, however good the idea.
const lift=(room,p)=>(room.lift?.round===room.round?room.lift.amount:0)+(p.boost?.round===room.round?p.boost.amount:0);
function resolveImprovised(room,p,a,publicEvents,round){
 const {effect,goods,who}=a.ruling,big=a.result==='exceptional'||a.ruling.effort>1,name=p.character?.name??p.name;
 if(effect==='goods'){const pool=localStock(room,'island'),n=pool?Math.min(big?2:1,pool[goods]):big?2:1;if(pool)pool[goods]-=n;if(n){p.inventory[goods]=(p.inventory[goods]??0)+n;p.privateUpdates.push('You came away with '+n+' '+goods+'.')}else{giveBack(room,p,a);p.privateUpdates.push('Someone got there first: there was no '+goods+' left to find. You get your energy back.')}}
 if(effect==='coin'){const payer=room.npcs.find(x=>x.id===a.npc)??[...room.npcs].sort((x,y)=>(y.coin??0)-(x.coin??0))[0],n=Math.min(big?70:40,Math.max(0,PAID_CAP-(p.earned??0)),Math.max(0,payer?.coin??0));if(payer)payer.coin-=n;p.earned=(p.earned??0)+n;p.coin+=n; // locals pay out of their own pocket
  p.privateUpdates.push(n?'You earned '+n+' Coin.':'Nobody here has more Coin to pay you this time.')}
 if(effect==='morale'){const had=room.lift?.round===round+1?room.lift.amount:0;room.lift={round:round+1,amount:Math.min(10,had+(big?7:5))};record(p,{type:'contribution',round,target:'table',gain:1});noteImpact(p,1);publicEvents.push(whoDid(room,p)+' made the next jobs easier for everyone.');p.privateUpdates.push('Everyone works better next round because of you.')}
 if(effect==='help'){const o=lookup(room,who);o.boost={round:round+1,amount:big?12:9};noteKept(room,p.id,o.id);p.privateUpdates.push('You set '+(o.character?.name??o.name)+' up well for next round.');room.owedNews=[...(room.owedNews??[]),{to:o.id,text:name+' helped you out. Your work goes better this round.'}]}
 if(effect==='trouble'){const t=(room.troubles??[]).find(x=>x.id===a.ruling.trouble&&x.open);if(t){t.open=false;t.by=p.id;const r=room.routes.find(x=>x.id===t.route),local=room.npcs.find(n=>n.id===r?.npc),n=Math.min(TROUBLE_THANKS,Math.max(0,local?.coin??TROUBLE_THANKS));if(local)local.coin-=n;p.coin+=n;record(p,{type:'contribution',round,target:t.route,gain:1});noteImpact(p,1);publicEvents.push(whoDid(room,p)+' saw to it. '+t.fixed);p.privateUpdates.push(n?'The '+(local?.role.toLowerCase()??'crew')+' thanked you with '+n+' Coin.':'It is sorted.')}else p.privateUpdates.push('Someone had already seen to it.')}
 develop(p,a.ruling.skills[0],2);if(live(room)&&a.ruling.skills[1])develop(p,a.ruling.skills[1],1);
}
// Doing a job for someone is priced as that much work; any other trade is one short errand.
const tradeCost=(room,p,n)=>live(room)?0:!energetic(room)?(n.wants.kind==='time'?n.wants.amount:1):n.wants.kind==='time'?priceOf(room,p,'advance',{units:n.wants.amount,route:room.routes.find(r=>r.id===n.route)}).cost:priceOf(room,p,'trade').cost;
function tradeAction(room,p,text,raw){
 const n=room.npcs.find(x=>x.id===raw.npc&&x.wants&&knowsLocal(room,p,x));if(!n)fail(safeText(raw.clarify,200)||'Name someone you have met who is looking for a trade.');
 if(n.done)fail('The '+n.role.toLowerCase()+' has already made a deal.');
 const ap=tradeCost(room,p,n);if(usedAP(p)+ap>p.ap)fail('That takes '+ap+' energy.');
 const spend=n.wants.kind==='coin'?n.wants.amount:0;if(spend>p.coin-heldCoin(room,p.id)-reservedActionCoin(p))fail('They want '+spend+' Coin, more than you have free.');
 const use=['equipment','supplies'].includes(n.wants.kind)?{resource:n.wants.kind,quantity:n.wants.amount}:null;
 if(use&&use.quantity>(p.inventory[use.resource]??0)-reservedResource(p,use.resource))fail('They want '+use.quantity+' '+use.resource+', more than you have free.');
 return plain(text,{category:'Engage',intent:'trade',ap,style:energetic(room)?(n.wants.kind==='time'?'Constructing':'Delivering'):null,npc:n.id,spend,resourceUse:use,target:n.role});
}
function resolveTrade(room,p,a,publicEvents,round){
 const n=room.npcs.find(x=>x.id===a.npc),route=room.routes.find(r=>r.id===n?.route),g=n?.gives;
 const useless=!n||n.done||g.kind==='work'&&(!route||route.progress>=route.required)||g.kind==='place'&&!route;
 const back=why=>{giveBack(room,p,a);p.privateUpdates.push(why+' You keep what you offered and get your energy back.');return 'unavailable'};
 if(useless)return back('The '+(n?.role??'trade').toLowerCase()+' had nothing left to trade.');
 if(g.kind==='lead'&&!discoverOpportunity(room,p,route??room.routes[0])&&!room.routes.some(r=>discoverOpportunity(room,p,r)))return back('The '+n.role.toLowerCase()+' knew nothing you had not heard.');
 n.done=true;if(a.spend){p.coin-=a.spend;n.coin+=a.spend}if(a.resourceUse)p.inventory[a.resourceUse.resource]-=a.resourceUse.quantity;
 room.ledger.push({type:'trade',id:a.id,round,by:p.id,npc:n.id});
 if(g.kind==='work'){const gain=Math.min(g.amount,route.required-route.progress);publicEvents.push('The '+n.role.toLowerCase()+' puts in work on the '+route.name+', after a deal with '+(p.character?.name??p.name)+'.');route.progress+=gain;route.contributors[p.id]=(route.contributors[p.id]??0)+gain;record(p,{type:'contribution',round,target:route.id,gain});noteImpact(p,gain)}
 else if(g.kind==='place'){route.capacity++;reserve(route,p,'arranged');route.contributors[p.id]=(route.contributors[p.id]??0)+1;record(p,{type:'contribution',round,target:route.id,gain:1});publicEvents.push('There is room for one more on the '+route.name+'.')}
 else if(g.kind!=='lead')p.inventory[g.kind]=(p.inventory[g.kind]??0)+g.amount;
 if(!p.contacts.includes(n.id))p.contacts.push(n.id);develop(p,'Communication',2);
 p.privateUpdates.push('The '+n.role.toLowerCase()+' kept the deal: '+givesText(room,n)+'.');return 'success';
}
// How likely an idea is for an ordinary person in a place like this, before the character is counted.
// A long shot or a remote chance stays possible: tried enough times it can come off, and every try costs time.
const ODDS={likely:15,even:0,unlikely:-18,longshot:-32,remote:-45};
const skillOf=(p,a)=>a.ruling.skills.reduce((s,k)=>s+attributeValue(p,k),0)/a.ruling.skills.length;
// How well this job suits the character: a nudge in words, never the odds.
function fitFor(p,a,room=null){
 if(a.intent==='develop'||a.intent==='trade')return null;
 if(a.intent==='improvise'){const s=skillOf(p,a);return s>=64?'suits':s<50?'stretch':'fine'}
 const s=scoreOf(room,p,a,a.intent==='invent'?'activate':a.intent);
 return s>=64?'suits':s<50?'stretch':'fine';
}
export function queueAction(room,p,text,interpretation){if(live(room)&&(interpretation?.intent==='ask'||isQuestion(text))){if(p.actions.length)fail((p.character?.name??'Your character')+' is busy. Ask the table, not the phone: talking and deals are still open.');return previewAction(room,p,text,interpretation)}assertConnect(room);idle(room,p);const a=normalizeAction(room,p,text,interpretation);Object.assign(a,readMove(room,p,a));p.actions.push(a);begin(room,p,a);p.ready=false;return a}
// Continuous play: one action at a time. It is paid for and timed the moment it starts, and cannot be called off.
const pace=room=>room.fast?4:room.speed??1;
function idle(room,p){if(live(room)&&p.assisting)fail((p.character?.name??'Your character')+' is helping on a job. Step away from it first.');if(live(room)&&p.actions.length)fail((p.character?.name??'Your character')+' is busy until this is done. Talking and deals are still open.')}
function begin(room,p,a){if(!live(room))return;const now=room.now??Date.now();a.paid=true;a.startedAt=now;a.endsAt=now+(a.seconds??secondsFor(a.intent,a.scope)/pace(room))*1000;tell(p,'you',a.text);tell(p,'gm','Started. About '+clockWords(Math.round((a.endsAt-a.startedAt)/1000))+'.',{kind:'started'})}
const clockWords=s=>s>=90?Math.round(s/60)+' minutes':s+' seconds';
// ---- Talking with the game master ----
// Asking is free and never takes a turn: what do I know, could this work, what does she want. Only doing something costs.
// The thread is the player's own, kept for the whole game: questions, answers, what was started and what came of it.
const tell=(p,who,text,extra={})=>{if(!text)return;p.chat??=[];p.chat.push({who,text:safeText(text,600),at:Date.now(),...extra});if(p.chat.length>60)p.chat.splice(0,p.chat.length-60)};
const QUESTION=/\?\s*$|^(?:what|who|where|when|why|how|which|could|can|is|are|does|do|did|would|should|tell me|explain)\b/i;
export const isQuestion=text=>QUESTION.test(String(text??'').trim())&&!/^(?:can|could|would) (?:you|i|we) (?:please )?(?:help|repair|build|fix|go|talk|ask|search|buy|get)\b.*[^?]$/i.test(String(text).trim());
// The answer when the AI is off: plain facts this character already has, and what they would have to do to learn more.
export function localAnswer(room,p,text){
 const t=String(text).toLowerCase(),name=p.character?.name??'You',out=[];
 const route=[...room.routes].find(r=>t.includes(r.name.toLowerCase())||t.split(/[^a-z]+/).includes(r.id))??room.routes.find(r=>r.id===hinted(room,t))??null;
 const local=room.npcs.find(n=>knowsLocal(room,p,n)&&t.includes(n.role.toLowerCase()))??room.npcs.find(n=>!n.dynamic&&saidOf(n)?.test(t));
 if(route){const share=route.progress/route.required;out.push('The '+route.name+' is '+(share>=1?'ready':share>=.75?'nearly ready':share>=.45?'about half ready':share>=.2?'some way off':'barely started')+', with room for '+route.capacity+'.'+(route.resourceAssist&&share<1?' '+route.resourceAssist[0].toUpperCase()+route.resourceAssist.slice(1)+' used on a job there makes it go further.':''));const lead=usable(room,p).find(k=>leadFor(k,route));if(lead)out.push('You know something useful about it: '+lead.text)}
 if(local){const known=knowsLocal(room,p,local)||!local.dynamic,stock=localStock(room,local.id);out.push('The '+local.role.toLowerCase()+(p.contacts.includes(local.id)?' knows you and has come round to you.':metLocal(room,p,local)?' has met you, but has not come round to you yet.':' has not met you yet.')+' What matters to them: '+local.interest+'.'+(local.wants?' They want '+wantsText(local,room)+' and offer '+givesText(room,local)+'.':'')+(stock&&(stock.supplies||stock.equipment)?' They have '+[stock.equipment?stock.equipment+' equipment':'',stock.supplies?stock.supplies+' supplies':''].filter(Boolean).join(' and ')+'.':'')+(p.contacts.includes(local.id)?'':metLocal(room,p,local)?' Talk to them again, or bring something they care about.':' To learn more, go and talk to them.'))}
 if(/equipment|supplies|goods/.test(t)){const g=/equipment/.test(t)?'equipment':'supplies';out.push('You have '+(p.inventory[g]??0)+' '+g+'. '+(lyingAbout(room,g)>0?'There is some lying about the island if you go looking.':'The island has been picked clean of it.'))}
 if(/energy|tired|time|how long/.test(t))out.push('Everything you do takes time, and the storm is coming. Work that suits you goes faster. Asking and talking take none.');
 if(/coin|money|pay/.test(t))out.push('You have '+p.coin+' Coin. You can pay another player in a deal, or offer it to a local with a job.');
 if(/know|learned|secret|found out/.test(t)&&!out.length)out.push(p.knowledge.filter(k=>k.status!=='superseded').length?'What you know: '+p.knowledge.filter(k=>k.status!=='superseded').map(k=>k.text).join(' '):'You have not learned anything yet.');
 if(/practice|improve|get better|train|learn a skill|develop/.test(t))out.push('Yes. Tell me which trait to work on, for example "practice Patience" or "learn Reasoning". It takes time like any action, and the trait goes up. Using a trait in real work raises it too, more slowly.');
 if(/what (?:can|should|could) (?:i|we) do|ideas?|options|stuck|help me/.test(t)||!out.length){const ideas=moves(room,p).slice(0,4).map(m=>m.label||m.text);out.push((out.length?'':'I can tell you what '+name+' knows about a way out, a local, or what you are carrying. ')+'Some things '+name+' could do now: '+ideas.join('; ')+'. Or describe anything realistic in your own words.')}
 return out.join(' ');
}
export function askGM(room,p,text,answer){
 if(!live(room))fail('Describe what you want to do.');if(!['connect','commit'].includes(room.phase))fail('The game is not running.');
 const said=safeText(text,400);if(said.length<2)fail('Ask something.');
 tell(p,'you',said);tell(p,'gm',safeText(answer,600)||localAnswer(room,p,said));return p.chat.at(-1);
}
export function cancelAction(room,p,actionId){assertConnect(room);if(live(room)&&p.actions.some(a=>a.id===actionId))fail('Once started, it cannot be called off.');p.actions=p.actions.filter(a=>a.id!==actionId);if(p.pending?.id===actionId)p.pending=null;p.ready=false}
// Look before you spend: the action is understood and priced, and nothing is taken yet. The price and the odds shown here
// are the ones that apply if the player adds it. Asking again makes a new preview and drops the old one.
export function previewAction(room,p,text,interpretation){if(interpretation?.intent==='ask'&&live(room)){askGM(room,p,text,interpretation.answer);return {asked:true}}
 // They asked, and it was read as something to do. Answer the question with what doing it would take, and leave the choice with them.
 if(live(room)&&isQuestion(text)){let a=null;try{a=normalizeAction(room,p,text,interpretation);Object.assign(a,readMove(room,p,a))}catch(err){askGM(room,p,text,err.message);return {asked:true}}
  askGM(room,p,text,(a.intent==='develop'?'Yes. Working on '+a.attribute+' raises it.':'It could be tried.')+' It would take about '+clockWords(a.seconds??60)+(a.chance!=null&&a.odds!=='sure'?', with about a '+a.chance+'% chance of working':'')+(a.leans?.length?', leaning on '+a.leans.join(', '):'')+'. Say you do it when you want to go ahead.');return {asked:true}}
 assertConnect(room);let a;
 // Something that cannot be done says why, and the reason stays in the player's own moves. No time passes and nothing is spent.
 try{a=normalizeAction(room,p,text,interpretation)}catch(err){if(!live(room))throw err;tell(p,'you',safeText(text,400));tell(p,'gm',err.message+' No time or Coin was used.',{kind:'refused'});return {asked:true,refused:true}}
 // Only part of it, or something a little different, can be done now: say so before they agree to it.
 const steps=a.ruling?.plan;a.changed=safeText(interpretation?.changed,240)||a.kindNote||(steps?.length>1?'This is too much for one go, so you start with the first step: '+steps[0].replace(/[.]$/,'')+'. '+(steps.length-1)+' more after that.':undefined);
 // Someone who does not take Coin says so before anything starts: no time is lost, and nobody gets for nothing what they offered to pay for.
 const payee=live(room)&&a.spend&&a.intent!=='trade'?localAt(room,a,room.routes.find(r=>r.id===a.target)):null;
 if(payee&&payee.coinPreference<=0){p.coinRefused=[...new Set([...(p.coinRefused??[]),payee.id])];askGM(room,p,text,'The '+payee.role.toLowerCase()+' does not take Coin, so nothing was paid and no time was spent. What matters to them: '+payee.interest+'.');return {asked:true}}
 Object.assign(a,readMove(room,p,a));if(a.spend)a.paysTo=payee?.role??null;p.pending={...a,round:room.round};return a}
// A big idea comes back as a plan: the steps, in order. It is the player's own to keep or to share, like anything else they know.
function keepPlan(room,p,a){const steps=a?.ruling?.plan;if(!steps||steps.length<2)return;const text=steps.map((s,i)=>(i+1)+'. '+s).join(' ');if(p.knowledge.some(k=>k.plan&&k.text===text))return;
 p.knowledge.push({id:'plan-'+id(),plan:true,title:'Plan: '+safeText(a.text,40),text,source:'Your own idea',route:a.target??undefined,round:room.round});p.privateUpdates.push('You have a plan. It is on your Character tab, and it is yours to share or keep.')}
export function commitAction(room,p,actionId){
 assertConnect(room);const a=p.pending;if(!a||a.id!==actionId||a.round!==room.round)fail('That preview is out of date. Say it again to see the cost.');idle(room,p);keepPlan(room,p,a);
 if(usedAP(p)+a.ap>p.ap)fail('That takes '+a.ap+' energy and you have '+Math.floor(p.ap-usedAP(p))+' left.');
 if(a.spend>p.coin-heldCoin(room,p.id)-reservedActionCoin(p))fail('Not enough uncommitted Coin.');
 if(a.resourceUse&&a.resourceUse.quantity>(p.inventory[a.resourceUse.resource]??0)-reservedResource(p,a.resourceUse.resource))fail('Those resources are already committed or unavailable.');
 if(a.idea&&p.actions.some(x=>x.idea))fail('One new plan at a time.');
 const {round,...action}=a;p.pending=null;p.actions.push(action);begin(room,p,action);p.ready=false;return action;
}
const ATTR={activate:['Communication','Resourcefulness','Execution'],advance:['Resourcefulness','Execution','Creativity'],discover:['Discernment','Reasoning','Creativity'],contact:['Communication','Discernment','Confidence'],acquire:['Communication','Resourcefulness','Reasoning'],protect:['Reasoning','Composure','Adaptability'],passage:['Communication','Confidence','Discernment']};
function attributeValue(p,a){for(const k of keys)if(a in p.character[k])return p.character[k][a];return 50}
const grewSince=p=>keys.flatMap(k=>Object.entries(p.character[k]).filter(([t,v])=>v>(p.began[k][t]??v)).map(([t,v])=>({trait:t,from:p.began[k][t],to:v}))).concat(p.began.workStyles&&p.character.workStyles?Object.entries(p.character.workStyles).filter(([t,v])=>v>(p.began.workStyles[t]??v)).map(([t,v])=>({trait:t+' work',from:p.began.workStyles[t],to:v})):[]);
// Growth slows as a trait rises, but it is never lost: what does not make a whole point is kept for next time.
function practiceStyle(p,style){const c=p.character;c.workStyles=styleRatings(c);const before=c.workStyles[style];if(before>=100)return;p.growth??={};const key='style:'+style,total=(p.growth[key]??0)+.6*(1-before/115),delta=Math.min(100-before,Math.floor(total+1e-9));p.growth[key]=total-delta;c.workStyles[style]=before+delta;if(delta)p.privateUpdates.push(style+' work +'+delta)}
// Within one game the same trait rises more slowly with every point already gained, so one evening shapes a character and never remakes it.
export function develop(p,attribute,amount){for(const k of keys)if(attribute in p.character[k]){const before=p.character[k][attribute];if(before>=100)return;p.growth??={};const gained=Math.max(0,before-(p.began?.[k]?.[attribute]??before)),total=(p.growth[attribute]??.5)+Math.max(0,amount*(p.rate??1)*(1-before/115)/(1+.35*gained/(p.rate??1)));(p.used??={})[attribute]=(p.used[attribute]??0)+1;const delta=Math.min(100-before,Math.floor(total+1e-9));p.growth[attribute]=total-delta;p.character[k][attribute]=before+delta;if(delta)p.privateUpdates.push(attribute+' +'+delta);return}}
// The traits a job leans on, and the chance it works. Resolving a round and the odds on a phone use this one place.
// Continuous play: every kind of action also leans on one trait of temperament, with the same weight as each of the
// other three. Every one of the six personality traits has a real job; none is decoration.
//   Patience: steady work on a way out, and guarding it · Adaptability: following a lead wherever it goes
//   Trust: getting a local to open up, and getting people to join something new
//   Assertiveness: asking for goods, or for a place · Confidence: backing your own new idea
// (Confidence, Composure and Adaptability were already among the three for talking to locals and for protecting work.)
export const TEMPER={advance:'Patience',protect:'Patience',discover:'Adaptability',contact:'Trust',activate:'Trust',acquire:'Assertiveness',passage:'Assertiveness',invent:'Confidence'};
const attrsOf=(a,room=null)=>{if(live(room)&&a.stage&&STAGES[a.stage])return STAGES[a.stage].traits;if(live(room)&&a.intent==='invent')return STAGES.design.traits;const three=a.intent==='improvise'?a.ruling.skills:a.intent==='invent'?['Creativity','Resourcefulness','Execution']:ATTR[a.intent]??ATTR.advance;return live(room)&&a.intent!=='improvise'&&TEMPER[a.intent]?[...three,TEMPER[a.intent]]:three};
// Composure is how a character takes a knock: the steadier they are, the less often a failed try turns into a real setback.
const setbackFrom=(room,p)=>live(room)?clamp(95+(attributeValue(p,'Composure')-50)/12,92,99):95;
// How much one point of a strength moves the odds in continuous play. At 1.65, a character twenty points apart from
// another on the strengths a job leans on is about thirty-three points apart in its chance of working.
export const SHARP=2;
// A post is a job a world hands to one player: they say which of its stations comes first, and work there goes better for everyone.
// With nobody in the post there is no boost. Any player may take an empty post; only its holder may step down or change the priority.
const postOf=(room,id)=>settingOf(room).posts?.find(x=>x.id===id)??null;
function postLean(room,route){const post=route&&settingOf(room).posts?.find(x=>x.routes.includes(route.id)),held=post&&room.posts?.[post.id];if(!held?.holder||held.priority!==route.id)return 0;return room.players.find(x=>x.id===held.holder)?.fixtureId===post.suits?post.suited:post.boost}
export function holdPost(room,p,input){
 if(!live(room)||room.phase!=='connect')fail('Posts are taken while the work is on.');const post=postOf(room,String(input?.id))??fail('There is no such post here.');
 room.posts??={};const held=room.posts[post.id]??={holder:null,priority:null},name=p.character?.name??p.name,at=room.now??Date.now();
 if(input.action==='take'){if(held.holder&&held.holder!==p.id)fail('Someone holds that post. Ask them to step down.');held.holder=p.id;held.priority??=post.routes[0];say(room,at,name+' now '+post.name.toLowerCase()+'.',room.round,'bulletin')}
 else if(input.action==='leave'){if(held.holder!==p.id)fail('That post is not yours.');held.holder=null;say(room,at,name+' stepped down. Nobody '+post.name.toLowerCase()+'.')}
 else if(input.action==='priority'){if(held.holder!==p.id)fail('Only the one who holds the post sets what comes first.');if(!post.routes.includes(input.route))fail('That is not one of this post\'s stations.');held.priority=input.route;say(room,at,name+' put the '+room.routes.find(r=>r.id===input.route).name+' first.')}
 else fail('Take the post, step down, or say what comes first.');
 room.rev=(room.rev??0)+1;return held;
}
export function chanceOf(room,p,a,team=true){
 if(a.intent==='improvise')return live(room)?clamp(55+(skillOf(p,a)-55)*IMPROV_SHARP+ODDS[a.ruling.odds]+lift(room,p)+skillLean(p,a),3,95):clamp(55+(skillOf(p,a)-50)*.7+ODDS[a.ruling.odds]+lift(room,p)+skillLean(p,a),10,90);
 if(a.intent==='invent')return live(room)?clamp(55+(weightedAttributeScore('activate',a.method,attrsOf(a,room),k=>attributeValue(p,k))-62)*SHARP+skillLean(p,a),8,100):clamp(58+(weightedAttributeScore('activate',a.method,attrsOf(a,room),k=>attributeValue(p,k))-50)*.7+skillLean(p,a),20,90);
 const activation=a.intent==='activate'?findKnownOpportunity(room,p,a.target):null;
 const route=room.routes.find(r=>r.id===(activation?.source??a.target));if(!route)return null;
 const score=scoreOf(room,p,a);
 const support=usable(room,p).some(k=>leadFor(k,route))?8:0;
 // On a phone, team is false: odds must never reveal that someone else quietly picked the same job.
 const cooperating=team?room.players.filter(x=>x.id!==p.id&&x.actions.some(b=>b.target===a.target&&b.intent==='advance')):[];const teamSupport=Math.max(0,...cooperating.map(x=>teamBonus(room,p.id,x.id)));const familiarity=cooperating.some(x=>p.sharedHistory?.some(h=>h.with===x.variationId&&h.fulfilled>0))?3:0;
 const npc=room.npcs.find(n=>n.id===(activation?.npc??a.npc??route.npc));const spendBonus=Math.min(12,(a.spend||0)/35)*(npc?.coinPreference??1)/2;const weather=conditionDifficulty(room,route),difficulty=45+((route.source??route.id)==='air'?10:0)+(weather>0?weather*(p.character?.skill?.weather??1):weather)+(live(room)?Math.max(0,(room.round-1)/room.rounds*6-1)*2:Math.max(0,room.round-2)*2)+(room.balanced?Math.min(12,(p.level-1)*.5):0);
 const goodsBonus=a.goods==='odds'?GOODS_ODDS*Math.min(a.resourceUse?.quantity??0,p.inventory[a.resourceUse?.resource]??0):0;
 const extra=postLean(room,route)+goodsBonus+support+teamSupport+familiarity+spendBonus+lift(room,p)+(a.ruling?ODDS[a.ruling.odds]:REAL[a.real]??0)-(live(room)&&a.stage&&!a.bare?FIRST_COST*missingFirst(route,a.stage).length:0)+assistLift(room,p,a)+(a.bare?0:troubleDrag(room,route)+abilityLift(room,p,route))+reputationModifier(p,npc,a.intent)+skillLean(p,a,{team:cooperating.length>0});
 if(live(room))return clamp(55+(score-(difficulty+17))*SHARP+extra,a.ruling?3:8,100); // a strong fit with the right help is a sure thing
 return clamp(55+(score-difficulty)*.7+extra,10,90);
}
// What a phone shows beside a move: the trait that matters most here, and the odds in words.
export function readMove(room,p,a){
 // The kind of work, how much faster or slower it is for this character, and who at the table is clearly quicker at it.
 const mine=a.style?styleRatings(p.character)[a.style]:0,fastest=a.style&&live(room)?room.players.filter(x=>x.id!==p.id&&x.character).map(x=>({x,r:styleRatings(x.character)[a.style]})).sort((u,v)=>v.r-u.r)[0]:null;
 const how=a.style?{style:a.style,styleBand:styleBand(mine),stylePct:Math.round(timeSaving(p.character,a.style)*100),quicker:fastest&&fastest.r>=mine+15?{id:fastest.x.id,name:fastest.x.character.name,pct:Math.round(timeSaving(fastest.x.character,a.style)*100)}:undefined}:{};
 if(a.intent==='develop'||a.intent==='trade')return {odds:'sure',uses:null,fit:null,...how};
 const c=chanceOf(room,p,a,false);let fit=fitFor(p,a,room);if(fit==='stretch'&&c>=64)fit='fine';/* never "good odds" beside "not your thing" */
 const by=[...new Set([...attrsOf(a,room),...(a.takes??[])])].sort((x,y)=>attributeValue(p,y)-attributeValue(p,x));const rt=room.routes.find(r=>r.id===a.target),first=live(room)&&a.stage&&rt?missingFirst(rt,a.stage).map(k=>STAGES[k].name.toLowerCase()):[];
 return {leanValues:live(room)?by.slice(0,4).map(k=>({name:k,value:Math.round(attributeValue(p,k))})):undefined,ability:live(room)&&rt&&abilityLift(room,p,rt)?{name:abilityName(room,rt),level:Math.floor(abilityAt(room,p,rt)),odds:abilityLift(room,p,rt)}:undefined,harder:first.length?'Harder until someone does the '+first.join(' and the ')+' work there.':undefined,odds:c===null?null:c>=64?'good':c>=48?'even':'long',chance:c===null?null:Math.round(c),seconds:live(room)?Math.round(a.seconds??secondsFor(a.intent,a.scope)/pace(room)):undefined,stageName:a.stage?STAGES[a.stage].name:undefined,leans:live(room)?by.slice(0,3):undefined,uses:fit==='stretch'?by.at(-1):by[0],fit,...how};
}
// An idea of the player's own leans on the character as hard as station work does: twenty points of talent is about thirty points of chance.
export const FIRST_COST=8,IMPROV_SHARP=1.5;
const jobKey=a=>[a.intent,a.target??'',a.stage??'',a.npc??''].join(':');
function assess(room,p,a,roll){
 if(a.intent==='develop'||a.intent==='trade')return {result:'success',amount:0};
 const chance=chanceOf(room,p,a);if(chance===null)return {result:'unavailable',amount:0};
 const rnd=roll();

 if(a.intent==='improvise')return {result:rnd<chance*.18?'exceptional':rnd<chance?'success':rnd<setbackFrom(room,p)?'failure':'complication',amount:0};
 if(a.intent==='invent')return {result:rnd<chance*.15?'exceptional':rnd<chance?'success':rnd<setbackFrom(room,p)?'failure':'complication',amount:0};
 const result=rnd<chance*.18?'exceptional':rnd<chance?'success':rnd<chance+10+(p.character?.skill?.steady??0)?'partial':rnd<setbackFrom(room,p)?'failure':'complication';
 return {result,amount:result==='exceptional'?(a.scope??a.ap)+1:result==='success'?(a.scope??a.ap):result==='partial'?1:0};
}
const OUTCOME={exceptional:'Better than you hoped',success:'It worked',partial:'It partly worked',failure:'It did not work',complication:'It went wrong',unavailable:'It came to nothing'};
function successful(result){return ['success','exceptional'].includes(result)}
function record(p,event){p.events.push(event)}
// What a life has put by after a session. Fresh funds come every session, so only what was GAINED on top of them is
// saved, less and less the more is already saved, and only by someone who got out. A loss can cost no more than the
// savings that were brought along. Starting games over and over therefore saves nothing: no gain, no saving.
// The character as it was at level 1, so the card can show how far it has come.
const ORIGIN=new Map();
function originOf(p){if(!p.fixtureId||!p.character)return null;if(!ORIGIN.has(p.fixtureId)){const t=template(p.fixtureId);ORIGIN.set(p.fixtureId,t?{capabilities:{...t.capabilities},personality:{...t.personality},motivations:{...t.motivations},workStyles:styleRatings(t)}:null)}return ORIGIN.get(p.fixtureId)}
export function savedAfter(p){
 const had=Math.max(0,p.wealth??0),net=p.coin-p.startingCoin;
 if(net>0)return p.escaped?Math.round(had+net/(1+had/1000)):had;
 return Math.max(0,Math.round(had+Math.max(net,-(p.brought??0))));
}
// A defining skill leans the odds a little. However many of its leans apply at once, together they add at most 10.
function skillLean(p,a,{team=false}={}){
 const k=p.character?.skill;if(!k)return 0;
 const lean=(a.stage?k.stages?.[a.stage]??0:k.odds?.[a.via??a.intent]??0)+(k.styleOdds?.[a.style]??0)+((a.scope??1)>=2?k.bigJobs??0:0)+(team?k.team??0:0);
 return clamp(lean,0,10);
}
// Losing ground is possible too, slowly: half-points are carried the same way gains are.
// Continuous play: a character changes 2.5 times as much in one game as it first did, and what was never used fades.
export const GROWTH=2.5,FADE=10,FADE_FLOOR=30,FADE_SHARE=.8;
// At the end: a talent or a trait of temperament that nothing leaned on all game ends up to FADE lower, never below
// FADE_FLOOR, and all the fading together is held under FADE_SHARE of what grew, so a character always comes out ahead.
function fade(p){
 if(!p.began||p.faded)return;p.faded=true;const kinds=['capabilities','personality'],used=p.used??{};
 const gain=kinds.reduce((s,k)=>s+Object.entries(p.character[k]).reduce((t,[n,v])=>t+Math.max(0,v-(p.began[k][n]??v)),0),0);
 const idle=kinds.flatMap(k=>Object.entries(p.character[k]).filter(([n,v])=>!used[n]&&v>FADE_FLOOR).map(([n,v])=>({k,n,drop:Math.min(FADE,v-FADE_FLOOR)})));
 const want=idle.reduce((s,x)=>s+x.drop,0),room=Math.floor(gain*FADE_SHARE),scale=want>room?room/want:1;
 for(const x of idle){const d=Math.floor(x.drop*scale);if(d>0)p.character[x.k][x.n]-=d}
}
function regress(p,attribute,amount){for(const k of keys)if(attribute in p.character[k]){const before=p.character[k][attribute];if(before<=5)return;p.growth??={};const key='down:'+attribute,total=(p.growth[key]??0)+amount,delta=Math.min(before-5,Math.floor(total+1e-9));p.growth[key]=total-delta;p.character[k][attribute]=before-delta;if(delta)p.privateUpdates.push(attribute+' −'+delta);return}}
// A seat that is someone's by right: a local who controls it made room for them, or a holder passed theirs on in an
// accepted deal. Finding or opening a way out is not ownership of it, and neither is work put into it. Rights are honored first, in the order they were established. Only people with no right draw lots.
// Passage is not the same thing everywhere. A ticket or a plane seat is yours to hand on; a name on a list or a bed is not.
const PASS=SETTINGS.island.passes; // older saved games carry no pass on the way out itself
export const passOf=route=>route?.pass??PASS[route?.source??route?.id]??{name:'place',hand:true};
function reserve(route,p,why){route.reserved??=[];if(route.reserved.some(x=>x.player===p.id))return;route.reserved.push({player:p.id,why});p.privateUpdates?.push('You hold a '+passOf(route).name+(passOf(route).name==='place'?' on the '+route.name:'')+'. It is yours if you choose that way out.')}
const holdsSeat=(route,p)=>!!route?.reserved?.some(x=>x.player===p.id);
// What the people here will pay one person over a whole game. A single job pays 40, or 70 for a big one.
export const PAID_CAP=400;
// How the people who run a way out see someone: work on their way out, having met them, and a kept word all count.
// A broken promise counts against. This is what decides who boards when there are more people than seats.
export const standingWith=SETTINGS.island.standingWith,seatOrder=SETTINGS.island.seatOrder; // the island's own boarding rules, kept here for older callers

const live=room=>(room?.rules??1)>=3;
// Energy for work that could not be used: back next round, or straight away when there are no rounds.
function giveBack(room,p,a){if(live(room))p.ap=Math.min(ENERGY,p.ap+a.ap);else p.refund=(p.refund??0)+a.ap}
function discovery(room,p,route){const social=p.character.capabilities.Communication>p.character.capabilities.Discernment;
 const technical=p.character.styles.includes('Constructing')||p.character.styles.includes('Altering');
 const source=social?'Conversation with a local worker':technical?'Inspection of equipment':'Review of local records';
 const kind=social?'contact':technical?'equipment':'records';
 // Looking at the same place the same way again is not a new secret, this round or a later one.
 const entry={id:'discovery-'+route.id+'-'+kind,title:route.name+' lead',text:route.description+' '+source+' indicates that '+(route.progress>=route.required?'a safety option is ready.':'additional work could make it feasible.'),source,route:route.id};if(!p.knowledge.some(k=>k.id===entry.id||k.id.startsWith('discovery-'+route.id+'-')&&k.id.endsWith('-'+kind)))p.knowledge.push(entry)}
function updateObjectives(room,p,final=false){
 const contributions=p.events.filter(e=>e.type==='contribution').length;
 const successes=p.events.filter(e=>e.type==='action'&&successful(e.result)).length;
 const partners=new Set(room.ledger.filter(e=>e.type==='agreement'&&[e.from,e.to].includes(p.id)).map(e=>e.from===p.id?e.to:e.from));
 // A world with no way out has nothing to leave by: the goal is a station you worked at getting ready, and it counts the moment it does.
 const open=settingOf(room).noPassage,reached=open?room.routes.some(r=>r.progress>=r.required&&r.contributors[p.id]>0):p.escaped&&room.routes.some(r=>r.id===p.plan&&r.contributors[p.id]>0);
 const target=k=>p.objectives.find(o=>o.id===k)?.threshold??1,secrets=Math.max(0,p.knowledge.filter(k=>!k.claim&&!k.plan).length-1);
 const kept=p.events.some(e=>e.type==='fulfilled'||e.type==='work-kept'),owes=room.proposals.some(a=>a.status==='accepted'&&a.effort&&!a.fulfillment&&[a.from,a.to].includes(p.id));
 const flags={Freedom:!!reached,Security:final&&p.coin>=target('Security'),Connection:partners.size>=target('Connection'),Discovery:secrets>=target('Discovery'),Recognition:p.contacts.length>=1,Contribution:contributions>=target('Contribution'),personal:successes>=target('personal'),process1:kept,process2:p.events.some(e=>e.type==='development')};
 // How to do each one and how far along it is, so a goal never looks out of reach or unwatched.
 const of=(n,k)=>Math.min(n,target(k))+' of '+target(k)+' so far',mine=room.routes.filter(r=>r.contributors[p.id]>0).length;
 const how={Freedom:open?['Work at any station. It counts when that station is ready.',mine?'You have worked at '+mine+'. None is ready yet':'']:['Work on a way out, pick it, and leave on it. Counted at the end.',mine?'You have worked on '+mine:''],
  Security:['Counted at the end.','You have '+p.coin+' Coin now'],Connection:['Send a deal on the Deals tab, or accept one. Each new player counts.',of(partners.size,'Connection')],
  Discovery:['Investigate a place, talk to a local, or get one from another player.',of(secrets,'Discovery')],Recognition:['Ask a local for help and have it work.',''],
  Contribution:['Any work that moves a way out forward counts.',of(contributions,'Contribution')],personal:['Any action that works counts.',of(successes,'personal')],
  process1:['On the Deals tab, ask a player for jobs or accept a deal that asks you for jobs. It counts for both of you when the work is done.',owes?'A work deal is agreed. Waiting on the work':''],
  process2:['On the Act tab, say "I practice" and a talent or trait.','']};
 for(const o of p.objectives){const done=!!flags[o.id];if(done&&!o.done&&!final&&live(room))p.privateUpdates.push('Personal objective done: '+o.label+'.');o.done=done;o.how=how[o.id]?.[0]??'';o.progress=done?'':how[o.id]?.[1]??''}
}
// What one action comes to. A round resolves all of them together; in a continuous game each resolves when its time is up.
// Why a try did not come off, from what the game really weighed: the person, the weather, the character, then plain luck.
function whyNot(room,p,a,result,chance){
 if(!live(room)||successful(result)||result==='partial'&&a.gain)return '';
 if(result==='unavailable')return a.told.some(t=>!/ [+−]\d+$/.test(t)&&t!=='Nothing changed.')?'':'Why: what it depended on was gone before you finished.';
 const route=room.routes.find(r=>r.id===a.target),by=[...attrsOf(a,room)].sort((x,y)=>attributeValue(p,x)-attributeValue(p,y))[0],name=p.character?.name??'You',bits=[];
 const local=route&&(['contact','passage','acquire'].includes(a.via??a.intent)||a.stage==='win')?localAt(room,a,route):null;
 if(local&&!p.contacts.includes(local.id))bits.push('the '+local.role.toLowerCase()+' was not persuaded; what matters to them is '+local.interest.toLowerCase().replace(/[.]$/,''));
 if(route&&conditionOn(room,route)>0)bits.push('conditions there make everything harder right now');
 if(by&&attributeValue(p,by)<50)bits.push('it leaned on '+by+', which is not '+name+'’s strong side');
 const c=chance==null?null:Math.round(chance);
 if(c!=null)bits.push(c>=60?'it had a '+c+'% chance, so this was bad luck and is worth another try':'it only had a '+c+'% chance');
 return bits.length?'Why: '+bits.join('; ')+'.':'';
}
function resolveAction(room,p,a,outcome,publicEvents,round){const odds=live(room)?a.chance??chanceOf(room,p,a):null,told=p.privateUpdates.length,knew=p.knowledge.length;
   const route=room.routes.find(r=>r.id===a.target);
   // Coin transfers and action costs are server-owned; accepted conditional offers reserve funds until settled.
   if(a.spend>p.coin-heldCoin(room,p.id)){p.privateUpdates.push('You no longer had the '+a.spend+' Coin you offered, so it was not done.');if(live(room)){a.result='unavailable';a.detail='It did not happen'}a.told=p.privateUpdates.slice(told);return}
   let {result,amount}=outcome;if(live(room)&&a.stage&&successful(result))amount+=helpersOf(room,a).length;const finished=!!route&&['advance','protect'].includes(a.intent)&&route.progress>=route.required;
   if(finished){
     // Finished work is never wasted: it makes room for one more person, or the time comes back next round.
     if(a.intent==='advance'&&amount>0&&canAddPlace(route)){
       const opened=addPlaceWork(route,amount);route.contributors[p.id]=(route.contributors[p.id]??0)+amount;
       record(p,{type:'contribution',round,target:route.id,gain:amount});noteImpact(p,amount);develop(p,'Resourcefulness',1);
       p.privateUpdates.push('The '+route.name+' was already done, so your work went into making room for more people.');
       if(opened)publicEvents.push('There is room for '+opened+' more on the '+route.name+'.');
     }else if(!canAddPlace(route)||a.intent==='protect'){
       result='unavailable';if(live(room)||round<room.rounds){giveBack(room,p,a);p.privateUpdates.push('The '+route.name+' was already done. You get that energy back'+(live(room)?'.':' next round.'));}
       else p.privateUpdates.push('The '+route.name+' was already done.');
     }
     amount=0;
   }
   let acquired=null,opened=null;
   if(a.intent==='improvise'&&successful(result)){a.result=result;resolveImprovised(room,p,a,publicEvents,round)}
   if(a.intent==='trade')result=resolveTrade(room,p,a,publicEvents,round);
   if(a.intent==='invent'&&successful(result)){opened=openIdea(room,p,a.idea);if(opened&&live(room))withStages(opened);if(!opened){result='unavailable';giveBack(room,p,a)}else room.ledger.push({type:'route-opened',id:a.id,round,route:opened.id,by:p.id})}
   if(a.intent==='activate'&&!findKnownOpportunity(room,p,a.target)){result='unavailable';amount=0;}
   if(a.intent==='activate'&&successful(result)){
     opened=openOpportunity(room,p,a.target,a.id);if(opened&&live(room))withStages(opened);
     if(!opened){result='unavailable';amount=0;}
   }
   if(a.intent==='acquire'&&successful(result)){
     const resource=a.acquireResource??'supplies';
     const from=a.npc??route?.npc;
     if(collectResource(room,from,resource)){p.inventory[resource]=(p.inventory[resource]??0)+1;acquired=resource;room.ledger.push({type:'resource-acquired',id:a.id,round,by:p.id,resource,quantity:1,npc:from});}
     else{result='unavailable';amount=0;p.privateUpdates.push('That resource is no longer available locally.');}
   }
   if(a.spend&&!finished&&a.intent!=='trade'){const npc=localAt(room,a,route),role=npc?.role.toLowerCase();
     // Paid when the job works, and when it partly works and moved something. With nobody in particular to pay, it still costs what they said.
     const earned=successful(result)||result==='partial'&&amount>0&&['advance','protect'].includes(a.intent);
     if(earned&&(!npc||npc.coinPreference>0)){p.coin-=a.spend;if(npc){npc.coin=(npc.coin||0)+a.spend;notePayment(p,a.spend,npc.id)}p.privateUpdates.push('You paid '+a.spend+' Coin'+(npc?' to the '+role:'')+'.')}
     else if(!npc)p.privateUpdates.push('You keep your '+a.spend+' Coin: it did not work.');
     else if(npc.coinPreference<=0){p.coinRefused=[...new Set([...(p.coinRefused??[]),npc.id])];p.privateUpdates.push('You keep your '+a.spend+' Coin: the '+role+' does not take Coin. Something else may matter more to them.')}
     else p.privateUpdates.push('You keep your '+a.spend+' Coin: the '+role+' is only paid when the job works.');}a.result=result;
   record(p,{type:'action',round,id:a.id,target:a.target,npc:a.npc??(room.npcs.find(n=>namesLocal(n,a.text))?.id||(a.spend||a.stage==='win'||['contact','passage'].includes(a.via)?localAt(room,a,route)?.id:undefined)),intent:a.intent,result,ap:a.ap,units:a.scope??1,said:safeText(a.text,160),led:a.ruling?.means??undefined,gain:amount||undefined}); /* said/led/gain: the ending tells what a person tried in their own words and what came of it */
   // Doing a kind of work well makes it a little cheaper next time. Slower the better you already are.
   if(energetic(room)&&a.style&&successful(result))practiceStyle(p,a.style);
   let detail=OUTCOME[result]??result;
   if(a.intent==='develop'){develop(p,a.attribute,(live(room)?2:3)*(p.character?.skill?.develop??1));record(p,{type:'development',round,attribute:a.attribute});detail='You worked on '+a.attribute}
   else if(opened){
      publicEvents.push(opened.name+' is now a possible safety route. All of the work is still ahead.');
      p.privateUpdates.push((opened.invented?'Your idea holds up: ':'Your effort opened ')+opened.name+'. It still needs work, from you or anyone.');
      develop(p,'Resourcefulness',2);
   }
   else if(amount>0&&route){
      if(['advance','protect'].includes(a.intent)){
        const remaining=Math.max(0,route.required-route.progress);
        if(a.goods==='odds'){const n=Math.min(a.resourceUse.quantity,p.inventory[a.resourceUse.resource]??0);if(n){p.inventory[a.resourceUse.resource]-=n;room.ledger.push({type:'resource-use',id:a.id,round,by:p.id,resource:a.resourceUse.resource,quantity:n,route:route.id});p.privateUpdates.push('Put '+n+' '+a.resourceUse.resource+' into '+route.name+'.')}}
        const extra=a.resourceUse&&a.goods!=='odds'?Math.min(a.resourceUse.quantity,p.inventory[a.resourceUse.resource]??0,Math.max(0,remaining-amount)):0;
        if(extra){p.inventory[a.resourceUse.resource]-=extra;room.ledger.push({type:'resource-use',id:a.id,round,by:p.id,resource:a.resourceUse.resource,quantity:extra,route:route.id});p.privateUpdates.push('Used '+extra+' '+a.resourceUse.resource+' to help '+route.name+'.');
         if(passOf(route).growsWith===a.resourceUse.resource&&canAddPlace(route)){route.baseCapacity??=route.capacity;route.placesAdded=(route.placesAdded??0)+1;route.capacity++;p.privateUpdates.push('Your supplies made one more bed at the '+route.name+'.')}}
        const gain=Math.min(amount+extra,remaining);const over=a.intent==='advance'?Math.max(0,amount-remaining):0;if(over&&canAddPlace(route)&&addPlaceWork(route,over))publicEvents.push('There is room for one more on the '+route.name+'.');if(a.stage&&route.stages)addKind(route,a.stage,gain);else route.progress+=gain;if(gain&&successful(result))practiceAbility(room,p,route,1);if(gain){a.gain=gain;a.on=route.name;route.contributors[p.id]=(route.contributors[p.id]??0)+gain;record(p,{type:'contribution',round,target:route.id,gain});noteImpact(p,gain);}}
      if((a.via??a.intent)==='discover'){discovery(room,p,route);if(successful(result)||result==='partial'&&p.character?.skill?.findOnPartial){const lead=discoverOpportunity(room,p,route);if(lead)p.privateUpdates.push('Discovered a new private opportunity: '+lead.title+'.');}}
      if(a.contactProposal?.role&&a.contactProposal.interest&&successful(result)&&a.contactProposal){
        const next=addPerson(room,{...a.contactProposal,route:route.id},p);
        if(next)p.knowledge.push({id:next.id,title:'Local contact: '+next.role,text:next.interest+' This person is connected to '+route.name+'.',source:'Personal interaction',route:route.id});
      }
      if(['contact','passage'].includes(a.via??a.intent)||a.stage==='win'){const npc=localAt(room,a,route);if(npc){if(!p.contacts.includes(npc.id))p.contacts.push(npc.id);npc.visible=true}discovery(room,p,route);}
      if(acquired)p.privateUpdates.push('Acquired 1 '+acquired+' from finite local stock.');
      // What grows is what the work leaned on: in continuous play that is the talent and the temperament of this kind of work.
      const leaned=live(room)?attrsOf(a,room):[],trait=live(room)&&a.stage&&STAGES[a.stage]?leaned[0]:(ATTR[a.intent]??ATTR.advance)[0];develop(p,trait,successful(result)?2:1);
      // Temperament is shaped by what a character keeps doing, more slowly than skill.
      const temper=live(room)&&a.stage&&STAGES[a.stage]?leaned[1]:TEMPER[a.intent];if(live(room)&&temper&&successful(result))develop(p,temper,.5);
      // The way they chose to do it grows too: a job done by charm builds Communication, whatever kind of job it was.
      if(live(room))for(const k of a.takes??[])if(k!==trait&&k!==temper)develop(p,k,successful(result)?1:.5);
   }
   if(result==='complication'){p.privateUpdates.push('A setback cost time; you remain in the game.');develop(p,'Composure',1)}
   // Continuous play: a try that fails still teaches a little about the work, and a real setback dents confidence a little.
   if(live(room)&&['failure','complication'].includes(result)&&a.intent!=='develop'){develop(p,attrsOf(a)[0],.5*(p.character?.skill?.learnFromFailure??1)); /* on purpose not the talent this work leans on: failing must never make the same job surer */if(result==='complication')regress(p,'Confidence',.5)}
   a.detail=detail;a.told=[...p.knowledge.slice(knew).map(k=>'You learned: '+k.text),...p.privateUpdates.slice(told)];
   // Every action says what came of it, even when that is nothing.
   if(!a.gain&&a.intent!=='develop'&&!a.told.some(t=>!/ \+\d+$/.test(t)))a.told.unshift(successful(result)?['contact','passage'].includes(a.via??a.intent)&&route?'The '+(localAt(room,a,route)?.role.toLowerCase()??'crew')+' knows you now.':'It went fine, but turned up nothing new.':['contact','passage'].includes(a.via??a.intent)&&localAt(room,a,route)&&result!=='unavailable'?'You talked to the '+localAt(room,a,route).role.toLowerCase()+', but they have not come round to you yet.':'Nothing changed.');
   const reason=whyNot(room,p,a,result,odds);if(reason)a.told.push(reason);
   p.privateUpdates.push(detail+': '+a.text);

}
function chapterLines(room,round){
 // One sentence per way out, not one line per action. This is also the story when the AI narrator is off.
 return room.routes.map(route=>{
   const did=room.players.filter(p=>p.events.some(e=>e.type==='contribution'&&e.round===round&&e.target===route.id)),hidden=did.filter(p=>!named(room,p)).length,who=[...did.filter(p=>named(room,p)).map(p=>p.character?.name??p.name),...(hidden?[did.length===hidden?(hidden>1?'People':'Someone'):hidden>1?'others':'someone else']:[])];
   if(!who.length)return null;
   const share=route.progress/route.required,names=who.length>1?who.slice(0,-1).join(', ')+' and '+who.at(-1):who[0];
   return names+(who.length>1||/^People$/.test(names)?' put':' puts')+' work into the '+route.name+'. '+(share>=1?'It is ready.':share>=.75?'It is nearly ready.':share>=.45?'It is about half ready.':share>=.2?'There is a long way to go.':'It has barely started.');
 }).filter(Boolean);
}
function settleDeals(room,round,early=false){
 // Fulfillment uses recorded intent, actual AP and resolution, not self-report.
 // Continuous play: work counts from the moment the deal was agreed, and a kept deal is settled as soon as the work lands (early). Only a deal that is due can be broken.
 const brokenNow=new Set(),on=live(room);
 for(const a of room.proposals.filter(x=>x.status==='accepted'&&x.effort&&!x.fulfillment&&(on?x.round<=round:x.round===round)).sort((a,b)=>a.acceptedAt-b.acceptedAt)){
   const recipient=lookup(room,a.to),sender=lookup(room,a.from);
   const actions=recipient.events.filter(e=>e.type==='action'&&(on?e.round>=(a.acceptedRound??a.round)&&e.round<=round:e.round===round)&&e.target===a.undertaking&&['advance','protect','contact','passage'].includes(e.intent));
   const free=actions.map(e=>({e,ap:unitsOf(room,e)-(e.used||0)})).filter(x=>x.ap>0);
   const attempted=free.reduce((s,x)=>s+x.ap,0)>=a.effort;
   const succeeded=free.filter(x=>successful(x.e.result)).reduce((s,x)=>s+x.ap,0)>=a.effort;
   if(early&&!(succeeded||attempted&&(a.kind!=='conditional'||a.payOn==='tried')))continue;
   if(attempted){let left=a.effort;for(const x of free.sort((a,b)=>Number(successful(b.e.result))-Number(successful(a.e.result)))){const take=Math.min(left,x.ap);x.e.used=(x.e.used||0)+take;left-=take;if(!left)break;}}
   a.fulfillment=attempted?(succeeded?'fulfilled':'attempted'):'broken';
   if(a.kind==='conditional'){const due=a.payOn==='tried'?attempted:succeeded;a.paid=due;if(due){sender.coin-=a.coin;recipient.coin+=a.coin;if(a.publicReputation)notePayment(sender,a.coin)}a.settled=true}
   if(attempted){record(recipient,{type:'fulfilled',round,deal:a.id});record(sender,{type:'work-kept',round,deal:a.id});develop(recipient,'Trust',1);noteKept(room,recipient.id,sender.id)}else{record(recipient,{type:'broken',round,deal:a.id});noteBroken(room,recipient.id,sender.id);brokenNow.add([recipient.id,sender.id].sort().join())}
   if(a.publicReputation)noteReliability(recipient,attempted);
   recipient.privateUpdates.push('Agreement '+a.fulfillment+'.');sender.privateUpdates.push('Agreement '+a.fulfillment+(a.kind==='conditional'&&!a.paid?' — payment released.':'')+'.');
 }
 if(early)return;
 for(let i=0;i<room.players.length;i++)for(let j=i+1;j<room.players.length;j++){
   const a=room.players[i],b=room.players[j],on=x=>x.events.filter(e=>e.round===round&&e.type==='action'&&e.intent==='advance').map(e=>e.target);
   if(!brokenNow.has([a.id,b.id].sort().join())&&on(a).some(t=>on(b).includes(t)))noteSideBySide(room,a.id,b.id);
 }
 // Continuous play: an offer stays open until the storm is over. Nothing lapses in the middle of a conversation.
 if(!live(room))for(const a of room.proposals)if(a.status==='pending')a.status='expired';
}
// What each person did, for everyone to see once it is over: the work, the promises, what they passed on, how they left.
export function deedsOf(room,p){
 const acts=p.events.filter(e=>e.type==='action'),work={};
 for(const e of p.events)if(e.type==='contribution'){const n=room.routes.find(r=>r.id===e.target)?.name??(e.target==='table'?'everyone':null);if(n)work[n]=(work[n]??0)+e.gain}
 const kept=p.events.filter(e=>e.type==='fulfilled').length,broke=p.events.filter(e=>e.type==='broken').length;
 const deals=room.ledger.filter(e=>e.type==='agreement'&&[e.from,e.to].includes(p.id)).length;
 const shared=room.players.reduce((n,o)=>n+(o.id===p.id?0:o.knowledge.filter(k=>k.from===(p.character?.name??p.name)).length),0),told=(room.public??[]).filter(k=>k.by===(p.character?.name??p.name)&&!k.claim).length;
 const grew=p.began?grewSince(p).sort((a,b)=>(b.to-b.from)-(a.to-a.from))[0]:null;
 return {tried:acts.length,worked:acts.filter(e=>successful(e.result)).length,work,practiced:p.events.filter(e=>e.type==='development').length,deals,kept,broke,shared,told,opened:room.ledger.filter(e=>e.type==='route-opened'&&e.by===p.id).map(e=>room.routes.find(r=>r.id===e.route)?.name).filter(Boolean),goals:p.objectives.filter(o=>o.done).length,goalsOf:p.objectives.length,grew:grew?grew.trait:null,way:room.routes.find(r=>r.id===p.plan)?.name??null,
  moves:acts.filter(e=>e.said).map(e=>({e,w:(successful(e.result)?2:0)+(['improvise','invent'].includes(e.intent)?2:0)+(e.gain??0)})).sort((x,y)=>y.w-x.w).slice(0,4).map(({e})=>({said:e.said,on:room.routes.find(r=>r.id===e.target)?.name,worked:successful(e.result),led:e.led,moved:e.gain})),
  sold:p.events.filter(e=>e.type==='offer'&&e.taken).map(e=>room.routes.find(r=>r.id===e.route)?.name).filter(Boolean),
  fate:p.escaped===undefined?null:settingOf(room).fate?.(room,p)??null}; /* fate: how it ended for this person and why, in the world's own words */
}
// After the game: how one character came out of it. What went well and what was missing are read from what they really did.
export function reviewOf(room,p){
 if(!p?.character)return null;const d=deedsOf(room,p),well=[],lacked=[],by={},the=n=>'the '+n.role.toLowerCase();
 for(const a of p.lastActions??[])if(a.uses&&!['develop','trade'].includes(a.intent)&&!['unavailable','skipped'].includes(a.result)){const t=by[a.uses]??={n:0,ok:0};t.n++;if(successful(a.result)||a.gain)t.ok++}
 const tried=Object.entries(by),best=tried.filter(([,t])=>t.ok>=2&&t.ok/t.n>=.6).sort((a,b)=>b[1].ok-a[1].ok)[0],worst=tried.filter(([,t])=>t.n>1&&t.ok/t.n<.5).sort((a,b)=>(b[1].n-b[1].ok)-(a[1].n-a[1].ok))[0];
 const work=room.routes.map(r=>({name:r.name,mine:r.contributors?.[p.id]??0,top:Math.max(0,...Object.values(r.contributors??{}))})).filter(x=>x.mine).sort((a,b)=>b.mine-a.mine),lead=work.filter(x=>x.mine===x.top),steps=n=>n+(n===1?' step':' steps');
 if(lead.length)well.push('Did the most on '+listOf(lead.map(x=>'the '+x.name+' ('+steps(x.mine)+')'))+'.');else if(work.length)well.push('Moved the '+work[0].name+' on by '+steps(work[0].mine)+'.');else lacked.push('No work of theirs moved the goal.');
 if(best)well.push('Good at jobs that lean on '+best[0]+': '+best[1].ok+' of '+best[1].n+' worked.');
 if(worst)lacked.push('Struggled with jobs that lean on '+worst[0]+': '+(worst[1].ok||'none')+' of '+worst[1].n+' worked.');
 const here=room.npcs.filter(n=>!n.dynamic),won=here.filter(n=>p.contacts.includes(n.id)),met=here.filter(n=>!p.contacts.includes(n.id)&&metLocal(room,p,n));
 if(won.length)well.push('Won over '+listOf(won.map(the))+'.');if(met.length)lacked.push('Talked to '+listOf(met.map(the))+' without winning them over.');if(!won.length&&!met.length)lacked.push('Never went to any of the locals.');
 if(d.kept)well.push('Kept '+(d.kept===1?'a promise':d.kept+' promises')+'.');if(d.broke)lacked.push('Broke '+(d.broke===1?'a promise':d.broke+' promises')+'.');
 if(d.told||d.shared)well.push('Shared what they found out.');
 const missed=p.objectives.filter(o=>!o.done);if(d.goals)well.push('Reached '+d.goals+' of '+d.goalsOf+' personal goals.');if(missed.length)lacked.push('Did not reach: '+missed.slice(0,2).map(o=>o.label.replace(/[.]$/,'')).join('; ')+(missed.length>2?'; and '+(missed.length-2)+' more':'')+'.');
 const fell=p.began?keys.flatMap(k=>Object.entries(p.character[k]).filter(([t,v])=>v<(p.began[k][t]??v)).map(([t,v])=>({trait:t,from:p.began[k][t],to:v}))):[];
 return {level:[p.began?.level??p.level,p.level],coin:[p.startingCoin,p.coin],grew:p.began?grewSince(p).sort((a,b)=>(b.to-b.from)-(a.to-a.from)):[],fell,tried:d.tried,worked:d.worked,well:well.slice(0,4),lacked:lacked.slice(0,4),summary:summaryOf(p.character)};
}
// Read from the world, not the saved game, so a game already going gets the pictures too.
const faceOf=(room,n)=>localArt(contentOf(room).npcs.find(x=>x.id===n.id&&x.name===n.name)?.art)??undefined;
// What has passed between one player and one local so far. Only that player is told; the table reads everyone's at the end.
function withLocal(room,p,n){
 const gave={};for(const e of room.ledger)if(e.type==='resource-acquired'&&e.npc===n.id&&e.by===p.id)gave[e.resource]=(gave[e.resource]??0)+e.quantity;
 return {met:metLocal(room,p,n)||undefined,cameRound:p.contacts.includes(n.id)||undefined,gave:Object.keys(gave).length?gave:undefined,deals:room.ledger.filter(e=>e.type==='trade'&&e.npc===n.id&&e.by===p.id).length||undefined,refusedCoin:(p.coinRefused??[]).includes(n.id)||undefined};
}
export function localsOf(room){
 const name=p=>p.character?.name??p.name,met=n=>n.visible||room.players.some(p=>metLocal(room,p,n));
 return room.npcs.filter(n=>!n.dynamic||met(n)).map(n=>{
  const won=room.players.filter(p=>p.contacts.includes(n.id)).map(name),gave={};
  for(const e of room.ledger)if(e.type==='resource-acquired'&&e.npc===n.id)gave[e.resource]=(gave[e.resource]??0)+e.quantity;
  const traded=room.ledger.filter(e=>e.type==='trade'&&e.npc===n.id).map(e=>name(lookup(room,e.by)));
  const turnedDownCoin=room.players.filter(p=>(p.coinRefused??[]).includes(n.id)).map(name);
  const talked=room.players.filter(p=>metLocal(room,p,n)).map(name);
  return {who:n.role,cares:n.interest,wonOverBy:won,talkedTo:talked,gave,tradedWith:traded,gaveInTrade:traded.length?givesText(room,n):null,tookCoin:Math.max(0,(n.coin||0)-(n.purse??n.coin??0)),turnedDownCoin,approached:talked.length>0||won.length>0||traded.length>0||Object.keys(gave).length>0||turnedDownCoin.length>0};
 });
}
const localLine=l=>{const role='The '+l.who.toLowerCase(),bits=[];
 if(l.wonOverBy.length)bits.push('came round to '+listOf(l.wonOverBy));else if(l.talkedTo?.length)bits.push('talked with '+listOf(l.talkedTo)+' but never came round');
 const goods=Object.entries(l.gave).map(([k,v])=>v+' '+k);if(goods.length)bits.push('parted with '+listOf(goods));
 if(l.tradedWith.length)bits.push('made a deal with '+listOf(l.tradedWith)+(l.gaveInTrade?' for '+l.gaveInTrade:''));
 if(l.turnedDownCoin.length)bits.push('would not be bought by '+listOf(l.turnedDownCoin));
 if(l.tookCoin)bits.push('took '+l.tookCoin+' Coin');
 return role+' '+listOf(bits)+'.'};
// What is stopping one part of the goal right now, in plain words. Only what the whole table may know: the step it is on,
// the person whose agreement it needs, and what makes it harder for the moment. Never who tried, or who should.
// ---- Who knows what you did ----
// The shared rule: what a character does is that player's own to tell. The table hears what happened to a station,
// not who did it, unless the player has chosen to put their name on their work. A world can declare itself open
// (settings.open): there everyone works for one result, so names are always said and any job can be joined.
// When the game is over the full story is told, names and all.
export const openWorld=room=>!!settingOf(room).open;
const named=(room,p)=>!live(room)||openWorld(room)||!!p.tells;
export const whoDid=(room,p)=>named(room,p)?(p.character?.name??p.name):'Someone';
export function setTells(room,p,on){assertTalk(room);p.tells=!!on;room.rev=(room.rev??0)+1;return p.tells}
// A job can be joined by the people its owner asked. In an open world that is everyone.
export function askHelp(room,p,input){
 assertConnect(room);const a=p.actions.find(x=>x.stage&&x.target)??fail('Start a job at a station first, then ask for help with it.');
 const ids=input?.all?room.players.filter(x=>x.id!==p.id).map(x=>x.id):[room.players.find(x=>x.id===input?.to&&x.id!==p.id)?.id??fail('Pick someone at the table.')];
 a.asked=[...new Set([...(a.asked??[]),...ids])];room.rev=(room.rev??0)+1;const r=room.routes.find(x=>x.id===a.target);
 for(const id of ids)tell(lookup(room,id),'gm',(p.character?.name??p.name)+' is asking for your help at the '+(r?.name??'station')+'. Join from the Act tab.',{kind:'offer'});return a.asked;
}
const joinable=(room,p)=>live(room)?room.players.filter(x=>x.id!==p.id).flatMap(x=>{const a=x.actions[0];return a?.stage&&a.target&&(openWorld(room)||a.asked?.includes(p.id))?[{id:x.id,name:x.character?.name??x.name,on:room.routes.find(r=>r.id===a.target)?.name,kind:STAGES[a.stage].name,endsAt:a.endsAt,helpers:helpersOf(room,a).length}]:[]}):undefined;
// ---- Abilities ----
// A talent is the character's own and goes everywhere. An ability belongs to one world: it is practice at one of that
// world's stations (sorting letters, flying the sleigh), kept by the character for the next game in that world.
// The rule is shared; each world names its own abilities. Every job that works at a station is one point of practice
// there, ten points is the most, and each point is 1.5 on the odds at that station: 15 at the very most.
export const ABILITY_MAX=10,ABILITY_ODDS=1.5;
const abilityAt=(room,p,route)=>route&&!route.dynamic?Math.min(ABILITY_MAX,p.character?.abilities?.[settingOf(room).id]?.[route.source??route.id]??0):0;
const abilityName=(room,route)=>settingOf(room).abilities?.[route.source??route.id]??route.name;
const abilityLift=(room,p,route)=>live(room)?ABILITY_ODDS*Math.floor(abilityAt(room,p,route)):0;
function practiceAbility(room,p,route,amount){
 if(!live(room)||!route||route.dynamic||!p.character)return;const w=settingOf(room).id,k=route.source??route.id,all=p.character.abilities??={},mine=all[w]??={},before=mine[k]??0;if(before>=ABILITY_MAX)return;
 mine[k]=Math.min(ABILITY_MAX,before+amount);if(Math.floor(mine[k])>Math.floor(before))p.privateUpdates.push('Ability: '+abilityName(room,route)+' '+Math.floor(mine[k])+' of '+ABILITY_MAX);
}
// Where a character starts at a place: a reading of the talents and traits that place's work leans on, weighed by how much of each
// kind of work the place needs. It is the same strength the chance already counts, so it adds nothing to the chance by itself:
// a level 5 new to a world starts above a level 1, and what is learned here is added on top.
export const ABILITY_START=5;
export function abilityStart(room,p,route){
 let sum=0,w=0;
 for(const st of route?.stages??Object.keys(STAGES).map(key=>({key,need:1}))){const t=STAGES[st.key].traits,weight=(st.need??1)**2;sum+=weight*(attributeValue(p,t[0])+attributeValue(p,t[1]))/2;w+=weight}
 return w?Math.round(Math.max(0,Math.min(1,(sum/w-30)/65))*ABILITY_START*10)/10:0; /* 30 or under starts at nothing, 95 starts at the top */
}
export const abilitiesOf=(room,p)=>live(room)&&p.character?room.routes.filter(r=>!r.dynamic).map(r=>{const level=Math.floor(abilityAt(room,p,r)),start=abilityStart(room,p,r);return {route:r.id,name:abilityName(room,r),level,max:ABILITY_MAX,start,total:Math.round((start+level)*10)/10,of:ABILITY_START+ABILITY_MAX,odds:abilityLift(room,p,r)}}):undefined;
// ---- Team up ----
// A player whose character is free can join a job another character has under way at a station. The helper is busy
// until that job ends. The job is likelier to work, more so the better the helper suits it, and when it works it
// goes one step further for each helper. Two helpers at most.
export const ASSIST_MAX=22,ASSIST_HELPERS=2;
const helpersOf=(room,a)=>room.players.filter(x=>x.assisting?.action===a.id);
function assistLift(room,p,a){if(!live(room)||!a.id)return 0;const h=helpersOf(room,a);return h.length?Math.min(ASSIST_MAX,h.reduce((n,x)=>n+clamp(8+(scoreOf(room,x,a)-50)*.4,4,16),0)):0}
export function joinJob(room,p,input){
 assertConnect(room);if(!live(room))fail('Teaming up is for the live game.');
 if(input?.leave){if(!p.assisting)fail('You are not helping on a job.');p.assisting=null;room.rev=(room.rev??0)+1;return null}
 idle(room,p);const owner=room.players.find(x=>x.id===input?.player&&x.id!==p.id),a=owner?.actions.find(x=>x.stage&&x.target)??fail('They have no job at a station to join right now.');
 if(!openWorld(room)&&!a.asked?.includes(p.id))fail('They have not asked for your help on that job.');
 if(helpersOf(room,a).length>=ASSIST_HELPERS)fail('Two helpers is as many as fit on one job.');
 const r=room.routes.find(x=>x.id===a.target);p.assisting={action:a.id,owner:owner.id,ownerName:owner.character?.name??owner.name,on:r?.name??'',kind:STAGES[a.stage].name,endsAt:a.endsAt};p.ready=false;room.rev=(room.rev??0)+1;
 tell(p,'gm','You are helping '+p.assisting.ownerName+' at the '+p.assisting.on+' until that job is done.',{kind:'started'});tell(owner,'gm',(p.character?.name??p.name)+' joined your job. It is likelier to work now, and goes a step further if it does.',{kind:'started'});return p.assisting;
}
function releaseHelpers(room,p,a){
 for(const h of helpersOf(room,a)){h.assisting=null;const ok=successful(a.result),r=room.routes.find(x=>x.id===a.target),traits=STAGES[a.stage]?.traits??[];
  if(traits[0])develop(h,traits[0],ok?1.5:.5);if(traits[1]&&ok)develop(h,traits[1],.5);
  if(ok&&r)practiceAbility(room,h,r,.5);
  if(ok&&r){r.contributors[h.id]=(r.contributors[h.id]??0)+1;record(h,{type:'contribution',round:room.round,target:r.id,gain:1});noteImpact(h,1)}
  const line=ok?'You and '+(p.character?.name??p.name)+' got it done at the '+(r?.name??'station')+'.':'You helped '+(p.character?.name??p.name)+', but it did not come off this time.';
  h.lastActions=[{text:'Helped '+(p.character?.name??p.name)+' at the '+(r?.name??'station'),intent:'advance',result:a.result,target:a.target,place:r?.name,detail:ok?'It worked':'It did not work',gain:ok?1:undefined,on:r?.name,ap:0,told:[line],at:a.endsAt},...(h.lastActions??[])].slice(0,40);tell(h,'gm',line,{kind:'result',result:a.result})}
}
// ---- Troubles ----
// Small things that go wrong at a station while the game is on. They are the world's own (each world lists its own),
// and they are not one of the station's kinds of work. While one is open, work at that station is harder. Anyone can
// see to it, and how well that goes depends on the two strengths the trouble takes. Left alone, it passes and costs a step.
export const TROUBLE_DRAG=8,TROUBLE_THANKS=20,TROUBLE_CHAPTERS=2;
const troubleDrag=(room,route)=>route&&(room.troubles??[]).some(t=>t.open&&t.route===route.id)?-TROUBLE_DRAG:0;
function stirTrouble(room,at,round){
 room.troubles??=[];
 for(const t of room.troubles.filter(x=>x.open&&round>=x.until)){t.open=false;const r=room.routes.find(x=>x.id===t.route);if(r&&r.progress>0&&r.progress<r.required)r.progress--;say(room,at,t.lost,round,'bulletin')}
 if(round<2||round%2||round>=room.rounds||room.troubles.some(t=>t.open))return;
 const list=(settingOf(room).troubles??[]).filter(t=>!room.troubles.some(x=>x.key===t.route)&&room.routes.some(r=>r.id===t.route&&r.progress<r.required));if(!list.length)return;
 const t=list[(round+room.code.charCodeAt(0))%list.length];room.troubles.push({id:'trouble-'+(room.troubles.length+1),key:t.route,route:t.route,open:true,until:round+TROUBLE_CHAPTERS,text:t.text,takes:t.takes,style:t.style??'Altering',fixed:t.fixed,lost:t.lost});
 say(room,at,t.text,round+1,'bulletin');
}
export function fixTrouble(room,p,id){const t=(room.troubles??[]).find(x=>x.id===id&&x.open)??fail('That has already been seen to.');return previewAction(room,p,'See to it: '+t.text,{category:'Protect',intent:'improvise',style:t.style,ruling:{effect:'trouble',trouble:t.id,skills:t.takes,odds:'even',effort:1,means:t.fixed}})}
// ---- Private offers ----
// Now and then one of the locals makes one player an offer nobody else can see: Coin for that player, and a cost to
// the whole table. Taking it is allowed. The table hears what happened to the station, never who agreed to it.
function makeOffers(room,at,round){
 for(const p of room.players)if(p.offer&&round>=p.offer.until)p.offer=null;
 if(round%2===0||round>=room.rounds)return;room.offersMade??=[];
 const list=(settingOf(room).offers??[]).filter(o=>!room.offersMade.includes(o.npc)&&room.routes.some(r=>r.id===o.route&&r.progress<r.required&&r.progress>=o.steps)&&room.npcs.some(n=>n.id===o.npc));if(!list.length)return;
 const who=room.players.filter(p=>!p.left&&!p.bot&&!p.offer&&p.character).sort((a,b)=>(a.offers??0)-(b.offers??0)||a.coin-b.coin)[0];if(!who)return;
 const o=list[(round+room.code.charCodeAt(1))%list.length],r=room.routes.find(x=>x.id===o.route),n=room.npcs.find(x=>x.id===o.npc);room.offersMade.push(o.npc);who.offers=(who.offers??0)+1;
 who.offer={id:'offer-'+room.offersMade.length,npc:o.npc,route:o.route,routeName:r.name,coin:o.coin,steps:o.steps,until:round+1,news:o.news,text:'The '+n.role.toLowerCase()+' '+o.ask+'. It pays you '+o.coin+' Coin. The '+r.name+' loses '+o.steps+(o.steps===1?' step.':' steps.')};
 tell(who,'gm','A private offer, for you alone. '+who.offer.text,{kind:'offer'});
}
export function answerOffer(room,p,take){
 if(!live(room)||room.phase!=='connect')fail('That offer is gone.');const o=p.offer??fail('That offer is gone.');p.offer=null;room.rev=(room.rev??0)+1;record(p,{type:'offer',round:room.round,taken:!!take,coin:o.coin,route:o.route});
 if(!take){tell(p,'gm','You turned it down.',{kind:'result'});return false}
 const r=room.routes.find(x=>x.id===o.route),n=room.npcs.find(x=>x.id===o.npc);if(r&&r.progress<r.required)r.progress=Math.max(0,r.progress-o.steps);if(n)n.coin=Math.max(0,(n.coin??0)-o.coin);p.coin+=o.coin;
 say(room,room.now??Date.now(),o.news+' The '+o.routeName+' lost '+o.steps+(o.steps===1?' step.':' steps.'),room.round,'bulletin');tell(p,'gm','You took it: '+o.coin+' Coin. Nobody was told it was you.',{kind:'result'});return true;
}
const HOLDS={size:['Nobody has found out what is wrong yet.','Only part of what is wrong is known.'],gather:['The materials are not there yet.','Some of the materials are still missing.'],design:['Nobody has worked out how to fix it yet.','The fix is only partly worked out.'],build:['The hands-on work has not started.','The hands-on work is not finished.'],board:['Someone still has to plan who leaves, when and how.','Someone still has to plan who leaves, when and how.']};
// Hints on: who a deal might go to, and why. Only said at a table that asked for hints, since it tells who holds the most.
function dealHints(room,p){
 const others=room.players.filter(x=>x.id!==p.id&&x.character),why=new Map(),add=(x,t)=>{if(x)why.set(x.id,[...(why.get(x.id)??[]),t])},top=f=>others.filter(x=>f(x)>0).sort((a,b)=>f(b)-f(a))[0];
 add(top(x=>x.coin-(x.heldCoin??0)),'has the most Coin');add(top(x=>x.inventory?.supplies??0),'has the most supplies');add(top(x=>x.inventory?.equipment??0),'has the most equipment');
 for(const r of room.routes){if(r.progress>=r.required)continue;const st=stageOf(r);if(!st)continue;const fit=x=>st.traits.reduce((s,t)=>s+attributeValue(x,t),0),best=top(fit);if(best&&fit(best)>fit(p))add(best,'best suited to '+st.name.toLowerCase()+' at the '+r.name)}
 return [...why].slice(0,3).map(([id,reasons])=>({id,why:reasons.slice(0,2).join(' · ')}));
}
export function stoppingOf(room,r){
 if(r.progress>=r.required)return [];
 const st=stageOf(r),local=room.npcs.find(n=>n.id===r.npc),weather=conditionDifficulty(room,r)>0?worldCondition(room)?.text:null;
 const line=x=>x.key==='win'&&local?'The '+local.role.toLowerCase()+' has not agreed to help yet. What matters to them: '+local.interest.toLowerCase()+'.':(HOLDS[x.key]??[howFar(r),howFar(r)])[x.done>0?1:0];
 const open=openKinds(r),lines=st?open.slice(0,3).map(line):[howFar(r)];if(open.length>3)lines.push('And '+(open.length-3)+' more '+(open.length-3===1?'thing':'things')+' after that.');
 const trouble=(room.troubles??[]).filter(t=>t.open&&t.route===r.id).map(t=>t.text);
 return [...trouble,...lines,weather?forNow(weather):null].filter(Boolean);
}
const listOf=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]??'';
// The whole story in plain words, from verified facts only. This is what the table reads when the AI narrator is off,
// and what the narrator is given to tell it better.
// What is read aloud at the end: how it went overall, then one short line on the part each person played.
// The whole story stays on the screen for the players to read.
export function spokenEnding(room){
 const full=epilogue(room).split('\n'),n=room.players.length,name=p=>p.character?.name??p.name;
 // One line each: the thing that person did that mattered most, then how it ended for them and why.
 const part=p=>{const d=deedsOf(room,p),w=Object.entries(d.work).filter(x=>x[0]!=='everyone').sort((a,b)=>b[1]-a[1]),top=w[0]&&room.routes.find(r=>r.name===w[0][0]);
  const lead=top&&n>1&&Object.entries(top.contributors??{}).sort((a,b)=>b[1]-a[1])[0]?.[0]===p.id;
  const good=d.opened.length?'opened the '+d.opened[0]:w.length?(lead?'did most of the work on the ':'worked on the ')+w[0][0]:d.kept?'kept every promise':d.told||d.shared?'shared what they knew':null;
  const bad=d.sold.length?'took a private job that set the '+d.sold[0]+' back':d.broke?'broke a promise':null;
  const did=good&&bad?good+', '+bad:good??bad??(d.practiced?'worked on their own skills':'stayed out of the work'),f=d.fate;
  if(!f)return did;const turn=bad?f.ok:!!good&&!f.ok; /* "but" where the ending goes against what they did */
  const said=w[0]&&did.endsWith('the '+w[0][0])&&f.text.endsWith('the '+w[0][0])?f.text.slice(0,-('the '+w[0][0]).length)+'it':f.text; /* never the same place twice in one line */
  return did+(turn?', but ':good&&bad?', and ':' and ')+said};
 return [...full.filter(l=>!/tried to push aboard/.test(l)).slice(0,2),...room.players.map(p=>name(p)+' '+part(p)+'.')].filter(Boolean).join('\n');
}
export function epilogue(room){
 const out=room.players.filter(p=>p.escaped),n=room.players.length,name=p=>p.character?.name??p.name;
 const ready=room.routes.filter(r=>r.progress>=r.required),close=room.routes.filter(r=>r.progress<r.required&&r.progress/r.required>=.6);
 const held=room.routes.filter(r=>r.held?.length).map(r=>listOf(r.held)+' tried to push aboard the '+r.name+' without a place. It was held until they were off, and left one short.');
 const lines=[...held,out.length===n?'Everyone made it. All '+n+' reached safety before the storm.':out.length?out.length+' of '+n+' people reached safety. '+listOf(room.players.filter(p=>!p.escaped).map(name))+' did not.':'Nobody reached safety. The storm came before any way out was ready.',
  ready.length?listOf(ready.map(r=>'the '+r.name)).replace(/^t/,'T')+' '+(ready.length>1?'were':'was')+' ready in time.'+(close.length?' The '+close[0].name+' was close.':''):close.length?'The '+close[0].name+' came closest, but was not finished.':''];
 for(const p of room.players){const d=deedsOf(room,p),w=Object.entries(d.work).sort((a,b)=>b[1]-a[1]),bits=[];
  if(w.length)bits.push('put the most into the '+w[0][0]+(w.length>1?', and worked on '+listOf(w.slice(1).map(x=>'the '+x[0])):''));else bits.push(d.practiced?'spent the time on their own skills':'did little on the ways out');
  if(d.opened.length)bits.push('opened the '+listOf(d.opened));
  if(d.kept&&!d.broke)bits.push('kept every promise');else if(d.broke)bits.push(d.kept?'kept some promises and broke others':'broke a promise');
  if(d.told)bits.push('told the table what they found');else if(d.shared)bits.push('passed on what they knew');
  lines.push(name(p)+' '+listOf(bits)+', and '+(p.escaped?'left by the '+d.way:d.way?'was left waiting for the '+d.way:'never chose a way out')+'.')}
 const carry=room.players.map(p=>[name(p),Object.values(deedsOf(room,p).work).reduce((a,b)=>a+b,0)]).sort((a,b)=>b[1]-a[1]);
 if(carry[0]?.[1]>0&&n>2)lines.push(carry[0][0]+' did the most work for the table'+(carry.at(-1)[1]===0?', and '+carry.at(-1)[0]+' the least.':'.'));
 const locals=room.locals??localsOf(room),asked=locals.filter(l=>l.approached),idle=locals.filter(l=>!l.approached);
 for(const l of asked)lines.push(localLine(l));
 if(idle.length)lines.push('Nobody went to the '+listOf(idle.map(l=>l.who.toLowerCase()))+'.');
 return lines.filter(Boolean).join('\n');
}
// How helpful a person was to the table, in points on top of everything else. The game works a figure out from the record:
// shared work, deals kept, things told to others, less for deals broken. When the AI is on it judges the same people on
// the same record afterwards, and its figure replaces this one. Either way the award stays between 0 and HELP_CAP.
// XP to leave each level (Miles 2026-12-26): quick at first, then 200 for every level after the seventh.
export const XP_STEPS=[25,30,40,50,75,100,150],XP_MAX=200;
export const xpToLevel=level=>XP_STEPS[Math.max(1,level)-1]??XP_MAX;
export const HELP_CAP=20;
const helpOf=d=>Math.max(0,Math.min(HELP_CAP,Math.round(Math.min(10,Object.values(d.work).reduce((a,b)=>a+b,0))+d.kept*2+d.shared*1.5+d.told*1.5-d.broke*3)));
export function applyHelp(room,awards){
 if(room.phase!=='finished'||!room.results||!Array.isArray(awards))return false;let any=false;
 for(const r of room.results){const a=awards.find(a=>a&&a.id===r.playerId),n=Number(a?.points);if(!a||!Number.isFinite(n))continue;
  const points=Math.max(0,Math.min(HELP_CAP,Math.round(n))),was=r.help?.points??0;
  r.score=Number((r.score-was+points).toFixed(2));r.help={points,by:'ai',why:safeText(a.why,140)};if(r.how)r.how.help=r.help;any=true}
 if(any)room.results.sort((a,b)=>b.score-a.score);return any;
}
// The storm arrives: who gets out, and what it was worth. Seats are drawn by the engine, never chosen by anyone.
function finale(room,roll){
   const escaped=new Set();
   // Who made it is the world's own rule, not the game's.
   for(const id of outcomeOf(room)(room,roll,{holdsSeat,record}))escaped.add(id);
   room.players.forEach(p=>{p.escaped=escaped.has(p.id);updateObjectives(room,p,true)});
   const ratio=room.score?.rate??escaped.size/room.players.length;/* a world that scores the night says how well it went */
   // Continuous play: a character always keeps what it earned, and the table getting people out adds up to half again.
   // (The older round rules multiply by the share safe squared, which wipes out a personal game when the table fails.)
   const teamMultiplier=live(room)?Number((1+ratio*.5).toFixed(2)):ratio**2;
   room.results=room.players.map(p=>{
      const bonds=standing(room,p);
      const base=Math.max(0,p.objectives.filter(o=>o.done).reduce((s,o)=>s+o.points,0)+(p.escaped?5:0)+bonds.points);
      const useful=room.routes.filter(r=>r.progress>=r.required&&(settingOf(room).noPassage||room.players.some(x=>x.escaped&&x.plan===r.id))).reduce((s,r)=>s+(r.contributors[p.id]??0),0);
      const impact=1+Math.min(.3,useful*.05);const help={points:live(room)?helpOf(deedsOf(room,p)):0,by:'record'};const score=Number((base*impact+help.points).toFixed(2));
      const challenge=room.balanced?1+Math.min(.25,(p.level-1)*.01):1;const xp=Math.round((5+score*teamMultiplier*challenge)*(live(room)?settingOf(room).xpPace??1:1)); /* xpPace: a world's own figure, so a character levels at about the same pace wherever it plays */
      p.xp+=xp;while(p.xp>=xpToLevel(p.level)){p.xp-=xpToLevel(p.level);p.level++}
      p.wealth=live(room)?savedAfter(p):p.wealth+(p.escaped?p.coin-p.startingCoin:-p.startingCoin);
      if(useful>=2)develop(p,'Contribution',2);if(p.escaped)develop(p,'Confidence',2);
      return {playerId:p.id,name:p.name,profile:p.character.name,escaped:p.escaped,score,base,impact,help,xp,teamMultiplier,partners:bonds.partners,did:deedsOf(room,p),how:live(room)?{goals:p.objectives.map(o=>({label:o.label,points:o.points,done:!!o.done})),out:p.escaped?5:0,trust:bonds.points,helping:Math.round((impact-1)*100),help,xp:{base:5,kept:Math.round(teamMultiplier*100),safe:escaped.size,of:room.players.length}}:undefined};
   }).sort((a,b)=>b.score-a.score);
   if(live(room))for(const p of room.players)fade(p);
   room.locals=live(room)?localsOf(room):undefined;
   room.phase='finished';room.deadline=0;room.story.push(live(room)?epilogue(room):escaped.size+' of '+room.players.length+' people reached safety. The experience is complete.');
}
export function resolveRound(room,{now=Date.now(),roll=()=>randomInt(0,10000)/100}={}){
 if(room.phase!=='connect')fail('No round to resolve.');
 room.phase='resolve';const publicEvents=[];const round=room.round,before=new Map(room.routes.map(r=>[r.id,r.progress]));
 const assessed=new Map(room.players.flatMap(p=>p.actions.map(a=>[a.id,assess(room,p,a,roll)])));
 const order=[...room.players];for(let i=order.length-1;i>0;i--){const j=Math.min(i,Math.floor(roll()/100*(i+1)));[order[i],order[j]]=[order[j],order[i]];}
 for(const p of order){p.privateUpdates=[];for(const a of p.actions)resolveAction(room,p,a,assessed.get(a.id),publicEvents,round)}
 const lines=chapterLines(room,round);
 publicEvents.unshift(...lines);
 for(const n of room.owedNews??[])lookup(room,n.to).privateUpdates.push(n.text);room.owedNews=[];
 settleDeals(room,round);
 for(const p of room.players){updateObjectives(room,p);p.lastActions=p.actions.map(a=>({text:a.text,intent:a.intent,result:a.result??'skipped',means:a.ruling?.means,fit:a.fit,uses:a.uses,odds:a.odds,target:a.target,place:room.routes.find(r=>r.id===a.target)?.name,detail:a.detail??'It did not happen',gain:a.gain,on:a.on,ap:a.ap,told:a.told??[]}));p.lastNote=p.note??null;p.note=null;p.noteShared=false;p.actions=[];p.pending=null;p.ready=!!p.left;}
 if(round>=room.rounds){finale(room,roll);
 }else{adaptNextCondition(room,round);room.round++;room.phase='connect';room.deadline=now+room.roundMs+(room.fast?0:30000);/* time to read the results */room.story.push((publicEvents.length?publicEvents.join(' '):'Nothing on the island is closer to ready than it was.')+' '+(worldCondition(room)?.text??'The next safety window is approaching.'));room.players.forEach(p=>{const base=energyFor(room);p.ap=base+Math.min(base,p.refund??0);p.refund=0});}
 refresh(room,round);
 room.updates.push({round,publicEvents,condition:room.world?.conditions?.[round-1]?.text??null});
 // What the round changed, for everyone: shown on each phone before the next one is played.
 room.last={round,events:publicEvents.slice(0,8),routes:room.routes.map(r=>({id:r.id,name:r.name,from:before.get(r.id)??0,to:r.progress,required:r.required,fresh:!before.has(r.id)||undefined}))};
 return room;
}
// ---- Continuous play (rules 3) ----
// Nothing here waits for the table. tick() moves the island forward to `now`: energy refills, each action resolves when
// its own time is up, a chapter closes when its time is up (deals are settled, conditions move, the record is written),
// and when the storm arrives there is a protected time to choose a way out before everyone is resolved together.
// It is safe to call as often as you like, and with the same `now` twice.
function refill(room,to){for(const p of room.players)if(p.assisting&&!room.players.some(x=>x.actions.some(a=>a.id===p.assisting.action)))p.assisting=null;const dt=Math.max(0,to-(room.clockAt??to));room.clockAt=to;if(dt)learnIdle(room,dt);if(dt)for(const p of room.players)p.ap=Math.min(ENERGY,p.ap+REFILL_A_MINUTE*pace(room)*dt/60000)}
const forNow=text=>typeof text==='string'?text.replace(/ this round\b/g,' for now').replace(/\bnext round\b/g,'soon'):text;
const say=(room,at,text,round=room.round,level='written')=>{room.broadcasts??=[];room.broadcasts.push({id:room.broadcasts.length+1,at,chapter:round,level,text:forNow(text)})};
const howFar=r=>{const share=r.progress/r.required;return share>=1?'It is ready.':share>=.75?'It is nearly ready.':share>=.45?'It is about half ready.':share>=.2?'There is a long way to go.':'It has barely started.'};
function finishAction(room,p,a,roll){
 room.rev=(room.rev??0)+1;const events=[];p.privateUpdates=[];resolveAction(room,p,a,assess(room,p,a,roll),events,room.round);
 p.actions=p.actions.filter(x=>x.id!==a.id);if(live(room)&&a.stage)releaseHelpers(room,p,a);
 // A kept work deal and a finished objective are said the moment they happen, not at the next chapter.
 {const told=p.privateUpdates.length;if(live(room)){settleDeals(room,room.round,true);for(const q of room.players)if(q!==p)updateObjectives(room,q)}updateObjectives(room,p);a.told=[...(a.told??[]),...p.privateUpdates.slice(told)]}
 p.lastActions=[{text:a.text,intent:a.intent,result:a.result??'skipped',means:a.ruling?.means,fit:a.fit,uses:a.uses,odds:a.odds,target:a.target,place:room.routes.find(r=>r.id===a.target)?.name,detail:a.detail??'It did not happen',gain:a.gain,on:a.on,ap:a.ap,told:a.told??[],at:a.endsAt},...(p.lastActions??[])].slice(0,40);
 tell(p,'gm',[(a.detail??'')+'.',...(a.gain?['The '+a.on+' moved '+a.gain+(a.gain===1?' step.':' steps.')]:[]),...(a.told??[]).filter(t=>!/ [+−]\d+$/.test(t)).map(t=>/[.!?]$/.test(t)?t:t+'.')].join(' '),{kind:'result',result:a.result});
 for(const e of events){room.chapterEvents.push(e);say(room,a.endsAt,e,room.round,/possible safety route|room for/.test(e)?'bulletin':'written')}
 // Island News: work that lands is reported as it happens, by name. Only a finished way out is announced; a step or a part is just listed. What someone learned, traded or practiced is theirs to tell.
 const on=a.gain&&room.routes.find(r=>r.id===a.target);
 if(on){const ready=on.progress>=on.required,was=on.progress-a.gain<on.required;if(ready&&was)say(room,a.endsAt,whoDid(room,p)+' finishes the '+on.name+'. It is ready, with room for '+on.capacity+'.',room.round,'bulletin');else{const next=stageOf(on),moved=a.stage&&next&&!stageAt(on,a.stage);say(room,a.endsAt,whoDid(room,p)+' '+(a.stage?STAGES[a.stage].verb:'puts work into')+' the '+on.name+'. '+(moved?'That part is done. '+howFar(on):howFar(on)))}}
}
// The news broadcast: where things stand for the whole table, and what is still in the way. Verified public facts only.
// This is what is read when the AI narrator is off, and what the narrator is asked to say better when it is on.
export function situationOf(room,at=room.now??Date.now()){
 const n=room.players.length,ready=room.routes.filter(r=>r.progress>=r.required),seats=ready.reduce((s,r)=>s+r.capacity,0),open=room.routes.filter(r=>r.progress<r.required).sort((a,b)=>b.progress/b.required-a.progress/a.required);
 const mins=Math.max(1,Math.round((room.stormAt-at)/60000)),untouched=room.npcs.filter(l=>!l.dynamic&&!room.players.some(p=>metLocal(room,p,l))).map(l=>l.role.toLowerCase());
 const lines=[ready.length?listOf(ready.map(r=>'the '+r.name)).replace(/^t/,'T')+' '+(ready.length>1?'are':'is')+' ready: room for '+Math.min(seats,n)+' of '+n+'.':'Nobody can leave yet.',
  open.length&&seats<n?'The '+open[0].name+' is the closest of what is left. '+(stageOf(open[0])?'Someone has to '+stageOf(open[0]).does+'. That goes best with '+stageOf(open[0]).traits.join(' and ')+'.':howFar(open[0])):'',
  untouched.length&&seats<n?'Nobody has yet gone to the '+listOf(untouched.slice(0,3))+'.':'',
  forNow(worldCondition(room)?.text??''),'The storm is about '+mins+(mins===1?' minute':' minutes')+' away.'];
 return lines.filter(Boolean).join(' ');
}
function closeChapter(room,at){
 room.rev=(room.rev??0)+1;
 const round=room.round,lines=chapterLines(room,round),events=[...lines,...room.chapterEvents];room.chapterEvents=[];const told=events.length; // the lines were already news as each job landed
 for(const n of room.owedNews??[])lookup(room,n.to).privateUpdates.push(n.text);room.owedNews=[];
 settleDeals(room,round);if(live(room))settleWaiting(room);for(const p of room.players)updateObjectives(room,p);
 if(live(room)){stirTrouble(room,at,round);makeOffers(room,at,round)}
 // Other people on the island are trying to leave as well, and they buy places while the table is still deciding.
 if(live(room)&&!settingOf(room).noPassage&&round>=Math.ceil(room.rounds/2)&&(room.placesTaken??0)<Math.ceil(room.players.length/6)){const open=r=>r.capacity-(r.reserved?.length??0),all=room.routes.reduce((s,r)=>s+r.capacity,0),pick=room.routes.filter(r=>!r.dynamic&&open(r)>1).sort((a,b)=>open(b)-open(a))[0];
  if(pick&&all>room.players.length+1){pick.capacity--;pick.locals=(pick.locals??0)+1;room.placesTaken=(room.placesTaken??0)+1;events.push('An islander took a '+passOf(pick).name+'. The '+pick.name+' has room for '+pick.capacity+' of you now.')}}
 // The people who run a way out work on it too, once they have been won over. They never finish it for you.
 if(live(room))for(const r of room.routes){const at=stageOf(r),won=r.stages?.find(s=>s.key==='win'),local=room.npcs.find(n=>n.id===r.npc);if(!local||!won||won.done<won.need||!at||r.progress>=r.required-1)continue;r.progress++;r.crew=(r.crew??0)+1;events.push('The '+local.role.toLowerCase()+' and crew put in a shift on the '+r.name+'.')}
 if(live(room))for(const e of events.slice(told))say(room,at,e,round); // what the locals did is news too, only never announced
 refresh(room,round);room.updates.push({round,publicEvents:events,condition:room.world?.conditions?.[round-1]?.text??null});
 room.last={round,events:events.slice(0,8),routes:room.routes.map(r=>({id:r.id,name:r.name,from:room.before?.[r.id]??0,to:r.progress,required:r.required,fresh:!(r.id in (room.before??{}))||undefined}))};
 room.before=Object.fromEntries(room.routes.map(r=>[r.id,r.progress]));
 if(round<room.rounds){adaptNextCondition(room,round);room.round++;room.deadline=at+room.roundMs;const text=situationOf(room,at);room.story.push(text);say(room,at,text,room.round,'broadcast');return}
 // The storm is here. Whatever was under way is cut short and its energy returned; nothing new can start.
 for(const p of room.players){for(const a of p.actions){giveBack(room,p,a);p.lastActions=[{text:a.text,intent:a.intent,result:'unavailable',detail:'The storm cut this short',ap:a.ap,told:['The storm arrived before this was done.'],at},...(p.lastActions??[])].slice(0,40)}p.actions=[];p.pending=null;p.assisting=null;p.offer=null;p.ready=!!p.left}
 room.phase='commit';room.commitUntil=at+COMMIT_SECONDS*1000/pace(room);room.deadline=room.commitUntil;
 if(settingOf(room).noPassage)for(const p of room.players)p.ready=true;/* nothing to board in this world: the result is read straight away */
 const text='The storm is here. Nothing more can be built. Choose your way out.';room.story.push(text);say(room,at,text,round,'bulletin');
}
export function tick(room,now=Date.now(),roll=()=>randomInt(0,10000)/100){
 if(!live(room))return room;
 if(room.paused||!['connect','commit'].includes(room.phase))return room;
 room.now=Math.max(room.now??now,now);
 for(let guard=0;guard<2000&&room.phase==='connect';guard++){
  const until=Math.min(now,room.deadline);
  const due=room.players.flatMap(p=>p.actions.filter(a=>a.endsAt<=until).map(a=>({p,a}))).sort((x,y)=>x.a.endsAt-y.a.endsAt||x.p.id.localeCompare(y.p.id))[0];
  if(due){refill(room,due.a.endsAt);finishAction(room,due.p,due.a,roll);continue}
  if(now>=room.deadline){refill(room,room.deadline);closeChapter(room,room.deadline);continue}
  refill(room,now);break;
 }
 if(room.phase==='commit'&&(now>=room.commitUntil||room.players.every(p=>p.ready))){room.rev=(room.rev??0)+1;finale(room,roll);say(room,now,room.story.at(-1).split('\n')[0],room.round,'bulletin')}
 return room;
}
// In the final commitment time a player locks in their way out. When everyone has, the storm is resolved at once.
// Pushing aboard without a place never works by force: whoever runs the way out holds it until that person is off.
// It leaves late and one short, and the one who pushed is not on it.
export function pushAboard(room,p){if(!live(room)||!['connect','commit'].includes(room.phase))fail('There is nothing to board yet.');if(!p.plan)fail('Pick a way out first.');p.pushing=p.pushing===p.plan?null:p.plan;return p.pushing}
export function commitPlan(room,p,route){if(!live(room)||room.phase!=='commit')fail('It is not time to choose yet.');setPlan(room,p,route);p.ready=true;return p.plan}
// The opening is over: the clock starts. Whoever is hosting does this by finishing or skipping the intro; if nobody does,
// it starts by itself so a table is never stuck.
export const OPENING_SECONDS=150;
export function beginRoom(room,now=Date.now()){if(live(room)&&room.paused?.opening)resumeRoom(room,now);return room}
export const beginIfDue=(room,now=Date.now())=>{if(live(room)&&room.paused?.opening&&now-room.paused.at>=OPENING_SECONDS*1000)resumeRoom(room,now);return room};
// Anyone may pause. Paused time does not count: energy, actions under way and the storm all wait.
export function pauseRoom(room,now=Date.now(),by=null){if(!live(room)||room.paused)return room;tick(room,now);if(!['connect','commit'].includes(room.phase))fail('There is nothing to pause.');room.paused={at:now,by};return room}
export function resumeRoom(room,now=Date.now()){
 if(!live(room)||!room.paused)return room;const shift=Math.max(0,now-room.paused.at);room.paused=null;
 for(const k of ['deadline','clockAt','stormAt','commitUntil'])if(Number.isFinite(room[k]))room[k]+=shift;
 for(const p of room.players)for(const a of p.actions){a.startedAt+=shift;a.endsAt+=shift}
 room.now=now;return room;
}
const FLAVOR={Reasoning:n=>'Investigate the '+n+' by reviewing the records',Creativity:n=>'Help repair the '+n+' by improvising with what is lying about',Communication:n=>'Persuade the '+n+' crew to help by talking it through',Resourcefulness:n=>'Help repair the '+n+' using tools from the old stores',Discernment:n=>'Investigate the '+n+' by observing who comes and goes',Execution:n=>'Help repair the '+n+' by building it out step by step',
 Adaptability:n=>'Help repair the '+n+' by trying an alternative way round the problem',Confidence:n=>'Persuade the '+n+' crew to help by asking them straight',Patience:n=>'Help repair the '+n+' by working slowly and carefully',Trust:n=>'Persuade the '+n+' crew to help by listening to what they need',Assertiveness:n=>'Persuade the '+n+' crew to help by asking for what you need',Composure:n=>'Protect the '+n+' by preparing for what could go wrong'};
const FLAVOR_LABEL={Reasoning:'Go through the records on',Creativity:'Improvise a fix for',Communication:'Talk the crew round at',Resourcefulness:'Raid the old stores for',Discernment:'Watch and read',Execution:'Build out, step by step,',Adaptability:'Find another way round at',Confidence:'Ask the crew straight at',Patience:'Work slowly and carefully on',Trust:'Hear out the crew at',Assertiveness:'Say what you need at',Composure:'Brace'};
const FLAVOR_ORDER=p=>[...Object.entries(p.character.capabilities),...Object.entries(p.character.personality)].sort((a,b)=>b[1]-a[1]).map(([k])=>k);
// Quick moves picked for this character: the best way in for each kind of job, likeliest first.
// Continuous play: ideas for this character. Each open way out is offered at the stage it is at, with this character's
// own chance and time, best fit first. So the list itself says where this character is strong and where someone else
// would do better. They are only ideas: anything realistic can be said instead.
const meetWord=(room,p,n)=>(metLocal(room,p,n)?'Talk again to the ':'Meet the ')+n.role.toLowerCase();
function liveIdeas(room,p){
 const idea=(text,label,extra={})=>{try{const a=normalizeAction(room,p,text,{...localInterpret(text,room,p),...extra});Object.assign(a,readMove(room,p,a));return {text,label,intent:a.intent,target:a.target,npc:a.npc??undefined,cost:0,seconds:a.seconds,chance:a.chance,odds:a.odds,uses:a.uses,fit:a.fit,leans:a.leans,stage:a.stage??undefined}}catch{return null}};
 const open=room.routes.filter(r=>r.progress<r.required);
 const jobs=open.map(r=>{const st=stageOf(r);return idea('Help with the '+r.name,(st?st.name:'Work')+' · '+r.name)}).filter(Boolean).sort((a,b)=>(b.chance??0)-(a.chance??0));
 const carried=['supplies','equipment'].filter(k=>(p.inventory[k]??0)>0),usable=carried.flatMap(k=>open.filter(r=>goodsAt(stageOf(r)?.key)[k]).slice(0,1).map(r=>idea('Help with the '+r.name+'; use 1 '+k,'Use 1 '+k+' · '+r.name+' ('+(goodsAt(stageOf(r).key)[k]==='work'?'goes further':'better chance')+')')));
 const gathering=open.find(r=>stageOf(r)?.key==='gather')??open[0],resource=gathering?.resourceAssist,have=resource&&(p.inventory[resource]??0)>0;
 const has=n=>!n.dynamic&&(localStock(room,n.id)?.[resource]??0)>0,seller=resource&&!have?room.npcs.find(n=>homeOf(room,n)===(gathering.source??gathering.id)&&has(n))??room.npcs.find(has):null;
 const goods=!resource?usable:have?usable:[...usable,seller?idea('Acquire '+resource+' from the '+seller.role.toLowerCase()+' for the '+gathering.name,'Get '+resource+' from the '+seller.role.toLowerCase()):null,lyingAbout(room,resource)>0?idea('Search the island for '+resource,'Search the island for '+resource):null];
 const found=knownOpportunities(room,p).map(o=>idea('Organize the '+o.name+' as a safety route','Open up the '+o.name));
 const stranger=room.npcs.find(n=>!n.dynamic&&!p.contacts.includes(n.id)&&open.some(r=>homeOf(room,n)===(r.source??r.id)))??null,meet=stranger?[idea('Talk to the '+stranger.role.toLowerCase(),meetWord(room,p,stranger))]:[];
 // Training is aimed at what the table is stuck on, if this character is weak at it; otherwise at their weakest capability.
 const need=jobs.at(-1)?.stage?STAGES[jobs.at(-1).stage].traits[0]:null,weakest=need??Object.entries(p.character.capabilities).sort((a,b)=>a[1]-b[1])[0][0];
 const all=[...found,...jobs.slice(0,4),...goods,...meet,idea((CAPABILITIES.includes(weakest)?'Learn ':'Practice ')+weakest,'Get better at '+weakest)].filter(Boolean);
 const first=[...new Map(all.map(m=>[m.text,m])).values()];return p.ideaTurn?freshIdeas(room,p,open,first,idea):first;
}
// Asking for other ideas deals a new mix: ways of working that play to this character's strongest traits, someone new to meet, something to
// get better at, goods to look for. Nothing repeats until everything has been offered, and then the best fits come round again.
export function refreshIdeas(room,p){if(!live(room)||room.phase!=='connect'||!p.character)fail('Ideas come while the work is on.');p.ideaTurn=((p.ideaTurn??0)+1)%1000;return p.ideaTurn}
function freshIdeas(room,p,open,first,idea){
 const shown=new Set(first.map(m=>m.text)),good=m=>m&&m.intent&&m.intent!=='other'&&!shown.has(m.text),deal=list=>list.filter(good),order=FLAVOR_ORDER(p);
 const ways=deal(open.flatMap((_,i)=>order.map((t,j)=>{const r=open[(i+j)%open.length],m=idea(FLAVOR[t](r.name),FLAVOR_LABEL[t]+' the '+r.name);return m&&m.target===r.id?m:null})));
 const meet=deal(room.npcs.filter(n=>!n.dynamic&&!p.contacts.includes(n.id)).map(n=>idea('Talk to the '+n.role.toLowerCase(),meetWord(room,p,n))));
 const grow=deal([...order].reverse().map(t=>idea((CAPABILITIES.includes(t)?'Learn ':'Practice ')+t,'Get better at '+t)));
 const goods=deal(['supplies','equipment'].filter(k=>lyingAbout(room,k)>0).map(k=>idea('Search the island for '+k,'Search the island for '+k)));
 const hands=[];for(let i=0;i*4<ways.length||i<Math.max(meet.length,grow.length);i++)hands.push([...ways.slice(i*4,i*4+4),meet[i],grow[i],goods[i]].filter(Boolean));
 const turn=p.ideaTurn%(hands.length+1);return turn?hands[turn-1]:first;
}
// How this character does at each of the six kinds of work, on a way out that is still open: its chance and its time.
// This is what the character card and the manual show, so a player sees how the numbers are applied to them.
// What a character is actually doing while an action runs, in plain words for its busy card.
function doingOf(room,a){
 const route=room.routes.find(r=>r.id===a.target),npc=room.npcs.find(n=>n.id===a.npc),the=x=>'the '+x;
 if(a.stage&&route)return STAGES[a.stage].doing+' '+the(route.name);
 if(a.intent==='develop')return (CAPABILITIES.includes(a.attribute)?'studying to get better at ':PERSONALITY.includes(a.attribute)?'practicing ':'thinking about ')+a.attribute;
 if(a.intent==='trade'&&npc)return 'doing what '+the(npc.role.toLowerCase())+' asked';
 if(['contact','passage'].includes(a.intent))return 'talking with '+(npc?the(npc.role.toLowerCase()):route?'the people at '+the(route.name):'a local');
 if(a.intent==='acquire')return 'getting '+(a.acquireResource||'what is needed')+(npc?' from '+the(npc.role.toLowerCase()):'');
 if(a.intent==='discover')return 'looking into '+(route?the(route.name):'the island');
 if(a.intent==='invent')return 'working on a new way out';
 if(a.intent==='activate')return 'opening up a new way out';
 if(a.intent==='protect'&&route)return 'protecting '+the(route.name);
 if(a.intent==='advance'&&route)return 'working on '+the(route.name);
 return 'trying something of their own';
}
export function fitsOf(room,p){
 const route=room.routes.find(r=>r.progress<r.required)??room.routes[0];if(!live(room)||!route||!p.character)return undefined;
 return ORDER.map(k=>({key:k,name:STAGES[k].name,traits:STAGES[k].traits,style:STAGES[k].style,...(c=>({chance:Math.round(c),seconds:Math.round(timeFor(room,p,'advance',1,{style:STAGES[k].style}))}))(chanceOf(room,p,{intent:'advance',target:route.id,stage:k,scope:1,spend:0,bare:true},false))}));
}
export function moves(room,p){
 if(!p.character||!room.routes.length)return [];
 if(live(room))return liveIdeas(room,p);
 const work=room.routes.filter(r=>r.progress<r.required),read=text=>{const x=localInterpret(text,room,p),priced=energetic(room)?priceOf(room,p,x.intent,{method:x.method,text,route:room.routes.find(r=>r.id===x.target)??room.routes.find(r=>r.id===findKnownOpportunity(room,p,x.target)?.source)}):null,a={intent:x.intent,target:x.target,npc:x.npc,method:x.method,scope:1,ap:priced?.cost??1,style:priced?.style??null,spend:0};return {text,intent:x.intent,target:x.target,cost:a.ap,...readMove(room,p,a),chance:chanceOf(room,p,a,false)??100}};
 const search=resource=>{const text='Search the island for '+resource,x=localInterpret(text,room,p),priced=energetic(room)?priceOf(room,p,'improvise',{text}):null,a={intent:'improvise',ruling:cleanRuling(room,p,x.ruling),scope:1,ap:priced?.cost??1,style:priced?.style??null,spend:0};return {text,intent:'improvise',target:null,cost:a.ap,...readMove(room,p,a),chance:chanceOf(room,p,a,false)??50}};
 const taken=new Set(),pick=say=>{const list=(work.length?work:room.routes).map(r=>({r,m:read(say(r))})).sort((a,b)=>b.m.chance-a.m.chance);const best=list.find(x=>!taken.has(x.r.id))??list[0];if(!best)return null;taken.add(best.r.id);return best.m};
 const jobs=[work.length?r=>'Help repair the '+r.name:null,r=>'Persuade the '+r.name+' crew to help',r=>'Investigate the '+r.name].filter(Boolean).map(pick).filter(Boolean);
 const first=work[0],resource=first?.resourceAssist,have=resource&&(p.inventory[resource]??0)>reservedResource(p,resource);
 // Getting goods is only offered from a local who has some: the one on this way out first, then anyone.
 const has=n=>!n.dynamic&&(localStock(room,n.id)?.[resource]??0)>0,seller=resource&&!have?room.npcs.find(n=>n.id===first.npc&&has(n))??room.npcs.find(n=>homeOf(room,n)===(first.source??first.id)&&has(n))??room.npcs.find(has):null;
 const goods=resource&&have?[read('Help advance the '+first.name+'; use 1 '+resource)]:[...(seller?[{...read('Acquire '+resource+' from the '+seller.role.toLowerCase()+' for the '+first.name),npc:seller.id}]:[]),...(resource&&lyingAbout(room,resource)>0?[{...search(resource),label:'Search the island for '+resource}]:[])];
 // Continuous play: two suggestions that play to this character's own strongest traits. Every one of the twelve traits
 // has its own, so no trait is worth more for having better buttons. The wording says HOW, and how is what makes it differ.
 const flavors=live(room)&&work.length?FLAVOR_ORDER(p).slice(0,2).map((t,i)=>{const r=work[i%work.length],m=read(FLAVOR[t](r.name));return m.intent&&m.intent!=='other'?{...m,label:FLAVOR_LABEL[t]+' the '+r.name,plays:t}:null}).filter(Boolean).slice(0,2):[];
 const weakest=Object.entries(p.character.capabilities).sort((a,b)=>a[1]-b[1])[0][0];
 const found=knownOpportunities(room,p).map(o=>read('Organize the '+o.name+' as a safety route'));
 const stranger=live(room)?room.npcs.find(n=>!n.dynamic&&!p.contacts.includes(n.id)&&homeOf(room,n)===(first?.source??first?.id))??room.npcs.find(n=>!n.dynamic&&!p.contacts.includes(n.id)&&!n.visible)??null:null;
 const meet=stranger?[{...read('Talk to the '+stranger.role.toLowerCase()),npc:stranger.id,label:'Meet the '+stranger.role.toLowerCase()}].filter(m=>m.intent==='contact'):[];
 const all=[...found,...flavors,...meet,...[...jobs,...goods].sort((a,b)=>b.chance-a.chance),{...read('Learn '+weakest),label:'Get better at '+weakest}];
 return [...new Map(all.map(({chance,...m})=>[m.text,m])).values()];
}
export const opportunities=(room,p)=>moves(room,p).map(m=>m.text);
export function view(room,p=null){
 const base={code:room.code,setting:{tabs:settingOf(room).tabs,id:settingOf(room).id,name:settingOf(room).label+' • '+settingOf(room).name,words:settingOf(room).words??null,noPassage:settingOf(room).noPassage||undefined,theme:settingOf(room).theme,measures:settingOf(room).measures,floor:settingOf(room).floor},score:settingOf(room).scoreOf?.(room),posts:settingOf(room).posts?.map(x=>{const h=room.posts?.[x.id],who=room.players.find(q=>q.id===h?.holder);return {id:x.id,name:x.name,routes:x.routes,holder:who?.id??null,holderName:who?(who.character?.name??who.name):null,priority:h?.priority??null,boost:who?.fixtureId===x.suits?x.suited:x.boost}}),island:localStock(room,'island')?{...localStock(room,'island')}:null,rules:room.rules??1,difficulty:room.difficulty??'standard',hints:!!room.hints,clock:live(room)?{left:room.paused?Math.max(0,(room.phase==='commit'?room.commitUntil:room.stormAt)-room.paused.at):undefined,now:room.now,startedAt:room.startedAt,stormAt:room.stormAt,commitUntil:room.commitUntil??null,chapter:room.round,chapters:room.rounds}:null,broadcasts:live(room)?(room.broadcasts??[]).map(b=>({...b})):undefined,publicInfo:(room.public??[]).map(k=>({...k})),chronicle:room.updates.map(u=>({round:u.round,events:u.publicEvents.slice(0,8).map(e=>(room.rules??1)>=3?forNow(e):e),condition:(room.rules??1)>=3?forNow(u.condition??null):u.condition??null})),phase:room.phase,hostId:room.screenToken?null:room.hostId,round:room.round,rounds:room.rounds,deadline:room.deadline,opening:room.paused?.opening||undefined,paused:room.paused&&!room.paused.opening?{why:room.paused.credits?'credits':undefined,left:room.paused.left??Math.max(0,(room.phase==='commit'?room.commitUntil:room.stormAt)-room.paused.at),by:room.paused.by}:null,duration:room.duration,balanced:room.balanced,christmas:room.christmas,fast:room.fast,spoken:live(room)&&room.phase==='finished'?room.spoken??spokenEnding(room):undefined,story:live(room)?forNow(room.story.at(-1)):room.story.at(-1),condition:live(room)?forNow(worldCondition(room)?.text??null):worldCondition(room)?.text??null,last:room.last??null,sharedNotes:room.players.filter(x=>x.note&&x.noteShared).map(x=>({id:x.id,name:x.character?.name??x.name,text:x.note})),routes:room.routes.map(({contributors,...r})=>({...r,stopping:live(room)?stoppingOf(room,r):undefined,stages:stagesView(r),stage:stageOf(r)?(({name,does,traits,key,done,need})=>({name,does,traits,key,done,need,goods:goodsAt(key)}))(stageOf(r)):undefined,placeCost:r.progress>=r.required&&canAddPlace(r)?seatCost(r):null,planned:room.players.filter(x=>x.plan===r.id).length,reserved:undefined,spokenFor:r.reserved?.length||undefined,locals:r.locals,crew:r.crew,standing:live(room)&&p?.events?standingWith(r,p):undefined})),met:{total:room.npcs.length,known:room.npcs.filter(n=>p?knowsLocal(room,p,n):n.visible).length},npcs:room.npcs.filter(n=>p?knowsLocal(room,p,n):n.visible).map(n=>({id:n.id,name:n.name,kind:n.kind,portrait:faceOf(room,n),manner:n.manner,role:n.role,interest:n.interest,private:!n.visible||undefined,knownBy:room.players.filter(x=>knowsLocal(room,x,n)).length,wants:wantsText(n,room)??undefined,gives:givesText(room,n)??undefined,cost:n.wants?(p?tradeCost(room,p,n):n.wants.kind==='time'?n.wants.amount*(energetic(room)?UNIT:1):energetic(room)?COST.trade:1):undefined,done:n.done||undefined,stock:localStock(room,n.id)?{...localStock(room,n.id)}:undefined,you:p?withLocal(room,p,n):undefined})),troubles:live(room)?(room.troubles??[]).filter(t=>t.open).map(t=>({id:t.id,text:t.text,route:t.route,on:room.routes.find(r=>r.id===t.route)?.name,takes:t.takes})):undefined,open:live(room)?openWorld(room):undefined,players:room.players.map(x=>({job:live(room)&&openWorld(room)&&x.actions[0]?.stage&&x.actions[0].target?{on:room.routes.find(r=>r.id===x.actions[0].target)?.name,kind:STAGES[x.actions[0].stage].name,endsAt:x.actions[0].endsAt,helpers:helpersOf(room,x.actions[0]).length}:undefined,skill:x.character?.skill?{name:x.character.skill.name,explain:x.character.skill.explain}:undefined,id:x.id,name:x.name,profile:x.character?.name??null,portrait:x.character?.portrait??null,fixtureId:x.fixtureId,level:x.level,ready:x.ready,left:x.left||undefined,reputation:publicReputation(x.reputation),publicHistory:live(room)&&!named(room,x)&&room.phase!=='finished'?'':x.events.filter(e=>e.type==='contribution').length+' verified route contributions'})),results:room.results?.map(({base,...r})=>({...r,review:live(room)?reviewOf(room,room.players.find(p=>p.id===r.playerId)):undefined}))??null,locals:room.phase==='finished'?room.locals?.map(l=>{const n=room.npcs.find(x=>x.role===l.who);return n?.name?{...l,name:n.name,portrait:faceOf(room,n)}:l}):undefined,roster:room.phase==='lobby'?roster(room).map(publicIdentity):undefined};
 if(!p)return base;
 const proposals=room.proposals.filter(a=>a.from===p.id||a.to===p.id).map(a=>{const {information,...rest}=a;return {...rest,information:a.from===p.id?information:information?'Private information offered':null,fromName:lookup(room,a.from).name,toName:lookup(room,a.to).name}});
 return {...base,me:{id:p.id,tells:openWorld(room)?undefined:!!p.tells,joinable:joinable(room,p),abilities:abilitiesOf(room,p),offer:p.offer?{id:p.offer.id,text:p.offer.text,coin:p.offer.coin}:null,assisting:p.assisting??null,learning:p.learning??null,dealHints:room.hints&&live(room)&&room.phase==='connect'?dealHints(room,p):undefined,character:p.character,began:p.began?{level:p.began.level,wealth:p.began.wealth}:null,grew:p.began?grewSince(p):null,variationId:p.variationId??null,retireId:p.retireId??null,sharedHistory:p.sharedHistory??[],ambition:p.ambition,coin:p.coin,heldCoin:heldCoin(room,p.id)||undefined,wealth:p.wealth,xp:p.xp,brought:p.brought??0,level:p.level,ap:Math.floor(p.ap-usedAP(p)+1e-9),energy:live(room)?ENERGY:p.ap,busy:live(room)&&p.actions[0]?{id:p.actions[0].id,text:p.actions[0].text,doing:doingOf(room,p.actions[0]),startedAt:p.actions[0].startedAt,endsAt:p.actions[0].endsAt}:null,unit:energetic(room)?UNIT:1,origin:originOf(p),record:p.record??null,workStyles:p.character?[...ORDER.map(k=>STAGES[k].style),...STYLES.filter(k=>!STYLE_WORK[k])].map(k=>({style:k,work:STYLE_WORK[k]??(k==='Setting'?'Your own plans':'Protecting work'),rating:styleRatings(p.character)[k],from:originOf(p)?.workStyles[k]??styleRatings(p.character)[k],band:styleBand(styleRatings(p.character)[k]),does:STYLE_DOES[k]})):[],styleSummary:p.character?styleSummary(p.character):'',summary:p.character?summaryOf(p.character):'',inventory:p.inventory,knowledge:p.knowledge.map(k=>({...k,informed:knowledgeCount(room,k.id),total:room.players.length})),objectives:p.objectives,fits:fitsOf(room,p),moves:moves(room,p),opportunities:opportunities(room,p),actions:p.actions,chat:live(room)?(p.chat??[]).slice(-40):undefined,pending:p.pending?.round===room.round?p.pending:null,privateUpdates:p.privateUpdates,note:p.note??null,noteShared:!!p.noteShared,lastActions:(p.lastActions??[]).map(({text,intent,target,place,fit,uses,odds,result,detail,gain,on,told,ap})=>({text,intent,target,place,fit,uses,odds,result,detail,gain,on,told,ap})),standing:room.phase==='lobby'?null:standing(room,p),seats:room.routes.filter(r=>holdsSeat(r,p)).map(r=>({route:r.id,name:r.name,pass:passOf(r).name,hand:passOf(r).hand,why:r.reserved.find(x=>x.player===p.id).why})),plan:p.plan,pushing:p.pushing??null,ready:p.ready,proposals,escaped:p.escaped}};
}
