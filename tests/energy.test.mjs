process.env.JIVE_RULES??='2'; // these check energy on the round rules; games that began on rounds still finish on them
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,addPlayer,selectProfile,startRoom,view,queueAction,previewAction,commitAction,cancelAction,localInterpret,resolveRound,chanceOf,propose,accept} from '../src/engine.mjs';
import {accountFor,attach,chooseVariation,prepareLives,finishLives} from '../src/vault.mjs';
import {ENERGY,UNIT,COST,SAVING_CAP,characterSaving,energyCost,styleOf,styleRatings,styleBand,styleSummary,STYLES} from '../src/energy.mjs';
function game(count=3,opts={}){
 const r=createRoom({code:'ENERGY',hostName:'Jo',duration:30,fast:true,...opts});
 for(let i=1;i<count;i++)addPlayer(r,'Player '+i);
 r.players.forEach((p,i)=>selectProfile(r,p,i<6?'core-'+i:'guest-'+(i-6),'Balanced'));startRoom(r);return r;
}
const say=(r,p,text,over={})=>queueAction(r,p,text,{...localInterpret(text,r,p),...over});
const calm=r=>{r.world.conditions=[];return r};
const always=()=>4;
test('everyone starts each round with 100 energy, at every table size',()=>{
 for(const n of [3,5,9,12]){const r=game(n);assert.equal(r.rules,2);for(const p of r.players){assert.equal(p.ap,ENERGY);assert.equal(view(r,p).me.energy,ENERGY)}}
});
test('the same action costs the same character the same at a table of 3 and a table of 12',()=>{
 const small=calm(game(3)),big=calm(game(12));
 for(const text of ['Help repair the Harbor ferry','Investigate the Coast rescue','Persuade the Harbor ferry crew to help','Learn Reasoning'])
  assert.equal(say(small,small.players[0],text).ap,say(big,big.players[0],text).ap,text);
});
test('the AI names the kind of action and nothing else: a cost, a chance or a result it sends is ignored',()=>{
 const r=calm(game()),p=r.players[0];
 const honest=say(r,p,'Investigate the Coast rescue');cancelAction(r,p,honest.id);
 const pushed=say(r,p,'Investigate the Coast rescue',{ap:1,cost:1,energy:0,chance:99,odds:'sure',result:'exceptional',amount:9});
 assert.equal(pushed.ap,honest.ap);assert.equal(pushed.odds,honest.odds);assert.equal(pushed.result,undefined);assert.equal(pushed.amount,undefined);
 // A work style that is not one of the eight, or cannot describe this kind of action, falls back to the usual one.
 assert.equal(styleOf('discover',null,'Free'),'Analyzing');assert.equal(styleOf('discover',null,'Constructing'),'Analyzing');assert.equal(styleOf('discover',null,'Promoting'),'Promoting');
 assert.equal(styleOf('develop',null,'Constructing'),null);
});
test('one lever each: a work style changes the cost and never the odds; a capability changes the odds and never the cost',()=>{
 const r=calm(game()),p=r.players[0],text='Help repair the Harbor ferry';
 const a=say(r,p,text);cancelAction(r,p,a.id);const odds=chanceOf(r,p,a,false);
 p.character.workStyles={...styleRatings(p.character),Constructing:100};
 const cheap=say(r,p,text);cancelAction(r,p,cheap.id);
 assert.ok(cheap.ap<a.ap);assert.equal(chanceOf(r,p,cheap,false),odds);
 p.character.workStyles.Constructing=0;const dear=say(r,p,text);cancelAction(r,p,dear.id);assert.ok(dear.ap>a.ap);
 p.character.workStyles.Constructing=50;const before=say(r,p,text);cancelAction(r,p,before.id);const plainOdds=chanceOf(r,p,before,false);
 p.character.capabilities.Execution=95;p.character.capabilities.Resourcefulness=95;
 const skilled=say(r,p,text,{scope:2});
 assert.equal(skilled.ap,2*before.ap);assert.ok(chanceOf(r,p,skilled,false)>plainOdds);
});
test('splitting a big job into small ones, or asking for an enormous one, gains nothing',()=>{
 const r=calm(game()),p=r.players[0],text='Help repair the Harbor ferry';p.character.workStyles=Object.fromEntries(STYLES.map(k=>[k,50]));
 const one=say(r,p,text);cancelAction(r,p,one.id);const two=say(r,p,text,{scope:2});cancelAction(r,p,two.id);const huge=say(r,p,text,{scope:50});
 assert.equal(one.ap,UNIT);assert.equal(two.ap,2*UNIT);assert.equal(huge.ap,3*UNIT);assert.equal(huge.scope,3);
 for(const c of [energyCost({intent:'advance',scope:-4}),energyCost({intent:'advance',scope:NaN}),energyCost({intent:'nonsense',scope:9})])assert.ok(c.cost>=5&&c.cost<=ENERGY);
});
test('an action that does not fit in the energy left is refused, and says the numbers',()=>{
 const r=calm(game()),p=r.players[0];p.character.workStyles=Object.fromEntries(STYLES.map(k=>[k,50]));
 say(r,p,'Help repair the Harbor ferry',{scope:3});say(r,p,'Help repair the Harbor ferry');
 assert.equal(view(r,p).me.ap,ENERGY-4*UNIT);
 assert.throws(()=>say(r,p,'Help repair the Harbor ferry'),/takes 21 energy and you have 16 left/);
});
test('the cost is shown first, taken only when added, and locked from then on',()=>{
 const r=calm(game()),p=r.players[0],text='Help repair the Harbor ferry';
 const shown=previewAction(r,p,text,localInterpret(text,r,p));
 assert.equal(p.actions.length,0);assert.equal(view(r,p).me.ap,ENERGY);assert.equal(view(r,p).me.pending.ap,shown.ap);assert.ok(shown.odds);
 // Nobody else sees what one player is weighing.
 assert.ok(!JSON.stringify(view(r,r.players[1])).includes(shown.id));assert.ok(!JSON.stringify(view(r)).includes(shown.id));
 p.character.workStyles={...styleRatings(p.character),Constructing:0}; // whatever changes after the preview
 const added=commitAction(r,p,shown.id);
 assert.equal(added.ap,shown.ap);assert.equal(view(r,p).me.ap,ENERGY-shown.ap);assert.equal(view(r,p).me.pending,null);
 assert.throws(()=>commitAction(r,p,shown.id),/out of date/); // adding it twice does nothing
 const stale=previewAction(r,p,text,localInterpret(text,r,p));resolveRound(r,{roll:always});
 assert.throws(()=>commitAction(r,p,stale.id),/out of date/); // a new round needs a new look
 const next=previewAction(r,p,text,localInterpret(text,r,p));cancelAction(r,p,next.id);assert.equal(view(r,p).me.pending,null);
});
test('talking and deals between players cost no energy',()=>{
 const r=game(),[a,b]=r.players;accept(r,b,propose(r,a,{to:b.id,coin:20}).id);accept(r,a,propose(r,b,{to:a.id,resource:'supplies',quantity:1}).id);
 assert.equal(view(r,a).me.ap,ENERGY);assert.equal(view(r,b).me.ap,ENERGY);
});
test('a promise of work is counted in jobs, and is kept by doing that much work',()=>{
 const r=calm(game()),[a,b]=r.players;accept(r,b,propose(r,a,{to:b.id,kind:'commitment',effort:2,undertaking:'ferry'}).id);
 say(r,b,'Help repair the Harbor ferry',{scope:2});resolveRound(r,{roll:always});
 assert.equal(r.proposals[0].fulfillment,'fulfilled');
 assert.throws(()=>{const d=propose(r,a,{to:b.id,kind:'commitment',effort:3,undertaking:'ferry'});accept(r,b,d.id);const e=propose(r,r.players[2],{to:b.id,kind:'commitment',effort:2,undertaking:'rescue'});accept(r,b,e.id)},/already committed/);
});
test('doing a kind of work well makes it a little cheaper over time, more slowly the better you are',()=>{
 const r=calm(game()),p=r.players[0];p.character.workStyles=Object.fromEntries(STYLES.map(k=>[k,50]));
 for(let i=0;i<4;i++)say(r,p,'Help repair the Harbor ferry');resolveRound(r,{roll:always});
 const low=p.character.workStyles.Constructing-50;assert.ok(low>=1&&low<=3);
 const q=r.players[1];q.character.workStyles=Object.fromEntries(STYLES.map(k=>[k,95]));
 for(let i=0;i<4;i++)say(r,q,'Help repair the Harbor ferry');resolveRound(r,{roll:always});
 assert.ok(q.character.workStyles.Constructing-95<low);assert.ok(Object.values(q.character.workStyles).every(v=>v<=100));
});
test('energy for work that could not be used comes back next round, never more than a full round of it',()=>{
 const r=calm(game()),p=r.players[0],ferry=r.routes[0];say(r,p,'Protect the Harbor ferry');const spent=p.actions[0].ap;
 ferry.progress=ferry.required;resolveRound(r,{roll:always});assert.equal(p.ap,ENERGY+spent);
});
test('a game that began before energy finishes on its old points',()=>{
 const old=game(3,{rules:1});assert.equal(old.players[0].ap,4);assert.equal(say(old,old.players[0],'Help repair the Harbor ferry').ap,1);
 const saved=game(3,{rules:1});delete saved.rules; // rooms stored before this change carry no rules field
 assert.equal(view(saved,saved.players[0]).rules,1);assert.equal(say(saved,saved.players[0],'Investigate the Coast rescue').ap,1);
 resolveRound(saved,{roll:always});assert.equal(saved.players[0].ap,4);
});
test('the character card lists all eight work styles with a rating, a plain label and a summary',()=>{
 const r=game(4),p=r.players[3],me=view(r,p).me; // Joe: Constructing and Delivering
 assert.deepEqual(me.workStyles.map(w=>w.style).sort(),[...STYLES].sort());assert.equal(me.workStyles.find(w=>w.style==='Constructing').band,'Efficient');assert.equal(me.workStyles.find(w=>w.style==='Promoting').band,'Average');
 assert.match(me.styleSummary,/building/);assert.equal(styleBand(85),'Very efficient');assert.equal(styleBand(10),'Low efficiency');
 assert.match(styleSummary({workStyles:{Setting:20,Constructing:90,Altering:70,Promoting:30,Delivering:65,Sustaining:85,Analyzing:50,Coordinating:50}}),/building and maintaining.*take you longer/i);
});
test('every quick move shows the exact energy it will cost',()=>{
 for(let n=0;n<8;n++){const r=createRoom({code:'QUICK'+n,hostName:'A'});addPlayer(r,'B');addPlayer(r,'C');r.players.forEach((p,i)=>selectProfile(r,p,'core-'+((i+n)%6),'Balanced'));startRoom(r);
  for(const p of r.players)for(const m of view(r,p).me.moves){const a=queueAction(r,p,m.text,localInterpret(m.text,r,p));assert.equal(a.ap,m.cost,m.text);cancelAction(r,p,a.id)}}
});
test('work style ratings belong to one life: growth shows in the summary and is there in the next game',()=>{
 const vaults={},r=createRoom({code:'LIFE01',hostName:'A',fast:true,duration:30});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>{attach(p,accountFor(vaults,null));selectProfile(r,p,'core-'+i,'Balanced')});prepareLives(r,vaults);startRoom(r);calm(r);
 const p=r.players[0],start=styleRatings(p.character).Constructing;
 while(r.phase==='connect'){for(let i=0;i<4;i++)say(r,p,'Help repair the '+r.routes[i%4].name);r.players.forEach(x=>x.plan='ferry');resolveRound(r,{roll:always})}
 const grown=p.character.workStyles.Constructing;assert.ok(grown>start);
 assert.ok(view(r,p).me.grew.some(g=>g.trait==='Constructing work'&&g.from===start&&g.to===grown));
 finishLives(r,vaults);const account=vaults[p.accountId],life=account.variations[0];
 const next=createRoom({code:'LIFE02',hostName:'A',fast:true}),q=next.players[0];attach(q,account);selectProfile(next,q,'core-0','Balanced');chooseVariation(account,q,{variationId:life.id});
 assert.equal(q.character.workStyles.Constructing,grown);
 // A second, new life of the same character starts from the template again.
 const other=createRoom({code:'LIFE03',hostName:'Z',fast:true}),z=other.players[0];selectProfile(other,z,'core-0','Balanced');assert.equal(styleRatings(z.character).Constructing,start);
});
test('a defining skill and a work style add up, with a ceiling: no stack of savings runs away',()=>{
 const flat=Object.fromEntries(STYLES.map(k=>[k,50])),cost=c=>energyCost({intent:'advance',style:'Constructing',character:c}).cost;
 assert.equal(cost({workStyles:flat}),UNIT);
 const general={workStyles:flat,energy:{all:.9}}; // cheaper at everything, whatever the work
 for(const s of STYLES)assert.ok(energyCost({intent:'improvise',style:s,character:general}).cost<UNIT,s);
 assert.equal(energyCost({intent:'develop',character:general}).cost,Math.round(COST.develop*.9));
 const both={workStyles:{...flat,Constructing:100},energy:{all:.9}},wild={workStyles:{...flat,Constructing:100},energy:{all:.01,Constructing:500}};
 assert.ok(cost(both)<cost(general)&&cost(both)<cost({workStyles:{...flat,Constructing:100}}));
 assert.equal(characterSaving(both,'Constructing').saving,SAVING_CAP);assert.equal(cost(wild),cost(both));assert.equal(cost(both),Math.round(UNIT*(1-SAVING_CAP)));
 // With every saving there is, and helpful conditions, a round still holds at most six jobs of work, not eight.
 assert.ok(Math.floor(ENERGY/energyCost({intent:'advance',style:'Constructing',character:wild,condition:-1}).cost)<=6);
 assert.equal(characterSaving({workStyles:{...flat,Promoting:0},energy:{all:5}},'Promoting').saving,-SAVING_CAP);
});
