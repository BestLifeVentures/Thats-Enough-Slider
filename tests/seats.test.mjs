process.env.JIVE_RULES??='2'; // these check seat rights through whole round games; games that began on rounds still finish on them
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,addPlayer,selectProfile,startRoom,view,queueAction,localInterpret,resolveRound,propose,accept,setPlan,seatOrder} from '../src/engine.mjs';
function game(count=5){
 const r=createRoom({code:'SEATS1',hostName:'Jo',duration:30,fast:true});
 for(let i=1;i<count;i++)addPlayer(r,'Player '+i);
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);r.world.conditions=[];return r;
}
const say=(r,p,text,over={})=>queueAction(r,p,text,{...localInterpret(text,r,p),...over});
const always=()=>4;
const finish=(r,roll)=>{while(r.phase==='connect')resolveRound(r,{roll})};
const rolls=seed=>{let a=seed;return()=>{a=(a*1103515245+12345)%2147483648;return a/2147483648*100}};
test('a place that is yours by right is honored before anyone draws lots, every time',()=>{
 for(let seed=1;seed<=40;seed++){
  const r=game(),[a,b,c,d,e]=r.players,ferry=r.routes[0];ferry.progress=ferry.required;ferry.capacity=2;ferry.reserved=[{player:d.id,why:'arranged'}];
  r.players.forEach(p=>p.plan='ferry');finish(r,rolls(seed));
  assert.equal(r.results.find(x=>x.playerId===d.id).escaped,true,'seed '+seed);assert.equal(r.results.filter(x=>x.escaped).length,2);
 }
});
test('with no rights at all, the draw is even',()=>{
 const wins=[0,0,0];
 for(let seed=1;seed<=600;seed++){const r=game(3),ferry=r.routes[0];ferry.capacity=1;r.players.forEach(p=>p.plan='ferry');const first=seatOrder(r,ferry,rolls(seed*7919))[0];wins[r.players.indexOf(first)]++}
 for(const w of wins)assert.ok(w>150&&w<250,wins.join(' '));
});
test('more rights than places: the earlier right comes first, and a right not used frees the place',()=>{
 const r=game(),[a,b,c,d]=r.players,ferry=r.routes[0];ferry.capacity=2;ferry.reserved=[{player:c.id,why:'arranged'},{player:a.id,why:'arranged'},{player:b.id,why:'given'}];
 r.players.forEach(p=>p.plan='ferry');assert.deepEqual(seatOrder(r,ferry,always).slice(0,2).map(p=>p.id),[c.id,a.id]);
 c.plan='rescue';assert.deepEqual(seatOrder(r,ferry,always).slice(0,2).map(p=>p.id),[a.id,b.id]); // c chose elsewhere
});
test('finding or opening a way out, or working on it, gives no right to a place on it',()=>{
 const r=game(),a=r.players[0],c=r.world.candidates[0];
 a.knowledge.push({id:'opportunity-'+c.id,title:c.name,text:c.description,source:'Verified local lead',route:c.id});
 say(r,a,'Organize the '+c.name+' as a safety route');resolveRound(r,{roll:always});
 assert.ok(r.routes.some(x=>x.id===c.id));say(r,a,'Help repair the '+c.name);resolveRound(r,{roll:always});
 assert.deepEqual(view(r,a).me.seats,[]);assert.equal(view(r).routes.find(x=>x.id===c.id).spokenFor,undefined);
});
test('the table sees how many places are spoken for, never whose',()=>{
 const r=game(),[a,b]=r.players,ferry=r.routes[0];ferry.reserved=[{player:a.id,why:'arranged'},{player:b.id,why:'given'}];
 for(const v of [view(r),view(r,r.players[2])]){const shown=v.routes.find(x=>x.id==='ferry');assert.equal(shown.spokenFor,2);assert.ok(!JSON.stringify(shown).includes(a.id));assert.ok(!JSON.stringify(shown).includes(b.id))}
 assert.deepEqual(view(r,r.players[2]).me.seats,[]);assert.equal(view(r,a).me.seats.length,1);
});
test('a place a local makes for you is yours',()=>{
 const r=game(),a=r.players[0],ferry=r.routes[0],cap=ferry.capacity;
 r.npcs.push({id:'person-seat',role:'Deckhand',interest:'Wants a hand',wants:{kind:'coin',amount:20},gives:{kind:'place',amount:1},route:'ferry',dynamic:true,visible:true,coinPreference:1,coin:0,done:false});
 queueAction(r,a,'Deal with the deckhand',{category:'Engage',intent:'trade',npc:'person-seat'});resolveRound(r,{roll:always});
 assert.equal(ferry.capacity,cap+1);assert.equal(view(r,a).me.seats[0].why,'arranged');
});
test('a place can be passed on in an accepted deal, and only by the one who holds it',()=>{
 const r=game(),[a,b,c]=r.players,ferry=r.routes[0];ferry.reserved=[{player:a.id,why:'arranged'}];
 assert.throws(()=>propose(r,c,{to:b.id,seat:'ferry'}),/yours by right/);
 assert.throws(()=>propose(r,a,{to:b.id,seat:'ferry',kind:'commitment',effort:1,undertaking:'ferry'}),/plain deal/);
 const first=propose(r,a,{to:b.id,seat:'ferry',requestCoin:30}),second=propose(r,a,{to:c.id,seat:'ferry',requestCoin:50});
 accept(r,c,second.id);assert.equal(c.coin,c.startingCoin-50);assert.equal(view(r,c).me.seats[0].why,'given');assert.deepEqual(view(r,a).me.seats,[]);
 assert.throws(()=>accept(r,b,first.id),/no longer theirs/); // it cannot be sold twice
 ferry.progress=ferry.required;ferry.capacity=1;r.players.forEach(p=>p.plan='ferry');finish(r,rolls(3));
 assert.equal(r.results.find(x=>x.playerId===c.id).escaped,true);assert.equal(r.results.filter(x=>x.escaped).length,1);
});
