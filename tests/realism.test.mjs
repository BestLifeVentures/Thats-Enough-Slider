import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,addPlayer,selectProfile,startRoom,view,queueAction,previewAction,localInterpret,tick,chanceOf,joinJob,fixTrouble,answerOffer,commitAction,FIRST_COST,REAL,TOOK,ABILITY_MAX,ABILITY_ODDS,askHelp,setTells,spokenEnding,epilogue,commitPlan} from '../src/engine.mjs';
import {stageOf,stageAt,openKinds} from '../src/stages.mjs';
const T0=1_000_000_000_000,TEN=['origin-mushroom','origin-toaster','origin-otter','origin-cactus','origin-owl','origin-fox','origin-robot','origin-octopus'];
function game(count=3,opts={}){
 const r=createRoom({code:'LIVE01',hostName:'Jo',duration:45,rules:3,now:T0,...opts});
 for(let i=1;i<count;i++)addPlayer(r,'Player '+i);
 r.players.forEach((p,i)=>selectProfile(r,p,TEN[i]??'seat-'+(i-8),'Balanced'));startRoom(r,T0);r.world.conditions=[];r.deadline=T0+r.roundMs;r.stormAt=T0+r.rounds*r.roundMs;return r;
}
const say=(r,p,text,over={})=>queueAction(r,p,text,{...localInterpret(text,r,p),...over});
const works=()=>30,never=()=>94;
test('a job goes into the kind of work the player described, in any order, and the station total always matches its parts',()=>{
 const r=game(3),[p]=r.players,ferry=r.routes[0];assert.equal(stageOf(ferry).key,'size');
 const had=ferry.stages.find(s=>s.key==='size').done,a=say(r,p,'Help with the Harbor ferry',{kind:'Build'});assert.equal(a.stage,'build');tick(r,a.endsAt,works);
 assert.equal(ferry.stages.find(s=>s.key==='build').done,1);assert.equal(ferry.stages.find(s=>s.key==='size').done,had);
 assert.equal(ferry.stages.reduce((n,s)=>n+s.done,0),ferry.progress);assert.equal(stageOf(ferry).key,'size');
 // With no kind named, the work goes to the first kind still unfinished, as it always did.
 const b=say(r,p,'Help with the Harbor ferry');assert.equal(b.stage,'size');
 // Work that arrives without a kind is poured in from the top, and a kind that is finished is not offered again.
 p.actions=[];ferry.progress=ferry.required-1;assert.equal(openKinds(ferry).length,1);assert.equal(stageAt(ferry,'size'),null);
 const c=previewAction(r,p,'Help with the Harbor ferry',{...localInterpret('Help with the Harbor ferry',r,p),kind:'Investigate'});assert.notEqual(c.stage,'size');assert.match(c.changed,/already done/);
});
test('building before the materials and the fix are there is harder, and says so',()=>{
 const r=game(3),[p]=r.players,ferry=r.routes[0],job={intent:'advance',target:ferry.id,stage:'build',scope:1,spend:0};
 const early=chanceOf(r,p,job,false),alone=chanceOf(r,p,{...job,bare:true},false);assert.ok(Math.abs(alone-early-2*FIRST_COST)<.01||early<=8);
 const a=previewAction(r,p,'Help with the Harbor ferry',{...localInterpret('Help with the Harbor ferry',r,p),kind:'Build'});assert.match(a.harder,/gather and the design work/);
});
test('the way a player says they do a job changes its odds, its time and what grows, through the character',()=>{
 const r=game(3),[p]=r.players,text='Help with the Harbor ferry',base=localInterpret(text,r,p);
 p.character.capabilities.Creativity=95;p.character.capabilities.Discernment=40;
 const plain=previewAction(r,p,text,base),clever=previewAction(r,p,text,{...base,takes:['Creativity'],real:'likely',time:'short',why:'The spare planks are already cut to size.'});
 assert.ok(clever.chance>plain.chance,'a strong talent used on purpose helps');assert.equal(clever.why,'The spare planks are already cut to size.');
 assert.ok(clever.leanValues.some(x=>x.name==='Creativity'&&x.value===95));
 const shaky=previewAction(r,p,text,{...base,real:'unlikely',time:'long'});assert.ok(shaky.chance<plain.chance);assert.ok(shaky.seconds>plain.seconds);
 // The same clever way, said by a character with no Creativity, goes worse than it does for this one.
 const q=r.players[1];q.character.capabilities.Creativity=25;q.character.capabilities.Discernment=p.character.capabilities.Discernment;q.character.personality.Patience=p.character.personality.Patience;
 const theirs=previewAction(r,q,text,{...localInterpret(text,r,q),takes:['Creativity'],real:'likely',time:'short'});assert.ok(theirs.chance<clever.chance);
 const before=p.character.capabilities.Creativity=60;p.growth={};commitAction(r,p,previewAction(r,p,text,{...base,takes:['Creativity']}).id);tick(r,p.actions[0].endsAt,works);assert.ok(p.character.capabilities.Creativity>before||p.growth.Creativity>.5);
 // Names that are not talents or traits are dropped, and so are words that are not on the list.
 p.actions=[];const odd=previewAction(r,p,text,{...base,takes:['Strength','Luck'],real:'certain',time:'instant'});assert.equal(odd.takes,undefined);assert.equal(odd.real,undefined);assert.equal(odd.chance,previewAction(r,p,text,base).chance);
 assert.ok(REAL.likely>0&&REAL.unlikely<0&&TOOK.short<1&&TOOK.long>1);
});
test('team up: a free character joins a job under way, the job is likelier and goes a step further, and both are credited',()=>{
 const r=game(3),[p,q,z]=r.players,ferry=r.routes[0];
 const was=ferry.progress,a=say(r,p,'Help with the Harbor ferry'),alone=chanceOf(r,p,a);
 assert.throws(()=>joinJob(r,p,{player:q.id}),/busy|no job/);assert.throws(()=>joinJob(r,q,{player:p.id}),/not asked/);assert.equal(view(r,q).me.joinable.length,0);askHelp(r,p,{to:q.id});assert.equal(view(r,q).me.joinable[0].id,p.id);assert.equal(view(r,z).me.joinable.length,0);joinJob(r,q,{player:p.id});
 assert.ok(chanceOf(r,p,a)>alone);assert.equal(view(r,z).players.find(x=>x.id===p.id).job,undefined);assert.equal(view(r,q).me.assisting.ownerName,p.character.name);
 assert.throws(()=>say(r,q,'Help with the Coast rescue'),/helping on a job/);
 tick(r,a.endsAt,works);assert.equal(q.assisting,null);assert.equal(ferry.progress,was+2);assert.equal(ferry.contributors[q.id],1);assert.match(q.lastActions[0].told[0],/got it done/);
 // Stepping away frees the helper at once.
 const b=say(r,p,'Help with the Harbor ferry');askHelp(r,p,{all:true});joinJob(r,q,{player:p.id});joinJob(r,q,{leave:true});assert.equal(q.assisting,null);say(r,q,'Help with the Coast rescue');
});
test('troubles: one turns up at a station, makes work there harder, and someone can see to it or it costs a step',()=>{
 const r=game(3),[p,q]=r.players;for(const x of r.routes)x.progress=3;
 tick(r,T0+r.roundMs+1,never);assert.equal((r.troubles??[]).length,0);tick(r,T0+2*r.roundMs+1,never);
 const t=r.troubles[0];assert.ok(t.open);const route=r.routes.find(x=>x.id===t.route),shown=view(r,p).troubles[0];assert.equal(shown.id,t.id);assert.ok(view(r,p).routes.find(x=>x.id===route.id).stopping.includes(t.text));
 const job={intent:'advance',target:route.id,stage:'size',scope:1,spend:0};const harder=chanceOf(r,p,job,false);t.open=false;const easier=chanceOf(r,p,job,false);t.open=true;assert.ok(easier>harder||harder>=100||easier<=8);
 const coin=p.coin,a=fixTrouble(r,p,t.id);assert.equal(a.ruling.effect,'trouble');commitAction(r,p,a.id);tick(r,p.actions[0].endsAt,works);
 assert.equal(t.open,false);assert.equal(t.by,p.id);assert.ok(p.coin>coin);assert.throws(()=>fixTrouble(r,q,t.id),/already been seen to/);
 // Left alone, the next one passes and the station slips back a step.
 const r2=game(3);for(const x of r2.routes)x.progress=3;tick(r2,T0+2*r2.roundMs+1,never);const t2=r2.troubles[0],at=r2.routes.find(x=>x.id===t2.route).progress;
 tick(r2,T0+4*r2.roundMs+1,never);assert.equal(t2.open,false);assert.equal(r2.routes.find(x=>x.id===t2.route).progress,at-1);
});
test('private offers: one player alone is offered Coin at the table\'s cost, and only the effect is told',()=>{
 const r=game(3);for(const x of r.routes)x.progress=4;tick(r,T0+r.roundMs+1,never);
 const got=r.players.filter(p=>p.offer);assert.equal(got.length,1);const [p]=got,other=r.players.find(x=>x!==p),o=p.offer;
 assert.ok(view(r,p).me.offer.text.includes('Coin'));assert.equal(view(r,other).me.offer,null);assert.throws(()=>answerOffer(r,other,true),/gone/);
 const coin=p.coin,route=r.routes.find(x=>x.id===o.route),was=route.progress,news=r.broadcasts.length;assert.equal(answerOffer(r,p,true),true);
 assert.equal(p.coin,coin+o.coin);assert.equal(route.progress,was-o.steps);assert.equal(route.stages.reduce((n,s)=>n+(s.done??0),0)>=0,true);
 const told=r.broadcasts.slice(news).map(b=>b.text).join(' ');assert.match(told,/lost/);assert.ok(!told.includes(p.character.name)&&!told.includes(p.name));
 // Turning one down changes nothing, and an offer that is not answered goes away.
 const r2=game(3);for(const x of r2.routes)x.progress=4;tick(r2,T0+r2.roundMs+1,never);const p2=r2.players.find(x=>x.offer),c2=p2.coin,sum=r2.routes.reduce((n,x)=>n+x.progress,0);
 assert.equal(answerOffer(r2,p2,false),false);assert.equal(p2.coin,c2);assert.equal(r2.routes.reduce((n,x)=>n+x.progress,0),sum);
 const r3=game(3);for(const x of r3.routes)x.progress=4;tick(r3,T0+r3.roundMs+1,never);tick(r3,T0+2*r3.roundMs+1,never);assert.equal(r3.players.some(x=>x.offer),false);
});
test('abilities: every job that works at a station is practice there, it helps the odds at that station only, in that world only, and it stops at the cap',()=>{
 const r=game(3),[p]=r.players,ferry=r.routes[0],other=r.routes[1],job=x=>({intent:'advance',target:x.id,stage:'size',scope:1,spend:0});
 const before=chanceOf(r,p,job(ferry),false),a=say(r,p,'Help with the Harbor ferry');tick(r,a.endsAt,works);
 assert.equal(p.character.abilities.island.ferry,1);assert.match(p.lastActions[0].told.join(' '),/Ability: Boat work 1 of 10/);
 p.character.abilities.island.ferry=4;const after=chanceOf(r,p,job(ferry),false);assert.ok(after>before||before>=100);
 const there=chanceOf(r,p,job(other),false);p.character.abilities.island.ferry=0;assert.equal(chanceOf(r,p,job(other),false),there);
 p.character.abilities.island.ferry=99;assert.equal(view(r,p).me.abilities.find(x=>x.route==='ferry').odds,ABILITY_MAX*ABILITY_ODDS);
 // The same character in the Christmas world starts that world's abilities from nothing.
 const x=game(3,{world:'christmas'});x.players[0].character.abilities={island:{ferry:10}};assert.ok(view(x,x.players[0]).me.abilities.every(b=>b.level===0));
});
test('who did what is the player\'s own to tell: the news names nobody unless they chose it, and an open world names everyone',()=>{
 const r=game(3),[p,q]=r.players,news=()=>r.broadcasts.map(b=>b.text).join(' ');
 const a=say(r,p,'Help with the Harbor ferry');tick(r,a.endsAt,works);assert.match(news(),/Someone sizes up the Harbor ferry/);assert.ok(!news().includes(p.character.name+' sizes'));
 assert.equal(view(r,q).players.find(x=>x.id===p.id).publicHistory,'');assert.equal(view(r,p).me.tells,false);
 setTells(r,p,true);const b=say(r,p,'Help with the Harbor ferry');tick(r,b.endsAt,works);assert.ok(news().includes(p.character.name+' sizes up the Harbor ferry'));
 const x=game(3,{world:'christmas'}),[m]=x.players,c=say(x,m,'Help with the Toy shop');assert.equal(view(x,x.players[1]).me.joinable[0].id,m.id);assert.equal(view(x,m).me.tells,undefined);
 tick(x,c.endsAt,works);assert.ok(x.broadcasts.some(n=>n.text.startsWith(m.character.name+' ')));
});
test('talents and traits set the chance, work style sets the time, and neither does the other\'s part',()=>{
 const r=game(3),[p]=r.players,text='Help with the Harbor ferry',see=()=>previewAction(r,p,text,localInterpret(text,r,p));
 const a=see();p.character.capabilities.Discernment=5;p.character.personality.Patience=5;const weak=see();assert.ok(weak.chance<a.chance);assert.equal(weak.seconds,a.seconds);
 p.character.workStyles={...(p.character.workStyles??{}),Analyzing:100};const quick=see();assert.ok(quick.seconds<weak.seconds);assert.equal(quick.chance,weak.chance);
});
test('a world is private unless it says it is open, and when the game is over the story names everyone',async()=>{
 const {SETTINGS}=await import('../src/settings.mjs'),{openWorld}=await import('../src/engine.mjs');
 assert.deepEqual(Object.values(SETTINGS).filter(s=>s.open).map(s=>s.id),['christmas']);
 const r=game(3),[p]=r.players;assert.equal(openWorld(r),false);const a=say(r,p,'Help with the Harbor ferry');tick(r,a.endsAt,works);
 assert.equal(view(r,r.players[1]).players.find(x=>x.id===p.id).publicHistory,'');
 r.phase='finished';assert.match(view(r,r.players[1]).players.find(x=>x.id===p.id).publicHistory,/1 verified/);
});
test('the ending is read aloud short: how it went, then one line for each person; the whole story stays for reading',async()=>{
 const {voiceJob}=await import('../src/voice.mjs'),r=game(3),[p]=r.players,a=say(r,p,'Help with the Harbor ferry');tick(r,a.endsAt,works);
 for(const x of r.routes)x.progress=x.required;tick(r,r.stormAt+1,never);for(const x of r.players)commitPlan(r,x,r.routes[0].id);tick(r,r.commitUntil+1,never);assert.equal(r.phase,'finished');
 const said=spokenEnding(r).split('\n'),full=epilogue(r);assert.ok(said.length<=2+r.players.length);assert.ok(spokenEnding(r).length<full.length);
 for(const x of r.players)assert.equal(said.filter(l=>l.startsWith(x.character.name+' ')).length,1);assert.ok(said.slice(-3).every(l=>l.split(' ').length<=24));
 for(const x of r.players)assert.match(said.find(l=>l.startsWith(x.character.name+' ')),x.escaped?/got out on/:/left behind|never chose|put off/); /* each line says how it ended for that person and why */
 assert.match(said.find(l=>l.startsWith(p.character.name+' ')),/work on the Harbor ferry/);
 const {deedsOf}=await import('../src/engine.mjs');assert.equal(deedsOf(r,p).moves[0].said,'Help with the Harbor ferry');assert.equal(deedsOf(r,p).moves[0].worked,true); /* the narrator is told what a person tried, in their own words */
 r.voiceId='v1';assert.equal(voiceJob(r,'v1').lines.join(' ').includes('Nobody went to'),false);assert.equal(view(r,p).spoken,spokenEnding(r));assert.equal(view(r,p).story,r.story.at(-1));
 r.spoken='Short and sweet.';assert.deepEqual(voiceJob(r,'v1').lines,['Short and sweet.']);
});
test('an ability starts from the character and what is learned in the world is added on top',async()=>{
 const {abilityStart,abilitiesOf,ABILITY_START}=await import('../src/engine.mjs'),r=game(2),[p,q]=r.players,route=r.routes[0];
 const a=abilityStart(r,p,route);assert.ok(a>0&&a<=ABILITY_START);
 for(const k of ['capabilities','personality'])for(const t in q.character[k]??{})q.character[k][t]=Math.min(100,p.character[k]?.[t]!=null?p.character[k][t]+20:q.character[k][t]+20);
 const me=abilitiesOf(r,p).find(x=>x.route===route.id);assert.equal(me.start,a);assert.equal(me.level,0);assert.equal(me.total,a);assert.equal(me.odds,0); /* new to the world: the start, and no extra chance from it */
 const j=say(r,p,'Help with the Harbor ferry');tick(r,j.endsAt,works);const after=abilitiesOf(r,p).find(x=>x.route===route.id);assert.equal(after.level,1);assert.equal(after.total,Math.round((after.start+1)*10)/10);
});
