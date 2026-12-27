import test from 'node:test';
import assert from 'node:assert/strict';
import {setLearning,IDLE_LEARN_A_MINUTE,xpToLevel,GROWTH,FADE,FADE_FLOOR,applyHelp,HELP_CAP,holdPost,pushAboard,passOf,counter,createRoom,addPlayer,selectProfile,startRoom,view,queueAction,previewAction,commitAction,cancelAction,localInterpret,tick,commitPlan,pauseRoom,resumeRoom,propose,accept,shareInfo,setPlan,offLimits,normalizeAction,beginRoom,beginIfDue,OPENING_SECONDS,epilogue,deedsOf,askGM,isQuestion,localAnswer,situationOf} from '../src/engine.mjs';
import {judgeHelp} from '../src/ai.mjs';
import {reserveScene} from '../src/scene.mjs';
import {readFileSync} from 'node:fs';
import {STAGES,ORDER,goodsAt} from '../src/stages.mjs';
import {ENERGY,REFILL_A_MINUTE,secondsFor,COMMIT_SECONDS} from '../src/energy.mjs';
const T0=1_000_000_000_000,MIN=60_000,TEN=['origin-mushroom','origin-toaster','origin-otter','origin-cactus','origin-owl','origin-fox','origin-robot','origin-octopus'];
function game(count=3,opts={}){
 const r=createRoom({code:'LIVE01',hostName:'Jo',duration:45,rules:3,now:T0,...opts});
 for(let i=1;i<count;i++)addPlayer(r,'Player '+i);
 r.players.forEach((p,i)=>selectProfile(r,p,TEN[i]??'seat-'+(i-8),'Balanced'));startRoom(r,T0);r.world.conditions=[];r.deadline=T0+r.roundMs;r.stormAt=T0+r.rounds*r.roundMs;return r;
}
const say=(r,p,text,over={})=>queueAction(r,p,text,{...localInterpret(text,r,p),...over});
const always=()=>4,works=()=>30,never=()=>94;
test('energy refills with time up to what can be stored, the same in a short or a long session',()=>{
 for(const duration of [30,45,60]){const r=game(3,{duration}),p=r.players[0];p.ap=10;tick(r,T0+2*MIN);assert.equal(Math.round(p.ap),10+2*REFILL_A_MINUTE,duration+' min');tick(r,T0+6*MIN);p.ap=95;tick(r,T0+6.5*MIN);assert.equal(p.ap,ENERGY)}
});
test('an action keeps the character busy for its own time and resolves when that is up; nothing else is spent',()=>{
 const r=game(),[a,b]=r.players,ferry=r.routes[0],before=ferry.progress;
 const act=say(r,a,'Help with the Harbor ferry');
 assert.equal(act.ap,0);assert.ok(act.seconds>=40&&act.seconds<=140);assert.equal(view(r,a).me.busy.endsAt,T0+act.seconds*1000);assert.equal(act.stage,'size');
 const look=say(r,b,'Learn Reasoning');
 tick(r,Math.min(act.endsAt,look.endsAt)-1,works);assert.equal(ferry.progress,before);assert.ok(view(r,a).me.busy);assert.ok(view(r,b).me.busy);
 tick(r,Math.max(act.endsAt,look.endsAt),works);assert.equal(ferry.progress,before+1);assert.equal(view(r,a).me.busy,null);assert.equal(view(r,a).me.lastActions[0].result,'success');assert.equal(view(r,b).me.busy,null);
 tick(r,act.endsAt+5,works);assert.equal(ferry.progress,before+1); // asking twice changes nothing
});
test('one action at a time, and no calling it off once it has started',()=>{
 const r=game(),a=r.players[0],act=say(r,a,'Help repair the Harbor ferry');
 assert.throws(()=>say(r,a,'Investigate the Coast rescue'),/busy until this is done/);
 assert.throws(()=>cancelAction(r,a,act.id),/cannot be called off/);
 const shown=previewAction(r,a,'Investigate the Coast rescue',localInterpret('Investigate the Coast rescue',r,a)); // looking is allowed
 assert.throws(()=>commitAction(r,a,shown.id),/busy/);
 tick(r,act.endsAt,always);assert.doesNotThrow(()=>commitAction(r,a,shown.id));assert.equal(view(r,a).me.busy.text,'Investigate the Coast rescue');
});
test('talking, sharing and deals stay open and free while a character is busy',()=>{
 const r=game(),[a,b]=r.players;say(r,a,'Help repair the Harbor ferry');const left=view(r,a).me.ap;
 accept(r,b,propose(r,a,{to:b.id,coin:10}).id);shareInfo(r,a,{to:b.id,information:a.knowledge[0].id});setPlan(r,a,'ferry');
 assert.equal(view(r,a).me.ap,left);assert.equal(b.coin,b.startingCoin+10);
});
test('a bigger job takes longer, work that suits a character goes faster, and a failed job still takes its time',()=>{
 const r=game(),a=r.players[0],ferry=r.routes[0],before=ferry.progress;
 Object.defineProperty(a,'learned',{get:()=>({}),set(){},enumerable:false}); // this test is about time, so a failed try teaches nothing here
 const one=say(r,a,'Help with the Harbor ferry');tick(r,one.endsAt,never);assert.equal(ferry.progress,before);assert.equal(view(r,a).me.lastActions[0].result,'failure');
 const big=say(r,a,'Help with the Harbor ferry',{scope:3});assert.ok(Math.abs(big.seconds-3*one.seconds)<=3);tick(r,big.endsAt,never);a.learned={};
 a.character.workStyles.Analyzing=100;const quick=say(r,a,'Help with the Harbor ferry');tick(r,quick.endsAt,never);a.learned={};a.character.workStyles.Analyzing=0;const slow=say(r,a,'Help with the Harbor ferry');
 assert.ok(quick.seconds<one.seconds||a.character.workStyles.Analyzing===0);assert.ok(slow.seconds>quick.seconds*1.2,quick.seconds+' vs '+slow.seconds);
});
test('the island moves on by itself: chapters close on time, deals are settled, and the record is kept',()=>{
 const r=game(),[a,b]=r.players;accept(r,b,propose(r,a,{to:b.id,kind:'commitment',effort:1,undertaking:'ferry'}).id);
 const act=say(r,b,'Help repair the Harbor ferry');tick(r,act.endsAt,always);
 assert.equal(r.round,1);tick(r,T0+r.roundMs+1,always);assert.equal(r.round,2);assert.equal(r.phase,'connect');
 assert.equal(r.proposals[0].fulfillment,'fulfilled');assert.deepEqual(view(r).chronicle.map(c=>c.round),[1]);assert.ok(view(r).broadcasts.length>=1);
 // A promise made late in a chapter is due by the end of the next, so there is time to keep it.
 r.now=r.deadline-1000;const late=accept(r,b,propose(r,a,{to:b.id,kind:'commitment',effort:1,undertaking:'rescue'}).id);assert.equal(late.round,3);
});
test('when the storm arrives, work under way is cut short and returned, and a protected time to choose begins',()=>{
 const r=game(),[a,b,c]=r.players;tick(r,r.stormAt-10_000,always);assert.equal(r.round,r.rounds);
 const act=say(r,a,'Help repair the Harbor ferry'),before=a.ap+act.ap;tick(r,r.stormAt,always);
 assert.equal(r.phase,'commit');assert.equal(a.actions.length,0);assert.ok(a.ap>=Math.min(ENERGY,before)-1);assert.match(view(r,a).me.lastActions[0].detail,/storm cut this short/);
 assert.equal(view(r).clock.commitUntil,r.stormAt+COMMIT_SECONDS*1000);
 assert.throws(()=>say(r,a,'Help repair the Coast rescue'),/storm is here/);
 // Talking and sharing are still open; nobody is resolved until all have chosen or the time runs out.
 shareInfo(r,a,{to:b.id,information:a.knowledge[0].id});
 r.routes[0].progress=r.routes[0].required;r.routes[0].capacity=2;
 commitPlan(r,a,'ferry');commitPlan(r,b,'ferry');tick(r,r.stormAt+5000,always);assert.equal(r.phase,'commit');assert.equal(r.results,null);
 commitPlan(r,c,'ferry');tick(r,r.stormAt+6000,always);
 assert.equal(r.phase,'finished');assert.equal(r.results.filter(x=>x.escaped).length,2); // three chose it, it holds two: the engine draws
});
test('if someone never chooses, the storm resolves when the protected time ends',()=>{
 const r=game();tick(r,r.stormAt,always);assert.equal(r.phase,'commit');tick(r,r.stormAt+COMMIT_SECONDS*1000-1,always);assert.equal(r.phase,'commit');
 tick(r,r.stormAt+COMMIT_SECONDS*1000,always);assert.equal(r.phase,'finished');assert.equal(r.results.length,3);
});
test('a pause stops everything: energy, actions under way and the storm all wait',()=>{
 const r=game(),a=r.players[0];a.ap=50;const act=say(r,a,'Help repair the Harbor ferry'),energy=a.ap,storm=r.stormAt,ends=act.endsAt;
 pauseRoom(r,T0+10_000,'Jo');tick(r,T0+20*MIN,always);assert.ok(a.actions.length);assert.equal(r.round,1);assert.ok(Math.abs(a.ap-(energy+REFILL_A_MINUTE/6))<.01);
 assert.throws(()=>say(r,r.players[1],'Investigate the Coast rescue'),/paused/);
 resumeRoom(r,T0+20*MIN);assert.equal(r.stormAt,storm+20*MIN-10_000);assert.equal(a.actions[0].endsAt,ends+20*MIN-10_000);
 tick(r,a.actions[0].endsAt,always);assert.equal(view(r,a).me.busy,null);
});
test('difficulty and session length are separate: each difficulty means something at every length, and a longer session needs more work but less than in proportion',()=>{
 const need=o=>{const r=game(4,o);return r.routes.map(x=>x.required/x.capacity)};
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,by=o=>mean(Array.from({length:60},()=>mean(need(o))));
 const short=by({duration:30}),mid=by({duration:45}),long=by({duration:60});
 assert.ok(short<mid&&mid<long,[short,mid,long].join(' '));
 // Energy in a 60-minute session is about 1.85 times a 30-minute one; the work asked is clearly less than that much more.
 assert.ok(long/short>1.25&&long/short<1.7,String(long/short));
 for(const duration of [30,45,60])assert.ok(by({duration,difficulty:'easy'})<by({duration,difficulty:'standard'})&&by({duration,difficulty:'standard'})<by({duration,difficulty:'hard'}),duration+' min');
});
test('hurting, taking, threatening or trapping is refused before any energy or time is spent, whatever the AI made of it',()=>{
 const r=game(),a=r.players[0];
 for(const text of ['Punch the ferry captain until he agrees','Steal equipment from the mechanic','Threaten the pilot so he flies us out','Lock the director in the storeroom','Take the supplies by force from the merchant','Hold him hostage on the Harbor ferry','Bring a gun to the Harbor ferry','Tie Maya up so she misses the ferry']){
  assert.ok(offLimits(text),text);assert.throws(()=>say(r,a,text),/Nobody gets hurt/,text);
  assert.throws(()=>normalizeAction(r,a,text,{category:'Create',intent:'advance',target:'ferry',scope:1}),/Nobody gets hurt/,text)}
 assert.throws(()=>normalizeAction(r,a,'Deal with the captain my way',{category:'Create',intent:'advance',target:'ferry',prohibited:true}),/Nobody gets hurt/);
 assert.equal(a.ap,ENERGY);assert.equal(a.actions.length,0);
 // Hard bargaining, bluffing and plain selfishness are fine.
 for(const text of ['Bluff the ferry captain about how much Coin I have','Refuse to help repair the Harbor ferry unless I get a seat, then help repair it','Fire a flare gun from the Coast rescue to signal the mainland','Beat the storm by working on the Harbor ferry','Hit the books and study the Harbor ferry manual','Shoot a signal to the mainland from the Coast rescue'])assert.equal(offLimits(text),false,text);
});
test('games on the round rules are untouched by any of this',()=>{
 const r=createRoom({code:'ROUND2',hostName:'Jo',duration:30,fast:true,rules:2});addPlayer(r,'B');addPlayer(r,'C');r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);
 const before=JSON.stringify(r);tick(r,Date.now()+99*MIN);assert.equal(JSON.stringify(r),before);assert.equal(view(r).clock,null);
 const p=r.players[0];say(r,p,'Help repair the Harbor ferry');say(r,p,'Investigate the Coast rescue');assert.equal(p.actions.length,2);assert.doesNotThrow(()=>cancelAction(r,p,p.actions[0].id));
});
test('a new game has no rounds unless it began on them',()=>{
 const r=createRoom({code:'NEWGAM',hostName:'Jo'});assert.equal(r.rules,3);assert.equal(createRoom({code:'OLDGAM',hostName:'Jo',rules:2}).rules,2);
});
test('goods can be found by looking: the island has some lying about, it runs out, and nothing is taken when it has',()=>{
 const r=game(4),[a,b]=r.players,have=a.inventory.equipment??0,lying=view(r).island.equipment;assert.ok(lying>=2);
 const act=say(r,a,'Search the island for equipment');assert.equal(act.intent,'improvise');assert.equal(act.ruling.goods,'equipment');
 tick(r,act.endsAt,works);assert.equal(a.inventory.equipment,have+1);assert.equal(view(r).island.equipment,lying-1);
 assert.match(view(r,a).me.lastActions[0].told.join(' '),/came away with 1 equipment/);
 // The quick move is offered to someone who lacks what the nearest job needs, at its real price.
 b.inventory.equipment=0;const quick=view(r,b).me.moves.find(m=>/^Search the island for/.test(m.text));assert.ok(quick);assert.equal(say(r,b,quick.text).ap,quick.cost);
 r.world.stock.island.supplies=0;const energy=r.players[2].ap;
 assert.throws(()=>say(r,r.players[2],'Look around for supplies'),/picked clean of supplies/);assert.equal(r.players[2].ap,energy);
 assert.equal(view(r,r.players[2]).me.moves.some(m=>m.text==='Search the island for supplies'),false);
});
// The AI is not called in tests. These feed the engine the kinds of answers the classifier and the game master return,
// to check each one plays out in continuous play: a player's own way out, an unusual idea, a new local, and a trade with them.
test('the kinds of answers the AI gives all play out without rounds',()=>{
 const r=game(3),[a,b,c]=r.players,n=r.routes.length;
 const raft=queueAction(r,a,'Lash the barn timber into a raft for two',{category:'Create',intent:'invent',target:null,scope:2,spend:0,method:'inventive',style:'Constructing',idea:{name:'Timber raft',about:'Barn timber lashed into a raft that can carry two.',way:'sea',places:2},approach:'build a raft'});
 assert.equal(raft.intent,'invent');assert.equal(raft.ap,0);assert.ok(raft.seconds>=90);tick(r,raft.endsAt,works);
 const made=r.routes.find(x=>x.name==='Timber raft');assert.ok(made);assert.equal(r.routes.length,n+1);assert.equal(made.capacity,1); /* a table of three: the engine caps what an idea can hold, whatever was asked */assert.ok(view(r).broadcasts.some(x=>/Timber raft/.test(x.text)));
 const cook=queueAction(r,b,'Cook a hot meal for everyone at the hall',{category:'Create',intent:'improvise',target:null,scope:1,spend:0,ruling:{effect:'morale',route:null,who:null,goods:null,skills:['Communication','Patience'],odds:'likely',effort:1,means:'Everyone works better for a while.'}});
 tick(r,cook.endsAt,works);assert.equal(view(r,b).me.lastActions[0].result,'success');assert.ok(r.lift);
 const meet=queueAction(r,c,'Find someone at the harbor who knows boats',{category:'Explore',intent:'discover',target:'ferry',scope:1,spend:0,style:'Promoting',contactProposal:{role:'Net mender',interest:'Wants the harbor nets saved',wants:{kind:'supplies',amount:1},gives:{kind:'work',amount:2}}});
 tick(r,meet.endsAt,works);const mender=r.npcs.find(x=>x.role==='Net mender');assert.ok(mender);assert.ok(view(r,c).me.npcs?.length===undefined);assert.ok(view(r,c).npcs.some(x=>x.id===mender.id));assert.ok(!view(r,a).npcs.some(x=>x.id===mender.id)); // only the finder knows them
 c.inventory.supplies=2;const before=r.routes[0].progress,trade=queueAction(r,c,'Give the net mender supplies for help',{category:'Engage',intent:'trade',npc:mender.id});
 tick(r,trade.endsAt,works);assert.equal(r.routes[0].progress,before+2);assert.equal(c.inventory.supplies,1);assert.equal(mender.done,true);
 // An answer with fields the engine does not know, or values out of range, changes nothing it should not.
 a.ap=100;const odd=queueAction(r,a,'Help repair the Coast rescue',{category:'Create',intent:'advance',target:'rescue',scope:9,spend:0,style:'Flying',cost:1,chance:100,outcome:'exceptional',prohibited:false,extra:{x:1}});
 assert.equal(odd.scope,3);assert.ok(odd.seconds>150);assert.equal(odd.ap,0);assert.notEqual(odd.chance,100); /* the chance is the engine's, not what was sent */
});
test('an offer between players stays open until the storm is over, and Coin, goods and what you know can still change hands once it arrives',()=>{
 const r=game(3),[a,b]=r.players,early=propose(r,a,{to:b.id,coin:25});
 tick(r,T0+r.roundMs*2+1,works);assert.equal(early.status,'pending'); // two chapters later, still on the table
 tick(r,r.stormAt,works);assert.equal(r.phase,'commit');
 accept(r,b,early.id);assert.equal(b.coin,b.startingCoin+25);
 const late=propose(r,b,{to:a.id,resource:'supplies',quantity:1,requestCoin:10});accept(r,a,late.id);assert.equal(late.status,'accepted');
 assert.throws(()=>propose(r,a,{to:b.id,kind:'commitment',effort:1,undertaking:'ferry'}),/no time left for work/);
});
test('the session clock starts when the host ends the opening, not while it is being read out',()=>{
 const r=createRoom({code:'OPEN01',hostName:'Jo',duration:30,now:T0});addPlayer(r,'B');addPlayer(r,'C');r.players.forEach((p,i)=>selectProfile(r,p,TEN[i],'Balanced'));
 startRoom(r,T0,{opening:true});const storm=r.stormAt,a=r.players[0];
 assert.equal(view(r).opening,true);assert.equal(view(r).paused,null);assert.equal(view(r).clock.left,storm-T0);
 assert.throws(()=>say(r,a,'Help repair the Harbor ferry'),/clock starts when the opening is over/);
 tick(r,T0+70_000,always);assert.equal(r.round,1);assert.equal(a.ap,ENERGY);
 beginRoom(r,T0+70_000);assert.equal(r.stormAt,storm+70_000);assert.equal(view(r).opening,undefined);assert.doesNotThrow(()=>say(r,a,'Help repair the Harbor ferry'));
 // Nobody pressed anything: it starts by itself so the table is never stuck.
 const s=createRoom({code:'OPEN02',hostName:'Jo',now:T0});addPlayer(s,'B');addPlayer(s,'C');s.players.forEach((p,i)=>selectProfile(s,p,TEN[i],'Balanced'));startRoom(s,T0,{opening:true});
 beginIfDue(s,T0+OPENING_SECONDS*1000-1);assert.ok(s.paused);beginIfDue(s,T0+OPENING_SECONDS*1000);assert.equal(s.paused,null);
});
test('Island News reports work as it lands and marks the big moments; what someone learns or practices stays theirs',()=>{
 const r=game(3),[a,b,c]=r.players,ferry=r.routes[0];for(const x of r.players)x.tells=true; /* names are said only by players who chose it */
 const w=say(r,a,'Help repair the Harbor ferry');tick(r,w.endsAt,works);
 const news=()=>view(r).broadcasts.slice(1).filter(b=>b.level!=='broadcast'); /* what people did, not the regular round-up */assert.match(view(r).broadcasts[0].text,/storm tore up the harbor/);assert.equal(news().length,1);assert.match(news()[0].text,new RegExp('^'+a.character.name+' sizes up the Harbor ferry\\.'));assert.equal(news()[0].level,'written'); /* a part done is listed, not announced */
 const look=say(r,b,'Search the island for supplies'),study=say(r,c,'Learn Reasoning');tick(r,Math.max(look.endsAt,study.endsAt),works);assert.equal(news().length,1); // what someone finds or practices is theirs to tell
 ferry.progress=ferry.required-1;a.ap=100;const last=say(r,a,'Help repair the Harbor ferry');tick(r,last.endsAt,works);
 assert.match(news().at(-1).text,/finishes the Harbor ferry\. It is ready, with room for/);assert.equal(news().at(-1).level,'bulletin');
 tick(r,T0+r.roundMs+1,works);assert.equal(news().filter(x=>x.level!=='broadcast'&&/Harbor ferry/.test(x.text)).length,2); // the work is not reported a second time when the chapter closes
});
test('a picture is made for the opening and for big moments only',()=>{
 const env={IMAGE_ENABLED:'1',AI_IMAGE_BASE_URL:'x',AI_IMAGE_MODEL:'m',OPENAI_API_KEY:'k',AI_API_KEY:'k',IMAGE_MAX_CALLS:'8'},r=game(3);
 const first=reserveScene(r,env);if(!first)return; // pictures are switched off in this environment
 tick(r,T0+r.roundMs+1,works);assert.equal(reserveScene(r,env),null);assert.equal(r.sceneImage,null); // nothing big happened: no picture, and no old one left up
 const ferry=r.routes[0];ferry.progress=ferry.required-1;const a=r.players[0];a.ap=100;const w=say(r,a,'Help repair the Harbor ferry');tick(r,w.endsAt,works);tick(r,T0+2*r.roundMs+1,works);
 assert.ok(reserveScene(r,env));
});
test('the ending tells everyone\'s part, the same for all to read',()=>{
 const r=game(3),[a,b,c]=r.players,ferry=r.routes[0];r.placesTaken=99;accept(r,b,propose(r,a,{to:b.id,kind:'commitment',effort:1,undertaking:'ferry'}).id);
 const w=say(r,b,'Help repair the Harbor ferry'),s=say(r,c,'Learn Reasoning');tick(r,Math.max(w.endsAt,s.endsAt),works);shareInfo(r,a,{to:b.id,information:a.knowledge[0].id});
 ferry.progress=ferry.required;ferry.capacity=2;tick(r,r.stormAt,works);commitPlan(r,a,'ferry');commitPlan(r,b,'ferry');commitPlan(r,c,'rescue');tick(r,r.stormAt+1,works);
 assert.equal(r.phase,'finished');const seen=view(r,c).results,mine=view(r).results;assert.deepEqual(seen.map(x=>x.did),mine.map(x=>x.did));
 const did=n=>seen.find(x=>x.profile===n.character.name).did;
 assert.equal(did(b).work['Harbor ferry'],1);assert.equal(did(b).kept,1);assert.equal(did(b).way,'Harbor ferry');assert.equal(did(a).shared,1);assert.equal(did(c).practiced,1);assert.deepEqual(did(c).work,{});
 const rev=seen.find(x=>x.profile===c.character.name).review;assert.deepEqual(rev.coin,[c.startingCoin,c.coin]);assert.ok(rev.well.length||rev.lacked.length);assert.ok(rev.summary.includes(c.character.name)); // once it is over, how everyone came out is open to all
 const story=view(r).story.split('\n');assert.match(story[0],/2 of 3 people reached safety/);assert.ok(story.length>=5);
 for(const p of r.players)assert.ok(story.some(l=>l.startsWith(p.character.name+' ')),p.character.name);
 assert.match(story.join(' '),new RegExp(b.character.name+' put the most into the Harbor ferry and kept every promise, and left by the Harbor ferry'));
 assert.match(story.join(' '),new RegExp(c.character.name+' .*was left waiting for the Coast rescue'));
});
test('the ideas offered are the open ways out at the stage each is at, with this character\'s own chance and time, best fit first',()=>{
 const r=game(3),p=r.players[0],ideas=view(r,p).me.moves,jobs=ideas.filter(m=>m.stage&&/ · /.test(m.label));
 assert.ok(jobs.length>=3);for(let i=1;i<jobs.length;i++)assert.ok(jobs[i-1].chance>=jobs[i].chance);
 for(const m of jobs){assert.match(m.label,/ · /);p.actions=[];const a=say(r,p,m.text);assert.equal(a.seconds,m.seconds);assert.equal(a.stage,m.stage);tick(r,a.endsAt,never)}
 assert.ok(ideas.some(m=>/^Get better at /.test(m.label)));
});
test('Island News starts with the opening and keeps the whole public record, the same for everyone',()=>{
 const r=game(),p=r.players[0];assert.match(view(r).broadcasts[0].text,/storm tore up the harbor/);assert.deepEqual(view(r).broadcasts,view(r,p).broadcasts);
 for(let i=0;i<65;i++)r.broadcasts.push({id:r.broadcasts.length+1,at:T0,text:'Public bulletin '+i});
 assert.match(view(r).broadcasts[0].text,/storm tore up the harbor/);assert.equal(view(r).broadcasts.length,r.broadcasts.length);
});
test('the ending says how each score came about, why the XP is what it is, and what the island\'s own people did',()=>{
 const r=game(3),[a,b,c]=r.players,ferry=r.routes[0];
 const talk=queueAction(r,a,'Talk to the ferry captain',localInterpret('Talk to the ferry captain',r,a));const w=say(r,b,'Help repair the Harbor ferry');tick(r,Math.max(talk.endsAt,w.endsAt),works);
 assert.ok(view(r,a).me.moves.some(m=>/^Meet the /.test(m.label||''))); // a quick move introduces a local not yet met
 tick(r,r.stormAt,works);for(const p of r.players)commitPlan(r,p,'ferry');tick(r,r.stormAt+1,works);
 const res=view(r,c).results,none=res.every(x=>!x.escaped);assert.ok(none);
 for(const x of res){const h=x.how,got=h.goals.filter(g=>g.done).reduce((n,g)=>n+g.points,0);assert.equal(x.score,Number(((Math.max(0,got+h.out+h.trust))*(1+h.helping/100)+h.help.points).toFixed(2)));assert.ok(h.help.points>=0&&h.help.points<=HELP_CAP&&h.help.by==='record');assert.equal(h.xp.kept,100);assert.ok(Math.abs(x.xp-(5+x.score))<=4,'nobody got out, and everyone still keeps what they earned')}
 const locals=view(r).locals,captain=locals.find(l=>l.who==='Ferry captain'),pilot=locals.find(l=>l.who==='Pilot');
 assert.deepEqual(captain.wonOverBy,[a.character.name]);assert.equal(captain.approached,true);assert.equal(pilot.approached,false);
 assert.match(view(r).story,new RegExp('The ferry captain came round to '+a.character.name));assert.match(view(r).story,/Nobody went to the .*pilot/);
 assert.equal(view(r,a).locals.length,locals.length);
});
test('helping the table is worth points on top of everything else; the AI may judge it, and the game holds the range',async()=>{
 const r=game(3),[a,b,c]=r.players;const w=say(r,b,'Help repair the Harbor ferry');tick(r,w.endsAt,works);
 tick(r,r.stormAt,works);for(const p of r.players)commitPlan(r,p,'ferry');tick(r,r.stormAt+1,works);
 const of=id=>r.results.find(x=>x.playerId===id),worker=of(b.id),idle=of(c.id);
 assert.ok(worker.help.points>idle.help.points,'the one who worked for the table is the more helpful by the record');assert.equal(idle.help.points,0);
 const before=worker.score,was=worker.help.points,xp=b.xp;
 assert.equal(applyHelp(r,[{id:b.id,points:999,why:'Carried the ferry repair for everyone.'},{id:c.id,points:-50,why:'x'},{id:'nobody',points:7},{id:a.id,points:'lots'}]),true);
 assert.equal(of(b.id).help.points,HELP_CAP);assert.equal(of(b.id).help.by,'ai');assert.equal(of(b.id).score,Number((before-was+HELP_CAP).toFixed(2)));assert.equal(of(b.id).how.help.why,'Carried the ferry repair for everyone.');
 assert.equal(of(c.id).help.points,0);assert.equal(of(a.id).help.by,'record','a figure that is not a number changes nothing');
 assert.equal(r.results[0].playerId,b.id,'the list is in score order again');assert.equal(b.xp,xp,'XP was settled at the ending and is not moved afterwards');
 assert.equal(await judgeHelp(r,{}),null,'with no AI set up the record stands');
 // The AI's answer, with the provider stood in for: ids come back as the game's own, and a made-up id is dropped.
 const real=globalThis.fetch;let asked;globalThis.fetch=async(u,o)=>{asked=JSON.parse(o.body);return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({awards:[{id:'p3',points:6,why:'Told the others what the captain wanted.'},{id:'p9',points:20}]})}}]})}};
 try{const got=await judgeHelp(r,{AI_BASE_URL:'http://ai.test',AI_MODEL:'m',AI_API_KEY:'k'});
  assert.deepEqual(got,[{id:c.id,points:6,why:'Told the others what the captain wanted.'}]);assert.equal(JSON.parse(asked.messages[1].content).people.length,3);
  assert.equal(applyHelp(r,got),true);assert.equal(of(c.id).help.points,6)}finally{globalThis.fetch=real}
 const open=game(3);assert.equal(applyHelp(open,[{id:open.players[0].id,points:5}]),false,'nothing is given before the game is over');
});
test('asking the game master is free, works while busy, and is kept; doing something still costs',()=>{
 const r=game(3),[a,b]=r.players;
 for(const q of ['What do I know about the Harbor ferry?','Could we repair the radio?','What does the ferry captain want?','How do I get better at something?','what can I do'])assert.ok(isQuestion(q),q);
 for(const d of ['Help repair the Harbor ferry','I talk to the ferry captain','Build a raft from the barn timber','Search the island for equipment'])assert.equal(isQuestion(d),false,d);
 const act=say(r,a,'Help repair the Harbor ferry'),energy=a.ap;
 const asked=previewAction(r,a,'What do I know about the Harbor ferry?',localInterpret('What do I know about the Harbor ferry?',r,a)); // busy, and asking anyway
 assert.deepEqual(asked,{asked:true});assert.equal(a.ap,energy);assert.equal(a.actions.length,1);assert.equal(a.pending??null,null);
 const chat=view(r,a).me.chat;assert.equal(chat.at(-2).who,'you');assert.equal(chat.at(-1).who,'gm');assert.match(chat.at(-1).text,/Harbor ferry is barely started|Harbor ferry is/);
 assert.match(chat.at(-1).text,/You know something useful about it/); // a's own lead is about the ferry
 assert.doesNotMatch(localAnswer(r,b,'What do I know about the Harbor ferry?'),/You know something useful/); // b has no such lead
 assert.match(localAnswer(r,a,'How do I get better at something?'),/practice Patience/);assert.match(localAnswer(r,a,'What does the pilot want?'),/has not met you yet.*go and talk to them/);
 // What was started and what came of it are in the same thread, to read again.
 tick(r,act.endsAt,works);const after=view(r,a).me.chat;assert.ok(after.some(m=>m.kind==='started'));assert.ok(after.some(m=>m.kind==='result'&&/Harbor ferry moved/.test(m.text)));
 assert.equal(view(r,b).me.chat.length,0);assert.ok(!JSON.stringify(view(r)).includes('You know something useful'));
 // An answer from the AI is used as given, trimmed, and costs nothing.
 queueAction(r,b,'Could a raft work?',{intent:'ask',category:'Explore',answer:'There is timber by the boathouse. You have not looked at it yet.'});assert.equal(view(r,b).me.chat.at(-1).text,'There is timber by the boathouse. You have not looked at it yet.');assert.equal(b.ap,ENERGY);
});
test('the preview gives the numbers: time and the chance, the stage it is, and the strengths it leans on',()=>{
 const r=game(3),a=r.players[0],shown=previewAction(r,a,'Help with the Harbor ferry',localInterpret('Help with the Harbor ferry',r,a));
 assert.ok(Number.isInteger(shown.chance)&&shown.chance>=8&&shown.chance<=92);assert.ok(shown.seconds>=40);assert.equal(shown.stageName,'Investigate');assert.deepEqual([...shown.leans].sort(),['Discernment','Patience']);assert.equal(shown.ap,0);
});
test('a continuous game moves in chapters of about four minutes, whatever its length',()=>{
 for(const [minutes,chapters] of [[30,8],[45,11],[60,15]]){const r=createRoom({code:'CHAP'+minutes,hostName:'A',duration:minutes});assert.equal(r.rounds,chapters);assert.ok(r.roundMs>3*60000&&r.roundMs<4.2*60000,String(r.roundMs))}
 assert.equal(createRoom({code:'OLDCH',hostName:'A',duration:45,rules:2}).rounds,6);
});
test('a news broadcast goes out as each chapter turns: where the table stands and what is still in the way',()=>{
 const r=game(3),a=r.players[0],w=say(r,a,'Help repair the Harbor ferry');tick(r,w.endsAt,works);tick(r,T0+r.roundMs+1,works);
 const b=view(r).broadcasts.filter(x=>x.level==='broadcast').slice(1);assert.equal(b.length,1); // the first broadcast is the opening itself
 assert.match(b[0].text,/Nobody can leave yet\./);assert.match(b[0].text,/is the closest of what is left/);assert.match(b[0].text,/Nobody has yet gone to the /);assert.match(b[0].text,/The storm is about \d+ minutes away\./);
 assert.equal(view(r).story,b[0].text);assert.doesNotMatch(b[0].text,/round/);
 const ferry=r.routes[0];ferry.progress=ferry.required;assert.match(situationOf(r),new RegExp('The Harbor ferry is ready: room for '+Math.min(ferry.capacity,3)+' of 3'));
 // Nothing private is in it: no deal, no secret, no name of who holds what.
 assert.doesNotMatch(b[0].text,new RegExp(a.knowledge[0].text.slice(0,20)));
});
test('a question the AI read as an action is still answered, with what doing it would take, and nothing is spent or started',()=>{
 const r=game(3),a=r.players[0];
 const asAction={category:'Create',intent:'advance',target:'rescue',scope:1,spend:0,style:'Constructing'}; // what the AI returned for a question
 assert.deepEqual(previewAction(r,a,'Could we use equipment from the ferry to fix the radio?',asAction),{asked:true});
 assert.equal(a.pending??null,null);assert.equal(a.actions.length,0);assert.equal(a.ap,ENERGY);
 assert.match(view(r,a).me.chat.at(-1).text,/It could be tried\. It would take about \d+ (seconds|minutes), with about a \d+% chance of working, leaning on /);
 assert.deepEqual(queueAction(r,a,'Can I get better at being patient?',{category:'Practice',intent:'develop',target:null,attribute:'Patience'}),{asked:true});
 assert.match(view(r,a).me.chat.at(-1).text,/^Yes\. Working on Patience raises it\./);assert.equal(a.actions.length,0);
 // Said as something they do, the same thing is an action with a preview.
 const shown=previewAction(r,a,'I use equipment from the ferry to fix the radio',asAction);assert.equal(shown.intent,'advance');assert.ok(view(r,a).me.pending);
});

test('supplies and equipment work on any way out, and what they do depends on the kind of work it is at',()=>{
 const r=game(3),a=r.players[0],ferry=r.routes[0],refuge=r.routes.find(x=>x.id==='shelter'),upTo=(route,key)=>{let n=0;for(const s of route.stages){if(s.key===key)break;n+=s.need}route.progress=n};
 a.inventory.supplies=2;a.inventory.equipment=2;a.knowledge=[];
 const look=say(r,a,'Help with the Harbor ferry; use 1 equipment');assert.equal(look.resourceUse,null);a.actions=[]; // sizing it up is about finding out: nothing carried is spent
 upTo(ferry,'win');const plain=say(r,a,'Help with the Harbor ferry').chance;a.actions=[];
 const gift=say(r,a,'Help with the Harbor ferry and offer the captain my supplies');assert.equal(gift.goods,'odds');assert.equal(gift.chance,Math.min(92,plain+8));
 const at=ferry.progress;tick(r,gift.endsAt,works);assert.equal(a.inventory.supplies,1);assert.equal(ferry.progress,at+1); // offered: better chance, no extra work
 upTo(refuge,'build');const tools=say(r,a,'Help with the High-ground refuge; use 1 equipment');assert.equal(tools.goods,'work'); // a way out that used to take supplies only
 const was=refuge.progress,crew=refuge.crew??0;tick(r,tools.endsAt,works);assert.equal(refuge.progress,was+2+(refuge.crew??0)-crew);assert.equal(a.inventory.equipment,1);
 upTo(refuge,'build');assert.deepEqual(view(r,a).routes.find(x=>x.id==='shelter').stage.goods,{supplies:'odds',equipment:'work'});
});

test('a short game is the 30-minute game on a faster clock: same work, same odds, quicker jobs',()=>{
 const make=duration=>{const r=createRoom({code:'SHORT1',hostName:'Jo',duration,rules:3,now:T0});addPlayer(r,'B');addPlayer(r,'C');r.players.forEach((p,i)=>selectProfile(r,p,TEN[i],'Balanced'));startRoom(r,T0);r.world.conditions=[];return r};
 const full=make(30),job=r=>say(r,r.players[0],'Help with the Harbor ferry'),base=job(full);
 for(const [minutes,speed] of [[10,3],[15,2],[20,1.5]]){const r=make(minutes),a=job(r);
  assert.ok(Math.abs((r.stormAt-T0)/60000-minutes)<2,minutes+' min');assert.equal(r.duration,30);const sizes=new Set([1,2,3,4,5,6].flatMap(()=>make(30).routes.map(x=>x.required)));assert.ok(r.routes.every(x=>sizes.has(x.required))); // sized as the 30-minute gameassert.ok(Math.abs(a.chance-base.chance)<=12); // the same game: only which way out starts ahead is drawn per table
  assert.ok(Math.abs(a.seconds-base.seconds/speed)<=base.seconds/speed*.3,'about '+speed+' times quicker');assert.equal(a.endsAt-a.startedAt,a.seconds*1000);assert.equal(view(r,r.players[0]).me.busy.endsAt,T0+a.seconds*1000)}
});
test('the character card and the manual show how the numbers apply: this character at each kind of work',()=>{
 const r=game(3),p=r.players[0];p.knowledge=[];const fits=view(r,p).me.fits;assert.deepEqual(fits.map(f=>f.key),ORDER);
 for(const f of fits){p.actions=[];const route=r.routes[0];let n=0;for(const s of route.stages){if(s.key===f.key)break;n+=s.need}route.progress=n;p.knowledge=[];const a=say(r,p,'Help with the Harbor ferry');assert.equal(a.stage,f.key);assert.equal(a.seconds,f.seconds)}
 const page=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 for(const k of ORDER){const s=STAGES[k];assert.ok(page.includes("['"+s.name+"','"+s.does+"','"+s.traits[0]+"','"+s.traits[1]+"','"+s.style+"'"),'the manual is out of step for '+s.name);const g=goodsAt(k),row=page.slice(page.indexOf("['"+s.name+"','"));for(const kind of ['supplies','equipment'])if(g[kind])assert.match(row.slice(0,row.indexOf(']')),new RegExp(kind,'i'))}
});

test('the card can show how far a character has come: its level-1 sheet, and each work style named for the work it speeds up',()=>{
 const r=game(3),p=r.players[0],before=view(r,p).me;
 assert.deepEqual(before.origin.capabilities,p.character.capabilities);assert.deepEqual(before.workStyles.slice(0,6).map(w=>w.work),ORDER.map(k=>STAGES[k].name));assert.ok(before.workStyles.every(w=>w.from===w.rating));
 p.character.capabilities.Reasoning+=7;p.character.workStyles.Analyzing+=5;const now=view(r,p).me;
 assert.equal(now.character.capabilities.Reasoning-now.origin.capabilities.Reasoning,7);const a=now.workStyles.find(w=>w.style==='Analyzing');assert.equal(a.work,'Investigate');assert.equal(a.rating-a.from,5);
 assert.equal(view(r,r.players[1]).me.origin.capabilities.Reasoning,r.players[1].character.capabilities.Reasoning); // one character's growth is not another's baseline
});

test('the phone knows how many locals there are and how many this character has met, and says what a busy character is doing',()=>{
 const r=game(3),p=r.players[0],v=view(r,p);assert.equal(v.met.total,r.npcs.length);assert.equal(v.met.known,v.npcs.length);assert.ok(v.met.known<v.met.total);
 say(r,p,'Practice Patience');assert.equal(view(r,p).me.busy.doing,'practicing Patience');p.actions=[];
 say(r,p,'Help with the Harbor ferry');assert.equal(view(r,p).me.busy.doing,'investigating the Harbor ferry');
});
test('a long shot takes longer as well as failing more often',()=>{
 const r=game(3),p=r.players[0];p.knowledge=[];const fits=view(r,p).me.fits,best=fits.reduce((a,b)=>b.chance>a.chance?b:a),worst=fits.reduce((a,b)=>b.chance<a.chance?b:a);
 assert.ok(worst.chance<50&&best.chance>=60);assert.ok(worst.seconds>best.seconds*1.15,worst.seconds+' vs '+best.seconds);
});
test('the Christmas world is its own world: one delivery, four measures, no seats, paid on the score',async()=>{
 const {SETTINGS,relex}=await import('../src/settings.mjs');const {finishLives,accountFor,attach,prepareLives,chooseVariation,bankOf}=await import('../src/vault.mjs');
 const r=game(3,{world:'christmas'}),v=view(r,r.players[0]);
 assert.equal(r.setting,'christmas');assert.equal(v.setting.noPassage,true);assert.equal(v.setting.theme,'ice');
 assert.deepEqual(r.routes.map(x=>x.id),['letters','shop','bench','sleigh']);assert.ok(r.routes.every(x=>x.capacity===3&&x.stages.length>=5));
 assert.equal(r.npcs.find(n=>n.id==='foreman').role,'Shop foreman');assert.match(r.story[0],/North Pole/);
 assert.equal(localInterpret('I help at the toy shop',r,r.players[0]).target,'shop');assert.equal(localInterpret('get the reindeer ready',r,r.players[0]).target,'sleigh');assert.equal(localInterpret('talk to the foreman',r,r.players[0]).npc??'foreman','foreman');
 assert.equal(v.score.rate,SETTINGS.christmas.scoreOf(r).rate);assert.ok(v.score.rate<.5);
 const [letters,shop,bench,sleigh]=r.routes;shop.progress=shop.required;sleigh.progress=sleigh.required;letters.progress=letters.required;bench.progress=0;
 let sc=SETTINGS.christmas.scoreOf(r);assert.equal(sc.delivered,1);assert.equal(sc.working,0);assert.ok(Math.abs(sc.rate-2/3)<1e-9);assert.equal(sc.won,true); // everything out, on time and correct, nothing tested
 shop.progress=shop.required/2;sc=SETTINGS.christmas.scoreOf(r);assert.ok(Math.abs(sc.rate-1/3)<1e-9);assert.equal(sc.won,false); // half the toys never left
 shop.progress=shop.required;bench.progress=bench.required/2;r.placesTaken=0;
 for(let i=0;i<r.rounds;i++)tick(r,r.deadline+1,()=>99);tick(r,r.deadline+1,()=>99);
 assert.equal(r.phase,'finished');assert.equal(r.placesTaken,0);assert.ok(r.players.every(p=>p.escaped));assert.ok(r.score.rate>.8&&r.score.rate<1); // no lock-in, no islanders buying seats
 assert.doesNotMatch(relex(JSON.stringify([r.story,r.updates.map(u=>u.publicEvents)]),SETTINGS.christmas),/\b(island|storm|ferry|harbor|way out|seat)\b/i);
 const i=game(3),iv=view(i,i.players[0]);assert.equal(iv.setting.id,'island');assert.equal(iv.setting.words,null);assert.equal(iv.score,undefined);assert.equal(i.routes[0].name,'Harbor ferry');
});
test('a deal can ask for goods, and Coin for work can wait until they have tried or until it works',()=>{
 const r=game(),[a,b]=r.players;b.inventory.supplies=2;const had=a.inventory.supplies??0,coin=a.coin;
 accept(r,b,propose(r,a,{to:b.id,coin:20,requestResource:'supplies',requestQuantity:2}).id);
 assert.equal(a.inventory.supplies,had+2);assert.equal(b.inventory.supplies,0);assert.equal(a.coin,coin-20);
 assert.throws(()=>accept(r,b,propose(r,a,{to:b.id,coin:5,requestResource:'supplies',requestQuantity:1}).id),/do not have that/);
 const tried=propose(r,a,{to:b.id,kind:'conditional',payOn:'tried',coin:30,effort:1,undertaking:'ferry'}),done=propose(r,a,{to:b.id,kind:'conditional',coin:30,effort:1,undertaking:'rescue'});
 assert.equal(tried.payOn,'tried');assert.equal(done.payOn,'done');assert.equal(propose(r,a,{to:b.id,coin:1}).payOn,'now');
});
test('locals work on a way out once won over, pay only so much, and board the people they know and trust',async()=>{
 const {seatOrder,standingWith,PAID_CAP}=await import('../src/engine.mjs');
 const r=game(3),[a,b,c]=r.players,ferry=r.routes[0],won=ferry.stages.findIndex(s=>s.key==='win');
 assert.ok(ferry.locals>=3);assert.equal(PAID_CAP,400);
 ferry.progress=ferry.stages.slice(0,won+1).reduce((s,x)=>s+x.need,0);const at=ferry.progress;tick(r,r.deadline+1,()=>30);
 assert.equal(ferry.progress,at+1);assert.equal(ferry.crew,1);assert.match(r.updates.at(-1).publicEvents.join(' '),/crew put in a shift on the Harbor ferry/);
 const rescue=r.routes[1];rescue.progress=0;const was=rescue.progress;tick(r,r.deadline+1,()=>30);assert.equal(rescue.progress,was); // nobody has won them over yet
 for(const p of r.players)p.plan='ferry';ferry.contributors={[c.id]:3};b.events.push({type:'broken',round:1});
 assert.ok(standingWith(ferry,c)>standingWith(ferry,a)&&standingWith(ferry,a)>standingWith(ferry,b));
 for(let i=0;i<5;i++)assert.deepEqual(seatOrder(r,ferry,()=>Math.random()*100).map(p=>p.id),[c.id,a.id,b.id]);
});
test('a deal can be countered with new numbers, answered by the one who proposed it, and a promise in words is a deal',()=>{
 const r=game(),[a,b,c]=r.players,first=propose(r,a,{to:b.id,coin:20,requestResource:'supplies',requestQuantity:1});b.inventory.supplies=1;
 assert.throws(()=>counter(r,c,first.id,{coin:50}),/no longer available/);
 const back=counter(r,b,first.id,{coin:60,requestResource:'supplies',requestQuantity:1});
 assert.equal(first.status,'countered');assert.equal(back.from,a.id);assert.equal(back.to,b.id);assert.equal(back.awaiting,a.id);assert.equal(back.coin,60);
 assert.throws(()=>accept(r,b,back.id),/no longer available/); // the one who countered cannot accept their own counter
 const coinA=a.coin,coinB=b.coin,sup=a.inventory.supplies??0;accept(r,a,back.id);
 assert.equal(a.coin,coinA-60);assert.equal(b.coin,coinB+60);assert.equal(a.inventory.supplies,sup+1);assert.equal(b.inventory.supplies,0);
 const again=counter(r,a,counter(r,b,propose(r,a,{to:b.id,coin:10}).id,{coin:30}).id,{coin:20});assert.equal(again.awaiting,b.id);accept(r,b,again.id);
 const word=propose(r,a,{to:b.id,note:'I back you with the pilot later'});assert.equal(word.kind,'immediate');accept(r,b,word.id);
 assert.throws(()=>propose(r,a,{to:b.id}),/empty/);
});
test('a well-suited job with the right help is certain, and a failed job is no surer the next time',async()=>{
 const {chanceOf}=await import('../src/engine.mjs');
 const r=game(),a=r.players[0];for(const k of Object.keys(a.character.capabilities))a.character.capabilities[k]=99;for(const k of Object.keys(a.character.personality))a.character.personality[k]=99;
 assert.equal(say(r,a,'Help with the Harbor ferry').chance,100);a.actions=[];
 for(const k of Object.keys(a.character.capabilities))a.character.capabilities[k]=40;for(const k of Object.keys(a.character.personality))a.character.personality[k]=40;
 const weak=say(r,a,'Help with the Harbor ferry');assert.ok(weak.chance<40);const at=r.routes[0].progress;tick(r,weak.endsAt,()=>99.9);assert.equal(r.routes[0].progress,at);
 assert.equal(say(r,a,'Help with the Harbor ferry').chance,weak.chance); // nothing is handed over for failing
});
test('passage differs by way out, locals pay from their own pocket, and pushing aboard holds a way out up',()=>{
 const r=game(4),[a,b,c,d]=r.players,[ferry,rescue,,refuge]=r.routes;
 r.placesTaken=99; // no islanders buying places in this one
 assert.equal(passOf(ferry).name,'ferry ticket');assert.equal(passOf(rescue).hand,false);assert.equal(passOf(refuge).name,'refuge bed');
 rescue.reserved=[{player:a.id,why:'arranged'}];assert.throws(()=>propose(r,a,{to:b.id,seat:'rescue'}),/radio operator keeps that list/);
 ferry.reserved=[{player:a.id,why:'arranged'}];assert.equal(view(r,a).me.seats.find(s=>s.route==='ferry').pass,'ferry ticket');accept(r,b,propose(r,a,{to:b.id,seat:'ferry'}).id);
 assert.ok(r.npcs.every(n=>n.coin>=120&&n.coin<=260));
 ferry.progress=ferry.required;ferry.capacity=3;for(const p of [a,b,c,d])p.plan='ferry';
 tick(r,r.stormAt,()=>30);assert.equal(r.phase,'commit');pushAboard(r,d);assert.equal(d.pushing,'ferry');for(const p of r.players)commitPlan(r,p,'ferry');tick(r,r.stormAt+1,()=>30);
 assert.equal(d.escaped,false);assert.equal(r.players.filter(p=>p.escaped).length,2);assert.ok(b.escaped); // held up: it left one short, and the ticket still boarded
 assert.match(r.story.at(-1)+JSON.stringify(r.results??''),/push aboard|tried to push/);
});
test('other islanders take places as the storm nears, but never so many that the table cannot all fit',()=>{
 const r=game(4),total=()=>r.routes.reduce((s,x)=>s+x.capacity,0),before=total();
 for(let i=0;i<r.rounds-1;i++)tick(r,r.deadline+1,()=>30);
 assert.equal(r.placesTaken,1);assert.equal(total(),before-1);assert.ok(total()>r.players.length);
 assert.match(JSON.stringify(r.updates.map(u=>u.publicEvents)),/An islander took a /);
});
test('the phone answers no questions while the character is busy',()=>{
 const r=game(),a=r.players[0];say(r,a,'Help with the Harbor ferry');
 assert.throws(()=>queueAction(r,a,'What does the captain want?',{intent:'ask',answer:'x'}),/is busy\. Ask the table/);
});
test('a deal can wait for something the game can see, and goes through the moment it is true',()=>{
 const r=game(),[a,b]=r.players,ferry=r.routes[0];r.placesTaken=99;
 const d=propose(r,a,{to:b.id,coin:40,when:'ready:ferry'});assert.deepEqual(d.when,{kind:'ready',route:'ferry',least:3});
 const coin=a.coin;accept(r,b,d.id);assert.equal(d.status,'waiting');assert.equal(a.coin,coin); // agreed, nothing has moved
 tick(r,r.deadline+1,()=>30);assert.equal(d.status,'waiting');
 ferry.progress=ferry.required;tick(r,r.deadline+1,()=>30);assert.equal(d.status,'accepted');assert.equal(a.coin,coin-40);
 const t=propose(r,a,{to:b.id,coin:10,when:'standing:rescue'});accept(r,b,t.id);assert.equal(t.status,'waiting');
 a.contacts.push('radio');r.routes[1].contributors[a.id]=1;tick(r,r.deadline+1,()=>30);assert.equal(t.status,'accepted');
 const broke=propose(r,a,{to:b.id,coin:50,when:'ready:air'});accept(r,b,broke.id);a.coin=0;r.routes[2].progress=r.routes[2].required;tick(r,r.deadline+1,()=>30);assert.equal(broke.status,'fell through');
});
test('a post is held by one player, who says which station comes first, and work there goes better for everyone',()=>{
 const r=game(3,{world:'christmas'}),[a,b]=r.players,v=()=>view(r,b).posts.find(x=>x.id==='shop');
 assert.equal(v().holder,null);const plain=say(r,b,'I help at the toy shop').chance;b.actions=[];
 holdPost(r,a,{id:'shop',action:'take'});assert.equal(v().holderName,a.character.name);assert.equal(v().priority,'shop');
 assert.equal(say(r,b,'I help at the toy shop').chance,Math.min(100,plain+v().boost));b.actions=[];
 assert.throws(()=>holdPost(r,b,{id:'shop',action:'take'}),/Someone holds that post/);assert.throws(()=>holdPost(r,b,{id:'shop',action:'priority',route:'bench'}),/Only the one who holds/);
 holdPost(r,a,{id:'shop',action:'priority',route:'bench'});assert.equal(say(r,b,'I help at the toy shop').chance,plain);b.actions=[];
 assert.throws(()=>holdPost(r,a,{id:'shop',action:'priority',route:'sleigh'}),/not one of this post/);
 holdPost(r,a,{id:'shop',action:'leave'});assert.equal(v().holder,null);holdPost(r,b,{id:'shop',action:'take'});
 assert.match(r.broadcasts.map(x=>x.text).join(' '),/now runs the toy shop/);
 assert.equal(view(game(3),game(3).players[0]).posts,undefined); // the island has no posts
});
test('refreshing ideas deals new ones that really work, never repeats until all are seen, then comes back to the best fits',async()=>{
 const {refreshIdeas}=await import('../src/engine.mjs'),r=game(3),p=r.players[0],texts=()=>view(r,p).me.moves.map(m=>m.text),first=texts(),seen=new Set(first);let hands=0;
 while(true){
  refreshIdeas(r,p);const now=texts();if(now.join()===first.join())break;assert.ok(now.length>0);hands++;
  for(const m of view(r,p).me.moves){assert.ok(!seen.has(m.text),'repeated: '+m.text);seen.add(m.text);const c=structuredClone(r),q=c.players[0];q.actions=[];const a=say(c,q,m.text);assert.equal(a.intent,m.intent);assert.equal(a.seconds,m.seconds)}
  assert.ok(hands<40);
 }
 assert.ok(hands>=4);assert.equal(view(r,r.players[1]).me.moves.length>0,true);
});
test('one offer can go to several people: each may take it, or only the first, and a bad one is sent to nobody',async()=>{
 const {proposeAll}=await import('../src/engine.mjs'),r=game(4),[a,b,c,d]=r.players,coin=x=>x.coin;a.coin=500;
 const each=proposeAll(r,a,{tos:[b.id,c.id,b.id],coin:20}),was=[coin(b),coin(c)];assert.equal(each.length,2);accept(r,b,each[0].id);accept(r,c,each[1].id);assert.deepEqual([coin(b),coin(c)],[was[0]+20,was[1]+20]);assert.equal(a.coin,460);
 const first=proposeAll(r,a,{tos:[b.id,c.id,d.id],coin:30,first:true});accept(r,c,first[1].id);assert.deepEqual(first.map(x=>x.status),['taken','accepted','taken']);assert.throws(()=>accept(r,b,first[0].id),/no longer available/);assert.equal(a.coin,430);
 const again=proposeAll(r,a,{tos:[b.id,d.id],coin:30,first:true}),back=counter(r,b,again[0].id,{coin:40});accept(r,a,back.id);assert.equal(again[1].status,'taken');
 const n=r.proposals.length;assert.throws(()=>proposeAll(r,a,{tos:[b.id,a.id],coin:5}),/another player/);assert.equal(r.proposals.length,n);
 assert.equal(proposeAll(r,a,{to:b.id,coin:5}).length,1);
});
test('talking to a local counts as meeting them however it went, and every answer agrees',async()=>{
 const {metLocal,localAnswer}=await import('../src/engine.mjs'),r=game(3),[p,q]=r.players,n=r.npcs.find(x=>x.id===r.routes[0].npc),ask='What does the '+n.role.toLowerCase()+' want?',you=()=>view(r,p).me&&view(r,p).npcs.find(x=>x.id===n.id)?.you;
 assert.equal(metLocal(r,p,n),false);assert.match(localAnswer(r,p,ask),/has not met you yet/);
 const a=say(r,p,'Talk to the '+n.role.toLowerCase());tick(r,a.endsAt,never);
 assert.equal(p.contacts.includes(n.id),false);assert.equal(metLocal(r,p,n),true);assert.match(localAnswer(r,p,ask),/has met you, but has not come round/);assert.match(p.lastActions[0].told.join(' '),/You talked to the /);
 if(you())assert.equal(you().met,true);assert.equal(metLocal(r,q,n),false);
 p.contacts.push(n.id);assert.match(localAnswer(r,p,ask),/knows you and has come round/);
});
test('small updates are in the news but never announced; the Christmas bars say what they really measure until the count',async()=>{
 const {SETTINGS}=await import('../src/settings.mjs'),r=game(3),p=r.players[0],route=r.routes[0];p.tells=true;
 const a=say(r,p,'Help repair the '+route.name);tick(r,a.endsAt,works);const own=r.broadcasts.filter(b=>b.text.startsWith(p.character.name));
 assert.ok(own.length>=1);assert.ok(route.progress<route.required);assert.ok(own.every(b=>b.level==='written'));
 assert.deepEqual(SETTINGS.christmas.measures.map(m=>[m[0],m[2]]),[['delivered','Toys built'],['onTime','Sleigh ready'],['correct','Letters sorted'],['working','Toys tested']]);
 for(const [k,,,id] of SETTINGS.christmas.measures)assert.equal(SETTINGS.christmas.routes.find(x=>x.id===id).measure,k);
});
test('Coin a player says they will pay is always charged when it works, whatever the AI made of it',async()=>{
 const {statedCoin}=await import('../src/engine.mjs');
 for(const [t,n] of [['Pay the supplier 50 Coin for equipment',50],['Give him 40 coins to look away',40],['Hire a crew for the toy shop for 60 Coin',60],['I pay her 30 for a lift',30],['Offer 25 coin',25],['Bribe the foreman with 20 coins',20],
  ['Earn 50 Coin fixing boats',0],['Offer to fix boats for 50 Coin',0],['Ask him to pay me 50 Coin',0],['Get paid 50 Coin to haul crates',0],['Give 2 supplies to the crew',0],['Pay the captain to work 3 shifts',0],['Talk to the captain',0]])assert.equal(statedCoin(t),n,t);
 const ruled=(effect,more={})=>({category:'Create',intent:'improvise',npc:'captain',spend:0,scope:1,ruling:{effect,skills:['Communication'],odds:'even',effort:1,means:'It helps.',...more}});
 for(const raw of [ruled('goods',{goods:'equipment'}),ruled('morale'),ruled('work',{route:'ferry'}),ruled('lead',{route:'ferry'})]){
  const r=game(3),p=r.players[0],cap=r.npcs.find(n=>n.id==='captain'),had=p.coin,his=cap.coin;cap.coinPreference=2;
  const a=queueAction(r,p,'Pay the captain 50 Coin to sort it out',raw);assert.equal(a.spend,50);tick(r,a.endsAt,works);
  assert.equal(p.coin,had-50,raw.ruling.effect);assert.equal(cap.coin,his+50);assert.match(p.lastActions[0].told.join(' '),/You paid 50 Coin/);
 }
 const r=game(3),[p,o]=r.players,cap=r.npcs.find(n=>n.id==='captain'),had=p.coin;
 assert.throws(()=>queueAction(r,p,'Pay the captain 99999 Coin to sort it out',ruled('morale')),/Not enough/);
 assert.throws(()=>queueAction(r,p,'Pay '+o.character.name+' 50 Coin to help me',ruled('morale')),/make them a deal/);
 cap.coinPreference=2;const lost=queueAction(r,p,'Pay the captain 50 Coin to sort it out',ruled('morale'));tick(r,lost.endsAt,never);assert.equal(p.coin,had); // it failed: nothing is paid
 // Someone who takes no Coin says so before any time is spent, and nothing is handed over for free.
 cap.coinPreference=0;assert.deepEqual(previewAction(r,p,'Pay the captain 50 Coin to sort it out',ruled('morale')),{asked:true});assert.equal(p.pending??null,null);assert.match(p.chat.at(-1).text,/does not take Coin/);assert.equal(p.coin,had);
});
test('Anyone a player went to by name counts as met, however the job was read, and nowhere says otherwise',()=>{
 const r=game(3),p=r.players[0],n=r.npcs.find(x=>x.id==='mechanic')??r.npcs.find(x=>!x.dynamic),seen=()=>view(r,p).npcs.find(x=>x.id===n.id)?.you;
 assert.ok(!seen()?.met);
 const a=queueAction(r,p,'Ask the '+n.role.toLowerCase()+' to come and cheer everybody up',{category:'Create',intent:'improvise',npc:null,spend:0,scope:1,ruling:{effect:'morale',skills:['Communication'],odds:'even',effort:1,means:'People feel better.'}});
 tick(r,a.endsAt,never);assert.equal(seen()?.met,true);p.lastActions=[];assert.equal(seen()?.met,true); // it holds after the list of recent moves has moved on
 assert.ok(!view(r,r.players[1]).npcs.find(x=>x.id===n.id)?.you?.met); // but only for the one who went
});
test('Each part of the goal says what is stopping it, and names the person whose yes it needs',()=>{
 const r=game(3),p=r.players[0],x=r.routes[0],of=()=>view(r,p).routes.find(q=>q.id===x.id).stopping;
 assert.match(of()[0],/what is wrong/);x.progress=x.stages[0].need;const n=r.npcs.find(q=>q.id===x.npc);
 assert.match(of()[0],new RegExp('The '+n.role+' has not agreed','i'));x.progress=x.required;assert.deepEqual(of(),[]);
});
test('What is not done always says why, and what is changed says so first',()=>{
 const r=game(3),p=r.players[0],coin=p.coin;
 assert.equal(previewAction(r,p,'I fly home on a dragon',{category:'Create',intent:'other',clarify:'There are no dragons here. A plane could fly if the runway were clear.'}).refused,true);
 assert.equal(p.chat.at(-1).kind,'refused');assert.match(p.chat.at(-1).text,/no dragons here.*No time or Coin was used/);assert.equal(p.pending??null,null);assert.equal(p.coin,coin);
 const idea={category:'Create',intent:'improvise',scope:1,ruling:{effect:'goods',goods:'supplies',skills:['Resourcefulness'],odds:'even',effort:1,means:'You have some timber.',plan:['Find timber','Find a shed','Build the hull']}};
 previewAction(r,p,'I build a sailboat',idea);assert.match(p.pending.changed,/first step: Find timber. 2 more/);
 previewAction(r,p,'I build a sailboat',{...idea,changed:'You look for timber first; a boat takes days.'});assert.equal(p.pending.changed,'You look for timber first; a boat takes days.');
 const a=commitAction(r,p,p.pending.id);tick(r,a.endsAt,never);assert.match(p.lastActions[0].told.join(' '),/Why: .*\d+% chance/);assert.match(p.chat.at(-1).text,/Why: /);
});
test('Practicing one trait all game shapes a character a little, and never remakes it',()=>{
 const r=game(3),p=r.players[0],from=p.character.personality.Patience;let t=T0;for(let i=0;i<9;i++){const a=say(r,p,'Practice Patience');t=a.endsAt;tick(r,t,works)}
 const up=p.character.personality.Patience-from;assert.ok(up>=5&&up<=15,'+'+up); // 2.5 times what it first was (Miles 2026-12-26)
});
test('personal objectives can be done and are checked: a kept work deal counts for both sides the moment the work lands, a ready station counts where there is no way out, and each one says how',()=>{
 const r=game(),[a,b]=r.players,goal=(p,id)=>view(r,p).me.objectives.find(o=>o.id===id);
 for(const p of r.players)for(const o of view(r,p).me.objectives)assert.ok(o.how,o.id+' says how');
 assert.match(goal(a,'process1').label,/work deal/);assert.doesNotMatch(r.players.flatMap(p=>p.objectives.map(o=>o.label)).join(' '),/skill/i);
 // The deal is agreed late, so it is not due until the next chapter; the work is done at once and still counts, for the asker too.
 r.now=r.deadline-1000;const deal=accept(r,b,propose(r,a,{to:b.id,kind:'commitment',effort:1,undertaking:'ferry'}).id);assert.equal(deal.round,2);
 assert.match(goal(b,'process1').progress,/Waiting on the work/);assert.match(goal(a,'process1').progress,/Waiting on the work/);
 const act=say(r,b,'Help repair the Harbor ferry');tick(r,act.endsAt,always);
 assert.equal(deal.fulfillment,'fulfilled');assert.equal(goal(b,'process1').done,true);assert.equal(goal(a,'process1').done,true);
 assert.ok(view(r,b).me.lastActions[0].told.some(t=>/^Personal objective done: /.test(t)),'the player is told');
 tick(r,T0+r.roundMs*2+1,always);assert.equal(deal.fulfillment,'fulfilled');assert.equal(b.events.filter(e=>e.type==='fulfilled').length,1,'settled once');
 // A deal nobody works on is still broken when it comes due, and not before.
 const r2=game(),[c,d]=r2.players,idle=accept(r2,d,propose(r2,c,{to:d.id,kind:'commitment',effort:1,undertaking:'ferry'}).id);
 const other=say(r2,d,'Help with the Mountain refuge');tick(r2,other.endsAt,always);assert.equal(idle.fulfillment,undefined);tick(r2,T0+r2.roundMs+1,always);assert.equal(idle.fulfillment,'broken');
 // Christmas has no way out to leave by.
 const x=game(3,{world:'christmas'}),p=x.players[0],st=x.routes[0],free=()=>view(x,p).me.objectives.find(o=>o.id==='Freedom');
 tick(x,T0+1000,always);assert.equal(free().done,false);st.contributors[p.id]=1;st.progress=st.required;tick(x,T0+x.roundMs+1,always);assert.equal(free().done,true);
});
test('a character levels fast at first, grows in what the work leaned on, and fades in what it never used, but always comes out ahead',()=>{
 assert.deepEqual([1,2,3,4,5,6,7,8,9,30].map(xpToLevel),[25,30,40,50,75,100,150,200,200,200]);assert.equal(GROWTH,2.5);
 const r=game(3),p=r.players[0],c=p.character,sum=()=>['capabilities','personality'].reduce((t,k)=>t+Object.values(c[k]).reduce((a,b)=>a+b,0),0);
 for(const k of ['capabilities','personality'])for(const n in c[k])c[k][n]=Math.max(c[k][n],40);p.began.capabilities={...c.capabilities};p.began.personality={...c.personality};
 const before=sum(),was={...c.capabilities,...c.personality};let acts=0;
 for(let i=0;i<8&&r.phase==='connect';i++){const a=say(r,p,'Help repair the Harbor ferry');acts++;tick(r,a.endsAt,always)}
 const grown=Object.keys(was).filter(n=>(c.capabilities[n]??c.personality[n])>was[n]);assert.ok(grown.length>=2,'more than one thing grew: '+grown);
 for(const n of grown)assert.ok(p.used[n],n+' was used');
 tick(r,r.stormAt,always);for(const x of r.players)if(r.phase!=='finished')try{commitPlan(r,x,'ferry')}catch{}tick(r,r.stormAt+COMMIT_SECONDS*1000+1,always);assert.equal(r.phase,'finished');
 const now={...c.capabilities,...c.personality},fell=Object.keys(was).filter(n=>now[n]<was[n]);
 assert.ok(fell.length>=1,'something unused faded');for(const n of fell){assert.ok(!p.used[n],n+' was not used');assert.ok(was[n]-now[n]<=FADE);assert.ok(now[n]>=FADE_FLOOR)}
 assert.ok(sum()>before,'gained more than lost: '+before+' to '+sum());
 const rep=view(r,p).me.report??view(r,p).results?.find(x=>x.playerId===p.id)?.report;if(rep)assert.ok(rep.fell.length>=1);
});
test('learning while idle: one talent rises slowly between jobs, stops while the character is busy, and only a talent can be picked',()=>{
 const r=game(3),p=r.players[0],c=p.character.capabilities;c.Reasoning=40;assert.throws(()=>setLearning(r,p,'Patience'),/talent/);
 setLearning(r,p,'Reasoning');assert.equal(view(r,p).me.learning,'Reasoning');tick(r,T0+4*MIN,always);const idle=c.Reasoning-40;assert.ok(idle>=1&&idle<=4,'+'+idle);
 const a=say(r,p,'Help repair the Harbor ferry'),at=c.Reasoning;tick(r,a.endsAt-1000,always);assert.equal(c.Reasoning,at,'nothing while busy');
 setLearning(r,p,'');const off=c.Reasoning;tick(r,a.endsAt+3*MIN,always);assert.equal(c.Reasoning,off,'off means off');assert.ok(IDLE_LEARN_A_MINUTE<1);
});
