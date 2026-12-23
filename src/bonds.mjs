// Trust between two characters, built from what verifiably happened, never from what anyone says.
// Modeled on what won Axelrod's Tit for Tat tournaments: start friendly, answer a broken promise, forgive as soon as the
// other side makes good, and be easy to read. An honest attempt that fails is NOT a broken promise (that is the "noise"
// that sinks strict Tit for Tat). Nothing here judges a real person.
const key=(a,b)=>[a,b].sort().join('|');
const fresh=()=>({trust:0,kept:0,broken:0,repaired:0,wronged:null});
export const bond=(room,a,b)=>room.bonds?.[key(a,b)]??fresh();
function edit(room,a,b){room.bonds??={};return room.bonds[key(a,b)]??=fresh()}
// `by` followed through for `other`. One good turn repairs their own earlier break, back to the start of trust.
export function noteKept(room,by,other){
 const x=edit(room,by,other);x.kept++;
 if(x.wronged){if(x.wronged!==by){x.wronged=null;x.repaired++;x.trust=1}}else x.trust=Math.min(3,x.trust+1);
}
// wronged = who was let down. Trust between the two is gone until the one who broke it makes good.
export function noteBroken(room,by,other){const x=edit(room,by,other);x.broken++;x.trust=0;x.wronged=other}
// Working on the same thing in the same round builds trust without a formal deal, but only up to a point.
export function noteSideBySide(room,a,b){
 const x=edit(room,a,b);if(x.wronged){x.wronged=null;x.repaired++;x.trust=1}else x.trust=Math.max(x.trust,Math.min(2,x.trust+1));
}
// How much easier work gets beside this person: nothing while a promise between you is broken.
export const teamBonus=(room,a,b)=>{const x=bond(room,a,b);return x.wronged?0:4+3*x.trust};
export function standing(room,p){
 const others=room.players.filter(x=>x.id!==p.id);
 const partners=others.filter(x=>{const b=bond(room,p.id,x.id);return !b.wronged&&b.trust>=2});
 const owed=others.filter(x=>bond(room,p.id,x.id).wronged===x.id);
 const kept=p.events.filter(e=>e.type==='fulfilled').length,broken=p.events.filter(e=>e.type==='broken').length;
 return {partners:partners.map(x=>x.character?.name??x.name),owed:owed.map(x=>x.character?.name??x.name),kept,broken,points:3*Math.min(3,partners.length)-4*owed.length};
}
