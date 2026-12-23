// What characters know. Three rules: nothing is ever taken away from someone who knew it; what was true and is not
// any more is kept and marked, never erased; and something a player merely says is never treated as checked.
// A record: {id,title,text,source,route?, round (learned), via (found|deal|shared|claim), from?, status (current|superseded),
//            was:[{text,until}] (earlier wording), note? (why it is out of date), claim? (a player's own words), public?}
import { randomUUID } from 'node:crypto';
const words=(v,max)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,max);
const nameOf=p=>p.character?.name??p.name;
export const CLAIMS_A_ROUND=3;
// Everything recorded gets a round and a status the first time it is seen, wherever in the game it was written.
export function stamp(room,round=room.round){
 for(const k of [...room.players.flatMap(p=>p.knowledge),...(room.public??[])]){k.round??=Math.max(1,round);k.via??='found';k.status??='current'}
}
// What this character can act on: their own records and anything told to the whole table. A claim never counts.
export const usable=(room,p)=>[...p.knowledge,...(room.public??[]).filter(k=>!p.knowledge.some(x=>x.id===k.id))].filter(k=>!k.claim);
export const holds=(room,p,id)=>usable(room,p).some(k=>k.id===id);
export const isPublic=(room,id)=>(room.public??[]).some(k=>k.id===id);
export const informedCount=(room,id)=>isPublic(room,id)?room.players.length:room.players.filter(p=>p.knowledge.some(k=>k.id===id)).length;
function copyTo(room,to,record,via,from){
 if(to.knowledge.some(k=>k.id===record.id))return null;
 const {public:_,...rest}=structuredClone(record);const mine={...rest,round:room.round,via,from};to.knowledge.push(mine);return mine;
}
// Passing something on is a copy. The giver keeps theirs, exactly as it was.
export function give(room,from,to,id,via='shared'){const k=from.knowledge.find(x=>x.id===id);return k?copyTo(room,to,k,via,nameOf(from)):null}
// Tell the whole table. It goes on the public record with your name on it, and everyone may act on it.
export function tellEveryone(room,p,id){
 const k=p.knowledge.find(x=>x.id===id);if(!k)return null;room.public??=[];
 if(!isPublic(room,id)){const {from,via,public:_,...rest}=structuredClone(k);room.public.push({...rest,round:room.round,by:nameOf(p)})}
 k.public=true;return k;
}
// A player's own words, on the record as theirs. The game has not checked it and never acts on it.
export function makeClaim(room,p,text,to=null){
 const said=words(text,200);if(said.length<4)return null;
 const record={id:'claim-'+randomUUID().slice(0,8),title:'Said by '+nameOf(p),text:said,source:'Their own words. The game has not checked this.',claim:true,round:room.round,via:'claim',status:'current',by:nameOf(p)};
 p.knowledge.push({...record});
 if(to)to.knowledge.push({...record,from:nameOf(p)});else{room.public??=[];room.public.push({...record});p.knowledge.at(-1).public=true}
 return record;
}
const retire=(k,round,note)=>{if(k.status==='superseded')return;k.status='superseded';k.supersededRound=round;k.note=note};
const reword=(k,round,text)=>{if(k.text===text)return;k.was=[...(k.was??[]),{text:k.text,until:round}];k.text=text;k.updatedRound=round};
// After each round, check every record against the island as it now is. Old wording is kept under the new.
export function refresh(room,round=room.round){
 stamp(room,round);
 for(const k of [...room.players.flatMap(p=>p.knowledge),...(room.public??[])]){
  if(k.claim)continue;
  if(k.id.startsWith('opportunity-')){const a=room.world?.candidates?.find(a=>'opportunity-'+a.id===k.id);if(a?.opened)retire(k,round,'The '+a.name+' is now a way out everyone can see.')}
  else if(k.id.startsWith('person-')){const n=room.npcs.find(n=>n.id===k.id);if(n?.done)retire(k,round,'The '+n.role.toLowerCase()+' has already made a deal.')}
  else if(k.id.startsWith('discovery-')){const r=room.routes.find(r=>r.id===k.route);if(r&&r.progress>=r.required&&/additional work could make it feasible\.$/.test(k.text))reword(k,round,k.text.replace(/additional work could make it feasible\.$/,'a safety option is ready.'))}
 }
}
