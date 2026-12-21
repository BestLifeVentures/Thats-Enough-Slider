import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,addPlayer,selectProfile,startRoom,view,propose,accept,decline,queueAction,localInterpret,setPlan,resolveRound,cancelAction} from '../src/engine.mjs';
import {accountFor,attach,chooseVariation,prepareLives,finishLives,owned,hydrateHistories} from '../src/vault.mjs';
function game(count=3){
 const r=createRoom({code:'TEST01',hostName:'Jo',duration:30,fast:true});
 for(let i=1;i<count;i++)addPlayer(r,'Player '+i);
 r.players.forEach((p,i)=>selectProfile(r,p,i<6?'core-'+i:'guest-'+(i-6),'Balanced'));startRoom(r);return r;
}
const deterministic=()=>4;
function action(r,p,text){return queueAction(r,p,text,localInterpret(text,r,p))}
test('room supports twelve players, unique profiles, one seasonal duplicate',()=>{
 const r=game(12);assert.equal(r.players.length,12);assert.equal(r.players[0].ap,2);
 const lobby=createRoom({code:'TEST02',hostName:'A',christmas:true});const b=addPlayer(lobby,'B'),c=addPlayer(lobby,'C');
 selectProfile(lobby,lobby.players[0],'core-0','Balanced');selectProfile(lobby,b,'core-0','Balanced');
 assert.throws(()=>selectProfile(lobby,c,'core-0','Balanced'),/taken/);
});
test('private facts, player tokens, wealth and scoring weights never leak via board or other player',()=>{
 const r=game();const [a,b]=r.players;const publicJson=JSON.stringify(view(r));const otherJson=JSON.stringify(view(r,b));
 for(const hidden of [a.token,a.knowledge[0].text,a.knowledge[0].id]){assert.ok(!publicJson.includes(hidden));assert.ok(!otherJson.includes(hidden))}
 assert.equal(view(r,a).me.knowledge[0].informed,1);assert.ok(!view(r).me);assert.equal(view(r,a).me.objectives.reduce((s,o)=>s+o.points,0),45);
});
test('first accepted proposal wins, contradictory pending offers canceled; new exact terms possible',()=>{
 const r=game(),[a,b]=r.players;
 const x=propose(r,a,{to:b.id,coin:175});
 const y=propose(r,b,{to:a.id,requestCoin:200});
 accept(r,b,x.id);assert.equal(y.status,'conflicted');assert.throws(()=>accept(r,a,y.id),/no longer/);
 assert.equal(a.coin,a.startingCoin-175);assert.equal(b.coin,b.startingCoin+175);
 const z=propose(r,b,{to:a.id,coin:25});accept(r,a,z.id);assert.equal(z.status,'accepted');
});
test('pending terms can be edited, stale version cannot execute',()=>{
 const r=game(),[a,b]=r.players;const x=propose(r,a,{to:b.id,coin:100});const y=propose(r,a,{to:b.id,coin:150,replace:x.id});
 assert.throws(()=>accept(r,b,x.id),/no longer/);accept(r,b,y.id);assert.equal(a.coin,a.startingCoin-150);
});
test('info not visible before consent and counted only after verified transfer',()=>{
 const r=game(),[a,b]=r.players;const info=a.knowledge[0];const d=propose(r,a,{to:b.id,information:info.id});
 assert.ok(!JSON.stringify(view(r,b)).includes(info.text));accept(r,b,d.id);
 assert.ok(view(r,b).me.knowledge.some(k=>k.id===info.id&&k.informed===2));assert.ok(!JSON.stringify(view(r)).includes(info.text));
});
test('double-spend and oversubscribed effort are rejected atomically',()=>{
 const r=game(),[a,b,c]=r.players;
 const x=propose(r,a,{to:b.id,coin:150}),y=propose(r,a,{to:c.id,coin:150});accept(r,b,x.id);assert.throws(()=>accept(r,c,y.id),/Coin/);
 const x2=propose(r,b,{to:c.id,kind:'commitment',effort:3,undertaking:'ferry'});accept(r,c,x2.id);
 const y2=propose(r,a,{to:c.id,kind:'commitment',effort:2,undertaking:'rescue'});assert.throws(()=>accept(r,c,y2.id),/effort/);
});
test('conditional payment releases on failure; upfront promise can be broken',()=>{
 const r=game(),[a,b,c]=r.players;
 const x=propose(r,a,{to:b.id,kind:'conditional',coin:50,effort:1,undertaking:'ferry'});accept(r,b,x.id);
 const y=propose(r,a,{to:c.id,kind:'commitment',coin:25,effort:1,undertaking:'rescue'});accept(r,c,y.id);
 resolveRound(r,{roll:()=>99});assert.equal(x.fulfillment,'broken');assert.equal(a.coin,a.startingCoin-25);assert.equal(c.coin,c.startingCoin+25);
});
test('conditional payment executes only once and only on verified effort',()=>{
 const r=game(),[a,b,c]=r.players;
 const x=propose(r,a,{to:b.id,kind:'conditional',coin:50,effort:1,undertaking:'ferry'});accept(r,b,x.id);
 const y=propose(r,c,{to:b.id,kind:'conditional',coin:50,effort:1,undertaking:'ferry'});accept(r,b,y.id);
 action(r,b,'Help repair the ferry');resolveRound(r,{roll:deterministic});
 assert.equal(x.fulfillment,'fulfilled');assert.equal(y.fulfillment,'broken');assert.equal(b.coin,b.startingCoin+50);
});
test('AP enforced, queued actions may be canceled, explicit spend required',()=>{
 const r=game(),[p]=r.players;
 assert.throws(()=>queueAction(r,p,'Repair ferry',{category:'Create',intent:'advance',target:'ferry',scope:1,spend:100}),/exact Coin/);
 const a=action(r,p,'Help repair ferry');cancelAction(r,p,a.id);assert.equal(view(r,p).me.ap,4);
 for(let i=0;i<4;i++)action(r,p,'Learn Reasoning');
 assert.throws(()=>action(r,p,'Practice Adaptability'),/AP/);
});
test('no elimination before final round, fewer safe impacts only XP, wealth may go negative',()=>{
 const r=game();const [a,b,c]=r.players;
 const original=a.character.capabilities.Reasoning;action(r,a,'Learn Reasoning');
 for(let i=0;i<r.rounds;i++){r.routes[0].progress=5;setPlan(r,a,'ferry');resolveRound(r,{roll:deterministic});if(i<r.rounds-1)assert.equal(r.phase,'connect')}
 assert.equal(r.phase,'finished');assert.ok(a.character.capabilities.Reasoning>original);
 const x=r.results.find(x=>x.playerId===a.id);assert.equal(x.teamMultiplier,1/9);assert.ok(x.base>=5);assert.ok(x.score>0);assert.equal(b.wealth,-b.startingCoin);assert.equal(c.escaped,false);
 assert.ok(r.results.every(x=>x.xp>=5));
});
test('motivational point weights locked during session while attributes develop',()=>{
 const r=game(),[p]=r.players;const before=p.objectives.map(x=>x.points);const original=p.character.motivations.Connection;
 action(r,p,'Reflect on Connection');resolveRound(r,{roll:deterministic});
 assert.deepEqual(p.objectives.map(x=>x.points),before);assert.ok(p.character.motivations.Connection>original);
});
test('persistent life ownership, history and third variation restriction',()=>{
 const vaults={};const r=createRoom({code:'FIRST1',hostName:'A',fast:true,duration:30});const b=addPlayer(r,'B'),c=addPlayer(r,'C');
 r.players.forEach((p,i)=>{const a=accountFor(vaults);attach(p,a);selectProfile(r,p,'core-'+i,'Balanced');chooseVariation(a,p,{})});
 prepareLives(r,vaults);startRoom(r);hydrateHistories(r,vaults);
 const a=r.players[0],account=vaults[a.accountId];
 const deal=propose(r,a,{to:b.id,coin:30});accept(r,b,deal.id);
 while(r.phase==='connect')resolveRound(r,{roll:deterministic});finishLives(r,vaults);const v=owned(account)[0];assert.equal(v.active,false);assert.ok(v.xp>=5);
 const next=createRoom({code:'SECOND',hostName:'A',fast:true});const p=next.players[0];attach(p,account);selectProfile(next,p,'core-0','Balanced');chooseVariation(account,p,{variationId:v.id});assert.equal(p.xp,v.xp);
 assert.equal(p.wealth,v.wealth);assert.ok(Object.keys(account.history).length);
 const newV={...account.variations[0],id:'second-life'};account.variations.push(newV);selectProfile(next,p,'core-0','Balanced');
 assert.throws(()=>chooseVariation(account,p,{}),/two lives/);
 chooseVariation(account,p,{retireId:v.id,confirmRetire:true});assert.equal(p.retireId,v.id);
});
