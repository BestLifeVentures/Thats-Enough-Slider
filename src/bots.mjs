// Practice players, so one person can try the game. Plain rules, no AI cost. They talk like players so the game master has
// something to answer. One in three looks out for themselves and sometimes breaks a promise: that is how trust gets tested.
import { addPlayer,selectProfile,roster,queueAction,accept } from './engine.mjs';
import { bond } from './bonds.mjs';
const NAMES=['Ana','Ben','Cleo','Dev','Esme','Finn','Gus','Hana','Ivo','June','Kit'];
const HELP=['Spend the morning on the {r}, starting with whatever is most broken','Get two neighbors to work on the {r} with me','Go through the {r} step by step and fix what is holding it up','Haul what the {r} needs from the old storehouse'];
const SELF=[['Practice','Adaptability','Take a quiet hour to get better at changing plans'],['Learn','Reasoning','Study the old island charts by lamplight']];
const LOOK=['Ask the oldest people in the harbor what they did in the last storm','Walk the back road and see what nobody has checked yet'];
export function addBot(room){
 const n=room.players.filter(p=>p.bot).length,name=NAMES.find(x=>!room.players.some(p=>p.name===x+' (practice)'));
 const p=addPlayer(room,name+' (practice)');p.bot=true;p.selfish=n%3===1;
 const taken=new Set(room.players.map(x=>x.fixtureId)),free=roster(room).filter(r=>!taken.has(r.id));
 const pick=free.find(r=>r.collection!=='Guest')??free[0];selectProfile(room,p,pick.id,'Balanced');return p;
}
const open=room=>room.routes.filter(r=>r.progress<r.required);
function focus(room,p){
 const going=r=>room.players.filter(x=>x.plan===r.id&&x.id!==p.id).length;
 return open(room).sort((a,b)=>(b.progress/b.required+going(b)*.15)-(a.progress/a.required+going(a)*.15))[0];
}
function takeSeat(room,p){
 const seat=room.routes.slice().sort((a,b)=>b.progress/b.required-a.progress/a.required).find(r=>room.players.filter(x=>x.plan===r.id&&x.id!==p.id).length<r.capacity);p.plan=seat?.id??null;
}
// Called just before the last round closes, so practice players do not wait beside something nobody finished.
export const seatBots=room=>{for(const p of room.players)if(p.bot)takeSeat(room,p)};
export function playBot(room,p,rnd=Math.random){
 if(room.phase!=='connect'||!p.bot)return;p.actions=[];
 const act=(text,raw)=>{try{return queueAction(room,p,text,{spend:0,scope:1,...raw})}catch{return null}};
 const pick=a=>a[Math.floor(rnd()*a.length)],help=r=>act(pick(HELP).replace('{r}',r.name),{category:'Create',intent:'advance',target:r.id});
 for(const d of room.proposals.filter(d=>d.to===p.id&&d.status==='accepted'&&d.round===room.round&&d.effort)){
   d.botKeeps??=!p.selfish||rnd()<.5;const r=room.routes.find(x=>x.id===d.undertaking);
   if(d.botKeeps&&r)for(let i=0;i<d.effort;i++)help(r);
 }
 for(let guard=0;guard<6&&p.actions.reduce((s,a)=>s+a.ap,0)<p.ap;guard++){
   const r=focus(room,p),x=rnd();
   if(!r||x<(p.selfish?.55:.12)){const [category,attribute,text]=pick(SELF);act(text,{category,intent:'develop',target:null,attribute})}
   else if(x<(p.selfish?.62:.24))act(pick(LOOK),{category:'Explore',intent:'discover',target:r.id});
   else help(r);
 }
 takeSeat(room,p);p.ready=true;
}
export const playBots=room=>{for(const p of room.players)playBot(room,p)};
// A practice player takes any deal it can, unless you broke your word to it and have not made good.
export function answerBot(room,deal){
 const p=room.players.find(x=>x.id===deal?.to&&x.bot);if(!p||bond(room,p.id,deal.from).wronged===p.id)return;
 if(deal.requestCoin>deal.coin+60)return;
 try{accept(room,p,deal.id);if(deal.effort)playBot(room,p)}catch{}
}
// Continuous play: a practice player starts one thing when it is free and has the energy, and waits otherwise.
export function playBotLive(room,p,rnd=Math.random){
 if(!p.bot)return;
 if(room.phase==='commit'){takeSeat(room,p);p.ready=true;return}
 if(room.phase!=='connect'||p.actions.length||p.ap<24)return;
 const act=(text,raw)=>{try{return queueAction(room,p,text,{spend:0,scope:1,...raw})}catch{return null}};
 const pick=a=>a[Math.floor(rnd()*a.length)],help=r=>act(pick(HELP).replace('{r}',r.name),{category:'Create',intent:'advance',target:r.id});
 const owed=room.proposals.find(d=>d.to===p.id&&d.status==='accepted'&&d.round===room.round&&d.effort&&!d.fulfillment&&(d.botKeeps??=!p.selfish||rnd()<.5)&&p.events.filter(e=>e.type==='action'&&e.round===room.round&&e.target===d.undertaking).length<d.effort);
 const due=owed&&room.routes.find(x=>x.id===owed.undertaking);if(due&&help(due)){takeSeat(room,p);return}
 const r=focus(room,p),x=rnd();
 if(!r||x<(p.selfish?.55:.12)){const [category,attribute,text]=pick(SELF);act(text,{category,intent:'develop',target:null,attribute})}
 else if(x<(p.selfish?.62:.24))act(pick(LOOK),{category:'Explore',intent:'discover',target:r.id});
 else help(r);
 takeSeat(room,p);
}
export const playBotsLive=(room,rnd)=>{for(const p of room.players)playBotLive(room,p,rnd)};
