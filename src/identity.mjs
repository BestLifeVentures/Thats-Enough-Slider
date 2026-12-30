import { createHmac,timingSafeEqual } from 'node:crypto';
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
  const body=(await req.text()).slice(0,400),send=claim=>room.fetch('https://live/?p='+encodeURIComponent(who.p)+(claim?'&claim=1':''),{method:'POST',body});
  let r=await read(await send(false));
  if(r.status===409&&r.data.needHost){   // first move in this league: ask the league itself who its organizer is
   if(!env.BLV_ID_URL||!key(env))return {status:503,data:{error:'Shared leagues are not switched on here.'}};
   const g=await fetch(env.BLV_ID_URL.replace(/jive-id$/,'jive-hoops')+'/get',{method:'POST',headers:{'content-type':'application/json','x-api-key':key(env)},body:JSON.stringify({code,profile_id:who.p,who:who.n})}),d=await g.json().catch(()=>({}));
   if(!g.ok||!d.me||d.state?.host!==d.me)return {status:403,data:{error:'Only the organizer moves the game for everyone.'}};
   r=await read(await send(true));
  }
  return r;
 }
 const m=/^\/api\/hoops\/(create|get|join|save|mine)$/.exec(path);if(!m)return null;
 if(req.method!=='POST')return {status:405,data:{error:'Not found.'}};
 const who=readId(req.headers.get('x-blv-id'),env);if(!who)return {status:401,data:{error:'Sign in with your BLV ID again.'}};
 if(!env.BLV_ID_URL||!key(env))return {status:503,data:{error:'Shared leagues are not switched on here.'}};
 const raw=await req.text();if(raw.length>3_000_000)return {status:413,data:{error:'That league is too large to save.'}};
 let b;try{b=JSON.parse(raw||'{}')}catch{return {status:400,data:{error:'That could not be read.'}}}
 const r=await fetch(env.BLV_ID_URL.replace(/jive-id$/,'jive-hoops')+'/'+m[1],{method:'POST',headers:{'content-type':'application/json','x-api-key':key(env)},body:JSON.stringify({...b,profile_id:who.p,who:who.n})});
 return {status:r.status,data:await r.json().catch(()=>({error:'The league could not be reached.'}))};
}
