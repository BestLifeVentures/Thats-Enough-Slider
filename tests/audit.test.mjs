process.env.JIVE_RULES='1'; // these check the rules that games started under before energy
// One test for each of the eight problems the December 2026 audit found. Each fails on the code before the fix.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,addPlayer,selectProfile,startRoom,view,queueAction,localInterpret,resolveRound,chanceOf,develop} from '../src/engine.mjs';
import {applyTurn} from '../src/master.mjs';
import {worldCondition} from '../src/world.mjs';
function game(count=3,duration=30){
 const r=createRoom({code:'AUDIT1',hostName:'Jo',duration,fast:true});
 for(let i=1;i<count;i++)addPlayer(r,'Player '+i);
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);return r;
}
const works=()=>4,say=(r,p,text)=>queueAction(r,p,text,localInterpret(text,r,p));
const level=p=>{for(const k of ['capabilities','personality'])for(const t in p.character[k])p.character[k][t]=50};

test('1. the merchant and the mechanic can be met and bought from',()=>{
 const r=game(),[a,b]=r.players;r.world.stock.mechanic.equipment=2;r.world.stock.merchant.supplies=1;
 const talk=say(r,a,'Talk to the mechanic');assert.equal(talk.npc,'mechanic');assert.equal(talk.target,'ferry');assert.equal(talk.intent,'contact');
 const buy=say(r,a,'Acquire equipment from the mechanic');assert.equal(buy.npc,'mechanic');
 const shop=say(r,b,'Ask the merchant what they need');assert.equal(shop.npc,'merchant');assert.equal(shop.intent,'contact');
 const had=a.inventory.equipment??0;resolveRound(r,{roll:works});
 assert.ok(a.contacts.includes('mechanic'));assert.ok(b.contacts.includes('merchant'));
 assert.equal(a.inventory.equipment,had+1);assert.equal(r.world.stock.mechanic.equipment,1);
 assert.ok(view(r,a).npcs.some(n=>n.id==='mechanic'));assert.ok(view(r,b).npcs.some(n=>n.id==='merchant'));
 const supplies=b.inventory.supplies;say(r,b,'Buy supplies from the merchant');resolveRound(r,{roll:works});assert.equal(b.inventory.supplies,supplies+1);
});

test('2. getting equipment is only offered, and only accepted, from someone who has some',()=>{
 const r=game(),a=r.players[0];a.inventory.equipment=0;
 for(const n of r.npcs)r.world.stock[n.id].equipment=0;
 assert.ok(!view(r,a).me.opportunities.some(t=>/^Acquire/.test(t)),'nothing to get, so nothing is offered');
 assert.throws(()=>say(r,a,'Acquire equipment for the Harbor ferry'),/no equipment to spare/);assert.equal(a.actions.length,0);
 r.world.stock.mechanic.equipment=2;
 const offer=view(r,a).me.opportunities.find(t=>/^Acquire/.test(t));assert.match(offer,/from the mechanic/);
 const act=say(r,a,offer);assert.equal(act.npc,'mechanic');assert.equal(act.ap,1);
 resolveRound(r,{roll:works});assert.equal(a.inventory.equipment,1);
});

test('3. a starting lead helps its own way out and no other',()=>{
 const r=game(4),routes=['ferry','rescue','air','shelter'];r.players.forEach(level);r.world.conditions=[];
 const odds=(p,target)=>chanceOf(r,p,{intent:'advance',target,scope:1,ap:1,spend:0},false);
 r.players.forEach((p,i)=>{
   const lead=p.knowledge.splice(0,1)[0],bare=Object.fromEntries(routes.map(t=>[t,odds(p,t)]));p.knowledge.push(lead);
   for(const t of routes)assert.equal(odds(p,t)-bare[t],t===routes[i]?8:0,p.knowledge[0].text+' on '+t);
 });
});

test('4. small growth is kept, however high the trait already is',()=>{
 const r=game(),p=r.players[0];p.privateUpdates=[];p.began=null; // the slowdown within one game has its own test
 p.character.personality.Trust=70;for(let i=0;i<3;i++)develop(p,'Trust',1);assert.equal(p.character.personality.Trust,71);
 p.character.personality.Composure=90;for(let i=0;i<5;i++)develop(p,'Composure',1);assert.equal(p.character.personality.Composure,91);
 p.character.capabilities.Reasoning=50;develop(p,'Reasoning',3);assert.equal(p.character.capabilities.Reasoning,52,'a first step is what it always was');
 p.character.capabilities.Execution=20;for(let i=0;i<40;i++)develop(p,'Execution',1);
 assert.ok(p.character.capabilities.Execution>30&&p.character.capabilities.Execution<=100);
 p.character.capabilities.Creativity=100;develop(p,'Creativity',3);assert.equal(p.character.capabilities.Creativity,100);
});

test('5. looking at the same place again is not a new secret',()=>{
 const r=game(),p=r.players[0];r.world.candidates=[];
 for(let i=0;i<3;i++){say(r,p,'Investigate the Harbor ferry');resolveRound(r,{roll:works})}
 assert.equal(p.knowledge.filter(k=>k.id.startsWith('discovery-ferry')).length,1);
 assert.equal(p.knowledge.length,2,'the starting lead and one discovery');
 assert.ok(p.lastActions[0].told.some(t=>/nothing new/.test(t)));
 const goal=p.objectives.find(o=>o.id==='Discovery');assert.ok(!goal.done,'three identical looks do not finish "learn '+goal.threshold+' new secrets"');
});

test('6. without the AI, plain speech still lands on the right place',()=>{
 const r=game(),p=r.players[0],read=t=>localInterpret(t,r,p);
 assert.deepEqual([read('Repair the radio').intent,read('Repair the radio').target],['advance','rescue']);
 const ask=read('Learn what the captain needs');assert.deepEqual([ask.intent,ask.target,ask.npc,ask.category],['contact','ferry','captain','Engage']);
 assert.equal(read('Fix the plane engine').target,'air');assert.equal(read('Call the mainland for help').target,'rescue');
 assert.deepEqual([read('Learn Reasoning').intent,read('Practice Composure').intent,read('Reflect on Contribution').intent],['develop','develop','develop']);
 assert.equal(read('Repair things').target,null,'no place named means it asks, never guesses the ferry');
});

test('7. Coin that comes back always says why',()=>{
 const r=game(),[a,b]=r.players,captain=r.npcs.find(n=>n.id==='captain');a.coin=b.coin=200;
 captain.coinPreference=0;const text='Persuade the Harbor ferry crew to help and offer 50 coin';
 say(r,a,text);resolveRound(r,{roll:works});
 assert.equal(a.coin,200);assert.ok(a.lastActions[0].told.some(t=>/does not take Coin/.test(t)));assert.ok(!JSON.stringify(a.lastActions).includes('was not accepted'));
 assert.throws(()=>say(r,a,text),/does not take Coin/);
 captain.coinPreference=2;say(r,b,text);resolveRound(r,{roll:()=>94});
 assert.equal(b.coin,200);assert.ok(b.lastActions[0].told.some(t=>/only paid when the job works/.test(t)));
 say(r,b,text);resolveRound(r,{roll:works});assert.equal(b.coin,150);assert.ok(b.lastActions[0].told.some(t=>/You paid 50 Coin/.test(t)));
});

test('8. the game master cannot change the odds of a round already under way',()=>{
 const r=game(3,45),p=r.players[0],a={intent:'advance',target:'air',scope:1,ap:1,spend:0};
 const now=structuredClone(r.world.conditions[0]),shown=chanceOf(r,p,a,false);
 applyTurn(r,{notes:{},turn:{route:'air',effect:'harder',text:'Fog sits on the runway all morning.'}});
 assert.deepEqual(r.world.conditions[0],now);assert.equal(chanceOf(r,p,a,false),shown);assert.equal(view(r,p).condition,now.text);
 resolveRound(r,{roll:works});
 assert.equal(worldCondition(r).text,'Fog sits on the runway all morning.');assert.equal(worldCondition(r).delta,6);
 r.round=r.rounds;const last=structuredClone(r.world.conditions);
 applyTurn(r,{notes:{},turn:{route:'air',effect:'easier',text:'The fog lifts off the runway at last.'}});assert.deepEqual(r.world.conditions,last,'nothing is left to change in the last round');
});
