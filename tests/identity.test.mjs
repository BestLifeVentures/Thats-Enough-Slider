import test from 'node:test';
import assert from 'node:assert/strict';
import {issue,readId,claimFor} from '../src/identity.mjs';
import worker,{GameCoordinator} from '../src/worker.mjs';
import {readFileSync} from 'node:fs';
const P='11111111-1111-4111-8111-111111111111',env={AI_API_KEY:'k'.repeat(64),BLV_ID_URL:'https://id.test'};
test('a BLV ID note cannot be faked, altered or used after it ends',()=>{
 const t=issue(P,'Sam',env);assert.equal(readId(t,env).p,P);
 const [body,mac]=t.split('.'),other=Buffer.from(JSON.stringify({p:'22222222-2222-4222-8222-222222222222',n:'X',e:Date.now()+9e9})).toString('base64url');
 for(const bad of [other+'.'+mac,body+'.AAAA',body,'','.',null,issue(P,'Sam',{AI_API_KEY:'z'.repeat(64)})])assert.equal(readId(bad,env),null);
 assert.equal(readId(t,env,Date.now()+31*86400000),null);assert.equal(readId(t,{}),null);
});
test('the record comes from the game server, for the seat that phone holds',async()=>{
 const sent=[],real=globalThis.fetch;
 globalThis.fetch=async(u,o)=>{sent.push([String(u),o.headers['x-api-key'],JSON.parse(o.body)]);return Response.json(String(u).endsWith('/signin')?{profile_id:P,name:'Sam'}:{ok:true,saved:true})};
 const state={code:'ABC123',phase:'finished',rounds:4,me:{id:'p2'},players:[{id:'p1',name:'A',profile:'Joe'},{id:'p2',name:'Sam',profile:'Maya'}],results:[{playerId:'p1',profile:'Joe',score:12,xp:9,escaped:true},{playerId:'p2',profile:'Maya',score:12,xp:9,escaped:false}]};
 const live={...env,ASSETS:{fetch:()=>new Response('')},GAME:{idFromName:x=>x,get:()=>({fetch:async r=>r.headers.get('authorization')==='Bearer good'?Response.json(state):Response.json({},{status:401})})}};
 const ask=(path,o={})=>worker.fetch(new Request('https://g.test'+path,o),live);
 try{
  const signed=await(await ask('/api/signin',{method:'POST',body:JSON.stringify({code:'a'.repeat(64)})})).json();assert.equal(signed.name,'Sam');
  assert.equal((await ask('/api/signin',{method:'POST',body:JSON.stringify({code:'nope'})})).status,400);
  const claim=(id,token,body='{}')=>ask('/api/rooms/ABC123/claim',{method:'POST',headers:{'x-blv-id':id,authorization:'Bearer '+token},body});
  assert.equal((await claim('fake.note','good')).status,401);assert.equal((await claim(signed.id,'bad')).status,401);
  const before=sent.length;assert.equal((await claim(signed.id,'good',JSON.stringify({player_id:'p1',score:999}))).status,200);assert.equal(sent.length,before+1);
  const row=sent.at(-1)[2];assert.equal(row.player_id,'p2');assert.equal(row.profile_id,P);assert.deepEqual(row.results.map(x=>x.place),[1,1]);assert.ok(!JSON.stringify(row).includes('999'));
  assert.equal((await ask('/api/my-games')).status,401);
 }finally{globalThis.fetch=real}
 assert.equal(claimFor({...state,phase:'connect'},{p:P}).results,undefined);
});
test('nothing secret reaches the page',()=>{assert.doesNotMatch(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),/x-api-key|jive-id|AI_API_KEY/)});
