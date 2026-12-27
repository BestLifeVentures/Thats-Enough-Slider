import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,addPlayer,selectProfile,startRoom,view,queueAction,localInterpret,tick,chanceOf,roster,savedAfter,commitPlan,TEMPER} from '../src/engine.mjs';
import {STAGES} from '../src/stages.mjs';
import {summaryOf,tenProfiles,template,lobbyDetails,publicIdentity,CAPABILITIES,PERSONALITY,MOTIVATIONS,STYLES} from '../src/characters.mjs';
import {energyCost,SAVING_CAP,characterSaving} from '../src/energy.mjs';
import {accountFor,attach,chooseVariation,prepareLives,finishLives,owned,cards} from '../src/vault.mjs';
const T0=1_000_000_000_000,ORIGINS=['origin-mushroom','origin-toaster','origin-otter','origin-cactus','origin-owl','origin-fox','origin-robot','origin-octopus'];
function game(ids=ORIGINS.slice(0,3),opts={}){
 const r=createRoom({code:'CHARS1',hostName:'Jo',duration:45,now:T0,...opts});for(let i=1;i<ids.length;i++)addPlayer(r,'P'+i);
 r.players.forEach((p,i)=>selectProfile(r,p,ids[i],'Balanced'));startRoom(r,T0);r.world.conditions=[];r.deadline=T0+r.roundMs;r.stormAt=T0+r.rounds*r.roundMs;return r;
}
const say=(r,p,text,over={})=>queueAction(r,p,text,{...localInterpret(text,r,p),...over});
const who=(r,name)=>r.players.find(p=>p.character.name===name),sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
test('the ten are in: eight Origins always, Santa and Elf in season, each with a full sheet, a defining skill and a story',()=>{
 const ten=tenProfiles(true);assert.deepEqual(ten.map(c=>c.name),['Mushroom','Toaster','Otter','Cactus','Owl','Fox','Robot','Octopus','Santa','Elf']);
 assert.deepEqual(tenProfiles().map(c=>c.collection),Array(8).fill('Origins'));
 const coin={Mushroom:300,Toaster:250,Otter:500,Cactus:350,Owl:450,Fox:400,Robot:350,Octopus:300,Santa:600,Elf:200};
 for(const c of ten){
  assert.deepEqual(Object.keys(c.capabilities),CAPABILITIES);assert.deepEqual(Object.keys(c.personality),PERSONALITY);assert.deepEqual(Object.keys(c.motivations),MOTIVATIONS);assert.deepEqual(Object.keys(c.workStyles),STYLES);
  for(const v of [...Object.values(c.capabilities),...Object.values(c.personality),...Object.values(c.motivations),...Object.values(c.workStyles)])assert.ok(Number.isInteger(v)&&v>=0&&v<=100);
  assert.equal(c.startingCoin,coin[c.name]);assert.ok(c.skill.name&&c.skill.explain);assert.ok(c.background.length>120);assert.ok(!/\b(she|he|her|his|him)\b/i.test(c.background+c.development),c.name);
 }
 // Spot checks against the sheets as supplied.
 const by=n=>ten.find(c=>c.name===n);assert.equal(by('Owl').capabilities.Reasoning,88);assert.equal(by('Cactus').personality.Assertiveness,91);assert.equal(by('Santa').motivations.Contribution,95);assert.equal(by('Elf').workStyles.Constructing,92);assert.equal(by('Robot').workStyles.Promoting,32);assert.equal(by('Fox').capabilities.Execution,34);
 // Comparable overall potential, not identical profiles.
 const totals=ten.map(c=>sum(c.capabilities));assert.ok(Math.max(...totals)-Math.min(...totals)<=40,totals.join(' '));assert.ok(new Set(ten.map(c=>JSON.stringify(c.capabilities))).size===10);
});
test('portraits point at the supplied pictures: all ten on Cloudinary, the scene versions for Santa and Elf',()=>{
 const ten=tenProfiles(true),art=Object.fromEntries(ten.map(c=>[c.name,c.portrait]));
 for(const n of ['Mushroom','Toaster','Otter','Cactus','Owl','Fox','Robot'])assert.match(art[n],new RegExp('^https://res\\.cloudinary\\.com/dj0spw2w8/image/upload/[\\w,]+/BLV%20Assets/Jive%20Life/Origins/'+n.toLowerCase()+'-evolved\\.png$'));
 assert.match(art.Octopus,/Origins\/octopus-evolved\.webp$/);assert.match(art.Santa,/Seasonal\/santa-evolved\.webp$/);assert.match(art.Elf,/Seasonal\/elf-evolved\.webp$/);
});
test('lives saved with the people from before the ten are no longer shown or offered',()=>{
 const account=accountFor({},null);account.variations.push({id:'old1',fixtureId:'core-4',character:template('core-4'),level:1,xp:0,wealth:0,retired:false},{id:'old2',fixtureId:'christmas-1',character:template('christmas-1'),level:1,xp:0,wealth:0,retired:false},{id:'new1',fixtureId:'origin-fox',character:template('origin-fox'),level:2,xp:0,wealth:0,retired:false});
 assert.deepEqual(owned(account).map(v=>v.name),['Fox']);assert.deepEqual(cards(account).map(v=>v.name),['Fox']);assert.equal(account.variations.length,3);
});
test('a new game offers the ten; a game on rounds keeps the people it began with',()=>{
 const now=createRoom({code:'NEWTEN',hostName:'A'}),old=createRoom({code:'OLDSIX',hostName:'A',rules:2}),season=createRoom({code:'SEASON',hostName:'A',christmas:true});
 assert.deepEqual(roster(now).filter(c=>c.collection!=='Guest').map(c=>c.name),['Mushroom','Toaster','Otter','Cactus','Owl','Fox','Robot','Octopus']);
 assert.deepEqual(roster(old).filter(c=>c.collection!=='Guest').map(c=>c.name),['Kai','Maya','Ellis','Joe','Austin','Fiona']);
 assert.deepEqual(roster(season).filter(c=>c.collection==='Seasonal').map(c=>c.name),['Santa','Elf']);
 assert.throws(()=>selectProfile(now,now.players[0],'core-0','Balanced'),/not available/);assert.equal(template('core-0').name,'Kai'); // an old life is kept, not turned into someone else
 assert.equal(roster(now).filter(c=>c.collection==='Guest').length,6);assert.equal(template('seat-0').skill,null);
});
test('others see the name, picture and defining skill; the numbers stay private',()=>{
 const r=game(),a=r.players[0],seen=JSON.stringify(view(r,r.players[1]).players.find(x=>x.id===a.id))+JSON.stringify(view(r).players);
 assert.match(seen,/Choose Your Story/);assert.ok(!seen.includes('"Reasoning"'));assert.ok(!seen.includes('workStyles'));assert.ok(!seen.includes('"Freedom"'));
 assert.deepEqual(publicIdentity(a.character).skill,{name:'Choose Your Story',explain:a.character.skill.explain});
 assert.equal(view(r,a).me.character.capabilities.Creativity,82);assert.equal(view(r,a).me.workStyles.find(w=>w.style==='Altering').rating,84);
 assert.equal(lobbyDetails(a.character).skill.name,'Choose Your Story');
});
test('Toaster: everything costs a little less, on top of work style, inside the ceiling',()=>{
 const toaster=template('origin-toaster'),plain={...toaster,energy:undefined};
 for(const s of STYLES)assert.ok(energyCost({intent:'improvise',style:s,character:toaster}).cost<=energyCost({intent:'improvise',style:s,character:plain}).cost,s);
 assert.ok(energyCost({intent:'develop',character:toaster}).cost<energyCost({intent:'develop',character:plain}).cost);
 assert.ok(characterSaving(toaster,'Sustaining').saving<=SAVING_CAP);
 // Over a session that is about three more actions, not double.
 const per=c=>energyCost({intent:'advance',style:'Constructing',character:c}).cost;assert.ok(per(toaster)<per(plain)&&per(plain)/per(toaster)<1.2);
});
test('each defining skill leans the odds only at the kind of work it is about, and never past ten points',()=>{
 const r=game(ORIGINS);for(const p of r.players)p.knowledge=[];
 const odds=(name,stage,on=true)=>{const p=who(r,name),k=p.character.skill;if(!on)p.character.skill=null;const c=chanceOf(r,p,{intent:'advance',target:'air',stage,scope:1,spend:0,bare:true},false);p.character.skill=k;return c};
 // Measured where neither end of the scale is in the way.
 for(const p of r.players)for(const k of [...CAPABILITIES,...PERSONALITY])(k in p.character.capabilities?p.character.capabilities:p.character.personality)[k]=55;
 const lean=(name,stage)=>Math.round((odds(name,stage)-odds(name,stage,false))*10)/10;
 assert.equal(lean('Otter','win'),7);assert.equal(lean('Otter','build'),0);assert.equal(lean('Owl','size'),9);assert.equal(lean('Cactus','gather'),7);
 assert.equal(lean('Fox','design'),5);assert.equal(lean('Robot','build'),6);assert.equal(lean('Octopus','design'),7);
 assert.equal(lean('Toaster','build'),0);assert.equal(lean('Mushroom','design'),0); // theirs are not about odds
 const robot=who(r,'Robot');robot.character.skill.stages={build:50};assert.equal(lean('Robot','build'),10); // however it is stacked
});
test('Octopus: a condition that makes work harder bites half as hard; one that helps, helps in full',()=>{
 const r=game(['origin-octopus','origin-owl','origin-fox']),o=r.players[0],job={intent:'advance',target:'ferry',scope:1,spend:0};o.knowledge=[];
 const calm=chanceOf(r,o,job,false);r.world.conditions[0]={source:'ferry',delta:8,text:'x'};const rough=chanceOf(r,o,job,false);
 const k=o.character.skill;o.character.skill=null;const roughPlain=chanceOf(r,o,job,false);o.character.skill=k;
 assert.ok(Math.abs((calm-rough)-(calm-roughPlain)/2)<.01);
 r.world.conditions[0]={source:'ferry',delta:-6,text:'x'};const good=chanceOf(r,o,job,false);o.character.skill=null;assert.equal(chanceOf(r,o,job,false),good);
});
test('Mushroom learns more from reflecting and from a failed try; a setback dents confidence a little for anyone',()=>{
 const r=game(['origin-mushroom','origin-toaster','origin-otter']),[m,t]=r.players;m.character.capabilities.Reasoning=t.character.capabilities.Reasoning=50;
 const a=say(r,m,'Learn Reasoning'),b=say(r,t,'Learn Reasoning');tick(r,Math.max(a.endsAt,b.endsAt),()=>30);
 assert.ok(m.character.capabilities.Reasoning-50>t.character.capabilities.Reasoning-50);
 const all=x=>Object.values(x.character.capabilities).reduce((u,v)=>u+v,0)+Object.entries(x.growth??{}).filter(([k])=>k in x.character.capabilities).reduce((u,[,v])=>u+v,0)/* whole points and the part of one not yet reached */;for(const x of [m,t]){for(const k in x.character.capabilities)x.character.capabilities[k]=x.began.capabilities[k]=50}m.growth={};t.growth={};const before=all(m),tb=all(t); // a failed try teaches the talent that kind of work leans on, whichever it is
 for(let i=0;i<4;i++){m.ap=t.ap=100;const x=say(r,m,'Help repair the Harbor ferry'),y=say(r,t,'Help repair the Harbor ferry');tick(r,Math.max(x.endsAt,y.endsAt),()=>92)}
 assert.ok(all(m)-before>all(t)-tb,(all(m)-before)+' vs '+(all(t)-tb));
 const conf=t.character.personality.Confidence;for(let i=0;i<4;i++){t.ap=100;const y=say(r,t,'Help repair the Harbor ferry');tick(r,y.endsAt,()=>99)}
 assert.ok(t.character.personality.Confidence<conf&&t.character.personality.Confidence>=conf-3);
});
test('Coin: fresh funds every session, savings kept apart, and starting games over saves nothing',()=>{
 const p=(o)=>({wealth:0,brought:0,startingCoin:400,coin:400,escaped:true,...o});
 assert.equal(savedAfter(p({})),0); // came and went with the same: nothing saved
 assert.equal(savedAfter(p({coin:500})),100);assert.equal(savedAfter(p({coin:500,escaped:false})),0); // a gain is only saved by someone who got out
 assert.equal(savedAfter(p({coin:100})),0); // fresh funds lost are simply gone; savings never go below nothing
 assert.equal(savedAfter(p({wealth:550,brought:55,startingCoin:455,coin:300})),495); // a loss costs at most what was brought along
 assert.ok(savedAfter(p({wealth:2000,coin:700}))-2000<120); // the more is saved, the less each gain adds
 let w=0;for(let i=0;i<50;i++)w=savedAfter(p({wealth:w}));assert.equal(w,0); // fifty games of doing nothing
 const r=game();for(const x of r.players){assert.equal(x.coin,x.character.startingCoin);assert.equal(view(r,x).me.brought,0)}
 const vaults={},g=createRoom({code:'SAVED1',hostName:'A',now:T0});addPlayer(g,'B');addPlayer(g,'C');g.players.forEach((x,i)=>{attach(x,accountFor(vaults,null));selectProfile(g,x,ORIGINS[i],'Balanced')});
 prepareLives(g,vaults);g.players[0].wealth=550;startRoom(g,T0);assert.equal(g.players[0].coin,300);assert.equal(g.players[0].brought,0);assert.equal(g.players[0].wealth,550);
});
test('a life keeps what it trained; the character keeps its picture, story and skill',()=>{
 const vaults={},r=createRoom({code:'LIFE10',hostName:'A',fast:true,duration:30,now:T0});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>{attach(p,accountFor(vaults,null));selectProfile(r,p,ORIGINS[i],'Balanced')});prepareLives(r,vaults);startRoom(r,T0);
 const p=r.players[0];p.character.capabilities.Execution=71;p.character.workStyles.Delivering=66;p.used.Execution=1; // used this game, so it does not fade
 tick(r,r.stormAt,()=>30);for(const x of r.players)commitPlan(r,x,'ferry');tick(r,r.stormAt+1,()=>30);assert.equal(r.phase,'finished');finishLives(r,vaults);
 const account=vaults[p.accountId],life=account.variations[0],next=createRoom({code:'LIFE11',hostName:'A'}),q=next.players[0];
 attach(q,account);selectProfile(next,q,'origin-mushroom','Balanced');chooseVariation(account,q,{variationId:life.id});
 assert.equal(q.character.capabilities.Execution,71);assert.equal(q.character.workStyles.Delivering,66);assert.equal(q.character.skill.name,'Choose Your Story');assert.match(q.character.portrait,/mushroom-evolved/);
});
test('the summary is written from the numbers a character has now, so a life that has changed reads differently',()=>{
 for(const c of tenProfiles(true)){const s=summaryOf(c);assert.ok(s.startsWith(c.name+' is best at'),s);assert.ok(!s.includes(c.skill.name));assert.ok(s.length<460,c.name+' '+s.length);assert.ok(!/undefined|\b(she|he|her|his)\b/i.test(s),s);assert.equal(lobbyDetails(c).summary,s)}
 const owl=template('origin-owl'),fresh=summaryOf(owl);assert.match(fresh,/best at working things out and reading people/);assert.match(fresh,/least sure when talking people round/);
 owl.capabilities.Communication=95;owl.capabilities.Reasoning=40;owl.workStyles.Promoting=96;const grown=summaryOf(owl);
 assert.notEqual(grown,fresh);assert.match(grown,/best at talking people round/);assert.match(grown,/Quickest at persuading/);
 const account=accountFor({},null);account.variations.push({id:'life1',fixtureId:'origin-owl',character:owl,level:9,xp:0,wealth:0,retired:false});
 assert.equal(cards(account)[0].summary,grown);assert.equal(template('seat-0').skill,null);assert.ok(summaryOf(template('seat-0')).length>40);
});
test('every one of the twelve strengths has a job: each stage leans on its own pair and on nothing else',()=>{
 const r=game(ORIGINS.slice(0,3)),p=r.players[0];p.knowledge=[];p.character.skill=null;const set=v=>{for(const k of CAPABILITIES)p.character.capabilities[k]=v;for(const k of PERSONALITY)p.character.personality[k]=v};set(55);
 const odds=stage=>chanceOf(r,p,{intent:'advance',target:'ferry',stage,scope:1,spend:0},false),stages=Object.keys(STAGES),seen=new Set();
 for(const k of [...CAPABILITIES,...PERSONALITY]){const before=Object.fromEntries(stages.map(s=>[s,odds(s)]));(k in p.character.capabilities?p.character.capabilities:p.character.personality)[k]=85;
  const helped=stages.filter(s=>odds(s)>before[s]+.5);assert.equal(helped.length,1,k+' helps '+helped.join(','));assert.ok(STAGES[helped[0]].traits.includes(k));seen.add(helped[0]+':'+k);set(55)}
 assert.equal(seen.size,12);assert.equal(stages.length,6);
 // The two strengths of a stage weigh the same.
 p.character.capabilities.Execution=85;const a=odds('build');set(55);p.character.personality.Composure=85;assert.ok(Math.abs(odds('build')-a)<.01);
});
test('characters are sharply different: each is clearly strong at some kinds of work and clearly weak at others',()=>{
 const r=game(ORIGINS);for(const p of r.players)p.knowledge=[];
 const at=(name,stage)=>chanceOf(r,who(r,name),{intent:'advance',target:'ferry',stage,scope:1,spend:0,bare:true},false);
 assert.ok(at('Robot','build')>=85&&at('Robot','design')<=35);assert.ok(at('Fox','design')>=80&&at('Fox','build')<=35);
 assert.ok(at('Otter','win')>=85&&at('Otter','build')<=45);assert.ok(at('Owl','size')>=85&&at('Owl','win')<=45);
 for(const p of r.players){const all=Object.keys(STAGES).map(s=>at(p.character.name,s));assert.ok(Math.max(...all)>=75,p.character.name+' has nothing it is good at');assert.ok(Math.min(...all)<=45,p.character.name+' has nothing it is weak at')}
 // Every kind of work has someone at this table who is good at it.
 for(const s of Object.keys(STAGES))assert.ok(Math.max(...r.players.map(p=>at(p.character.name,s)))>=68,s);
});
test('a steadier character turns fewer failed tries into real setbacks',()=>{
 const count=(composure,rules)=>{const r=game(ORIGINS.slice(0,3),rules?{rules}:{}),p=r.players[0];p.character.personality.Composure=composure;let bad=0;
  for(let roll=90;roll<100;roll+=.5){p.ap=100;p.actions=[];p.learned={};const a=say(r,p,'Help repair the Harbor ferry');tick(r,a.endsAt,()=>roll);if(view(r,p).me.lastActions[0].result==='complication')bad++}return bad};
 assert.ok(count(90)<count(50));assert.ok(count(50)<count(20));
});
test('the bank is the player\'s: filled by getting out, spent on unlocking characters, never brought into a game',async()=>{
 const {bankOf,priceFor,bankView,unlockedOf}=await import('../src/vault.mjs');
 const vaults={},r=createRoom({code:'BANK01',hostName:'A',fast:true,duration:30,now:T0});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>{attach(p,accountFor(vaults,null));selectProfile(r,p,ORIGINS[i],'Balanced');chooseVariation(vaults[p.accountId],p,{})});
 const a=vaults[r.players[0].accountId];assert.equal(bankOf(a),0);assert.equal(bankView(a).freePicks,3);assert.equal(priceFor(a,ORIGINS[5]),0);
 prepareLives(r,vaults);assert.deepEqual(unlockedOf(a),[ORIGINS[0]]);startRoom(r,T0);const p=r.players[0],q=r.players[1];assert.equal(p.coin,p.character.startingCoin);
 tick(r,r.stormAt,()=>30);for(const x of r.players)commitPlan(r,x,'ferry');tick(r,r.stormAt+1,()=>30);finishLives(r,vaults);
 assert.equal(bankOf(a),p.escaped?p.coin:0);assert.equal(p.banked,p.escaped?p.coin:0);
 const out=r.players.find(x=>!x.escaped);if(out)assert.equal(bankOf(vaults[out.accountId]),0);
 // Three free picks, then 100, 200, 400, 1,000, 2,500. Santa and Elf are free through January 1, and what is unlocked stays unlocked.
 a.unlocked=[ORIGINS[0],ORIGINS[1],ORIGINS[2]];a.bank=250;assert.equal(priceFor(a,ORIGINS[3]),100);assert.equal(priceFor(a,ORIGINS[0]),0);
 assert.equal(priceFor(a,'seasonal-santa',Date.parse('2026-12-24')),0);assert.equal(priceFor(a,'seasonal-santa',Date.parse('2027-01-03')),2500);
 const n=createRoom({code:'BANK02',hostName:'A',now:T0}),me=n.players[0];attach(me,a);selectProfile(n,me,ORIGINS[3],'Balanced');
 assert.throws(()=>chooseVariation(a,me,{}),/Unlock this character for 100 Coin/);chooseVariation(a,me,{unlock:true});assert.equal(a.bank,150);assert.equal(priceFor(a,ORIGINS[4]),200);
 selectProfile(n,me,ORIGINS[4],'Balanced');assert.throws(()=>chooseVariation(a,me,{unlock:true}),/costs 200 Coin/);assert.equal(a.bank,150);
});
test('Coin trains a character slowly, and one owner opens a world for the table',async()=>{
 const {train,trainLeft,TRAIN_PRICE,worldPrice,unlockWorld,openWorld}=await import('../src/vault.mjs');
 const vaults={},r=createRoom({code:'TRAIN1',hostName:'A',fast:true,duration:30,now:T0});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>{attach(p,accountFor(vaults,null));selectProfile(r,p,ORIGINS[i],'Balanced');chooseVariation(vaults[p.accountId],p,{})});prepareLives(r,vaults);
 const a=vaults[r.players[0].accountId],v=a.variations[0];v.activeRoom=null;const was=v.character.capabilities.Reasoning;
 assert.throws(()=>train(a,v.id,'Reasoning'),/costs 400 Coin/);a.bank=1500;train(a,v.id,'Reasoning');train(a,v.id,'Patience');
 assert.equal(v.character.capabilities.Reasoning,was+1);assert.equal(a.bank,1500-2*TRAIN_PRICE);assert.equal(trainLeft(v),0);
 assert.throws(()=>train(a,v.id,'Reasoning'),/Play to level up/);assert.throws(()=>train(a,v.id,'Freedom'),/capability or a trait/);
 const world={id:'paid',name:'Paid World',price:3000},b=vaults[r.players[1].accountId];
 assert.throws(()=>openWorld(r,vaults,world),/Someone at the table has to own Paid World/);assert.throws(()=>unlockWorld(b,world),/costs 3000 Coin/);
 b.bank=3200;unlockWorld(b,world);assert.equal(b.bank,200);assert.equal(worldPrice(b,world),0);openWorld(r,vaults,world); // one owner is enough
 const free={id:'gift',name:'Gift',price:3000,freeUntil:'2999-01-01'};openWorld(r,vaults,free);assert.ok(a.worlds.includes('gift')); // played while free: kept
});
