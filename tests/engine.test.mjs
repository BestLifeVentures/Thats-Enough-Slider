process.env.JIVE_RULES='1'; // these check the rules that games started under before energy
import { lobbyDetails,template } from '../src/characters.mjs';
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
 assert.throws(()=>action(r,p,'Practice Adaptability'),/energy/);
});
test('no elimination before final round, fewer safe impacts only XP, wealth may go negative',()=>{
 const r=game();const [a,b,c]=r.players;
 const original=a.character.capabilities.Reasoning;action(r,a,'Learn Reasoning');
 for(let i=0;i<r.rounds;i++){r.routes[0].progress=r.routes[0].required;setPlan(r,a,'ferry');resolveRound(r,{roll:deterministic});if(i<r.rounds-1)assert.equal(r.phase,'connect')}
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
 const deal=propose(r,a,{to:b.id,coin:30,publicReputation:true});accept(r,b,deal.id);
 while(r.phase==='connect')resolveRound(r,{roll:deterministic});finishLives(r,vaults);const v=owned(account)[0];assert.equal(v.active,false);assert.ok(v.xp>=5);
 const next=createRoom({code:'SECOND',hostName:'A',fast:true});const p=next.players[0];attach(p,account);selectProfile(next,p,'core-0','Balanced');chooseVariation(account,p,{variationId:v.id});assert.equal(p.xp,v.xp);
 assert.equal(p.wealth,v.wealth);assert.equal(p.reputation.wealth,50);assert.ok(Object.keys(account.history).length);
 const newV={...account.variations[0],id:'second-life'};account.variations.push(newV);selectProfile(next,p,'core-0','Balanced');
 assert.throws(()=>chooseVariation(account,p,{}),/two lives/);
 chooseVariation(account,p,{retireId:v.id,confirmRetire:true});assert.equal(p.retireId,v.id);assert.equal(p.reputation.wealth,null);
});

test('reputation is three coarse public perceptions, never inferred from private character attributes or wallet',()=>{
 const r=game(),[a,b,c]=r.players;
 const observed=()=>view(r).players.find(p=>p.id===a.id).reputation;
 assert.deepEqual(observed(),{wealth:null,impact:null,reliability:null});
 a.wealth=987654321;a.coin=1000;
 const secret=propose(r,a,{to:b.id,coin:500});accept(r,b,secret.id);
 assert.equal(observed().wealth,null);
 const shared=propose(r,a,{to:c.id,coin:200,publicReputation:true});
 assert.equal(observed().wealth,null);accept(r,c,shared.id);
 assert.equal(observed().wealth,70);assert.equal(a.coin,300);
 assert.ok(!JSON.stringify(view(r)).includes('987654321'));
 assert.ok(!Object.hasOwn(observed(),'capabilities'));
 // Pending and superseded offers cannot publicly alter perception.
 const pending=propose(r,a,{to:c.id,coin:300,publicReputation:true});decline(r,a,pending.id);
 assert.equal(observed().wealth,70);
});

test('only consented public promises affect reliability; attempting but failing is honoring effort',()=>{
 const r=game(),[a,b,c]=r.players;
 const privateDeal=propose(r,a,{to:b.id,kind:'commitment',effort:1,undertaking:'ferry'});
 accept(r,b,privateDeal.id);
 const publicDeal=propose(r,a,{to:c.id,kind:'conditional',coin:50,effort:1,undertaking:'rescue',publicReputation:true});
 accept(r,c,publicDeal.id);
 action(r,c,'Help coordinate the rescue');
 resolveRound(r,{roll:()=>99});
 assert.equal(privateDeal.fulfillment,'broken');
 assert.equal(publicDeal.fulfillment,'attempted');
 assert.equal(a.reputation.wealth,null);
 assert.equal(b.reputation.reliability,null);
 assert.equal(c.reputation.reliability,60);
 // A subsequent deliberately unfulfilled public effort agreement changes reliability.
 const broken=propose(r,a,{to:c.id,kind:'commitment',effort:1,undertaking:'rescue',publicReputation:true});
 accept(r,c,broken.id);resolveRound(r,{roll:deterministic});
 assert.equal(c.reputation.reliability,50);
});

test('public impact reflects work that changed something, including making room on a finished route',()=>{
 const r=game(),[a,b]=r.players;
 r.routes[0].progress=r.routes[0].required-1;
 action(r,a,'Help repair ferry');resolveRound(r,{roll:deterministic});
 assert.equal(a.reputation.impact,50);
 action(r,b,'Help repair ferry');resolveRound(r,{roll:deterministic});
 assert.ok(b.reputation.impact>0);
});

test('NPC-observed payments stay local; reputation effects depend on the encounter and are bounded',async()=>{
 const {knownReputation,reputationModifier,notePayment}=await import('../src/reputation.mjs');
 const r=game(),[a]=r.players;
 const captain=r.npcs.find(n=>n.id==='captain'),pilot=r.npcs.find(n=>n.id==='pilot');
 captain.coinPreference=2;pilot.coinPreference=0;
 a.coin=2000;assert.equal(reputationModifier(a,captain,'contact'),0);
 action(r,a,'Contact ferry captain, offer 500 Coin');resolveRound(r,{roll:deterministic});
 assert.equal(knownReputation(a,captain).wealth,90);
 assert.equal(knownReputation(a,pilot).wealth,null);
 assert.equal(view(r).players[0].reputation.wealth,null);
 assert.equal(reputationModifier(a,captain,'advance'),0);
 notePayment(a,500);
 assert.ok(reputationModifier(a,captain,'contact')>0);
 assert.ok(reputationModifier(a,pilot,'contact')<0);
 a.reputation={wealth:100,impact:100,reliability:100};
 assert.ok(reputationModifier(a,captain,'contact')<=8);
});

test('alternate opportunities are grounded in one finite world asset, privately discoverable and transferable',async()=>{
 const {knownOpportunities}=await import('../src/world.mjs');
 const r=game(),[a,b,c]=r.players;
 const asset=r.world.candidates[0],source=r.routes.find(x=>x.id===asset.source);
 const key='opportunity-'+asset.id;
 const activate={category:'Create',intent:'activate',target:key,scope:1,spend:0};
 assert.ok(!JSON.stringify(view(r)).includes(asset.name));
 assert.throws(()=>queueAction(r,b,'Organize the '+asset.name,activate),/discovered/);
 assert.throws(()=>setPlan(r,b,asset.id),/Unknown/);
 action(r,a,'Investigate the '+source.name);resolveRound(r,{roll:deterministic});
 // A source can have more than one alternate; first investigation finds the first candidate.
 assert.ok(a.knowledge.some(k=>k.id===key));
 assert.ok(!JSON.stringify(view(r,b)).includes(key));
 assert.ok(!JSON.stringify(view(r)).includes(asset.name));
 const deal=propose(r,a,{to:b.id,information:key});
 assert.ok(!JSON.stringify(view(r,b)).includes(asset.name));
 accept(r,b,deal.id);assert.equal(knownOpportunities(r,b)[0].id,key);
 assert.equal(view(r,b).me.knowledge.find(k=>k.id===key).informed,2);
 action(r,a,'Organize the '+asset.name+' as a safety route');
 action(r,b,'Organize the '+asset.name+' as a safety route');
 resolveRound(r,{roll:deterministic});
 const opened=r.routes.filter(x=>x.id===asset.id);
 assert.equal(opened.length,1);assert.equal(opened[0].capacity,asset.capacity);
 assert.equal(opened[0].required,asset.required);assert.equal(opened[0].progress,0);
 assert.equal(r.ledger.filter(e=>e.type==='route-opened'&&e.route===asset.id).length,1);
 assert.equal([...a.events,...b.events].filter(e=>e.target===key&&e.result==='unavailable').length,1);
 assert.ok(view(r,c).routes.some(x=>x.id===asset.id));
 assert.equal(knownOpportunities(r,a).length,0);
 setPlan(r,c,asset.id);
 action(r,c,'Help advance the '+asset.name);
 resolveRound(r,{roll:deterministic});assert.ok(opened[0].progress>0);
});

test('session-world variation is reproducible with an injected random source and grounded conditions',async()=>{
 const {initializeWorld,worldCondition,conditionDifficulty}=await import('../src/world.mjs');
 const a=game(),b=game(),c=game();const low=(min,max)=>min,high=(min,max)=>max-1;
 initializeWorld(a,low);initializeWorld(b,low);initializeWorld(c,high);
 assert.deepEqual(a.world,b.world);
 assert.notDeepEqual(a.world,c.world);
 assert.equal(a.world.candidates.length,3);
 assert.equal(new Set(a.world.candidates.map(x=>x.id)).size,3);
 const event=worldCondition(a),affected=a.routes.find(r=>r.id===event.source);
 assert.equal(conditionDifficulty(a,affected),event.delta);
 assert.equal(conditionDifficulty(a,a.routes.find(r=>r.id!==event.source)),0);
 assert.equal(view(a).condition,event.text);
 assert.equal(view(a).world,undefined);
 const ready=affected.progress=affected.required;
 resolveRound(a,{roll:deterministic});
 assert.equal(affected.progress,ready); // Conditions cannot silently undo completed work.
 assert.equal(view(a).condition,worldCondition(a).text);
});

test('resource-assisted actions reserve actual assets; cannot promise or sell the same piece twice',()=>{
 const r=game(),[a,b]=r.players;
 a.inventory.equipment=2;r.routes[0].progress=0;r.routes[0].required=8;
 const original=a.inventory.equipment;
 const job=action(r,a,'Help repair the Harbor ferry; use 2 equipment');
 assert.equal(job.resourceUse.quantity,2);
 assert.throws(()=>action(r,a,'Help repair the Harbor ferry; use 1 equipment'),/committed/);
 const deal=propose(r,a,{to:b.id,resource:'equipment',quantity:1});assert.throws(()=>accept(r,b,deal.id),/committed/);
 cancelAction(r,a,job.id);accept(r,b,deal.id);
 assert.equal(a.inventory.equipment,original-1);
 action(r,a,'Help repair the Harbor ferry; use 1 equipment');
 resolveRound(r,{roll:deterministic});
 assert.equal(a.inventory.equipment,0);
 assert.equal(r.ledger.filter(e=>e.type==='resource-use').reduce((sum,e)=>sum+e.quantity,0),1);
 assert.ok(r.routes[0].progress>=2);
});

test('limited stock cannot be copied by simultaneous acquisitions or charge the unsuccessful player',()=>{
 const r=game(),[a,b]=r.players;
 const stock=r.world.stock.captain;stock.equipment=1;
 r.npcs.find(n=>n.id==='captain').coinPreference=2;
 const count=a.inventory.equipment+b.inventory.equipment,coins=a.coin+b.coin;
 action(r,a,'Acquire equipment for Harbor ferry; offer 25 Coin');
 action(r,b,'Acquire equipment for Harbor ferry; offer 25 Coin');
 resolveRound(r,{roll:deterministic});
 assert.equal(stock.equipment,0);
 assert.equal(a.inventory.equipment+b.inventory.equipment,count+1);
 assert.equal(a.coin+b.coin,coins-25);
 assert.equal([...a.events,...b.events].filter(e=>e.intent==='acquire'&&e.result==='unavailable').length,1);
 assert.equal(r.ledger.filter(e=>e.type==='resource-acquired').length,1);
});

test('resource spend is only applied to useful progress, not lost on failure or completed routes',()=>{
 const r=game(),[a]=r.players;
 a.inventory.equipment=2;
 action(r,a,'Help advance the Harbor ferry; use 1 equipment');resolveRound(r,{roll:()=>99});
 assert.equal(a.inventory.equipment,2);
 r.routes[0].progress=r.routes[0].required;
 action(r,a,'Help advance the Harbor ferry; use 1 equipment');resolveRound(r,{roll:deterministic});
 assert.equal(a.inventory.equipment,2);
});

test('player-described approaches change relevant attributes without a free skill or invented default approach',async()=>{
 const {weightedAttributeScore}=await import('../src/approach.mjs');
 const r=game(),[a]=r.players;
 const practical=action(r,a,'Help advance the Harbor ferry by repairing tools');
 const relational=action(r,a,'Help advance the Harbor ferry by talking to the crew');
 assert.equal(practical.method,'practical');assert.equal(relational.method,'relational');
 const attrs=['Resourcefulness','Execution','Creativity'];
 const value=k=>({...a.character.capabilities,...a.character.personality})[k];
 assert.notEqual(weightedAttributeScore('advance',practical.method,attrs,value),weightedAttributeScore('advance',relational.method,attrs,value));
 const unspecified=queueAction(r,a,'Help advance the ferry',{category:'Create',intent:'advance',target:'ferry',scope:1,method:'inventive',spend:0});
 assert.equal(unspecified.method,null);
});

test('the next round responds to what the table actually did, without changing routes or deadlines',async()=>{
 const {worldCondition,conditionDifficulty}=await import('../src/world.mjs');
 const r=game(),[a,b,c]=r.players;const ferry=r.routes[0];
 ferry.progress=0;ferry.required=8;ferry.capacity=1;
 [a,b,c].forEach(p=>setPlan(r,p,'ferry'));
 resolveRound(r,{roll:deterministic});
 assert.equal(worldCondition(r).routeId,'ferry');
 assert.equal(conditionDifficulty(r,ferry),5);
 assert.equal(ferry.capacity,1);assert.equal(ferry.progress,0);
 [b,c].forEach(p=>setPlan(r,p,'rescue'));r.routes[1].capacity=3;
 action(r,a,'Help advance the Harbor ferry; substantial effort');
 resolveRound(r,{roll:deterministic});
 assert.equal(worldCondition(r).routeId,'ferry');
 assert.equal(conditionDifficulty(r,ferry),-4);
 assert.equal(ferry.capacity,1);assert.ok(ferry.progress>=2);
});

test('named collection has exact approved Coin envelope and seasonal access without leaked private charts',()=>{
 const r=createRoom({code:'NAMED1',hostName:'A',christmas:true,fast:true});
 for(let i=1;i<8;i++)addPlayer(r,'Player '+i);
 const entries=[['core-0','Kai',250],['core-1','Maya',400],['core-2','Ellis',800],['core-3','Joe',40],['core-4','Austin',350],['core-5','Fiona',300],['christmas-0','Santa',520],['christmas-1','Elf',180]];
 const roster=view(r).roster.filter(x=>x.collection!=='Guest');
 assert.deepEqual(roster.map(x=>x.name),entries.map(x=>x[1]));
 assert.ok(roster.every(x=>x.portrait.startsWith('/art/characters/')&&!x.unapproved));
 assert.ok(roster.every(x=>!('capabilities' in x)&&!('startingCoin' in x)&&!('background' in x)));
 const seen=lobbyDetails(template('core-3'));assert.equal(seen.coin,40);assert.deepEqual(seen.strengths,['Resourcefulness','Execution','Creativity']);assert.match(seen.background,/repair/);assert.equal(seen.charts.capabilities.Resourcefulness,83);
 r.players.forEach((p,i)=>selectProfile(r,p,entries[i][0],'Balanced'));startRoom(r);
 for(const [i,p] of r.players.entries()){
   assert.equal(p.character.name,entries[i][1]);assert.equal(p.coin,entries[i][2]);
   assert.ok(p.objectives.find(o=>o.id==='Security').threshold>p.startingCoin);
   assert.equal(Object.keys(p.character.capabilities).length,6);
 }
 const board=JSON.stringify(view(r));assert.ok(!board.includes('startingCoin'));assert.ok(!board.includes('motivations'));assert.ok(!board.includes('background'));
 assert.equal(view(r,r.players[3]).me.character.name,'Joe');assert.equal(view(r,r.players[3]).me.coin,40);
 const normal=createRoom({code:'NAMED2',hostName:'A'});assert.throws(()=>selectProfile(normal,normal.players[0],'christmas-0','Balanced'),/not available/);
 assert.equal(view(normal).roster.filter(x=>x.collection==='Core').length,6);
});

test('continuing a legacy fixture keeps earned stats and applies current identity metadata',()=>{
 const r=createRoom({code:'LEGACY',hostName:'A'}),p=r.players[0],account=accountFor({});
 attach(p,account);selectProfile(r,p,'core-0','Balanced');
 const legacy=structuredClone(p.character);legacy.name='Test profile A';legacy.startingCoin=220;legacy.capabilities.Reasoning=96;delete legacy.portrait;
 account.variations.push({id:'legacy-life',fixtureId:'core-0',character:legacy,level:5,xp:178,wealth:45,reputation:{wealth:null,impact:60,reliability:null},retired:false});
 chooseVariation(account,p,{variationId:'legacy-life'});
 assert.equal(p.character.name,'Kai');assert.equal(p.character.portrait,'/art/characters/kai.webp');assert.equal(p.character.startingCoin,250);assert.equal(p.character.capabilities.Reasoning,96);assert.equal(p.level,5);assert.equal(p.wealth,45);
 assert.equal(owned(account)[0].name,'Kai');
});

test('a shared starting lead has one stable record and accurate informed count',()=>{
 const r=game(12),[a,b]=r.players;
 const lead=a.knowledge[0];
 assert.equal(view(r,a).me.knowledge[0].informed,3);
 assert.equal(r.players[4].knowledge[0].id,lead.id);
 const d=propose(r,a,{to:b.id,information:lead.id});
 accept(r,b,d.id);
 assert.equal(view(r,a).me.knowledge[0].informed,4);
 const duplicate=propose(r,a,{to:r.players[4].id,information:lead.id});accept(r,r.players[4],duplicate.id);
 assert.equal(r.players[4].knowledge.length,1);
 assert.equal(view(r,a).me.knowledge[0].informed,4);
});

test('readiness scales with route capacity, duration and table action capacity',async()=>{
 const {requiredReadiness}=await import('../src/world.mjs');
 const small=game(3),large=game(12);
 assert.ok(requiredReadiness(large,8,5)>requiredReadiness(small,2,5));
 const short=requiredReadiness(large,8,5);
 large.rounds=8;
 assert.ok(requiredReadiness(large,8,5)>short);
 assert.ok(requiredReadiness(large,8,5,true)<requiredReadiness(large,8,5));
 for(const route of small.routes)assert.ok(route.required>=4);
});
test('extra work on a finished route adds at most two places, then is refused before time is spent',()=>{
 const r=game(),a=r.players[0],route=r.routes[0];route.progress=route.required;
 const places=route.capacity;let refused=false;
 for(let i=0;i<40&&r.phase==='connect';i++){try{action(r,a,'Help advance ferry')}catch(e){assert.match(e.message,/finished and as full/);refused=true;break}r.round=1;resolveRound(r,{roll:deterministic})}
 assert.ok(refused);assert.equal(route.capacity,places+2);
});
test('time is returned when a finished route has no more room to make',()=>{
 const r=game(),a=r.players[0],route=r.routes[0];action(r,a,'Help advance ferry');const normal=a.ap;
 route.progress=route.required;route.placesAdded=2;resolveRound(r,{roll:deterministic});
 assert.equal(a.ap,normal+1);resolveRound(r,{roll:deterministic});assert.equal(a.ap,normal);
});
test('work on a completed route does not consume coin',()=>{
 const r=game(),a=r.players[0],route=r.routes[0];route.progress=route.required;
 const before=a.coin;action(r,a,'Help advance ferry; spend 10 Coin');resolveRound(r,{roll:deterministic});
 assert.equal(a.coin,before);
});

import { applyTurn,cleanPerson,ideaLimit } from '../src/master.mjs';
import { bond,noteBroken,noteKept,standing,teamBonus } from '../src/bonds.mjs';
import { mentioned } from '../src/ai.mjs';
const table=()=>{const r=createRoom({code:'ABCDEF',hostName:'A',duration:45});for(const n of ['B','C'])addPlayer(r,n);r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);return r};
const invent=(name='Barn raft')=>({category:'Create',intent:'invent',scope:2,spend:0,method:'inventive',idea:{name,about:'A raft lashed from barn beams.',way:'sea',places:9}});
test('a broken promise ends trust until it is made good, and a kept one builds it',()=>{
 const r=table(),[a,b]=r.players;noteKept(r,a.id,b.id);noteKept(r,b.id,a.id);assert.equal(bond(r,a.id,b.id).trust,2);assert.ok(teamBonus(r,a.id,b.id)>4);
 noteBroken(r,b.id,a.id);assert.equal(teamBonus(r,a.id,b.id),0);assert.ok(standing(r,b).points<0);assert.equal(standing(r,a).owed.length,0);
 noteKept(r,b.id,a.id);assert.equal(bond(r,a.id,b.id).wronged,null);assert.equal(standing(r,b).points,0);assert.ok(teamBonus(r,a.id,b.id)>0);
});
test('players can invent a way out: small, unfinished and limited in number',()=>{
 const r=table(),p=r.players[0];queueAction(r,p,'Build a raft',invent());resolveRound(r,{roll:()=>10});
 const mine=r.routes.find(x=>x.invented);assert.equal(mine.capacity,1);assert.ok(mine.progress<mine.required);
 let made=1;for(const q of r.players){try{queueAction(r,q,'Another',invent('Plan '+q.name));made++}catch{}}assert.equal(made,ideaLimit(3));
 assert.throws(()=>queueAction(r,p,'Teleport',{...invent(),idea:null,clarify:'Not here.'}),/Not here/);
});
test('people the game master brings are priced fairly and private ones stay private',()=>{
 const r=table(),[a,b]=r.players;
 assert.equal(cleanPerson(r,{role:'Ox',interest:'free stuff'}),null);
 applyTurn(r,{notes:{[a.id]:'You hear the pump turning over again in the dark.',nobody:'x'},newcomer:{role:'Net mender',interest:'Nets that hold in weather',route:'ferry',wants:{kind:'coin',amount:-5},gives:{kind:'place',amount:50},onlyFor:a.id},turn:{route:'air',effect:'win',text:'The plane is ready for everyone now.'}});
 const n=r.npcs.at(-1);assert.equal(n.gives.amount,1);assert.ok(n.wants.amount>=80);
 assert.ok(view(r,a).npcs.some(x=>x.id===n.id));for(const other of [view(r,b),view(r)]){assert.ok(!JSON.stringify(other).includes('Net mender'));assert.ok(!JSON.stringify(other).includes('pump turning'))}
 assert.ok(!r.world.conditions.some(c=>/plane is ready/.test(c.text)));
 a.coin=300;const before=r.routes.find(x=>x.id==='ferry').capacity;queueAction(r,a,'Pay',{category:'Engage',intent:'trade',npc:n.id});
 assert.throws(()=>queueAction(r,b,'Pay',{category:'Engage',intent:'trade',npc:n.id}),/met/);
 resolveRound(r);assert.equal(r.routes.find(x=>x.id==='ferry').capacity,before+1);assert.equal(r.npcs.find(x=>x.id===n.id).done,true);assert.equal(a.coin,300-n.wants.amount);
});

const improvise=ruling=>({category:'Create',intent:'improvise',ruling:{route:null,who:null,goods:'supplies',skills:['Creativity'],odds:'likely',effort:1,means:'It works.',...ruling}});
test('unusual ideas have a real, bounded effect for one round and cannot be faked by the AI',()=>{
 const r=table(),[a,b,c]=r.players;
 for(let i=0;i<3;i++)queueAction(r,[a,b,c][i],'Cook for everyone',improvise({effect:'morale',effort:2}));
 queueAction(r,a,'Set B up',improvise({effect:'help',who:b.id}));queueAction(r,b,'Sell carvings',improvise({effect:'coin'}));
 assert.throws(()=>queueAction(r,c,'Win',improvise({effect:'win'})),/different on the island/);
 assert.throws(()=>queueAction(r,c,'Help myself',improvise({effect:'help',who:c.id})),/different on the island/);
 assert.throws(()=>queueAction(r,c,'Rob B',{...improvise({effect:'steal'}),clarify:'You could trade for it.'}),/trade/);
 const goats=queueAction(r,c,'Goats with glow sticks mark the runway',improvise({effect:'work',route:'air',means:'A pilot can see the runway.'}));assert.equal(goats.intent,'advance');assert.equal(goats.target,'air');assert.equal(goats.ruling.odds,'likely');
 const coin=b.coin;resolveRound(r,{roll:()=>5});
 assert.equal(r.lift.amount,10);assert.ok(r.routes.find(x=>x.id==='air').contributors[c.id]>0);assert.equal(r.lift.round,2);assert.equal(b.boost.round,2);assert.ok(b.coin-coin<=70&&b.coin>coin);assert.ok(bond(r,a.id,b.id).trust>0);
 assert.ok(b.privateUpdates.some(t=>/helped you out/.test(t)));
 applyTurn(r,{notes:{},memory:'Maya hides the skiff'});assert.ok(!JSON.stringify([view(r),view(r,a)]).includes('skiff'));
});
test('each player sees what their action did and what moved; a private note is private until shared',()=>{
 const r=createRoom({code:'RECAP1',hostName:'Miles'});addPlayer(r,'Jane');addPlayer(r,'Kara Morrow');r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);
 const [a,b,c]=r.players;queueAction(r,a,'Repair the ferry engine',{category:'Create',intent:'advance',target:'ferry',scope:1});
 a.note='The captain is hiding a second key.';
 assert.equal(view(r,b).sharedNotes.length,0);assert.ok(!JSON.stringify(view(r,b)).includes('second key'));assert.ok(!JSON.stringify(view(r)).includes('second key'));
 a.noteShared=true;assert.match(view(r,b).sharedNotes[0].text,/second key/);
 resolveRound(r,{roll:()=>1});
 const did=view(r,a).me.lastActions[0];assert.equal(did.text,'Repair the ferry engine');assert.ok(did.detail);assert.ok(did.gain>0);assert.match(did.on,/ferry/i);
 assert.equal(view(r,b).me.lastActions.length,0);const last=view(r,b).last;assert.equal(last.round,1);assert.ok(last.routes.find(x=>x.id==='ferry').to>last.routes.find(x=>x.id==='ferry').from);
 assert.ok(!JSON.stringify(view(r,b)).includes('Repair the ferry engine'));assert.equal(view(r,a).me.noteShared,false);
 for(const n of view(r,c).npcs)assert.ok(n.knownBy>=1&&n.knownBy<=3);
});
test('a deal finds the player by name, first name or character, and never guesses between two',()=>{
 const people=[{id:'1',name:'Jane',character:'Santa'},{id:'2',name:'Kara Morrow',character:'Ellis'}];
 assert.equal(mentioned(people,'I will give kara 50 coin'),'2');assert.equal(mentioned(people,"Ellis's help for 20 coin"),'2');assert.equal(mentioned(people,'Pay Santa.'),'1');
 assert.equal(mentioned(people,'Jane and Kara both'),'');assert.equal(mentioned(people,'Janet might'),'');
});
test('every quick move is understood without the AI and costs the one point its button says',()=>{
 for(let n=0;n<8;n++){const r=createRoom({code:'QUICK'+n,hostName:'A'});addPlayer(r,'B');addPlayer(r,'C');r.players.forEach((p,i)=>selectProfile(r,p,'core-'+((i+n)%6),'Balanced'));startRoom(r);
  for(const p of r.players)for(const t of view(r,p).me.opportunities){const a=queueAction(r,p,t,localInterpret(t,r,p));assert.equal(a.ap,1,t);assert.equal(view(r,p).me.actions.length,1);cancelAction(r,p,a.id)}
 }
});
