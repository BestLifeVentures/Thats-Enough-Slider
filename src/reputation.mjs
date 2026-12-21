// Fictional public perception, never a measurement of actual players or true traits.
// Null means no observable evidence. Values deliberately use coarse 10-point steps.
const DIMENSIONS=['wealth','impact','reliability'];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function publicReputation(value){
 return Object.fromEntries(DIMENSIONS.map(k=>[k,Number.isFinite(value?.[k])?clamp(Math.round(value[k]/10)*10,0,100):null]));
}
export function noteImpact(p,verifiedGain){
 if(verifiedGain<=0)return;
 p.reputation=publicReputation(p.reputation);
 p.reputation.impact=clamp((p.reputation.impact??40)+10*verifiedGain,0,100);
}
export function noteReliability(p,attempted){
 p.reputation=publicReputation(p.reputation);
 p.reputation.reliability=clamp((p.reputation.reliability??50)+(attempted?10:-10),0,100);
}
// A demonstrated payment is evidence of ability to spend, not a disclosure of the
// payer's actual wallet/lifetime wealth. Observing a small purchase isn't proof of poverty.
const spendingSignal=coin=>coin>=500?90:coin>=200?70:50;
export function notePayment(p,coin,npcId=null){
 if(coin<=0)return;
 const signal=spendingSignal(coin);
 if(npcId){
   p.npcReputation??={};
   const prior=p.npcReputation[npcId]??{};
   p.npcReputation[npcId]={...prior,wealth:Math.max(prior.wealth??0,signal)};
 }else{
   p.reputation=publicReputation(p.reputation);
   p.reputation.wealth=Math.max(p.reputation.wealth??0,signal);
 }
}
export function knownReputation(p,npc){
 const known=publicReputation(p.reputation);
 const witnessed=p.npcReputation?.[npc?.id]?.wealth;
 if(Number.isFinite(witnessed))known.wealth=Math.max(known.wealth??0,witnessed);
 return known;
}
// Provisional, small NPC-specific response; never change AP, abilities, prices,
// actual purchases, consent, score or XP. Unknown evidence is neutral.
export function reputationModifier(p,npc,intent){
 if(!npc||!['contact','acquire','passage'].includes(intent))return 0;
 const r=knownReputation(p,npc),offset=k=>r[k]===null?0:(r[k]-50)/50;
 const moneyWeight=npc.coinPreference===2?4:npc.coinPreference===1?1:-1;
 const impactWeight=['captain','director','radio'].includes(npc.id)?4:1;
 const reliabilityWeight=['pilot','director','merchant'].includes(npc.id)?4:2;
 return clamp(moneyWeight*offset('wealth')+impactWeight*offset('impact')+reliabilityWeight*offset('reliability'),-8,8);
}
