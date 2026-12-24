import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SETTINGS,outcomeOf,relex,contentOf} from '../src/settings.mjs';
import {createRoom,addPlayer,selectProfile,startRoom,tick,commitPlan,view,localsOf} from '../src/engine.mjs';
import {tenProfiles,localArt} from '../src/characters.mjs';
// The checklist in WORLDS.md, enforced. A world that is marked playable has to meet all of it.
const playable=Object.values(SETTINGS).filter(w=>!w.soon);
test('every world has a name, a label, a one-line pitch and a price',()=>{
 for(const w of Object.values(SETTINGS)){for(const k of ['id','label','name','line'])assert.equal(typeof w[k],'string',w.id+' '+k);assert.equal(typeof w.price,'number',w.id);assert.match(w.label,/^World: [A-Z][a-z]+-\d{3}$/,w.label)}
});
test('a playable world brings its own places, people, passage, story and way of winning',()=>{
 for(const w of playable){const c=contentOf({setting:w.id}),ids=c.routes.map(r=>r.id),people=c.npcs.map(n=>n.id),at=w.id+': ';
  assert.ok(c.routes.length>=2,at+'things to get ready');
  for(const r of c.routes){for(const k of ['id','name','description','npc'])assert.equal(typeof r[k],'string',at+r.id+' '+k);assert.ok(r.required>0,at+r.id);assert.ok(['equipment','supplies'].includes(r.assist),at+r.id+' assist');assert.ok(people.includes(r.npc),at+r.id+' is run by someone who exists');if(!w.noPassage)assert.ok(c.passes[r.id]?.name&&typeof c.passes[r.id].hand==='boolean',at+r.id+' passage');assert.ok(w.hints?.[r.id],at+r.id+' typed words')}
  for(const n of c.npcs)for(const k of ['id','role','interest','name','kind','manner','wont'])assert.equal(typeof n[k],'string',at+n.id+' '+k);
  for(const v of c.visible)assert.ok(people.includes(v),at+'known at the start: '+v);
  for(const a of c.alternatives){assert.ok(ids.includes(a.source),at+a.id+' source');assert.ok(people.includes(a.npc),at+a.id+' npc');assert.ok(a.name&&a.description&&a.work>0,at+a.id)}
  for(const x of c.conditions){assert.ok(ids.includes(x.source),at+'condition source');assert.ok(x.text&&Number.isFinite(x.delta),at+'condition')}
  assert.ok(c.leads.length>=c.routes.length,at+'a starting lead for each thing to get ready');
  assert.equal(typeof c.story,'string');assert.equal(typeof w.goal,'string',at+'goal in one sentence');assert.equal(typeof w.outcome,'function',at+'how it is won');
 }
});
test('a playable world decides who made it, for its own players',()=>{
 for(const w of playable){const r=createRoom({code:'WORLD1',hostName:'A',rules:3,duration:45,world:w.id});addPlayer(r,'B');addPlayer(r,'C');
  r.players.forEach((p,i)=>selectProfile(r,p,tenProfiles(true)[i].id,'Balanced'));startRoom(r);
  const made=outcomeOf(r)(r,()=>50,{holdsSeat:()=>false,record:()=>{}});assert.ok(made instanceof Set);for(const id of made)assert.ok(r.players.some(p=>p.id===id));
 }
});
test('a playable world after the first leaves none of the first world\'s words on screen',()=>{
 const base=SETTINGS.island.vocabulary,rx=new RegExp('\\b(?:'+base.join('|')+')\\b','i'),files=['src/engine.mjs','public/app.js','src/world.mjs','src/information.mjs','src/stages.mjs','src/energy.mjs'];
 const lines=new Set();for(const f of files)for(const m of readFileSync(f,'utf8').matchAll(/'((?:[^'\\\n]|\\.){8,300})'|"((?:[^"\\\n]|\\.){8,300})"/g)){const t=m[1]??m[2];if(rx.test(t)&&/ /.test(t)&&!/[<>{}=;$]|\\b/.test(t))lines.add(t)}
 assert.ok(lines.size>40,'the shared rules were found');
 for(const w of playable.filter(x=>x.id!=='island')){assert.ok(Array.isArray(w.words)&&w.words.length,w.id+' words');assert.equal(typeof w.ai,'string',w.id+' AI setting');
  const left=[...lines].filter(t=>rx.test(relex(t,w)));assert.deepEqual(left,[],w.id+' still shows: '+left.slice(0,5).join(' | '))}
});
test('every local in a playable world has a picture, and every screen that shows people shows it',()=>{
 const fromCloud=/^https:\/\/res\.cloudinary\.com\/dj0spw2w8\/image\/upload\/[\w,]+\/BLV%20Assets\/Jive%20Life\/Locals\/[a-z]+\.png$/;
 for(const w of playable){
  const r=createRoom({code:'FACES',hostName:'A',world:w.id});for(const n of r.npcs){assert.match(localArt(n.art)??'',fromCloud,w.id+': '+n.id);n.visible=true}
  assert.equal(new Set(r.npcs.map(n=>n.art)).size,r.npcs.length);
  for(const n of view(r).npcs)assert.match(n.portrait,fromCloud);
  for(const n of r.npcs)delete n.art; // a game saved before the pictures existed
  for(const n of view(r).npcs)assert.match(n.portrait,fromCloud);
  r.phase='finished';r.locals=localsOf(r);assert.ok(!JSON.stringify(r.locals).includes('cloudinary'),'the storyteller is never sent picture addresses');
  for(const l of view(r).locals){assert.match(l.portrait,fromCloud);assert.ok(l.name)}
  r.npcs.push({id:'person-x',role:'Net mender',interest:'Nets',dynamic:true,visible:true,coin:0});assert.equal(view(r).npcs.at(-1).portrait,undefined);
 }
});
