import { tvPairs } from './tv.mjs';
import { randomBytes,createHash,timingSafeEqual,randomUUID } from 'node:crypto';
import { availableProfiles,lobbyDetails } from './characters.mjs';
import { identity,readId,chargeVoice,creditsOf,hoops } from './identity.mjs';
import { createRoom,addPlayer,renamePlayer,refreshIdeas,removePlayer,selectProfile,startRoom,proposeAll,accept,counter,pushAboard,holdPost,decline,queueAction,previewAction,commitAction,cancelAction,tick,commitPlan,pauseRoom,resumeRoom,beginRoom,beginIfDue,shareInfo,discloseInfo,claimInfo,setPlan,setLearning,setTells,askHelp,joinJob,fixTrouble,answerOffer,resolveRound,view,opportunities,localInterpret,applyHelp} from './engine.mjs';
import { settingOf } from './settings.mjs';
import { train,unlockWorld,bankView,bankOf,accountFor,attach,cards,vaultForPerson,owned,chooseVariation,prepareLives,hydrateHistories,finishLives,releaseLives } from './vault.mjs';
import { interpret,interpretDeal,narrate,aiEnabled,aiCanCall,direct,judgeHelp } from './ai.mjs';
import { applyTurn } from './master.mjs';
import { addBot,playBots,playBotsLive,answerBot,answerBotLive,seatBots } from './bots.mjs';
const live=r=>(r?.rules??1)>=3;
import { cleanVoice,voiceView,introView,voiceEnabled,voiceJob,voiceKeys,newsId,storyDone,storyChanging,record,wholeSound } from './voice.mjs';
import { imageEnabled } from './image.mjs';
import { reserveScene,sameScene,renderScene,sceneChunks,decodeImage,keysFor,sceneView } from './scene.mjs';

const DAY=86_400_000, INDEX='room-index';
const roomKey=code=>'room:'+code, vaultKey=id=>'vault:'+id, tokenKey=t=>'token:'+t;
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const json=(status,value)=>new Response(JSON.stringify(value),{status,headers});
class HttpError extends Error{constructor(status,message){super(message);this.status=status}}
const reject=(status,message)=>{throw new HttpError(status,message)};
const requiredCode=env=>typeof env.PLAYTEST_ACCESS_CODE==='string'&&env.PLAYTEST_ACCESS_CODE.length>=8;
const digest=text=>createHash('sha256').update(text).digest();
function gate(env,value){
 if(!requiredCode(env))reject(503,'Hosting is not switched on.');
 if(typeof value!=='string'||value.length>500||!timingSafeEqual(digest(value),digest(env.PLAYTEST_ACCESS_CODE)))reject(403,'That host code is not right. Message Miles for the code.');
}
function auth(req,r){
 const header=req.headers.get('authorization')||'';
 const p=header.startsWith('Bearer ')?r.players.find(x=>x.token===header.slice(7)):null;
 if(!p)reject(401,'Your player session is invalid.');return p;
}
// Set by the outer Worker from the BLV record, never by a phone.
const ownGames=req=>{try{return JSON.parse(req.headers.get('x-own-games')||'[]')}catch{return []}};
// Whoever started the game runs it: the computer it was started on, or the phone when it was started on a phone.
function host(r,p){if(r.screenToken){if(!p.screen)reject(403,'Only the computer that started this game can do that.')}else if(r.hostId!==p.id)reject(403,'Only the host can do that.')}
function roundCheck(r,b){if(live(r))return; /* no rounds to fall out of step with */if(b.expectedRound!==undefined&&b.expectedRound!==r.round)reject(409,'The round has changed. Review the new scene and try again.')}
function description(b){if(typeof b.text!=='string'||!b.text.trim()||b.text.length>1000)reject(400,'Describe your intent in 1–1000 characters.');return b.text}
async function readBody(req){
 const reader=req.body?.getReader();if(!reader)return {};
 let bytes=0,text='';const dec=new TextDecoder();
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>22000){await reader.cancel();reject(413,'Request too large.')}text+=dec.decode(value,{stream:true});}text+=dec.decode();}
 finally{reader.releaseLock()}
 if(!text)return {};
 try{const o=JSON.parse(text);if(!o||Array.isArray(o)||typeof o!=='object')reject(400,'Invalid request.');return o}catch(e){if(e instanceof HttpError)throw e;reject(400,'Invalid JSON.')}
}
function publicView(r){return {...view(r),sceneImage:sceneView(r)}}
// One small durable coordinator is intentional for the invite-only pilot: it
// serializes room, vault and settlement writes, including cross-room life ownership.
// No provider network call is permitted to hold the lock.
export { HoopsLive } from './hoops-live.mjs';   // Draft Hoops, watched together: its own small room, nothing to do with a Jive Life game
export class GameCoordinator{
 constructor(ctx,env){this.ctx=ctx;this.storage=ctx.storage;this.env=env;this.tail=Promise.resolve();this.rates=new Map();this.born=Date.now()}
 locked(fn){const result=this.tail.then(fn);this.tail=result.catch(()=>{});return result}
 limit(req,bucket,max){
   const now=Date.now(),minute=Math.floor(now/60000),ip=req.headers.get('cf-connecting-ip')||'local';
   if(this.rates.size>1000||this.rateMinute!==minute){this.rates.clear();this.rateMinute=minute}
   const key=bucket+':'+ip,n=(this.rates.get(key)||0)+1;this.rates.set(key,n);
   if(n>max)reject(429,'Too many requests. Try again in a minute.');
 }
 async index(){return await this.storage.get(INDEX)||{}}
 async loadRoom(code){const r=await this.storage.get(roomKey(code));if(!r)reject(404,'Room not found. Check the room code.');return r}
 async loadVaults(r){
   const ids=[...new Set(r.players.map(p=>p.accountId))],keys=ids.map(vaultKey);
   const rows=keys.length?await this.storage.get(keys):new Map();
   return Object.fromEntries(ids.map(id=>[id,rows.get(vaultKey(id))]).filter(([,v])=>v));
 }
 async getAccount(vaults,token){
   if(typeof token==='string'&&token.length>20&&token.length<=100){
     const id=await this.storage.get(tokenKey(token));
     if(id&&!vaults[id]){const saved=await this.storage.get(vaultKey(id));if(saved?.token===token)vaults[id]=saved}
   }
   return accountFor(vaults,token)
 }
 async nextAlarm(index){
   const times=Object.values(index).map(x=>x.phase==='connect'?x.deadline:x.expiresAt).filter(t=>Number.isFinite(t)&&t>0);
   try{if(times.length)await this.storage.setAlarm(Math.max(Date.now()+10,Math.min(...times)));else await this.storage.deleteAlarm()}catch(e){console.warn('Could not schedule hosted deadline:',e.message)}
 }
 async persist(r,vaults={}){
   const index=await this.index();
   const prior=index[r.code];index[r.code]={phase:r.phase,paused:!!r.paused,deadline:r.deadline,expiresAt:r.phase==='connect'?null:prior?.phase===r.phase?prior.expiresAt:Date.now()+DAY};
   const writes={[INDEX]:index,[roomKey(r.code)]:r};
   for(const a of Object.values(vaults)){writes[vaultKey(a.id)]=a;writes[tokenKey(a.token)]=a.id}
   // Multi-key put is atomic in Durable Object storage; room and life settlement
   // cannot persist separately. Alarm scheduling is also backed by request-time expiry.
   await this.storage.put(writes);await this.nextAlarm(index);
 }
 async dropRooms(index,codes){for(const c of codes)delete index[c];await this.storage.transaction(async txn=>{for(const c of codes){await txn.delete([roomKey(c),...voiceKeys(c),...keysFor(c,12)])}await txn.put(INDEX,index)})}
 async cleanup(){
   const index=await this.index(),now=Date.now(),expired=Object.entries(index).filter(([,x])=>x.phase!=='connect'&&x.expiresAt<=now).map(([code])=>code);
   if(expired.length)await this.dropRooms(index,expired);
   await this.nextAlarm(index);return index;
 }
 boardView(r){(this.screens??=new Map()).set(r.code,Date.now());return this.onAir(r,{...publicView(r),narrator:voiceEnabled(this.env),voice:voiceView(r,this.env),intro:introView(r,this.env),voicePending:voiceEnabled(this.env)&&!r.voiceId,ai:aiEnabled(this.env)})}
 privateView(r,p,vaults){return this.onAir(r,{...view(r,p),sceneImage:sceneView(r),voice:voiceView(r,this.env),intro:introView(r,this.env),voicePending:voiceEnabled(this.env)&&!r.voiceId,vault:owned(vaults[p.accountId]||{variations:[]}),bank:{...bankView(vaults[p.accountId]),banked:p.banked??null},ai:aiEnabled(this.env)})}
 // While a shared screen is reading the news out loud, nobody sees a piece of news before its recording is ready: the words and
 // the voice arrive together, on the screen and on every phone. A recording that fails or is slow never holds news for long.
 onAir(r,seen){
   if(!live(r)||r.phase!=='connect'||!seen.broadcasts?.length||!voiceEnabled(this.env)||Date.now()-(this.screens?.get(r.code)??0)>15000)return seen;
   const aired=this.aired??=new Set(),airing=this.airing??=new Set(),now=Date.now(),wait=new Set();
   const ready=(id)=>{const k=r.code+':'+id;if(aired.has(k))return true;
     if(!airing.has(k)){airing.add(k);this.ctx.waitUntil?.(this.voice(r.code,id,0).then(v=>v.going).catch(()=>{}).then(()=>{if(aired.size>600)aired.clear();aired.add(k);airing.delete(k)}))}
     return false};
   for(const b of r.broadcasts)if(b.level==='bulletin'&&now-b.at<12000&&!ready(newsId(b)))wait.add(b.id);
   const lead=r.broadcasts.findLast(b=>b.level==='broadcast'),late=!!lead&&lead.id!==1&&now-lead.at<40000&&(!r.voiceId||!ready(r.voiceId));if(late)wait.add(lead.id);
   if(!wait.size)return seen;
   return {...seen,broadcasts:seen.broadcasts.filter(b=>!wait.has(b.id)),...(late?{story:r.story.at(-2)??seen.story,voice:null,voicePending:true}:{})};
 }
 // A call is reserved durably *before* leaving the lock, with the pre-reservation
 // snapshot for provider execution. A failed call still counts, bounding requests.
 reserve(r){if(!aiCanCall(r,this.env))return null;const snapshot=structuredClone(r);r.aiCalls++;return snapshot}
 async sceneFor(r,vaults){
   const prior=r.sceneImage,oldChunks=prior?.chunks??0;
   const job=reserveScene(r,this.env);
   await this.persist(r,vaults);
   if(oldChunks>0&&r.sceneImage?.id!==prior.id)try{await this.storage.delete(keysFor(r.code,oldChunks))}catch(e){console.warn('Old scene cleanup failed:',e.message)}
   if(!job)return;
   // Background paid call: the durable reservation is saved before invocation.
   // The round, timer, and negotiations are never blocked by image generation.
   const task=renderScene(job,this.env).then(b64=>this.locked(async()=>{
     let current;try{current=await this.loadRoom(r.code)}catch{return}
     if(!sameScene(current,job))return;
     const chunks=sceneChunks(r.code,b64);
     current.sceneImage.status='ready';current.sceneImage.chunks=Object.keys(chunks).length;
     await this.storage.put({...chunks,[roomKey(r.code)]:current});
   })).catch(e=>{console.warn('Scene illustration fallback:',e.message);return this.locked(async()=>{
     let current;try{current=await this.loadRoom(r.code)}catch{return}
     if(sameScene(current,job)){current.sceneImage.status='unavailable';await this.storage.put(roomKey(r.code),current)}
   })});
   this.ctx.waitUntil?.(task);
 }
 async sceneResponse(r,round){
   const info=sceneView(r);
   if(info?.status!=='ready'||String(info.round)!==round)reject(404,'Scene illustration unavailable.');
   const keys=keysFor(r.code,r.sceneImage.chunks),rows=await this.storage.get(keys);
   const values=keys.map(k=>rows.get(k));if(!keys.length||values.some(x=>typeof x!=='string'))reject(404,'Scene illustration unavailable.');
   const {bytes,type}=decodeImage(values.join(''));return new Response(bytes,{headers:{'content-type':type,'cache-control':'private, max-age=3600','x-content-type-options':'nosniff'}});
 }
 async resolved(r,vaults){
   seatBots(r);resolveRound(r);finishLives(r,vaults);playBots(r);
   return this.tell(r,vaults);
 }
 // The story is written in the background and never holds up the round; the plain story shows until it lands.
 async tell(r,vaults){
   // Two calls: the game master answers each player and may move the island, then the narrator tells it.
   const masterView=r.phase==='connect'?this.reserve(r):null,snapshot=this.reserve(r);if(snapshot)storyChanging(r);else storyDone(r);await this.sceneFor(r,vaults);if(!snapshot)this.warm(r);
   if(snapshot){
     const marker=snapshot.story.length;
     const current=async()=>{let c;try{c=await this.loadRoom(snapshot.code)}catch{return null}return c.story.length===marker&&c.phase===snapshot.phase&&c.round===snapshot.round?c:null};
     const turn=masterView?direct(masterView,this.env).then(raw=>this.locked(async()=>{
       const c=await current();if(!c||!raw)return null;applyTurn(c,raw);await this.persist(c);return structuredClone(c);
     })).catch(e=>{console.warn('Game master skipped:',e.message);return null}):Promise.resolve(null);
     let told=snapshot;const task=turn.then(seen=>narrate(told=seen?{...seen,aiCalls:snapshot.aiCalls}:snapshot,this.env)).then(story=>this.locked(async()=>{
       const c=await current();if(!c)return;if(told.spoken&&c.phase==='finished')c.spoken=told.spoken;
       if(story!==c.story[marker-1])(c.narrations??=[]).push(story);c.story[marker-1]=story;
       // The narrator's telling replaces the plain broadcast in Island News, in place: one broadcast per moment, never two.
       if(live(c)&&c.phase!=='finished'){const b=(c.broadcasts??[]).findLast?.(x=>x.level==='broadcast');if(b)b.text=story}
       storyDone(c);await this.persist(c);this.warm(c);
     })).then(()=>snapshot.phase==='finished'&&live(snapshot)?judgeHelp(snapshot,this.env).then(awards=>awards&&this.locked(async()=>{
       let c;try{c=await this.loadRoom(snapshot.code)}catch{return}if(c.phase==='finished'&&applyHelp(c,awards))await this.persist(c);
     })).catch(e=>console.warn('Helpfulness kept as recorded:',e.message)):null).catch(e=>{console.warn('Hosted narration fallback:',e.message);return this.locked(async()=>{const c=await current();if(c){storyDone(c);await this.persist(c);this.warm(c)}}).catch(()=>{})});
     this.ctx.waitUntil?.(task);
   }
   return r;
 }
 // Recording begins as soon as the words are final, so most screens find it finished.
 warm(r,id=r.voiceId){const n=voiceEnabled(this.env)?voiceJob(r,id)?.lines.length??0:0;for(let i=0;i<n;i++)this.ctx.waitUntil?.(this.voice(r.code,id,i).then(v=>v.going).catch(()=>{}))}
 voice(code,id,part){return this.locked(async()=>{
   const r=await this.loadRoom(code),job=voiceEnabled(this.env)?voiceJob(r,id):null,text=job?.lines[part];if(!text)reject(404,'No narration yet.');
   const key=job.key+part,saved=await this.storage.get(key);if(saved?.id===id)return {bytes:saved.bytes};
   const name=id+':'+part,going=(this.voicing??=new Map()).get(name);if(going)return {going};
   if((r[job.tries]??0)>=job.cap)reject(404,'No narration.');
   r[job.tries]=(r[job.tries]??0)+1;await this.storage.put(roomKey(code),r); // counted before it is paid for, so failures are bounded too
   const rec=record(text,r.voice,this.env);this.voicing.set(name,rec);
   const kept=rec.then(bytes=>this.locked(async()=>{
     const c=await this.loadRoom(code).catch(()=>null);if(c&&voiceJob(c,id))await this.storage.put(key,{id,bytes});
     if(c?.payer)this.ctx.waitUntil?.(chargeVoice(c.payer,text.length,this.env)); /* a clip is charged once, when it is made; replays come from storage */
   })).catch(e=>console.warn('Voice failed:',e.message)).finally(()=>this.voicing.delete(name));
   this.ctx.waitUntil?.(kept);return {going:rec};
 })}
 async voiceResponse(code,id,part,range){
   const v=await this.voice(code,id,part);if(v.bytes)return wholeSound(v.bytes,range);
   let bytes;try{bytes=await v.going}catch{reject(502,'The voice is unavailable.')}
   return wholeSound(bytes,range);
 }
 // Ends a game early: nothing is scored and nobody's character changes.
 async ended(r,vaults){r.phase='ended';r.paused=null;r.deadline=0;releaseLives(r,vaults);await this.persist(r,vaults)}
 async expire(r,vaults){
   // A continuous game moves by the clock. It is saved whenever the clock actually changed something, so an outcome
   // that was shown is never rolled again; the story is told once a chapter, never per action.
   if(live(r)){
     if(r.paused?.opening){beginIfDue(r);if(!r.paused)await this.persist(r,vaults);else return r}
     if(r.paused){if(Date.now()-r.paused.at>=7*DAY)await this.ended(r,vaults);return r}
     if(!['connect','commit'].includes(r.phase))return r;
     const rev=r.rev??0,round=r.round,was=r.phase,busy=r.players.filter(p=>p.bot&&p.actions.length).length;tick(r);playBotsLive(r);
     if(r.phase==='finished'&&was!=='finished')finishLives(r,vaults);
     if(r.round!==round||r.phase!==was)await this.tell(r,vaults);else if((r.rev??0)!==rev||r.players.filter(p=>p.bot&&p.actions.length).length!==busy)await this.persist(r,vaults);
     return r
   }
   if(r.paused){if(Date.now()>=r.deadline)await this.ended(r,vaults);return r}
   if(r.phase==='connect'&&Date.now()>=r.deadline)await this.resolved(r,vaults);
   return r
 }
 async alarm(){
   return this.locked(async()=>{
     const index=await this.cleanup();
     for(const [code,item] of Object.entries(index)){
       if(item.phase!=='connect'||item.deadline>Date.now())continue;
       const r=await this.loadRoom(code),vaults=await this.loadVaults(r);
       await this.expire(r,vaults)
     }
     await this.nextAlarm(await this.index())
   });
 }
 // Phones check in every second or so, which can keep this object on the previous version long after a deploy. When a newer
 // front asks and no game is being played, it lets itself be restarted. Rooms are in storage, so nothing is lost.
 async refresh(req){
   const want=req.headers.get('x-game-version'),mine=this.env.VERSION?.id;
   if(!want||!mine||want===mine||Date.now()-this.born<60000||!this.ctx.abort)return;
   if(Object.values(await this.index()).some(x=>x.phase==='connect'&&!x.paused))return;
   this.born=Date.now();this.locked(async()=>this.ctx.abort('new version'));
 }
 async request(req){
   const url=new URL(req.url),path=url.pathname;
   if(req.method==='GET'&&path==='/api/health')return json(200,{ok:requiredCode(this.env),hostCodeRequired:true,ai:aiEnabled(this.env),images:imageEnabled(this.env),voice:voiceEnabled(this.env),mode:'hosted-playtest'});
   if(!requiredCode(this.env))reject(503,'Hosting is not switched on.');
   // A TV waiting for a game: four letters a phone types. It only ever leads to the shared view the game's code already opens.
   if(path==='/api/tv'&&req.method==='POST'){this.limit(req,'tv',30);return json(201,{code:(this.tv??=tvPairs()).create()})}
   const tvm=/^\/api\/tv\/([A-Za-z]{4})$/.exec(path);
   if(tvm&&req.method==='GET'){const v=(this.tv??=tvPairs()).get(tvm[1]);return v?json(200,v):json(404,{error:'That TV code has run out.'})}
   if(tvm&&req.method==='POST'){this.limit(req,'tvset',30);const b=await readBody(req),c=String(b.room||'').toUpperCase(),index=await this.locked(()=>this.cleanup());if(!index[c])reject(404,'No game has that code.');
     return (this.tv??=tvPairs()).set(tvm[1],c)?json(200,{ok:true}):json(404,{error:'That TV code has run out. Look at the TV for a new one.'})}
   if(req.method==='POST'&&path==='/api/rooms'){
     this.limit(req,'create',15);const b=await readBody(req);
     // Who may start a game: someone with the host code, or someone signed in on their own phone with O credits left (the game spends them).
     const signed=b.screen===true||b.accessCode?null:readId(req.headers.get('x-blv-id'),this.env);
     if(signed?.p){if(!requiredCode(this.env))reject(503,'Hosting is not switched on.');const left=await creditsOf(signed.p,this.env);if(left===null)reject(502,'Could not read your O credits. Try again, or use a host code.');if(left<=0)reject(402,'You are out of O credits. Add some in O, then start the game.')}
     else gate(this.env,b.accessCode);
     return this.locked(async()=>{
       const index=await this.cleanup();
       const max=Math.min(50,Math.max(1,Number(this.env.MAX_PLAYTEST_ROOMS)||20));
       // Finished games do not use a spot. When it is full, the oldest lobby nobody started within an hour gives up its own.
       const open=()=>Object.values(index).filter(x=>!['finished','ended'].includes(x.phase)).length;
       if(open()>=max){const old=Object.entries(index).filter(([,x])=>x.phase==='lobby'&&x.expiresAt<=Date.now()+DAY-3600000).sort((x,y)=>x[1].expiresAt-y[1].expiresAt)[0];if(old)await this.dropRooms(index,[old[0]])}
       if(open()>=max)reject(503,'Too many games are open. Try again later.');
       let code;do{code=randomBytes(3).toString('hex').toUpperCase()}while(index[code]);
       const r=createRoom({code,hostName:b.hostName,duration:b.duration,balanced:b.balanced,christmas:b.christmas,world:b.world,fast:b.fast,screen:b.screen===true,difficulty:b.difficulty,hints:b.hints===true});
       // Started by someone signed in: what the game's AI uses is charged to that person's O credits. Started signed out: as before.
       const starter=readId(req.headers.get('x-blv-id'),this.env);if(starter?.p)r.payer=starter.p;
       r.voice=cleanVoice(b.voice);r.introId=randomUUID();r.introTries=0;if(r.screenToken){await this.persist(r);return json(201,{code,screenToken:r.screenToken})}
       const vaults={},a=await this.getAccount(vaults,b.vaultToken);attach(r.players[0],a);
       await this.persist(r,vaults);
       return json(201,{code,token:r.players[0].token,vaultToken:a.token,state:this.privateView(r,r.players[0],vaults)});
     })
   }
   // Training between games: Coin from the bank for one point on one trait.
   if(req.method==='POST'&&path==='/api/train'){
     this.limit(req,'characters',60);const b=await readBody(req);
     return this.locked(async()=>{const t=b.vaultToken,a=typeof t==='string'&&t.length>20&&t.length<=100?await this.storage.get(vaultKey(await this.storage.get(tokenKey(t)))):null;if(!a||a.token!==t)reject(403,'Sign in again to train.');
       try{train(a,String(b.id),String(b.trait))}catch(e){reject(400,e.message)}await this.storage.put(vaultKey(a.id),a);return json(200,{characters:cards(a),bank:bankOf(a)})})
   }
   // Your characters: the ones on this phone, or, signed in, the ones on your BLV ID.
   if(req.method==='POST'&&path==='/api/my-characters'){
     this.limit(req,'characters',60);const b=await readBody(req),who=readId(req.headers.get('x-blv-id'),this.env);
     return this.locked(async()=>{
       const seen={},load=async id=>id?seen[id]??=await this.storage.get(vaultKey(id)):null;
       const t=b.vaultToken,saved=typeof t==='string'&&t.length>20&&t.length<=100?await load(await this.storage.get(tokenKey(t))):null,local=saved?.token===t?saved:null;
       if(!who)return json(200,{linked:false,characters:local&&!local.owner?cards(local):[],bank:local&&!local.owner?bankOf(local):0});
       // Games already on this person's record point to the characters they played, on whichever phone that was.
       const found=[local];for(const g of ownGames(req)){const room=await this.storage.get(roomKey(g.room_code)),hits=(room?.results||[]).filter(x=>x.profile===g.character_name&&Math.abs(x.score-g.score)<.01&&x.xp===g.xp);if(hits.length===1)found.push(await load(room.players.find(x=>x.id===hits[0].playerId)?.accountId))}
       const link='blv-vault:'+who.p;let a=await load(await this.storage.get(link));for(const l of found)a=vaultForPerson(seen,who.p,a??null,l??null);
       const writes={[link]:a.id};for(const x of [a,...found])if(x){writes[vaultKey(x.id)]=x;writes[tokenKey(x.token)]=x.id}
       await this.storage.put(writes);return json(200,{linked:true,vaultToken:a.token,characters:cards(a),bank:bankOf(a)})
     })
   }
   const match=/^\/api\/rooms\/([A-Fa-f0-9]{6})(?:\/(\w+))?$/.exec(path);
   if(!match)reject(404,'Not found.');
   const code=match[1].toUpperCase(),op=match[2]||'state';
   if(req.method==='GET'&&op==='board')this.limit(req,'board',240);
   if(req.method==='GET'&&op==='scene')this.limit(req,'scene',240);
   if(req.method==='GET'&&op==='voice'){this.limit(req,'voice',150);return this.voiceResponse(code,url.searchParams.get('id'),Number(url.searchParams.get('part')??0),req.headers.get('range'))}
   if(req.method==='POST'&&op==='join')this.limit(req,'join',40);
   const b=req.method==='POST'?await readBody(req):{};
   // Provider interpretation is performed against a snapshot outside the mutation lock.
   if(req.method==='POST'&&['act','draft'].includes(op)){
     const text=description(b);
     const prep=await this.locked(async()=>{
       const r=await this.loadRoom(code),p=auth(req,r),vaults=await this.loadVaults(r);
       await this.expire(r,vaults);roundCheck(r,b);
       if(r.phase!=='connect')reject(409,'The action window is not open.');if(r.paused)reject(409,r.paused.opening?'The clock starts when the opening is over.':'The game is paused.');
       const reserved=this.reserve(r);if(reserved)await this.persist(r);
       return {snapshot:reserved??structuredClone(r),useProvider:!!reserved,round:r.round,pid:p.id}
     });
     const p=prep.snapshot.players.find(x=>x.id===prep.pid),before=prep.snapshot.aiCalls;
     const aiEnv=prep.useProvider?this.env:{...this.env,AI_MAX_CALLS:'0'};
     // A quick move or a listed trade is already understood: no AI call, no waiting, and it costs what the button says.
     const known=op!=='act'?null:b.npc?{category:'Engage',intent:'trade',npc:String(b.npc)}:b.quick===true&&opportunities(prep.snapshot,p).includes(text)?localInterpret(text,prep.snapshot,p):null;
     const result=known?known:op==='act'?await interpret(prep.snapshot,p,text,aiEnv):await interpretDeal(prep.snapshot,p,text,aiEnv);
     return this.locked(async()=>{
       const r=await this.loadRoom(code),current=auth(req,r),vaults=await this.loadVaults(r);await this.expire(r,vaults);
       const extra=prep.useProvider?prep.snapshot.aiCalls-before-1:0;if(extra>0){r.aiCalls+=extra;await this.persist(r)} // a ruling is a second call
       if(r.paused)reject(409,r.paused.opening?'The clock starts when the opening is over.':'The game is paused.');
       if(live(r)?r.phase!=='connect':r.round!==prep.round||r.phase!=='connect'||Date.now()>=r.deadline)reject(409,live(r)?'The storm is here. Nothing more can be started.':'The round has closed; submit again for the new round.');
       if(op==='draft')return json(200,{draft:result});
       if(b.preview===true)previewAction(r,current,text,result);else queueAction(r,current,text,result);await this.persist(r);
       return json(200,this.privateView(r,current,vaults))
     })
   }
   return this.locked(async()=>{
     const r=await this.loadRoom(code);
     if(req.method==='GET'&&op==='scene')return this.sceneResponse(r,url.searchParams.get('round'));
     if(req.method==='GET'&&op==='board'){
       if(r.phase==='connect'&&Date.now()>=r.deadline)await this.expire(r,await this.loadVaults(r));
       return json(200,this.boardView(r))
     }
     if(req.method==='POST'&&op==='join'){
       if(r.phase!=='lobby')reject(409,'This game has already started.');
       const vaults=await this.loadVaults(r),p=addPlayer(r,b.name),a=await this.getAccount(vaults,b.vaultToken);
       attach(p,a);await this.persist(r,vaults);if(r.players.length===3)this.warm(r,r.introId);return json(201,{code,token:p.token,vaultToken:a.token,state:this.privateView(r,p,vaults)})
     }
     // The screen that started the game may run it (start, add, remove, end a round). It only ever gets the shared view.
     const screen=!!r.screenToken&&req.headers.get('authorization')==='Bearer '+r.screenToken;
     if(screen&&!['start','christmas','remove','bot','resolve','pause','resume','begin','end'].includes(op))reject(403,'Do that on a phone.');
     const p=screen?{id:null,screen:true}:auth(req,r),vaults=await this.loadVaults(r);
     const shown=()=>json(200,screen?this.boardView(r):this.privateView(r,p,vaults));
     await this.expire(r,vaults);
     if(req.method==='GET'&&op==='state')return json(200,this.privateView(r,p,vaults));
     if(req.method!=='POST')reject(404,'Not found.');
     roundCheck(r,b);
     if(r.paused&&!['pause','resume','end','leave','begin','rename'].includes(op))reject(409,r.paused.opening?'The clock starts when the opening is over.':'The game is paused.');
     // The starter's O credits pay for this game. When they run out the game pauses for everyone until there are more.
     // Looked at when something is typed, at most once a minute; a balance that cannot be read never stops a game.
     if(op==='act'&&r.payer&&live(r)&&!r.paused&&Date.now()-(r.creditAt??0)>60000){r.creditAt=Date.now();const left=await creditsOf(r.payer,this.env);
       if(left!==null&&left<=0){pauseRoom(r,Date.now(),null);if(r.paused)r.paused.credits=true;await this.persist(r,vaults);return shown()}}
     if(op==='resume'&&r.paused?.credits){const left=await creditsOf(r.payer,this.env);if(left!==null&&left<=0)reject(402,'Still out of O credits. The one who started the game adds some in O, then anyone taps Resume.')}
     switch(op){
       // Anyone at the table can stop the clock and start it again. A pause nobody comes back to ends the game after a week.
       case 'pause':if(live(r)){if(r.paused?.opening)break;pauseRoom(r,Date.now(),screen?null:p.name);break}if(r.phase!=='connect')reject(409,'There is no round to pause.');if(!r.paused){r.paused={left:Math.max(15000,r.deadline-Date.now()),by:screen?null:p.name};r.deadline=Date.now()+7*DAY}break;
       case 'resume':if(live(r)){if(!r.paused?.opening)resumeRoom(r);break}if(r.paused){r.deadline=Date.now()+r.paused.left;r.paused=null}break;
       case 'end':host(r,p);if(!['connect','commit'].includes(r.phase))reject(409,'There is no game to end.');await this.ended(r,vaults);return shown();
       case 'leave':{if(!['connect','commit'].includes(r.phase))reject(409,'There is no game to leave.');p.left=true;p.ready=true;const next=r.players.find(x=>!x.left&&!x.bot);if(!next){await this.ended(r,vaults);return shown()}if(!r.screenToken&&r.hostId===p.id)r.hostId=next.id;break}
       case 'select':selectProfile(r,p,b.fixtureId,b.ambition);chooseVariation(vaults[p.accountId],p,b);break;
       case 'start':host(r,p);if(r.phase!=='lobby'||r.players.length<2||r.players.some(x=>!x.character))reject(400,'At least two players must select profiles.');prepareLives(r,vaults);startRoom(r,Date.now(),{opening:true});hydrateHistories(r,vaults);if(live(r))playBotsLive(r);else playBots(r);await this.tell(r,vaults);this.warm(r,r.introId);return shown();
       case 'christmas':host(r,p);if(r.phase!=='lobby')reject(409,'The game has started.');if(!b.on&&r.players.some(x=>/^christmas/.test(x.fixtureId||'')))reject(409,'Someone is playing Santa or the Elf.');r.christmas=!!b.on;break;
       case 'rename':renamePlayer(r,p,b.name);break;
       case 'ideas':refreshIdeas(r,p);break;
       case 'remove':host(r,p);removePlayer(r,b.id,screen);break;
       case 'bot':{host(r,p);if(r.phase!=='lobby')reject(409,'The game has started.');const bot=addBot(r);attach(bot,await this.getAccount(vaults,null));await this.persist(r,vaults);return shown()}
       case 'propose':for(const d of proposeAll(r,p,b))if(d.status==='pending'){if(live(r))answerBotLive(r,d);else answerBot(r,d)}break;
       case 'accept':accept(r,p,b.id);break;
       case 'counter':counter(r,p,b.id,b);break;
       case 'push':pushAboard(r,p);break;
       case 'post':holdPost(r,p,b);break;
       case 'unlockworld':if(r.phase!=='lobby')reject(409,'The game has started.');unlockWorld(vaults[p.accountId],settingOf(r));break;
       case 'decline':decline(r,p,b.id);break;
       case 'cancel':cancelAction(r,p,b.id);break;
       case 'share':shareInfo(r,p,b);break;
       case 'disclose':discloseInfo(r,p,b.id);break;
       case 'claim':claimInfo(r,p,b);break;
       case 'commit':commitAction(r,p,b.id);break;
       case 'plan':setPlan(r,p,b.route);break;
       case 'learn':setLearning(r,p,b.attribute);break;
       case 'team':joinJob(r,p,b);break;
       case 'askhelp':askHelp(r,p,b);break;
       case 'tells':setTells(r,p,b.on===true);break;
       case 'fix':fixTrouble(r,p,String(b.id));break;
       case 'offer':answerOffer(r,p,b.take===true);break;
       case 'sharenote':if(r.phase!=='connect'||!p.note)reject(409,'There is no message to share.');p.noteShared=true;break;
       case 'begin':host(r,p);beginRoom(r);playBotsLive(r);break;
       case 'commitplan':commitPlan(r,p,b.route);tick(r);if(r.phase==='finished'){finishLives(r,vaults);await this.tell(r,vaults);return shown()}break;
       case 'ready':if(live(r))reject(409,'There are no rounds in this game.');if(r.phase!=='connect')reject(409,'The round is not open.');p.ready=!!b.ready;p.left=false;break;
       case 'resolve':if(live(r))reject(409,'There are no rounds in this game.');host(r,p);if(r.phase!=='connect')reject(409,'The round is not open.');if(!r.fast&&!r.players.every(x=>x.ready)&&Date.now()<r.deadline)reject(400,'Wait until everyone is ready or time expires.');await this.resolved(r,vaults);return shown();
       default:reject(404,'Not found.')
     }
     await this.persist(r);return shown()
   })
 }
 async fetch(req){try{const res=await this.request(req);await this.refresh(req);return res}catch(e){if(e instanceof HttpError)return json(e.status,{error:e.message});return json(400,{error:e.message||'Request failed.'})}}
}
export default {
 async fetch(req,env){
   const path=new URL(req.url).pathname;
   if(!path.startsWith('/api/'))return env.ASSETS.fetch(req);
   // Answered here, not by the coordinator: a busy coordinator can keep running the previous version after a deploy.
   if(req.method==='GET'&&path==='/api/characters')return json(200,Object.fromEntries([...availableProfiles(true),...availableProfiles(true,true)].map(c=>[c.id,lobbyDetails(c)])));
   const room=()=>env.GAME.get(env.GAME.idFromName('private-playtest-v1'));
   try{const league=await hoops(req,env,path);if(league instanceof Response)return league;if(league)return json(league.status,league.data)}catch(e){console.warn('Hoops league:',e.message);return json(502,{error:'The league could not be reached. Try again.'})}
   try{
     const known=await identity(req,env,path,code=>room().fetch(new Request(new URL('/api/rooms/'+code+'/state',req.url),{headers:{authorization:req.headers.get('authorization')||''}})));
     if(known)return json(known.status,known.data);
   }catch(e){console.warn('BLV ID:',e.message);return json(502,{error:'BLV ID is unavailable. Try again.'})}
   const fresh=new Request(req);fresh.headers.delete('x-own-games');
   if(path==='/api/my-characters'&&readId(req.headers.get('x-blv-id'),env))try{const g=await identity(new Request(new URL('/api/my-games',req.url),{headers:{'x-blv-id':req.headers.get('x-blv-id')}}),env,'/api/my-games');if(g?.status===200)fresh.headers.set('x-own-games',JSON.stringify((g.data.games||[]).map(({room_code,character_name,score,xp})=>({room_code,character_name,score:Number(score),xp:Number(xp)}))))}catch(e){console.warn('BLV ID games:',e.message)}
if(env.VERSION?.id)fresh.headers.set('x-game-version',env.VERSION.id);
   return room().fetch(fresh)
 }
};
