// Practice players, so one person can try the game. Plain rules, no AI cost. They talk like players so the game master has
// something to answer. One in three looks out for themselves and sometimes breaks a promise: that is how trust gets tested.
import { addPlayer,selectProfile,roster,queueAction,accept,propose,shareInfo,discloseInfo,localInterpret,view } from './engine.mjs';
import { bond } from './bonds.mjs';
import { settingOf } from './settings.mjs';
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
 if(settingOf(room).noPassage)return open(room).sort((a,b)=>a.progress/a.required-b.progress/b.required)[0]; // one shared result: go where it is weakest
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
// Ways a practice player can play, so a simulation is not only people who work in silence:
//   worker (default) works and studies · selfish mostly studies and may break a promise
//   dealer pays others to work where it matters, passes leads to whoever can use them, trades with locals
//   cooperator tells the table what it finds, uses its goods on the job, organizes what it discovers
const tryTo=f=>{try{return f()}catch{return null}};
function socialize(room,p,rnd){
 if(p.talked===room.round||!['dealer','cooperator'].includes(p.style))return;p.talked=room.round;
 const r=focus(room,p),others=room.players.filter(x=>x.id!==p.id);
 for(const k of p.knowledge.filter(k=>!k.claim&&k.status!=='superseded'&&!k.public)){
  if(p.style==='cooperator')tryTo(()=>discloseInfo(room,p,k.id));
  else{const to=others.find(o=>o.plan===k.route&&!o.knowledge.some(x=>x.id===k.id))??others[Math.floor(rnd()*others.length)];if(to)tryTo(()=>shareInfo(room,p,{to:to.id,information:k.id}))}
 }
 if(p.style==='dealer'&&r&&p.coin>=40){const to=others[Math.floor(rnd()*others.length)];const d=tryTo(()=>propose(room,p,{to:to.id,kind:'conditional',effort:1,coin:30,undertaking:r.id}));if(d)answerBotLive(room,d)}
}
export function answerBotLive(room,deal){const p=room.players.find(x=>x.id===deal?.to&&x.bot);if(!p||bond(room,p.id,deal.from).wronged===p.id||deal.requestCoin>deal.coin+60)return;tryTo(()=>accept(room,p,deal.id))}
// Continuous play: a practice player starts one thing when it is free and has the energy, and waits otherwise.
export function playBotLive(room,p,rnd=Math.random){
 if(!p.bot)return;
 if(room.phase==='commit'){takeSeat(room,p);p.ready=true;return}
 if(room.phase==='connect')socialize(room,p,rnd);
 if(room.phase!=='connect'||p.actions.length||p.ap<24)return;
 const act=(text,raw)=>{try{return queueAction(room,p,text,{spend:0,scope:1,...raw})}catch{return null}};
 const pick=a=>a[Math.floor(rnd()*a.length)],help=r=>act(pick(HELP).replace('{r}',r.name),{category:'Create',intent:'advance',target:r.id});
 const owed=room.proposals.find(d=>d.to===p.id&&d.status==='accepted'&&d.round===room.round&&d.effort&&!d.fulfillment&&(d.botKeeps??=!p.selfish||rnd()<.5)&&p.events.filter(e=>e.type==='action'&&e.round===room.round&&e.target===d.undertaking).length<d.effort);
 const due=owed&&room.routes.find(x=>x.id===owed.undertaking);if(due&&help(due)){takeSeat(room,p);return}
 const r=focus(room,p),x=rnd(),say=text=>tryTo(()=>queueAction(room,p,text,localInterpret(text,room,p)));
 // A small trouble at a station: someone who is not only out for themselves usually sees to it, once.
 const t=(room.troubles??[]).find(u=>u.open&&!u.tried?.includes(p.id));if(t&&!p.selfish&&!room.players.some(q=>q.actions.some(b=>b.ruling?.trouble===t.id))){(t.tried??=[]).push(p.id);if(x<.6&&act('See to it: '+t.text,{category:'Protect',intent:'improvise',style:t.style,ruling:{effect:'trouble',trouble:t.id,skills:t.takes,odds:'even',effort:1,means:t.fixed}})){takeSeat(room,p);return}}
 if(['dealer','cooperator'].includes(p.style)&&r){
  // The quick moves a real player sees: organize a found opportunity, use goods on the job, get goods from a local.
  const moves=view(room,p).me.moves,found=moves.find(m=>m.intent==='activate'),goods=moves.find(m=>/; use 1 /.test(m.text)),buy=moves.find(m=>m.intent==='acquire');
  if(found&&say(found.text)||goods&&say(goods.text)||buy&&p.style==='dealer'&&x<.25&&say(buy.text)){takeSeat(room,p);return}
  // A table that talks sends each job to someone it suits: most of the time these players take the open job they are best at.
  const jobs=moves.filter(m=>m.stage),mine=jobs.find(m=>m.target===r.id),suited=mine&&mine.chance>=55?mine:jobs[0];if(suited&&x>.3&&say(suited.text)){takeSeat(room,p);return}
 }
 if(!r||x<(p.selfish?.55:.12)){const [category,attribute,text]=pick(SELF);act(text,{category,intent:'develop',target:null,attribute})}
 else if(x<(p.selfish?.62:.24))act(pick(LOOK),{category:'Explore',intent:'discover',target:r.id});
 else help(r);
 takeSeat(room,p);
}
export const playBotsLive=(room,rnd)=>{for(const p of room.players)playBotLive(room,p,rnd)};
