import { createHmac,timingSafeEqual } from 'node:crypto';
import { record,voiceEnabled } from './voice.mjs';
// BLV ID. The phone proves who it is once, with a one-time code from bestlifeventures.com, and then holds a signed note:
// { p: BLV profile, n: name, e: expiry }. It is not a BLV session and opens nothing else.
const DAYS=30*86400000;
const key=env=>env.AI_API_KEY;
const sign=(body,env)=>createHmac('sha256',key(env)).update('jive-blv-id|'+body).digest('base64url');
export function issue(profile,name,env,now=Date.now()){const body=Buffer.from(JSON.stringify({p:profile,n:name,e:now+DAYS})).toString('base64url');return body+'.'+sign(body,env)}
export function readId(token,env,now=Date.now()){
 if(!key(env)||typeof token!=='string'||token.length>600)return null;
 const [body,mac]=token.split('.');if(!body||!mac)return null;
 const want=Buffer.from(sign(body,env)),got=Buffer.from(mac);if(want.length!==got.length||!timingSafeEqual(want,got))return null;
 try{const o=JSON.parse(Buffer.from(body,'base64url').toString());return o.e>now?o:null}catch{return null}
}
async function call(op,body,env){
 if(!env.BLV_ID_URL||!key(env))return {status:503,data:{error:'BLV ID is not switched on here.'}};
 const r=await fetch(env.BLV_ID_URL+'/'+op,{method:'POST',headers:{'content-type':'application/json','x-api-key':key(env)},body:JSON.stringify(body)});
 return {status:r.status,data:await r.json().catch(()=>({error:'BLV ID is unavailable.'}))};
}
// The narrator's voice, charged to the O credits of the signed-in person who started the game. 40 millionths of a dollar a letter
// (the voice costs us about 30). Never holds a game up: a failed charge is logged and the voice still plays.
// What a signed-in person has left, in millionths of a dollar. null when it cannot be read: the caller then asks for the host code.
export async function creditsOf(profile,env){try{const r=await call('balance',{profile_id:profile},env);return r.status===200?Number(r.data.micros)||0:null}catch{return null}}
export const VOICE_MICROS=40;
export async function chargeVoice(profile,letters,env){
 if(!/^[0-9a-f-]{36}$/.test(profile||'')||!(letters>0))return null;
 try{const r=await call('charge',{profile_id:profile,micros:Math.min(200000,Math.ceil(letters*VOICE_MICROS)),kind:'jive_voice'},env);if(r.status!==200)console.warn('Voice charge:',r.status);return r.status===200}catch(e){console.warn('Voice charge:',e.message);return false}
}
// What goes on the record, read from the game server's own answer to this player, never from what the phone says.
export function claimFor(state,who){
 const mine=state.players?.find(x=>x.id===state.me?.id);if(!mine)return null;
 const claim={code:state.code,player_id:mine.id,profile_id:who.p,name:mine.name,character:mine.profile||null,rounds:state.rounds};
 if(state.phase==='finished'&&Array.isArray(state.results))claim.results=state.results.map(x=>({player_id:x.playerId,character:x.profile,score:x.score,xp:x.xp,escaped:!!x.escaped,place:1+state.results.filter(y=>y.score>x.score).length}));
 return claim;
}
// Answered beside the coordinator, so it works for a game already running and never holds one up.
export async function identity(req,env,path,readState){
 if(req.method==='POST'&&path==='/api/signin'){
  const b=await req.json().catch(()=>({}));if(!/^[0-9a-f]{64}$/.test(b?.code||''))return {status:400,data:{error:'Try signing in again.'}};
  const r=await call('signin',{code:b.code},env);return r.status===200?{status:200,data:{id:issue(r.data.profile_id,r.data.name,env),name:r.data.name}}:r;
 }
 const claim=req.method==='POST'&&/^\/api\/rooms\/([A-Fa-f0-9]{6})\/claim$/.exec(path),games=req.method==='GET'&&path==='/api/my-games',credits=req.method==='GET'&&path==='/api/my-credits';
 if(!claim&&!games&&!credits)return null;
 const who=readId(req.headers.get('x-blv-id'),env);if(!who)return {status:401,data:{error:'Sign in with your BLV ID again.'}};
 if(games)return call('games',{profile_id:who.p},env);
 if(credits)return call('balance',{profile_id:who.p},env);
 const seat=await readState(claim[1].toUpperCase());if(!seat.ok)return {status:seat.status,data:{error:'Your player session is invalid.'}};
 const row=claimFor(await seat.json(),who);return row?call('claim',row,env):{status:400,data:{error:'No player here.'}};
}

// Draft Hoops, leagues several people play in. The phone's signed note says who it is; the league is kept in the BLV database
// (BLV function jive-hoops). The rules stay in the game: this only carries the league there and back.
// Is this signed-in person the league's organizer? The room remembers once it has been told; the first time, the league is asked.
async function isOrganizer(room,who,code,env){
 const ask=claim=>room.fetch('https://live/host?p='+encodeURIComponent(who.p)+(claim?'&claim=1':''),{method:'POST',body:'{}'});
 let r=await ask(false);if(r.status===200)return true;if(r.status!==409)return false;
 if(!env.BLV_ID_URL||!key(env))return false;
 const g=await fetch(env.BLV_ID_URL.replace(/jive-id$/,'jive-hoops')+'/get',{method:'POST',headers:{'content-type':'application/json','x-api-key':key(env)},body:JSON.stringify({code,profile_id:who.p,who:who.n})}),d=await g.json().catch(()=>({}));
 if(!g.ok||!d.me||d.state?.host!==d.me)return false;
 r=await ask(true);return r.status===200;
}
export const HOOPS_BUILD=2027010201;   // raise this, and BUILD in public/hoops/hoops.js, when an older page must not write any more
export async function hoops(req,env,path){
 if(path==='/api/hoops/show'){   // a league's TV screen: read only, no sign-in, by league code
  const code=new URL(req.url).searchParams.get('code')||'';if(req.method!=='GET'||!/^[A-Za-z0-9]{6}$/.test(code))return {status:400,data:{error:'That is not a league code.'}};
  if(!env.BLV_ID_URL||!key(env))return {status:503,data:{error:'Shared leagues are not switched on here.'}};
  const r=await fetch(env.BLV_ID_URL.replace(/jive-id$/,'jive-hoops')+'/show',{method:'POST',headers:{'content-type':'application/json','x-api-key':key(env)},body:JSON.stringify({code})});
  return {status:r.status,data:await r.json().catch(()=>({error:'The league could not be reached.'}))};
 }
 if(path==='/api/hoops/live'){   // watched together: which possession the organizer is on. Anyone with the code reads; only the organizer writes.
  const code=(new URL(req.url).searchParams.get('code')||'').toUpperCase();if(!/^[A-Z0-9]{6}$/.test(code)||!env.HOOPS_LIVE)return {status:400,data:{error:'That is not a league code.'}};
  const room=env.HOOPS_LIVE.get(env.HOOPS_LIVE.idFromName('hoops:'+code)),read=async r=>({status:r.status,data:await r.json().catch(()=>({}))});
  if(req.method==='GET')return read(await room.fetch('https://live/'));
  if(req.method!=='POST')return {status:405,data:{error:'Not found.'}};
  const who=readId(req.headers.get('x-blv-id'),env);if(!who)return {status:401,data:{error:'Sign in with your BLV ID again.'}};
  const body=(await req.text()).slice(0,400);
  return (await isOrganizer(room,who,code,env))?read(await room.fetch('https://live/?p='+encodeURIComponent(who.p),{method:'POST',body})):{status:403,data:{error:'Only the organizer moves the game for everyone.'}};
 }
 // The championship, called out loud (Miles 2026-12-30): one very short line a possession, in the narrator's voice, paid from the
 // organizer's O credits at the same price a letter as Jive Life's narrator. The last few lines are kept so the TV can say them.
 if(path==='/api/hoops/say'){
  const u=new URL(req.url),code=(u.searchParams.get('code')||'').toUpperCase(),sig=(u.searchParams.get('sig')||'').slice(0,90);
  if(!/^[A-Z0-9]{6}$/.test(code)||!sig||!env.HOOPS_LIVE)return {status:400,data:{error:'That is not a league code.'}};
  const room=env.HOOPS_LIVE.get(env.HOOPS_LIVE.idFromName('hoops:'+code));
  if(req.method==='GET')return room.fetch('https://live/clip?sig='+encodeURIComponent(sig));   // the sound itself, for the TV
  if(req.method!=='POST')return {status:405,data:{error:'Not found.'}};
  const who=readId(req.headers.get('x-blv-id'),env);if(!who)return {status:401,data:{error:'Sign in with your BLV ID again.'}};
  if(!voiceEnabled(env))return {status:503,data:{error:'The voice is switched off.'}};
  let b;try{b=JSON.parse((await req.text()).slice(0,600))}catch{return {status:400,data:{error:'That could not be read.'}}}
  const text=String(b.text||'').replace(/[^A-Za-z0-9 .,!'-]/g,'').replace(/\s+/g,' ').trim().slice(0,160);if(text.length<3)return {status:400,data:{error:'Nothing to say.'}};
  if(!(await isOrganizer(room,who,code,env)))return {status:403,data:{error:'Only the organizer calls the game.'}};
  const have=await creditsOf(who.p,env);if(have!==null&&have<text.length*VOICE_MICROS)return {status:402,data:{error:'You are out of O credits for the voice.'}};
  const sound=await record(text,'orion',env);await chargeVoice(who.p,text.length,env);
  await room.fetch('https://live/clip?sig='+encodeURIComponent(sig)+'&p='+encodeURIComponent(who.p),{method:'POST',body:sound});
  return new Response(sound,{headers:{'content-type':'audio/mpeg','cache-control':'no-store'}});
 }
 const m=/^\/api\/hoops\/(create|get|join|save|mine|leave)$/.exec(path);if(!m)return null;
 if(req.method!=='POST')return {status:405,data:{error:'Not found.'}};
 // An open page keeps running the game it loaded. On 2026-12-30 a whole playoffs was played by a page from before the playoff
 // work, so none of it showed. A page older than HOOPS_BUILD may still read a league, but not change one: it is told to reload.
 if(m[1]!=='get'&&m[1]!=='mine'&&!(Number(req.headers.get('x-hoops-build'))>=HOOPS_BUILD))return {status:426,data:{error:'The game has been updated. Close this page and open it again, then try once more.',reload:true}};
 const who=readId(req.headers.get('x-blv-id'),env);if(!who)return {status:401,data:{error:'Sign in with your BLV ID again.'}};
 if(!env.BLV_ID_URL||!key(env))return {status:503,data:{error:'Shared leagues are not switched on here.'}};
 const raw=await req.text();if(raw.length>3_000_000)return {status:413,data:{error:'That league is too large to save.'}};
 let b;try{b=JSON.parse(raw||'{}')}catch{return {status:400,data:{error:'That could not be read.'}}}
 const r=await fetch(env.BLV_ID_URL.replace(/jive-id$/,'jive-hoops')+'/'+m[1],{method:'POST',headers:{'content-type':'application/json','x-api-key':key(env)},body:JSON.stringify({...b,profile_id:who.p,who:who.n})});
 return {status:r.status,data:await r.json().catch(()=>({error:'The league could not be reached.'}))};
}
