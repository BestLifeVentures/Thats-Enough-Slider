// The game master's hands. The AI proposes people, ideas and turns of events; this file decides what they can be worth.
import { randomUUID } from 'node:crypto';
import { contentOf } from './settings.mjs';
import { requiredReadiness } from './world.mjs';
import { energetic,UNIT } from './energy.mjs';
import { CAPABILITIES,PERSONALITY } from './characters.mjs';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,Math.round(Number(n)||0)));
const words=(v,max)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,max);
export const WAYS={sea:['ferry','captain','equipment'],signal:['rescue','radio','equipment'],air:['air','pilot','supplies'],land:['shelter','director','supplies']};
export const MAX_PEOPLE=6;
export const ideaLimit=n=>2+Math.floor(n/4);
export const inventedCount=room=>room.routes.filter(r=>r.invented).length;
export function cleanIdea(room,raw){
 const way=(contentOf(room).ways??WAYS)[raw?.way],name=words(raw?.name,36),about=words(raw?.about,160);
 if(!way||name.length<3||about.length<8)return null;
 if(room.routes.some(r=>r.name.toLowerCase()===name.toLowerCase()))return null;
 return {name,about,way:raw.way,places:clamp(raw.places,1,Math.max(1,Math.ceil(room.players.length/3)))};
}
// A player's own way out: real, but small, and it has to be worked for like every other.
export function openIdea(room,p,idea){
 if(inventedCount(room)>=ideaLimit(room.players.length)||room.routes.some(r=>r.name.toLowerCase()===idea.name.toLowerCase()))return null;
 const [source,npc,resource]=(contentOf(room).ways??WAYS)[idea.way];
 const route={id:'idea-'+randomUUID().slice(0,8),name:idea.name,description:idea.about,source,npc,required:requiredReadiness(room,idea.places,4),capacity:idea.places,resourceAssist:resource,progress:1,contributors:{[p.id]:1},dynamic:true,invented:true};
 room.routes.push(route);return route;
}
const GOODS=['equipment','supplies'];
export function cleanPerson(room,raw){
 const role=words(raw?.role,40),interest=words(raw?.interest,160);if(role.length<3||interest.length<5)return null;
 if(room.npcs.some(n=>n.role.toLowerCase()===role.toLowerCase()))return null;
 const w=raw.wants??{},g=raw.gives??{};
 const wants=w.kind==='coin'?{kind:'coin',amount:clamp(w.amount,20,200)}:GOODS.includes(w.kind)?{kind:w.kind,amount:clamp(w.amount,1,2)}:{kind:'time',amount:clamp(w.amount,1,2)};
 const route=room.routes.find(r=>r.id===raw.route&&r.progress<r.required)??room.routes.find(r=>r.progress<r.required);
 let gives=g.kind==='place'&&route?{kind:'place',amount:1}:GOODS.includes(g.kind)?{kind:g.kind,amount:clamp(g.amount,1,2)}:g.kind==='lead'?{kind:'lead',amount:1}:route?{kind:'work',amount:clamp(g.amount,2,4)}:{kind:'supplies',amount:1};
 // Nothing is free: a fair price for what they bring, whatever the AI suggested.
 if(gives.kind==='place'||gives.kind==='work'&&gives.amount>2){if(wants.kind==='coin')wants.amount=Math.max(80,wants.amount);else wants.amount=2}
 if(gives.kind===wants.kind)gives={kind:'lead',amount:1};
 return {id:'person-'+randomUUID().slice(0,8),role,interest,wants,gives,route:route?.id??null,dynamic:true,visible:false,metRound:room.round,coinPreference:1,coin:0,done:false};
}
export function addPerson(room,raw,p=null){
 if(room.npcs.filter(n=>n.dynamic).length>=MAX_PEOPLE)return null;
 const n=cleanPerson(room,raw);if(!n)return null;
 if(p)n.knownTo=[p.id];else n.visible=true;
 room.npcs.push(n);return n;
}
export const knowsPerson=(p,n)=>n.visible||(n.knownTo??[]).includes(p.id)||p.knowledge.some(k=>k.id===n.id);
const thing=(k,n,room)=>k==='coin'?n+' Coin':k==='time'?(n>1?'two jobs':'one job')+' done for them ('+(energetic(room)?n*UNIT:n)+' energy)':n+' '+k;
export const wantsText=(n,room)=>n.wants?thing(n.wants.kind,n.wants.amount,room):null;
export function givesText(room,n){
 if(!n.gives)return null;const r=room.routes.find(x=>x.id===n.route)?.name;
 return n.gives.kind==='work'?'real help on the '+r:n.gives.kind==='place'?'room for one more on the '+r:n.gives.kind==='lead'?'a way out nobody has mentioned':thing(n.gives.kind,n.gives.amount,room);
}
// Apply one game-master turn. Every part is optional and checked; a bad part is dropped, never the round.
export function applyTurn(room,raw){
 if(!raw||typeof raw!=='object'||room.phase!=='connect')return room;
 for(const p of room.players){const t=words(raw.notes?.[p.id],420);p.note=t.length>10?t:null;
  // The game master's word to one player also lands in their own thread, where it can be read again.
  if(p.note&&(room.rules??1)>=3){p.chat??=[];p.chat.push({who:'gm',text:p.note,at:Date.now(),kind:'note'})}}
 if(raw.newcomer){const only=room.players.find(p=>p.id===raw.newcomer.onlyFor)??null;addPerson(room,raw.newcomer,only)}
 const memo=words(raw.memory,700);if(memo)room.memory=memo;
 const t=raw.turn,route=t&&room.routes.find(r=>r.id===t.route&&r.progress<r.required),text=words(t?.text,200);
 // A turn lands on the NEXT round. Phones have already shown this round's odds, and those never move once shown.
 if(route&&text.length>10&&room.world?.conditions&&['easier','harder'].includes(t.effect)&&room.round<room.rounds)room.world.conditions[room.round]={routeId:route.id,source:route.source??route.id,delta:t.effect==='easier'?-6:6,text,fromMaster:true};
 return room;
}
// An unusual idea, ruled on by the game master: what it could change, how hard it is, and which skills it leans on.
const SKILLS=[...CAPABILITIES,...PERSONALITY];
export function cleanRuling(room,p,raw){
 const effect=raw?.effect,means=words(raw?.means,160);if(!['work','lead','goods','coin','morale','help','trouble'].includes(effect))return null;
 const trouble=effect==='trouble'?(room.troubles??[]).find(t=>t.open&&t.id===raw.trouble)??(room.troubles??[]).find(t=>t.open):null;if(effect==='trouble'&&!trouble)return null;
 const route=room.routes.find(r=>r.id===raw.route)?.id??(effect==='lead'?room.routes.find(r=>r.progress<r.required)?.id:null);if(effect==='work'&&!route)return null;
 const who=room.players.find(x=>x.id===raw.who&&x.id!==p.id)?.id??null;if(effect==='help'&&!who)return null;
 const skills=trouble?[...trouble.takes]:(Array.isArray(raw.skills)?raw.skills:[]).filter(k=>SKILLS.includes(k)).slice(0,2);if(!skills.length)skills.push('Creativity');
 return {effect,trouble:trouble?.id,route,who,goods:raw.goods==='equipment'?'equipment':'supplies',skills,odds:['likely','even','unlikely','longshot','remote'].includes(raw.odds)?raw.odds:'even',effort:clamp(raw.effort,1,3),means,plan:(Array.isArray(raw.plan)?raw.plan:[]).map(x=>words(x,70)).filter(Boolean).slice(0,6)};
}
