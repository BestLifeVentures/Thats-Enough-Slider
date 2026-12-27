process.env.JIVE_RULES??='2'; // these check the round-by-round hosted flow; games that began on rounds still finish on them
import test from 'node:test';
import assert from 'node:assert/strict';
import {GameCoordinator} from '../src/worker.mjs';

// This exercises the actual Durable Object handler with a faithful cloned
// in-memory adapter. It does not claim to emulate Cloudflare runtime behavior.
class Storage{
 constructor(){this.data=new Map();this.alarmAt=null;}
 async get(key){return Array.isArray(key)?new Map(key.filter(k=>this.data.has(k)).map(k=>[k,structuredClone(this.data.get(k))])):structuredClone(this.data.get(key))}
 async put(key,val){for(const [k,v] of typeof key==='string'?[[key,val]]:Object.entries(key))this.data.set(k,structuredClone(v))}
 async delete(key){for(const k of Array.isArray(key)?key:[key])this.data.delete(k)}
 async transaction(fn){return fn(this)}
 async setAlarm(at){this.alarmAt=at}
 async deleteAlarm(){this.alarmAt=null}
}
const env={PLAYTEST_ACCESS_CODE:'private-family-test',MAX_PLAYTEST_ROOMS:'4',AI_MAX_CALLS:'0'};
const coordinator=(storage=new Storage(),vars=env)=>({storage,app:new GameCoordinator({storage,waitUntil(){}},vars)});
async function req(app,path,body,token,ip='test-ip'){
 const r=await app.fetch(new Request('https://pilot.example'+path,{method:body===undefined?'GET':'POST',headers:{'cf-connecting-ip':ip,...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'content-type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)}));
 return {status:r.status,data:await r.json()}
}
async function game(app){
 const a=(await req(app,'/api/rooms',{hostName:'A',accessCode:env.PLAYTEST_ACCESS_CODE,duration:30,fast:true})).data,path='/api/rooms/'+a.code;
 const b=(await req(app,path+'/join',{name:'B'})).data,c=(await req(app,path+'/join',{name:'C'})).data;
 for(const [i,p] of [a,b,c].entries())assert.equal((await req(app,path+'/select',{fixtureId:'core-'+i,ambition:'Balanced',expectedRound:0},p.token)).status,200);
 const start=await req(app,path+'/start',{expectedRound:0},a.token);assert.equal(start.status,200);
 return {a,b,c,path,start:start.data};
}
test('hosted pilot requires a configured access code, never includes vault or player credentials on board',async()=>{
 const none=coordinator(undefined,{});
 assert.equal((await req(none.app,'/api/health')).data.ok,false);
 assert.equal((await req(none.app,'/api/rooms',{accessCode:'guess'})).status,503);
 const {app}=coordinator();
 assert.equal((await req(app,'/api/rooms',{accessCode:'guess'})).status,403);
 const {a,b,path}=await game(app);
 const board=(await req(app,path+'/board')).data;
 assert.equal(board.me,undefined);assert.equal(board.vault,undefined);
 assert.ok(!JSON.stringify(board).includes(a.token));assert.ok(!JSON.stringify(board).includes(a.vaultToken));
 assert.equal((await req(app,path+'/state')).status,401);
 assert.equal((await req(app,path+'/resolve',{expectedRound:1},b.token)).status,403);
});
test('hosted concurrent proposal acceptance cannot double-spend, round retries cannot skip a round',async()=>{
 const {app}=coordinator();const {a,b,c,path}=await game(app);
 const d1=await req(app,path+'/propose',{to:b.state.me.id,coin:150,expectedRound:1},a.token);
 const x=d1.data.me.proposals.find(d=>d.status==='pending');
 const d2=await req(app,path+'/propose',{to:c.state.me.id,coin:150,expectedRound:1},a.token);
 const y=d2.data.me.proposals.find(d=>d.to===c.state.me.id);
 const results=await Promise.all([req(app,path+'/accept',{id:x.id,expectedRound:1},b.token),req(app,path+'/accept',{id:y.id,expectedRound:1},c.token)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,400]);
 const resolve=await Promise.all([req(app,path+'/resolve',{expectedRound:1},a.token),req(app,path+'/resolve',{expectedRound:1},a.token)]);
 assert.deepEqual(resolve.map(r=>r.status).sort(),[200,409]);
 assert.equal((await req(app,path+'/state',undefined,a.token)).data.round,2);
});
test('restart recovers current room, alarm advances a disconnected table and final life settlement persists once',async()=>{
 const {app,storage}=coordinator();const {a,b,c,path,start}=await game(app);
 for(const p of [a,b,c])assert.equal((await req(app,path+'/act',{text:'Help advance the Harbor ferry',expectedRound:1},p.token)).status,200);
 const restarted=coordinator(storage).app;
 assert.equal((await req(restarted,path+'/state',undefined,a.token)).data.me.actions.length,1);
 assert.ok(storage.alarmAt>0);
 const roomKey='room:'+a.code;
 const room=await storage.get(roomKey);room.deadline=Date.now()-1;
 const index=await storage.get('room-index');index[a.code].deadline=room.deadline;
 await storage.put({[roomKey]:room,'room-index':index});
 await restarted.alarm();
 assert.equal((await req(restarted,path+'/state',undefined,a.token)).data.round,2);
 for(let i=2;i<=start.rounds;i++)assert.equal((await req(restarted,path+'/resolve',{expectedRound:i},a.token)).status,200);
 const done=(await req(restarted,path+'/state',undefined,a.token)).data;
 assert.equal(done.phase,'finished');assert.equal(done.vault.length,1);assert.equal(done.vault[0].active,false);
 const late=await req(restarted,path+'/resolve',{expectedRound:start.rounds},a.token);assert.equal(late.status,409);
 const next=(await req(restarted,'/api/rooms',{hostName:'A',accessCode:env.PLAYTEST_ACCESS_CODE,vaultToken:a.vaultToken})).data;
 assert.equal(next.state.vault[0].id,done.vault[0].id);
 assert.equal(next.state.vault[0].xp,done.vault[0].xp);
});
test('hosted access code never appears in public state and malformed input is rejected',async()=>{
 const {app}=coordinator();const {a,path}=await game(app);
 let r=await app.fetch(new Request('https://pilot.example'+path+'/propose',{method:'POST',headers:{Authorization:'Bearer '+a.token},body:'{'}));
 assert.equal(r.status,400);
 const state=(await req(app,path+'/state',undefined,a.token)).data;
 assert.ok(!JSON.stringify(state).includes(env.PLAYTEST_ACCESS_CODE));
 assert.equal((await req(app,path+'/act',{text:'x'.repeat(1001)},a.token)).status,400);
});

const tinyPng='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jOrgAAAAASUVORK5CYII=';
test('image generation is asynchronous, bounded, public-only and stale responses are discarded',async()=>{
 const storage=new Storage(),jobs=[],calls=[],realFetch=globalThis.fetch;
 const vars={...env,IMAGE_ENABLED:'1',OPENAI_API_KEY:'fake-test-key',AI_IMAGE_MODEL:'mock',IMAGE_MAX_CALLS:'2'};
 const app=new GameCoordinator({storage,waitUntil(p){jobs.push(p)}},vars);
 globalThis.fetch=(url,init)=>new Promise(resolve=>calls.push({url,body:JSON.parse(init.body),resolve}));
 const ok=call=>call.resolve(new Response(JSON.stringify({data:[{b64_json:tinyPng}]}),{status:200}));
 try{
   const {a,b,c,path,start}=await game(app);
   assert.equal(start.sceneImage.status,'pending');assert.equal(calls.length,1);
   assert.equal(calls[0].url,'https://api.openai.com/v1/images/generations');
   assert.match(calls[0].body.prompt,/public harbor/);assert.doesNotMatch(calls[0].body.prompt,/fake-test-key|Freedom|generational wealth|Private|Player B/);
   assert.equal((await req(app,path+'/board')).data.sceneImage.status,'pending');
   assert.equal((await app.fetch(new Request('https://pilot.example'+path+'/scene?round=1'))).status,404);
   // A slow image must not prevent playing or moving to the next scene.
   assert.equal((await req(app,path+'/act',{text:'Help advance the Harbor ferry',expectedRound:1},a.token)).status,200);
   const second=await req(app,path+'/resolve',{expectedRound:1},a.token);assert.equal(second.status,200);assert.equal(second.data.round,2);assert.equal(calls.length,2);
   assert.match(calls[1].body.prompt,/"round":2/);
   ok(calls[0]);await jobs[0];assert.equal((await req(app,path+'/board')).data.sceneImage.status,'pending');
   ok(calls[1]);await Promise.all(jobs);
   const board=(await req(app,path+'/board')).data;
   assert.equal(board.sceneImage.status,'ready');assert.equal(board.sceneImage.round,2);assert.ok(!JSON.stringify(board).includes(tinyPng));
   const png=await app.fetch(new Request('https://pilot.example'+board.sceneImage.url));
   assert.equal(png.status,200);assert.equal(png.headers.get('content-type'),'image/png');
   assert.equal(Buffer.from(await png.arrayBuffer()).toString('base64'),tinyPng);
   assert.equal((await req(app,path+'/resolve',{expectedRound:2},a.token)).status,200);
   assert.equal(calls.length,2);assert.equal((await req(app,path+'/board')).data.sceneImage,null);
   assert.equal((await app.fetch(new Request('https://pilot.example'+board.sceneImage.url))).status,404);
   assert.equal((await storage.get('room:'+a.code)).imageCalls,2);assert.equal(await storage.get('scene:'+a.code+':0'),undefined);
 }finally{globalThis.fetch=realFetch}
});
test('failed image provider never prevents multiplayer turn resolution',async()=>{
 const storage=new Storage(),jobs=[],realFetch=globalThis.fetch;
 globalThis.fetch=async()=>new Response('{}',{status:503});
 const app=new GameCoordinator({storage,waitUntil(p){jobs.push(p)}},{...env,IMAGE_ENABLED:'1',OPENAI_API_KEY:'fake-test-key',AI_IMAGE_MODEL:'mock',IMAGE_MAX_CALLS:'1'});
 try{
   const {a,path,start}=await game(app);assert.equal(start.sceneImage.status,'pending');
   await Promise.all(jobs);assert.equal((await req(app,path+'/board')).data.sceneImage.status,'unavailable');
   assert.equal((await req(app,path+'/resolve',{expectedRound:1},a.token)).status,200);
   assert.equal((await req(app,path+'/board')).data.round,2);
 }finally{globalThis.fetch=realFetch}
});

test('one person can play a whole game with practice players, and each story is voiced once',async()=>{
 let made=0;const AI={run:async()=>{made++;await new Promise(r=>setTimeout(r,5));return new Response(new Uint8Array(4000))}};
 const {app}=coordinator(undefined,{...env,AI});
 const a=(await req(app,'/api/rooms',{hostName:'Solo',accessCode:env.PLAYTEST_ACCESS_CODE,duration:45,voice:'zeus'})).data,path='/api/rooms/'+a.code;
 assert.equal((await req(app,path+'/select',{fixtureId:'core-0',ambition:'Balanced'},a.token)).status,200);
 const guest=(await req(app,path+'/join',{name:'G'})).data;assert.equal((await req(app,path+'/bot',{},guest.token)).status,403);
 await req(app,path+'/select',{fixtureId:'core-1',ambition:'Balanced'},guest.token);
 for(let i=0;i<4;i++)assert.equal((await req(app,path+'/bot',{},a.token)).status,200);
 let s=(await req(app,path+'/start',{},a.token)).data;assert.equal(s.players.length,6);assert.equal(s.players.filter(p=>p.ready).length,4);
 const bot=s.players.find(p=>/practice/.test(p.name));
 s=(await req(app,path+'/propose',{to:bot.id,kind:'commitment',coin:5,effort:1,undertaking:'ferry'},a.token)).data;assert.equal(s.me.proposals.at(-1).status,'accepted');
 let stories=0,parts=4;const hear=u=>app.fetch(new Request('https://pilot.example'+u,{headers:{'cf-connecting-ip':'x'}}));
 while(true){
  const board=(await req(app,path+'/board')).data;stories++;
  parts+=board.voice.urls.length;const all=await Promise.all([...board.voice.urls,...board.voice.urls].map(u=>hear(u)));assert.ok(all.every(r=>r.status===200));
  if(stories===1){assert.equal(board.intro.length,4);assert.ok((await Promise.all(board.intro.map(hear))).every(r=>r.status===200))}else assert.equal(board.intro,null);
  assert.equal(made,parts);
  assert.ok((await Promise.all(all.map(r=>r.arrayBuffer()))).every(b=>b.byteLength===4000));
  const part=await app.fetch(new Request('https://pilot.example'+board.voice.url,{headers:{range:'bytes=0-1'}}));assert.equal(part.status,206);assert.equal(part.headers.get('content-range'),'bytes 0-1/4000');assert.equal((await part.arrayBuffer()).byteLength,2);
  assert.equal((await hear(path+'/voice?id=guess')).status,404);assert.equal((await hear(board.voice.urls[0].replace('part=0','part=9'))).status,404);
  if(board.phase==='finished')break;
  for(const t of [a,guest])await req(app,path+'/ready',{ready:true},t.token);
  assert.equal((await req(app,path+'/resolve',{expectedRound:board.round},a.token)).status,200);
 }
 assert.equal(stories,7);
 const none=coordinator();const g=await game(none.app);assert.equal((await req(none.app,g.path+'/board')).data.voice,null);
});

test('the host can bring in Santa and the Elf after the room is open; nobody else can',async()=>{
 const {app}=coordinator();const a=(await req(app,'/api/rooms',{hostName:'A',accessCode:env.PLAYTEST_ACCESS_CODE})).data,path='/api/rooms/'+a.code,b=(await req(app,path+'/join',{name:'B'})).data;
 assert.equal((await req(app,path+'/christmas',{on:true},b.token)).status,403);
 const on=await req(app,path+'/christmas',{on:true},a.token);assert.equal(on.status,200);assert.ok(on.data.roster.some(x=>x.name==='Santa'));
 assert.equal((await req(app,path+'/select',{fixtureId:'christmas-0',ambition:'Balanced'},b.token)).status,200);
 assert.equal((await req(app,path+'/christmas',{on:false},a.token)).status,409);
});
test('a newer front restarts an idle room server, never one with a game running',async()=>{
 const make=async play=>{const storage=new Storage();let stops=0;const app=new GameCoordinator({storage,waitUntil(){},abort(){stops++}},{...env,VERSION:{id:'old'}});if(play)await game(app);else await req(app,'/api/rooms',{hostName:'A',accessCode:env.PLAYTEST_ACCESS_CODE});
  const ping=()=>app.fetch(new Request('https://x.test/api/health',{headers:{'x-game-version':'new'}}));await ping();assert.equal(stops,0);app.born=0;await ping();await app.tail;return stops};
 assert.equal(await make(false),1);assert.equal(await make(true),0);
});

test('the host can remove a stale player in the lobby only; the seat stops working',async()=>{
 const {app}=coordinator();const a=(await req(app,'/api/rooms',{hostName:'A',accessCode:env.PLAYTEST_ACCESS_CODE})).data,path='/api/rooms/'+a.code;
 const old=(await req(app,path+'/join',{name:'Kara'})).data,now=(await req(app,path+'/join',{name:'Kara'})).data;
 assert.equal((await req(app,path+'/select',{fixtureId:'core-3',ambition:'Balanced'},old.token)).status,200);
 assert.equal((await req(app,path+'/remove',{id:a.state.me.id},now.token)).status,403);
 assert.equal((await req(app,path+'/remove',{id:a.state.me.id},a.token)).status,400);
 const r=await req(app,path+'/remove',{id:old.state.me.id},a.token);assert.equal(r.status,200);assert.equal(r.data.players.length,2);
 const gone=await req(app,path+'/state',undefined,old.token);assert.equal(gone.status,401);assert.match(gone.data.error,/player session is invalid/i);
 assert.equal((await req(app,path+'/select',{fixtureId:'core-3',ambition:'Ambitious'},now.token)).status,200);
 const g=await game(app);assert.equal((await req(app,g.path+'/remove',{id:g.b.state.me.id},g.a.token)).status,400);
});

test('characters follow the BLV ID, show what grew, and never cross between people',async()=>{
 const {issue}=await import('../src/identity.mjs'),vars={...env,AI_API_KEY:'k'},{app,storage}=coordinator(new Storage(),vars);
 const ask=async(vaultToken,id)=>{const r=await app.fetch(new Request('https://pilot.example/api/my-characters',{method:'POST',headers:{'content-type':'application/json','cf-connecting-ip':'t',...(id?{'x-blv-id':id}:{})},body:JSON.stringify({vaultToken})}));return {status:r.status,data:await r.json()}};
 const g=await game(app),miles=issue('p-miles','Miles',vars),jane=issue('p-jane','Jane',vars);
 for(let n=1;n<=g.start.rounds;n++){for(let i=0;i<3;i++)await req(app,g.path+'/act',{text:'Practice Composure',expectedRound:n},g.a.token);const x=await req(app,g.path+'/resolve',{expectedRound:n},g.a.token);assert.equal(x.status,200);if(x.data.phase==='finished'){assert.ok(x.data.me.grew.some(t=>t.trait==='Composure'&&t.to>t.from))}}
 const anon=await ask(g.a.vaultToken);assert.equal(anon.data.characters.length,1);assert.equal(anon.data.linked,false);assert.ok(anon.data.characters[0].grew.some(t=>t.trait==='Composure'&&t.to>t.from));
 const mine=await ask(g.a.vaultToken,miles);assert.equal(mine.data.characters.length,1);assert.equal(mine.data.vaultToken,g.a.vaultToken);
 const other=await ask('',miles);assert.deepEqual(other.data.characters,mine.data.characters); // a new phone, same person
 const wrong=await ask(g.a.vaultToken,jane);assert.equal(wrong.data.characters.length,0);assert.notEqual(wrong.data.vaultToken,g.a.vaultToken); // same phone, another person
 assert.equal((await ask(g.a.vaultToken)).data.characters.length,0); // signed out: an owned set is not shown
 const merged=await ask(g.b.vaultToken,miles);assert.equal(merged.data.characters.length,2);assert.equal(merged.data.vaultToken,mine.data.vaultToken);
 assert.equal((await ask(g.b.vaultToken,miles)).data.characters.length,2); // asking again never doubles them
 assert.equal((await ask(g.a.vaultToken,'forged.note')).data.linked,false);assert.ok(storage);
});

test('a game started on a screen seats nobody, only that screen runs it, and the screen only sees the shared view',async()=>{
 const {app}=coordinator(),made=await req(app,'/api/rooms',{accessCode:env.PLAYTEST_ACCESS_CODE,duration:30,fast:true,screen:true});
 assert.equal(made.status,201);const {code,screenToken}=made.data,path='/api/rooms/'+code;assert.ok(screenToken);
 const board=(await req(app,path+'/board')).data;assert.equal(board.players.length,0);assert.ok(!JSON.stringify(board).includes(screenToken));
 const seats=[];for(const name of ['A','B','C'])seats.push((await req(app,path+'/join',{name})).data);
 assert.equal((await req(app,path+'/board')).data.hostId,null);assert.ok(!JSON.stringify(seats).includes(screenToken));
 const act=(op,body={},token=screenToken)=>req(app,path+'/'+op,{expectedRound:0,...body},token);
 for(const s of seats)for(const [op,body] of [['start',{}],['remove',{id:seats[2].state.me.id}],['bot',{}],['christmas',{on:true}],['begin',{}],['end',{}]])assert.equal((await act(op,body,s.token)).status,403,op); // no phone, not even the first
 assert.equal((await req(app,path+'/board')).data.players.length,3);
 assert.equal((await act('start')).status,400);
 assert.equal((await act('remove',{id:seats[0].state.me.id})).status,200);assert.equal((await req(app,path+'/board')).data.hostId,null);
 seats[0]=(await req(app,path+'/join',{name:'A2'})).data;
 for(const [i,s] of seats.entries())assert.equal((await act('select',{fixtureId:'core-'+i,ambition:'Balanced'},s.token)).status,200);
 const start=await act('start');assert.equal(start.status,200);assert.equal(start.data.round,1);assert.equal(start.data.me,undefined);
 for(const op of ['act','ready','plan','propose','select','state'])assert.notEqual((await act(op,{expectedRound:1,text:'x'})).status,200,op);
 assert.equal((await act('resolve',{expectedRound:1},seats[1].token)).status,403);
 const end=await act('resolve',{expectedRound:1});assert.equal(end.status,200);assert.equal(end.data.me,undefined);
 assert.notEqual((await act('resolve',{expectedRound:2},'wrong')).status,200);
});
test('the computer that started a continuous game can start its clock and end it; when a player leaves, no phone takes over',async()=>{
 const was=process.env.JIVE_RULES;process.env.JIVE_RULES='3';
 try{
  const {app}=coordinator(),{code,screenToken}=(await req(app,'/api/rooms',{accessCode:env.PLAYTEST_ACCESS_CODE,duration:30,screen:true})).data,path='/api/rooms/'+code,go=(op,b,t=screenToken)=>req(app,path+'/'+op,b,t);
  const seats=[];for(const name of ['A','B','C'])seats.push((await req(app,path+'/join',{name})).data);
  for(const [i,s] of seats.entries())assert.equal((await go('select',{fixtureId:s.state.roster[i].id,ambition:'Balanced'},s.token)).status,200);
  assert.equal((await go('start',{},seats[0].token)).status,403);assert.equal((await go('start',{})).status,200);
  assert.equal((await go('begin',{},seats[0].token)).status,403);const on=await go('begin',{});assert.equal(on.status,200);assert.ok(!on.data.opening);
  assert.equal((await go('leave',{},seats[0].token)).data.hostId,null);assert.equal((await go('end',{},seats[1].token)).status,403);
  assert.equal((await go('end',{})).status,200);
 }finally{if(was===undefined)delete process.env.JIVE_RULES;else process.env.JIVE_RULES=was}
});
test('a past game on the record brings its character to the BLV ID; a phone cannot claim one by naming it',async()=>{
 const {issue}=await import('../src/identity.mjs'),{default:front}=await import('../src/worker.mjs'),vars={...env,AI_API_KEY:'k'},{app}=coordinator(new Storage(),vars),g=await game(app);let end;
 for(let n=1;n<=g.start.rounds;n++)end=await req(app,g.path+'/resolve',{expectedRound:n},g.a.token);
 const row=end.data.results.find(x=>x.playerId===end.data.me.id),own=JSON.stringify([{room_code:g.a.code,character_name:row.profile,score:row.score,xp:row.xp}]),id=issue('p-1','M',vars);
 const ask=headers=>new Request('https://pilot.example/api/my-characters',{method:'POST',headers:{'content-type':'application/json','x-blv-id':id,...headers},body:'{}'});
 const spoof=await (await front.fetch(ask({'x-own-games':own}),{...vars,GAME:{idFromName:()=>1,get:()=>app}})).json();assert.equal(spoof.characters.length,0);
 const real=await (await app.fetch(ask({'x-own-games':own}))).json();assert.equal(real.characters.length,1);assert.ok(real.characters[0].charts.capabilities);
});

test('finished games free their spot, and a stale lobby gives way when every spot is taken',async()=>{
 const storage=new Storage(),{app}=coordinator(storage),make=()=>req(app,'/api/rooms',{accessCode:env.PLAYTEST_ACCESS_CODE,screen:true}),codes=[];
 for(let i=0;i<4;i++)codes.push((await make()).data.code);assert.equal((await make()).status,503);
 const key=[...storage.data.keys()].find(k=>{const v=storage.data.get(k);return v&&v[codes[0]]?.phase});
 const edit=fn=>{const v=structuredClone(storage.data.get(key));fn(v);storage.data.set(key,v)};
 edit(v=>{v[codes[0]].phase='finished'});assert.equal((await make()).status,201);assert.equal((await make()).status,503);
 edit(v=>{v[codes[2]].expiresAt-=7200000});assert.equal((await make()).status,201);
 assert.equal((await req(app,'/api/rooms/'+codes[2]+'/board')).status,404);assert.equal((await req(app,'/api/rooms/'+codes[1]+'/board')).status,200);
});

test('anyone can pause, nothing moves while paused, and ending early frees every character unchanged',async()=>{
 const {app,storage}=coordinator(),{a,b,c,path}=await game(app),go=(op,body,t)=>req(app,path+'/'+op,{expectedRound:1,...body},t);
 const before=(await req(app,path+'/state',undefined,b.token)).data;
 assert.equal((await go('pause',{},'nobody')).status,401);
 const p=(await go('pause',{},b.token)).data;assert.equal(p.paused.by,'B');assert.ok(p.paused.left<=before.deadline-Date.now()+2000);
 for(const op of ['ready','resolve','act','propose'])assert.equal((await go(op,{ready:true,text:'look around'},a.token)).status,409);
 await app.alarm();assert.equal((await req(app,path+'/board')).data.round,1);
 const back=(await go('resume',{},c.token)).data;assert.equal(back.paused,null);assert.ok(Math.abs(back.deadline-Date.now()-p.paused.left)<2000);
 assert.equal((await go('ready',{ready:true},a.token)).status,200);
 // The host leaves: someone else leads, and nobody waits for the one who left.
 const left=(await go('leave',{},a.token)).data;assert.notEqual(left.hostId,left.me.id);assert.equal(left.players[0].ready,true);
 assert.equal((await go('end',{},c.token)).status,403);
 const over=(await go('end',{},b.token)).data;assert.equal(over.phase,'ended');assert.equal(over.results,null);
 for(const [k,v] of storage.data)if(v?.variations)assert.ok(v.variations.every(x=>!x.activeRoom&&x.level===1),k);
 assert.equal((await go('resume',{},b.token)).data.phase,'ended');
});
test('a hosted game without rounds: actions resolve by the clock, are saved once, the storm brings a final choice, and everyone is resolved together',async()=>{
 const real=Date.now,pinned=process.env.JIVE_RULES;let t=real();Date.now=()=>t;delete process.env.JIVE_RULES; // a new game today
 try{
  const storage=new Storage(),{app}=coordinator(storage);
  const a=(await req(app,'/api/rooms',{hostName:'A',accessCode:env.PLAYTEST_ACCESS_CODE,duration:30,fast:true,difficulty:'easy'})).data,path='/api/rooms/'+a.code;
  const b=(await req(app,path+'/join',{name:'B'})).data,c=(await req(app,path+'/join',{name:'C'})).data;
  for(const [i,p] of [a,b,c].entries())assert.equal((await req(app,path+'/select',{fixtureId:['origin-mushroom','origin-owl','origin-robot'][i],ambition:'Balanced'},p.token)).status,200);
  const start=(await req(app,path+'/start',{},a.token)).data;assert.equal(start.rules,3);assert.equal(start.difficulty,'easy');assert.ok(start.clock.stormAt>t);
  // The clock waits for the opening: nothing can be started, time does not run, and only the host starts it.
  assert.equal(start.opening,true);assert.equal(start.paused,null);const whole=start.clock.left;
  assert.match((await req(app,path+'/act',{text:'Help repair the Harbor ferry',quick:true},b.token)).data.error,/clock starts when the opening is over/);
  t+=60_000;assert.equal((await req(app,path+'/state',undefined,b.token)).data.clock.left,whole);
  assert.equal((await req(app,path+'/begin',{},b.token)).status,403);
  const begun=(await req(app,path+'/begin',{},a.token)).data;assert.equal(begun.opening,undefined);assert.equal(begun.clock.stormAt,start.clock.stormAt+60_000);
  const acted=await req(app,path+'/act',{text:'Help repair the Harbor ferry',quick:start.me.moves.some(m=>m.text==='Help repair the Harbor ferry')},a.token);
  assert.equal(acted.status,200);assert.ok(acted.data.me.busy);
  assert.match((await req(app,path+'/act',{text:'Investigate the Coast rescue'},a.token)).data.error,/busy until this is done/);
  assert.equal((await req(app,path+'/ready',{ready:true},a.token)).status,409);assert.equal((await req(app,path+'/resolve',{},a.token)).status,409);
  // A stale round number from an old screen never blocks anything: there are no rounds.
  assert.equal((await req(app,path+'/plan',{route:'ferry',expectedRound:99},b.token)).status,200);
  // Paused: nothing moves however long it lasts.
  assert.equal((await req(app,path+'/pause',{},b.token)).status,200);t+=600_000;
  assert.ok((await req(app,path+'/state',undefined,a.token)).data.me.busy);assert.equal((await req(app,path+'/resume',{},c.token)).status,200);
  t=(await req(app,path+'/state',undefined,a.token)).data.me.busy.endsAt+1000;const after=(await req(app,path+'/state',undefined,a.token)).data;
  assert.equal(after.me.busy,null);assert.equal(after.me.lastActions.length,1);const outcome=after.me.lastActions[0].result;
  // The same outcome from a fresh server reading the saved room: it was rolled once.
  const again=(await req(coordinator(storage).app,path+'/state',undefined,a.token)).data;assert.equal(again.me.lastActions[0].result,outcome);assert.equal(again.me.lastActions.length,1);
  // The storm arrives.
  t=after.clock.stormAt+1000;const storm=(await req(app,path+'/state',undefined,a.token)).data;assert.equal(storm.phase,'commit');assert.ok(storm.clock.commitUntil>t);
  assert.match((await req(app,path+'/act',{text:'Help repair the Harbor ferry',quick:true},a.token)).data.error,/storm is here|not open/);
  for(const p of [a,b])assert.equal((await req(app,path+'/commitplan',{route:'ferry'},p.token)).data.phase,'commit');
  const end=(await req(app,path+'/commitplan',{route:'rescue'},c.token)).data;assert.equal(end.phase,'finished');assert.equal(end.results.length,3);
  assert.ok(!JSON.stringify((await req(app,path+'/board')).data).includes(a.token));
 }finally{Date.now=real;process.env.JIVE_RULES=pinned}
});

test('the shared screen is told whether there is a narrator, so it never says one is on when it is not',async()=>{
 for(const [vars,on] of [[env,false],[{...env,AI:{run(){}}},true],[{...env,AI:{run(){}},VOICE_ENABLED:'0'},false]]){
  const {app}=coordinator(new Storage(),vars),{code}=(await req(app,'/api/rooms',{accessCode:env.PLAYTEST_ACCESS_CODE,screen:true})).data,board=(await req(app,'/api/rooms/'+code+'/board')).data;
  assert.equal(board.narrator,on);assert.equal(!!board.intro,on);
 }
});

test('news waits for its recording on the screen and on every phone, is recorded once, and never waits for a voice that fails',async()=>{
 const was=process.env.JIVE_RULES;process.env.JIVE_RULES='3';let free,said=[],broken=false;const gate=new Promise(r=>free=r);
 const AI={run:async(_,{text})=>{said.push(text);if(broken)throw new Error('down');if(/finishes/.test(text))await gate;return new Response(new Uint8Array(4000))}};
 try{
  const storage=new Storage(),{app}=coordinator(storage,{...env,AI}),{code,screenToken}=(await req(app,'/api/rooms',{accessCode:env.PLAYTEST_ACCESS_CODE,duration:30,screen:true})).data,path='/api/rooms/'+code;
  const seats=[];for(const name of ['A','B'])seats.push((await req(app,path+'/join',{name})).data);
  for(const [i,s] of seats.entries())await req(app,path+'/select',{fixtureId:s.state.roster[i].id,ambition:'Balanced'},s.token);
  assert.equal((await req(app,path+'/start',{},screenToken)).status,200);assert.equal((await req(app,path+'/begin',{},screenToken)).status,200);
  const board=async()=>(await req(app,path+'/board')).data,phone=async()=>(await req(app,path+'/state',undefined,seats[0].token)).data,has=(v,t)=>v.broadcasts.some(b=>b.text.includes(t));
  const add=async text=>{const r=await storage.get('room:'+code);r.broadcasts.push({id:r.broadcasts.length+1,at:Date.now(),chapter:1,level:'bulletin',text});await storage.put('room:'+code,r);return r.broadcasts.length};
  const id=await add('A finishes the ferry.');
  assert.ok(!has(await board(),'finishes'));assert.ok(!has(await phone(),'finishes'));
  free();await new Promise(r=>setTimeout(r,20));
  assert.ok(has(await board(),'finishes'));assert.ok(has(await phone(),'finishes'));
  assert.equal((await app.fetch(new Request('https://pilot.example'+path+'/voice?id=news-'+id+'&part=0'))).status,200);assert.equal(said.filter(t=>/finishes/.test(t)).length,1);
  assert.equal((await app.fetch(new Request('https://pilot.example'+path+'/voice?id=news-99&part=0'))).status,404);
  broken=true;await add('The radio works.');await board();await new Promise(r=>setTimeout(r,20));assert.ok(has(await board(),'radio works'));
 }finally{if(was===undefined)delete process.env.JIVE_RULES;else process.env.JIVE_RULES=was}
});
