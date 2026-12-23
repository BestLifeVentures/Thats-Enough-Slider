import { randomUUID } from 'node:crypto';
import { fail } from './engine.mjs';
import { currentIdentity,availableProfiles,summaryOf } from './characters.mjs';
import { defaultRules } from './energy.mjs';
import { publicReputation } from './reputation.mjs';
import { settingOf } from './settings.mjs';
// Anonymous browser-scoped prototype vault. Production replaces this with authenticated Supabase rows.
export function accountFor(vaults,token){
 if(typeof token==='string'&&token.length>20){for(const a of Object.values(vaults))if(a.token===token)return a}
 const a={id:randomUUID(),token:randomUUID()+randomUUID(),variations:[],history:{}};vaults[a.id]=a;return a;
}
export function attach(p,account){p.accountId=account.id;p.variationId=null;p.retireId=null;p.sharedHistory=[];}
// The people from before the ten are no longer played or shown. Their records are left where they are, out of sight.
// (A server still set to the round rules, which only the older tests are, goes on showing them.)
const current=v=>!v.retired&&(defaultRules()<3||!/^(core|christmas|guest)-/.test(v.fixtureId??''));
export function owned(account){return account.variations.filter(current).map(v=>({id:v.id,fixtureId:v.fixtureId,name:currentIdentity(v.character,v.fixtureId).name,portrait:currentIdentity(v.character,v.fixtureId).portrait,level:v.level,wealth:v.wealth,xp:v.xp,active:!!v.activeRoom}))}
// The owner's own cards: where each life stands, and every trait that has grown since it began.
export function traitGrowth(before,after){return ['capabilities','personality','motivations'].flatMap(k=>Object.entries(after?.[k]||{}).filter(([t,v])=>Number.isFinite(before?.[k]?.[t])&&v>before[k][t]).map(([t,v])=>({trait:t,from:before[k][t],to:v}))).sort((a,b)=>(b.to-b.from)-(a.to-a.from))}
export function cards(account){
 const base=availableProfiles(true);
 return (account?.variations||[]).filter(current).map(v=>{const c=currentIdentity(v.character,v.fixtureId);return {summary:summaryOf(c),skill:c.skill?{name:c.skill.name,explain:c.skill.explain}:null,id:v.id,trainLeft:trainLeft(v),trainPrice:TRAIN_PRICE,name:c.name,portrait:c.portrait??null,level:v.level,xp:v.xp,next:100+8*(v.level-1),wealth:v.wealth,active:!!v.activeRoom,fixtureId:v.fixtureId,background:c.background,charts:{capabilities:c.capabilities,personality:c.personality,motivations:c.motivations},grew:traitGrowth(base.find(x=>x.id===v.fixtureId),v.character)}}).reverse();
}
// One BLV ID, one set of characters. `local` is what this phone was using. A phone's unclaimed characters move to the
// person who signs in; characters that already belong to someone else are never touched.
export function vaultForPerson(vaults,person,linked,local){
 const mine=local&&(!local.owner||local.owner===person)?local:null;
 if(!linked){const a=mine??accountFor(vaults,null);a.owner=person;return a}
 if(mine&&mine.id!==linked.id&&!mine.variations.some(v=>v.activeRoom)){const both=bankOf(linked)+bankOf(mine),open=[...new Set([...unlockedOf(linked),...unlockedOf(mine)])];linked.bank=both;linked.unlocked=open;mine.bank=0;mine.unlocked=[];linked.variations.push(...mine.variations);Object.assign(linked.history,mine.history);mine.variations=[];mine.history={}}
 return linked;
}
// The bank belongs to the player, not to any one character. A character who gets out banks the Coin they are holding;
// one who is left behind banks nothing and loses nothing. Bank Coin never comes into a game: it opens characters.
const PLAYED=/^(origin|seasonal)-/,SEASONAL=/^seasonal-/;
export const FREE_PICKS=3,UNLOCK_PRICES=[100,200,400,1000,2500],SEASONAL_PRICE=2500,SEASONAL_FREE_UNTIL=Date.parse('2027-01-02T00:00:00Z');
export function bankOf(a){if(!a)return 0;a.bank??=Math.max(0,Math.round((a.variations??[]).reduce((s,v)=>s+Math.max(0,v.wealth??0),0)));return a.bank}
// Characters a player already has a life with stay theirs.
export function unlockedOf(a){if(!a)return [];a.unlocked??=[...new Set((a.variations??[]).map(v=>v.fixtureId).filter(f=>PLAYED.test(f??'')))];return a.unlocked}
export function priceFor(a,fixtureId,now=Date.now()){
 if(!PLAYED.test(fixtureId??'')||unlockedOf(a).includes(fixtureId))return 0;
 if(SEASONAL.test(fixtureId))return now<SEASONAL_FREE_UNTIL?0:SEASONAL_PRICE;
 const n=unlockedOf(a).filter(f=>!SEASONAL.test(f)).length;return n<FREE_PICKS?0:UNLOCK_PRICES[Math.min(n-FREE_PICKS,UNLOCK_PRICES.length-1)];
}
export const freePicksLeft=a=>Math.max(0,FREE_PICKS-unlockedOf(a).filter(f=>!SEASONAL.test(f)).length);
export function bankView(a,now=Date.now()){const roster=availableProfiles(true,true).map(c=>c.id).filter(f=>PLAYED.test(f));return {coin:bankOf(a),freePicks:freePicksLeft(a),unlocked:[...unlockedOf(a)],prices:Object.fromEntries(roster.map(f=>[f,priceFor(a,f,now)])),list:{seasonal:SEASONAL_PRICE}}}
function unlock(a,fixtureId,pay,now=Date.now()){
 if(!a||!PLAYED.test(fixtureId??'')||unlockedOf(a).includes(fixtureId))return;
 const price=priceFor(a,fixtureId,now);
 if(price>0){if(!pay)fail('Unlock this character for '+price+' Coin first. Your bank has '+bankOf(a)+'.');if(bankOf(a)<price)fail('That costs '+price+' Coin. Your bank has '+bankOf(a)+'.');a.bank-=price;a.unlocked.push(fixtureId)}
}
// Training with Coin, between games. It is slow and it runs out: two points for each level a life has reached. Playing is the fast way to grow.
export const TRAIN_PRICE=400,TRAIN_PER_LEVEL=2;
export const trainLeft=v=>Math.max(0,TRAIN_PER_LEVEL*(v.level??1)-(v.bought??0));
export function train(a,variationId,trait){
 const v=a?.variations?.find(x=>x.id===variationId&&!x.retired);if(!v)fail('That character is not yours.');if(v.activeRoom)fail('That character is in a game.');
 const group=['capabilities','personality'].find(g=>trait in (v.character?.[g]??{}));if(!group)fail('Choose a capability or a trait.');
 if(!trainLeft(v))fail('That is all the training Coin can buy at level '+(v.level??1)+'. Play to level up.');
 if(v.character[group][trait]>=95)fail('That is as far as training goes.');if(bankOf(a)<TRAIN_PRICE)fail('Training costs '+TRAIN_PRICE+' Coin. Your bank has '+bankOf(a)+'.');
 a.bank-=TRAIN_PRICE;v.character[group][trait]+=1;v.bought=(v.bought??0)+1;return v;
}
// A world belongs to whoever unlocked it, and one owner at the table opens it for everyone. A world played while it is free is kept.
export function worldPrice(a,setting,now=Date.now()){if(!setting?.price||(a?.worlds??[]).includes(setting.id))return 0;return setting.freeUntil&&now<Date.parse(setting.freeUntil)?0:setting.price}
export function unlockWorld(a,setting){if(!a)fail('Player vault not available.');a.worlds??=[];if(a.worlds.includes(setting.id))return;const price=worldPrice(a,setting);if(bankOf(a)<price)fail('That world costs '+price+' Coin. Your bank has '+bankOf(a)+'.');a.bank-=price;a.worlds.push(setting.id)}
export function openWorld(room,vaults,setting,now=Date.now()){
 if(!setting?.price)return;const accounts=room.players.map(p=>vaults[p.accountId]).filter(Boolean);
 if(!accounts.some(a=>worldPrice(a,setting,now)===0))fail('Someone at the table has to own '+setting.name+'. It costs '+setting.price+' Coin from the bank.');
 if(setting.freeUntil&&now<Date.parse(setting.freeUntil))for(const a of accounts){a.worlds??=[];if(!a.worlds.includes(setting.id))a.worlds.push(setting.id)}
}
export function chooseVariation(account,p,body){
 if(!body.variationId)unlock(account,p.fixtureId,body.unlock===true);
 p.variationId=null;p.retireId=null;
 if(body.variationId){const v=account.variations.find(x=>x.id===body.variationId&&!x.retired);if(!v||v.fixtureId!==p.fixtureId||v.activeRoom)fail('That life is unavailable.');p.variationId=v.id;p.character=currentIdentity(v.character,v.fixtureId);p.level=v.level;p.wealth=v.wealth;p.xp=v.xp;p.reputation=publicReputation(v.reputation);p.record={games:v.games??0,escapes:v.escapes??0};}
 else {
  const existing=account.variations.filter(v=>v.fixtureId===p.fixtureId&&!v.retired);
  if(existing.length>=2){const retired=existing.find(v=>v.id===body.retireId&&!v.activeRoom);if(!retired||body.confirmRetire!==true)fail('You have two lives for this profile. Select one to retire explicitly.');p.retireId=retired.id;}
  p.level=1;p.wealth=0;p.xp=0;p.reputation=publicReputation();p.record={games:0,escapes:0};
 }
}
export function prepareLives(room,vaults){
 openWorld(room,vaults,settingOf(room));
 // Validate all selections and duplicate planned use before changing any record.
 const reserved=new Set(),newCounts=new Map();
 for(const p of room.players){const a=vaults[p.accountId];if(!a)fail('Player vault not available.');
   if(p.variationId){const v=a.variations.find(x=>x.id===p.variationId&&!x.retired);if(!v||v.activeRoom||reserved.has(v.id))fail('A selected life is already in use.');reserved.add(v.id)}
   else{const key=a.id+':'+p.fixtureId;const count=a.variations.filter(v=>v.fixtureId===p.fixtureId&&!v.retired&&v.id!==p.retireId).length+(newCounts.get(key)||0);if(count>=2)fail('A player already owns two lives for this profile.');newCounts.set(key,(newCounts.get(key)||0)+1)}
 }
 for(const p of room.players){const a=vaults[p.accountId];let v=a.variations.find(x=>x.id===p.variationId);
   if(!v){if(p.retireId){const old=a.variations.find(x=>x.id===p.retireId);if(old)old.retired=true}
     v={id:randomUUID(),fixtureId:p.fixtureId,character:structuredClone(p.character),level:p.level,xp:p.xp,wealth:p.wealth,reputation:publicReputation(p.reputation),retired:false};a.variations.push(v);p.variationId=v.id}
   if(PLAYED.test(p.fixtureId??'')&&!unlockedOf(a).includes(p.fixtureId))a.unlocked.push(p.fixtureId); // a free pick is used when the game starts
   v.activeRoom=room.code;
 }
}
export function hydrateHistories(room,vaults){
 for(const p of room.players){p.sharedHistory=room.players.filter(x=>x.id!==p.id).map(x=>{const h=vaults[p.accountId].history[p.variationId+'|'+x.variationId];return h?{with:x.variationId,player:x.name,...h}:null}).filter(Boolean)}
}
// A game ended early changes nobody: characters are free again exactly as they were when it started.
export function releaseLives(room,vaults){
 for(const p of room.players){const a=vaults[p.accountId],v=a?.variations.find(x=>x.id===p.variationId);if(!v||v.activeRoom!==room.code)continue;
  v.activeRoom=null;const old=p.retireId&&a.variations.find(x=>x.id===p.retireId);if(old){old.retired=false;a.variations=a.variations.filter(x=>x!==v)}}
}
export function finishLives(room,vaults){
 if(room.vaultSettled||room.phase!=='finished')return;
 for(const p of room.players){const a=vaults[p.accountId];const v=a?.variations.find(x=>x.id===p.variationId);if(!v)continue;
   Object.assign(v,{character:structuredClone(p.character),level:p.level,xp:p.xp,wealth:p.wealth,reputation:publicReputation(p.reputation),activeRoom:null,games:(v.games??0)+1,escapes:(v.escapes??0)+(p.escaped?1:0)});p.record={games:v.games,escapes:v.escapes};
   if((room.rules??1)>=3){bankOf(a);p.banked=p.escaped?Math.max(0,Math.round((p.coin??0)*(room.score?.rate??1))):0;/* a world that scores the night pays on that score */a.bank+=p.banked;p.bank=a.bank}
   for(const other of room.players.filter(x=>x.id!==p.id)){
     const deals=room.proposals.filter(d=>d.status==='accepted'&&[d.from,d.to].includes(p.id)&&[d.from,d.to].includes(other.id));if(!deals.length)continue;
     const key=p.variationId+'|'+other.variationId;const h=a.history[key]||{experiences:0,fulfilled:0,broken:0};
     h.experiences++;h.fulfilled+=deals.filter(d=>d.fulfillment==='fulfilled'||d.kind==='immediate').length;h.broken+=deals.filter(d=>d.fulfillment==='broken').length;a.history[key]=h;
   }
 }
 room.vaultSettled=true;
}
