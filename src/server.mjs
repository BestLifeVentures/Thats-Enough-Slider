import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, unlinkSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve,dirname } from 'node:path';
import { availableProfiles,lobbyDetails } from './characters.mjs';
import { tvPairs } from './tv.mjs';
import { createRoom,addPlayer,renamePlayer,refreshIdeas,selectProfile,startRoom,proposeAll,accept,counter,pushAboard,holdPost,decline,queueAction,previewAction,commitAction,cancelAction,tick,commitPlan,pauseRoom,resumeRoom,beginRoom,beginIfDue,shareInfo,discloseInfo,claimInfo,setPlan,setLearning,setTells,askHelp,joinJob,fixTrouble,answerOffer,resolveRound,view,fail,applyHelp } from './engine.mjs';
import { interpret,interpretDeal,narrate,aiEnabled,direct,judgeHelp } from './ai.mjs';
import { applyTurn } from './master.mjs';
import { addBot,playBots,playBotsLive,answerBot,seatBots } from './bots.mjs';
import { imageEnabled } from './image.mjs';
import { reserveScene,sameScene,renderScene,decodeImage,sceneView } from './scene.mjs';
import { bankView,accountFor,attach,owned,chooseVariation,prepareLives,hydrateHistories,finishLives } from './vault.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const stateFile=process.env.STATE_FILE||resolve(root,'data/rooms.json');
const rooms=new Map();const resolving=new Set();let vaults={};
try{const stored=JSON.parse(readFileSync(stateFile,'utf8'));vaults=stored.vaults||{};for(const r of (Array.isArray(stored)?stored:stored.rooms))rooms.set(r.code,r)}catch(e){if(e.code!=='ENOENT')console.warn('Could not read stored rooms:',e.message)}
function save(){mkdirSync(dirname(stateFile),{recursive:true});writeFileSync(stateFile+'.tmp',JSON.stringify({rooms:[...rooms.values()],vaults}));renameSync(stateFile+'.tmp',stateFile)}
function privateView(room,p){return {...view(room,p),sceneImage:sceneView(room),vault:owned(vaults[p.accountId]||{variations:[]}),bank:{...bankView(vaults[p.accountId]),banked:p.banked??null},ai:aiEnabled()}}
function respond(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body))}
const sceneFile=code=>resolve(dirname(stateFile),'scenes',code+'.png');
function startScene(room){
 const prior=room.sceneImage,job=reserveScene(room);save();
 if(prior?.id!==room.sceneImage?.id)try{unlinkSync(sceneFile(room.code))}catch(e){if(e.code!=='ENOENT')console.warn('Scene cleanup fallback:',e.message)}
 if(!job)return;
 // Never wait for media; discard stale responses after round/phase changes.
 void renderScene(job).then(b64=>{
   if(!sameScene(room,job))return;
   const file=sceneFile(room.code);mkdirSync(dirname(file),{recursive:true});writeFileSync(file+'.tmp',decodeImage(b64).bytes);renameSync(file+'.tmp',file);
   room.sceneImage.status='ready';save();
 }).catch(e=>{console.warn('Scene illustration fallback:',e.message);if(sameScene(room,job)){room.sceneImage.status='unavailable';save()}})
}
function getRoom(code){const r=rooms.get(String(code).toUpperCase());if(!r)fail('Room not found. Check the room code.');return r}
function auth(req,room){const token=(req.headers.authorization||'').replace(/^Bearer /,'');const p=room.players.find(x=>x.token===token);if(!p)fail('Your player session is invalid.');return p}
function host(room,p){if(room.hostId!==p.id)fail('Only the host can do that.')}
async function body(req){let str='';for await(const chunk of req){str+=chunk.toString();if(str.length>22000)fail('Request too large.')}return str?JSON.parse(str):{}}
async function advance(room){
 if(resolving.has(room.code)||room.phase!=='connect')return;
 resolving.add(room.code);
 try{seatBots(room);resolveRound(room);finishLives(room,vaults);playBots(room);startScene(room);
   await tell(room);
 }finally{resolving.delete(room.code)}
}
// Optional enhancement, not required to advance game. Never overwrite a newer round.
async function tell(room){
   const marker=room.story.length,round=room.round;
   try{const raw=await direct(room);if(raw&&room.round===round&&room.story.length===marker){applyTurn(room,raw);save()}}catch(e){console.warn('Game master skipped:',e.message)}
   try{const story=await narrate(room);if(room.story.length===marker){if(story!==room.story[marker-1])(room.narrations??=[]).push(story);room.story[marker-1]=story;save()}}catch(e){console.warn('Narration fallback:',e.message)}
   if(room.phase==='finished'&&(room.rules??1)>=3&&!room.helpAsked){room.helpAsked=true;try{const awards=await judgeHelp(room);if(awards&&applyHelp(room,awards))save()}catch(e){console.warn('Helpfulness kept as recorded:',e.message)}}
}
// Continuous games move by the clock: nothing to close by hand. Practice players start something whenever they are free.
function expire(room){
 if((room.rules??1)>=3){beginIfDue(room);const was=room.phase,rev=room.rev??0;tick(room);playBotsLive(room);if(room.phase==='finished'&&was!=='finished')finishLives(room,vaults);if((room.rev??0)!==rev)save();return}
 if(room.phase==='connect'&&Date.now()>=room.deadline)void advance(room)}
const tv=tvPairs();
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');const path=url.pathname;
  if(req.method==='GET'&&path==='/api/characters')return respond(res,200,Object.fromEntries([...availableProfiles(true),...availableProfiles(true,true)].map(c=>[c.id,lobbyDetails(c)])));
  if(req.method==='GET'&&path==='/api/health')return respond(res,200,{ok:true,ai:aiEnabled(),images:imageEnabled(),mode:'prototype'});
  if(path==='/api/tv'&&req.method==='POST')return respond(res,201,{code:tv.create()});
  const tvm=/^\/api\/tv\/([A-Za-z]{4})$/.exec(path);
  if(tvm&&req.method==='GET'){const v=tv.get(tvm[1]);return v?respond(res,200,v):respond(res,404,{error:'That TV code has run out.'})}
  if(tvm&&req.method==='POST'){const b=await body(req);if(!rooms.has(String(b.room||'').toUpperCase()))return respond(res,404,{error:'No game has that code.'});return tv.set(tvm[1],b.room)?respond(res,200,{ok:true}):respond(res,404,{error:'That TV code has run out. Look at the TV for a new one.'})}
  if(req.method==='POST'&&path==='/api/rooms'){const b=await body(req);let code;do{code=randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code));const r=createRoom({...b,code,rules:undefined});const account=accountFor(vaults,b.vaultToken);attach(r.players[0],account);rooms.set(code,r);save();return respond(res,201,{code,token:r.players[0].token,vaultToken:account.token,state:privateView(r,r.players[0])})}
  const match=/^\/api\/rooms\/([A-Fa-f0-9]{6})(?:\/(\w+))?$/.exec(path);
  if(match){const room=getRoom(match[1]);const op=match[2]||'state';expire(room);
    if(req.method==='GET'&&op==='board')return respond(res,200,{...view(room),sceneImage:sceneView(room),ai:aiEnabled()});
    if(req.method==='GET'&&op==='scene'){const info=sceneView(room),file=sceneFile(room.code);if(info?.status!=='ready'||String(info.round)!==url.searchParams.get('round')||!existsSync(file))return respond(res,404,{error:'Scene illustration unavailable.'});res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff'});return res.end(readFileSync(file));}
    if(req.method==='POST'&&op==='join'){const b=await body(req);const p=addPlayer(room,b.name);const account=accountFor(vaults,b.vaultToken);attach(p,account);save();return respond(res,201,{code:room.code,token:p.token,vaultToken:account.token,state:privateView(room,p)})}
    const p=auth(req,room);
    if(req.method==='GET'&&op==='state')return respond(res,200,privateView(room,p));
    if(req.method!=='POST')return respond(res,404,{error:'Not found.'});
    const b=await body(req);
    if(b.expectedRound!==undefined&&b.expectedRound!==room.round)return respond(res,409,{error:'The round has changed. Review the new scene and try again.'});
    switch(op){
      case 'select':{const snapshot=structuredClone(p);try{selectProfile(room,p,b.fixtureId,b.ambition);chooseVariation(vaults[p.accountId],p,b)}catch(e){Object.assign(p,snapshot);throw e}break}
      case 'start':host(room,p);if(room.phase!=='lobby'||room.players.length<2||room.players.some(x=>!x.character))fail('At least two players must select profiles.');prepareLives(room,vaults);startRoom(room,Date.now(),{opening:true});hydrateHistories(room,vaults);playBots(room);startScene(room);void tell(room);break;
      case 'draft':{if(room.phase!=='connect'||typeof b.text!=='string'||b.text.length>1000)fail('Enter your proposed terms.');const draft=await interpretDeal(room,p,b.text);return respond(res,200,{draft});}
      case 'bot':host(room,p);if(room.phase!=='lobby')fail('The game has started.');attach(addBot(room),accountFor(vaults,null));break;
      case 'propose':for(const d of proposeAll(room,p,b))if(d.status==='pending')answerBot(room,d);break;
      case 'accept':accept(room,p,b.id);break;
      case 'counter':counter(room,p,b.id,b);break;
      case 'push':pushAboard(room,p);break;
      case 'post':holdPost(room,p,b);break;
      case 'decline':decline(room,p,b.id);break;
      case 'act':{if(typeof b.text!=='string'||!b.text.trim()||b.text.length>1000)fail('Describe an action (1–1000 characters).');const intendedRound=room.round;const raw=await interpret(room,p,b.text);if(room.round!==intendedRound)fail('The round has closed; submit again for the new round.');if(b.preview===true)previewAction(room,p,b.text,raw);else queueAction(room,p,b.text,raw);break}
      case 'commit':commitAction(room,p,b.id);break;
      case 'begin':host(room,p);beginRoom(room);break;
      case 'rename':renamePlayer(room,p,b.name);break;
      case 'ideas':refreshIdeas(room,p);break;
      case 'commitplan':commitPlan(room,p,b.route);break;
      case 'pause':pauseRoom(room,Date.now(),p.name);break;
      case 'resume':resumeRoom(room);break;
      case 'cancel':cancelAction(room,p,b.id);break;
      case 'share':shareInfo(room,p,b);break;
      case 'disclose':discloseInfo(room,p,b.id);break;
      case 'claim':claimInfo(room,p,b);break;
      case 'plan':setPlan(room,p,b.route);break;
      case 'learn':setLearning(room,p,b.attribute);break;
       case 'team':joinJob(room,p,b);break;
       case 'askhelp':askHelp(room,p,b);break;
       case 'tells':setTells(room,p,b.on===true);break;
       case 'fix':fixTrouble(room,p,String(b.id));break;
       case 'offer':answerOffer(room,p,b.take===true);break;
      case 'ready':if(room.phase!=='connect')fail('The round is not open.');p.ready=!!b.ready;break;
      case 'resolve':host(room,p);if(!room.fast&&!room.players.every(x=>x.ready)&&Date.now()<room.deadline)fail('Wait until everyone is ready or time expires.');await advance(room);break;
      default:return respond(res,404,{error:'Not found.'});
    }
    save();return respond(res,200,privateView(room,p));
  }
  if(req.method!=='GET')return respond(res,404,{error:'Not found.'});
  const files={'/tv':['tv/index.html','text/html'],'/tv/':['tv/index.html','text/html'],'/':['index.html','text/html'],'/index.html':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/styles.css':['styles.css','text/css']};
  const asset=/^\/art\/characters\/(kai|maya|ellis|joe|austin|fiona|santa|elf)\.webp$/.exec(path);const file=files[path]||(asset?['art/characters/'+asset[1]+'.webp','image/webp']:{'/art/logo.webp':['art/logo.webp','image/webp'],'/art/island.webp':['art/island.webp','image/webp'],'/art/christmas.webp':['art/christmas.webp','image/webp'],'/art/northpole.jpg':['art/northpole.jpg','image/jpeg'],...Object.fromEntries(['letters','shop','bench','sleigh'].map(n=>['/art/np-'+n+'.png',['art/np-'+n+'.png','image/png']])),...Object.fromEntries(['north','sleigh','ferry','plane'].map(n=>['/art/end-'+n+'.webp',['art/end-'+n+'.webp','image/webp']])),'/art/scribble.jpg':['art/scribble.jpg','image/jpeg'],'/art/icon-512.png':['art/icon-512.png','image/png'],'/fonts/Fredoka-500-latin.woff2':['fonts/Fredoka-500-latin.woff2','font/woff2']}[path]);if(!file){res.writeHead(404);return res.end('Not found')}
  res.writeHead(200,{'Content-Type':file[1]+(file[1].startsWith('image/')?'':'; charset=utf-8'),'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});res.end(readFileSync(resolve(root,'public',file[0])));
 }catch(e){respond(res,400,{error:e.message||'Request failed.'})}
});
setInterval(()=>{for(const room of rooms.values())expire(room)},500).unref();
const port=Number(process.env.PORT||3000);server.listen(port,'0.0.0.0',()=>console.log('World 001 prototype: http://localhost:'+port));
