process.env.JIVE_RULES??='2'; // these check the round-by-round flow; games that began on rounds still finish on them
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
test('three browser-independent client sessions complete a full game through HTTP API',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'world-test-'));const port=32197;
 const child=spawn(process.execPath,['src/server.mjs'],{env:{...process.env,PORT:String(port),STATE_FILE:join(dir,'rooms.json'),AI_BASE_URL:'',AI_API_KEY:'',AI_MODEL:'',IMAGE_ENABLED:'0'},stdio:['ignore','pipe','pipe']});
 let output='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>output+=b);
 const base='http://127.0.0.1:'+port;
 async function req(path,method='GET',data,token){const res=await fetch(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});return {status:res.status,data:await res.json()}}
 try{
  for(let i=0;i<60&&!output.includes('World 001 prototype');i++)await new Promise(r=>setTimeout(r,50));
  assert.match(output,/World 001 prototype/);
  const a=(await req('/api/rooms','POST',{hostName:'A',duration:30,fast:true})).data;
  const path='/api/rooms/'+a.code;
  const roster=a.state.roster.filter(x=>x.collection==='Core');
  assert.deepEqual(roster.map(p=>p.name),['Kai','Maya','Ellis','Joe','Austin','Fiona']);
  for(const p of [...roster,{portrait:'/art/characters/santa.webp'},{portrait:'/art/characters/elf.webp'}]){const image=await fetch(base+p.portrait);assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/webp');assert.ok((await image.arrayBuffer()).byteLength>10000)}
  assert.equal((await fetch(base+'/art/characters/not-a-character.webp')).status,404);
  const b=(await req(path+'/join','POST',{name:'B'})).data,c=(await req(path+'/join','POST',{name:'C'})).data;
  for(const [i,p] of [a,b,c].entries()){const res=await req(path+'/select','POST',{fixtureId:'core-'+i,ambition:'Balanced'},p.token);assert.equal(res.status,200)}
  const initial=await req(path+'/start','POST',{},a.token);assert.equal(initial.status,200);assert.equal(initial.data.phase,'connect');assert.equal(initial.data.me.character.name,'Kai');assert.equal(initial.data.me.coin,250);
  assert.equal((await req(path+'/state')).status,400);
  assert.equal((await req(path+'/resolve','POST',{},b.token)).status,400);
  const board=(await req(path+'/board')).data;assert.equal(board.me,undefined);assert.equal(board.vault,undefined);
  for(const p of [a,b,c]){
   assert.equal((await req(path+'/act','POST',{text:'Help repair ferry'},p.token)).status,200);
   assert.equal((await req(path+'/plan','POST',{route:'ferry'},p.token)).status,200);
  }
  const d=await req(path+'/propose','POST',{to:b.state.me.id,coin:25,publicReputation:true},a.token);assert.equal(d.status,200);
  const offer=d.data.me.proposals.find(x=>x.status==='pending');
  assert.equal((await req(path+'/accept','POST',{id:offer.id},b.token)).status,200);
  for(let i=0;i<initial.data.rounds;i++){const result=await req(path+'/resolve','POST',{},a.token);assert.equal(result.status,200)}
  const stale=await req(path+'/plan','POST',{route:'ferry',expectedRound:1},a.token);assert.equal(stale.status,409);
  const end=(await req(path+'/state','GET',undefined,a.token)).data;
  assert.equal(end.phase,'finished');assert.equal(end.results.length,3);assert.equal(end.vault.length,1);assert.equal(end.vault[0].active,false);assert.equal(end.players.find(p=>p.id===a.state.me.id).reputation.wealth,50);
  const next=(await req('/api/rooms','POST',{hostName:'A',duration:30,vaultToken:a.vaultToken})).data;
  assert.equal(next.state.vault[0].id,end.vault[0].id);assert.equal(next.state.vault[0].xp,end.vault[0].xp);
  const chosen=await req('/api/rooms/'+next.code+'/select','POST',{fixtureId:'core-0',variationId:end.vault[0].id,ambition:'Balanced'},next.token);
  assert.equal(chosen.status,200);assert.equal(chosen.data.me.xp,end.me.xp);
  const html=await fetch(base+'/');assert.equal(html.status,200);assert.match(await html.text(),/The Last Departure/);
 }finally{child.kill();await new Promise(r=>child.once('exit',r));rmSync(dir,{recursive:true,force:true})}
});
