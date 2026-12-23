process.env.JIVE_RULES??='2'; // these check round-stamped records; games that began on rounds still finish on them
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,addPlayer,selectProfile,startRoom,view,queueAction,localInterpret,resolveRound,chanceOf,propose,accept,shareInfo,discloseInfo,claimInfo} from '../src/engine.mjs';
import {ENERGY} from '../src/energy.mjs';
function game(count=4){
 const r=createRoom({code:'INFO01',hostName:'Jo',duration:30,fast:true});
 for(let i=1;i<count;i++)addPlayer(r,'Player '+i);
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);r.world.conditions=[];return r;
}
const say=(r,p,text,over={})=>queueAction(r,p,text,{...localInterpret(text,r,p),...over});
const always=()=>4,mine=(r,p)=>view(r,p).me.knowledge;
test('sharing never takes it from the one who shared, by any road',()=>{
 const r=game(),[a,b,c,d]=r.players,lead=a.knowledge[0],before=structuredClone(lead);
 shareInfo(r,a,{to:b.id,information:lead.id});accept(r,c,propose(r,a,{to:c.id,information:lead.id}).id);discloseInfo(r,a,lead.id);
 resolveRound(r,{roll:always});resolveRound(r,{roll:always});
 const still=a.knowledge.find(k=>k.id===lead.id);assert.ok(still);assert.equal(still.text,before.text);assert.equal(still.status,'current');
 assert.ok(b.knowledge.some(k=>k.id===lead.id));assert.ok(c.knowledge.some(k=>k.id===lead.id));
});
test('sharing with one player reaches only that player, says who it came from, and costs nothing',()=>{
 const r=game(),[a,b,c]=r.players,lead=a.knowledge[0];
 shareInfo(r,a,{to:b.id,information:lead.id});
 const got=mine(r,b).find(k=>k.id===lead.id);assert.equal(got.via,'shared');assert.equal(got.from,a.character.name);assert.equal(got.informed,2);assert.equal(got.total,4);
 assert.equal(view(r,a).me.ap,ENERGY);assert.equal(view(r,b).me.ap,ENERGY);
 for(const other of [view(r,c),view(r)]){const j=JSON.stringify(other);assert.ok(!j.includes(lead.text));assert.ok(!j.includes(lead.id))}
 assert.throws(()=>shareInfo(r,a,{to:b.id,information:lead.id}),/already have/);assert.throws(()=>shareInfo(r,c,{to:b.id,information:lead.id}),/do not hold/);assert.throws(()=>shareInfo(r,a,{to:a.id,information:lead.id}),/another player/);
});
test('the count shows how many know, never who',()=>{
 const r=game(),[a,b,c]=r.players,lead=a.knowledge[0];shareInfo(r,a,{to:b.id,information:lead.id});shareInfo(r,a,{to:c.id,information:lead.id});
 const seenByB=mine(r,b).find(k=>k.id===lead.id);assert.equal(seenByB.informed,3);
 const j=JSON.stringify(view(r,b));assert.ok(!j.includes(c.token));assert.equal(seenByB.from,a.character.name);assert.ok(!('holders' in seenByB));
 assert.ok(!JSON.stringify(seenByB).includes(c.character.name));
});
test('telling the whole table puts it on the public record, and everyone may act on it',()=>{
 const r=game(),[a,b]=r.players,ferry=r.routes[0],lead=a.knowledge[0]; // a holds the ferry lead
 const job={intent:'advance',target:ferry.id,scope:1,ap:21,spend:0},without=chanceOf(r,b,job,false),withLead=chanceOf(r,a,job,false);
 discloseInfo(r,a,lead.id);
 assert.equal(chanceOf(r,b,job,false),without+8);assert.equal(chanceOf(r,a,job,false),withLead); // no double help for the one who already had it
 const board=view(r);assert.equal(board.publicInfo.length,1);assert.equal(board.publicInfo[0].text,lead.text);assert.equal(board.publicInfo[0].by,a.character.name);
 assert.equal(mine(r,a)[0].informed,4);assert.equal(mine(r,a)[0].public,true);
 assert.throws(()=>discloseInfo(r,a,lead.id),/already/);assert.throws(()=>discloseInfo(r,b,'nope'),/do not hold/);
 // Public facts are not anyone's secret: hearing one does not count toward learning secrets.
 assert.equal(b.knowledge.filter(k=>k.id===lead.id).length,0);
});
test('a found opportunity told to the table can be organized by anyone',()=>{
 const r=game(),[a,b]=r.players,c=r.world.candidates[0];
 a.knowledge.push({id:'opportunity-'+c.id,title:c.name+' opportunity',text:c.description,source:'Verified local lead',route:c.id});
 assert.equal(view(r,b).me.moves.some(m=>m.text.includes(c.name)),false);
 discloseInfo(r,a,'opportunity-'+c.id);
 assert.ok(view(r,b).me.moves.some(m=>m.text.includes(c.name)));
 say(r,b,'Organize the '+c.name+' as a safety route');resolveRound(r,{roll:always});
 assert.ok(r.routes.some(x=>x.id===c.id));
 // It is now out of date, kept, and says why, for the finder and on the public record.
 const old=a.knowledge.find(k=>k.id==='opportunity-'+c.id);assert.equal(old.status,'superseded');assert.match(old.note,/now a way out everyone can see/);assert.equal(old.text,c.description);
 assert.equal(view(r).publicInfo[0].status,'superseded');
});
test('when the island changes, the old wording is kept under the new',()=>{
 const r=game(),a=r.players[0],rescue=r.routes[1];
 say(r,a,'Investigate the Coast rescue');resolveRound(r,{roll:always});
 const found=a.knowledge.find(k=>k.id.startsWith('discovery-rescue'));assert.match(found.text,/additional work could make it feasible/);assert.equal(found.round,1);
 rescue.progress=rescue.required;resolveRound(r,{roll:always});
 assert.match(found.text,/a safety option is ready/);assert.equal(found.was.length,1);assert.match(found.was[0].text,/additional work/);assert.equal(found.was[0].until,2);assert.equal(found.status,'current');
});
test('what a player says goes on the record as their words: marked unchecked, and the game never acts on it',()=>{
 const r=game(),[a,b,c]=r.players,ferry=r.routes[0],job={intent:'advance',target:ferry.id,scope:1,ap:21,spend:0},before=chanceOf(r,b,job,false);
 const secrets=b.knowledge.filter(k=>!k.claim).length;
 claimInfo(r,a,{to:b.id,text:'The ferry captain told me the ferry leaves at dawn, with room for two.'});
 const got=mine(r,b).at(-1);assert.equal(got.claim,true);assert.equal(got.from,a.character.name);assert.match(got.source,/has not checked/);
 assert.equal(chanceOf(r,b,job,false),before);assert.equal(b.knowledge.filter(k=>!k.claim).length,secrets);
 assert.ok(!JSON.stringify(view(r,c)).includes('leaves at dawn'));
 claimInfo(r,a,{text:'Everyone should know the runway is flooded.'});assert.equal(view(r).publicInfo.at(-1).claim,true);assert.equal(view(r).publicInfo.at(-1).by,a.character.name);
 claimInfo(r,a,{text:'A third thing.'});assert.throws(()=>claimInfo(r,a,{text:'A fourth thing.'}),/enough on the record/);assert.throws(()=>claimInfo(r,b,{text:'  '}),/Say what/);
 resolveRound(r,{roll:always});for(const p of r.players)p.objectives.find(o=>o.id==='Discovery').threshold=1;
 assert.equal(b.objectives.find(o=>o.id==='Discovery').done,false);
});
test('the table keeps a running record of every round, not only the last one',()=>{
 const r=game(),a=r.players[0];say(r,a,'Help repair the Harbor ferry');resolveRound(r,{roll:always});say(r,a,'Help repair the Coast rescue');resolveRound(r,{roll:always});
 const c=view(r).chronicle;assert.deepEqual(c.map(x=>x.round),[1,2]);assert.match(c[0].events.join(' '),/Harbor ferry/);assert.match(c[1].events.join(' '),/Coast rescue/);
});
test('a game saved before this change opens with its records intact',()=>{
 const r=game(),a=r.players[0];for(const k of a.knowledge){delete k.round;delete k.via;delete k.status}delete r.public;
 assert.doesNotThrow(()=>view(r,a));resolveRound(r,{roll:always});assert.equal(a.knowledge[0].status,'current');assert.ok(a.knowledge[0].round>=1);
});
