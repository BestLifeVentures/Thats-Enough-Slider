const el=document.querySelector('#app');
const toast=document.querySelector('#toast');
let session=JSON.parse(sessionStorage.getItem('world-session')||'null');let vaultToken=localStorage.getItem('world-vault')||'';
const room=k=>{const c=(new URLSearchParams(location.search).get(k)||'').toUpperCase();return /^[A-F0-9]{6}$/.test(c)?c:null};
const boardCode=room('board')||new URLSearchParams(location.search).get('board');
let joinCode=room('join');
// A phone that closed the page can come back as the same player instead of joining twice.
let last=null;try{last=JSON.parse(localStorage.getItem('world-last')||'null')}catch{}
if(joinCode&&session&&session.code!==joinCode)session=null;
let actionDraft='',state=null,tab='board',chart='capabilities',busy=false,askProblem='',mic=null,dealForm=null,selectedPublic=null,preview=null,details={},lastPoll=0,needsRender=false,autoVoice=false,heard=null,asking=false;
const sound=typeof Audio==='function'?new Audio():{paused:true,ended:true,pause(){},play:async()=>{}};sound.onended=sound.onpause=()=>paintVoice();
let deviceVoice=false;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n??0).toLocaleString(undefined,{maximumFractionDigits:2});
const me=()=>state?.me;
const isHost=()=>state?.hostId===me()?.id;
const html=(strings,...values)=>strings.reduce((a,s,i)=>a+s+(i<values.length?values[i]:''),'');
const button=(text,action,cls='secondary',extra='')=>'<button type="button" class="btn '+cls+'" data-act="'+action+'" '+extra+'>'+text+'</button>';
const options=(list,selected)=>list.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+esc(t)+'</option>').join('');
const opt=(name,list,selected)=>'<select name="'+name+'">'+options(list,selected)+'</select>';
const label=(text,field)=>'<label>'+text+field+'</label>';
const pill=(text,cls='')=>'<span class="pill '+cls+'">'+text+'</span>';
const portrait=(path,name,cls='avatar')=>/^\/art\/characters\/(kai|maya|ellis|joe|austin|fiona|santa|elf)\.webp$/.test(path||'')?'<img class="'+cls+'" src="'+esc(path)+'" alt="'+esc(name)+'" decoding="async">':'<span class="'+cls+' portrait-placeholder" aria-hidden="true">'+esc((name||'?').charAt(0))+'</span>';

function notify(message){toast.textContent=message;toast.hidden=false;setTimeout(()=>toast.hidden=true,4200)}
async function request(path,method='GET',payload,token=session?.token){
 const res=await fetch(path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(payload?{'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined});
 const data=await res.json();if(!res.ok)throw new Error(data.error||'Request failed.');return data;
}
async function mutate(op,payload={}){if(busy)return false;busy=true;try{state=await request('/api/rooms/'+session.code+'/'+op,'POST',{...payload,expectedRound:state?.round});render();return true;}catch(e){askProblem=op==='act'?e.message:'';if(op!=='act')notify(e.message);return false;}finally{busy=false}}
function saveSession(name){
 sessionStorage.setItem('world-session',JSON.stringify(session));last={...session,name};localStorage.setItem('world-last',JSON.stringify(last));
 if(joinCode){joinCode=null;history.replaceState(null,'','/')}
}
async function comeBack(){
 busy=true;try{const next=await request('/api/rooms/'+last.code+'/state','GET',null,last.token);session={code:last.code,token:last.token};state=next;saveSession(last.name);render()}
 catch(e){last=null;localStorage.removeItem('world-last');render();notify('That game is over. Join again or start a new one.')}finally{busy=false}
}
// The join code as a picture: drawn by the same pinned library the other games use. The typed code always works without it.
const joinLink=()=>location.origin+'/?join='+state.code;
let qrFor=null,qrSvg='';
async function drawQr(){
 const link=joinLink();if(qrFor!==link){
  try{
   if(!window.qrcode)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
   const q=window.qrcode(0,'M');q.addData(link);q.make();qrSvg=q.createSvgTag({cellSize:8,margin:2,scalable:true});qrFor=link;
  }catch{return}
 }
 const box=document.querySelector('[data-qr]');if(box&&!box.firstChild)box.innerHTML=qrSvg;
}
const qrBox=()=>'<div class="qrbox" data-qr role="img" aria-label="QR code to join this game">'+(qrFor===joinLink()?qrSvg:'')+'</div>';
async function enter(op,body){
 busy=true;try{const response=await request(op==='create'?'/api/rooms':'/api/rooms/'+body.code+'/join','POST',{...body,vaultToken},null);vaultToken=response.vaultToken;localStorage.setItem('world-vault',vaultToken);session={code:response.code,token:response.token};saveSession(body.name||body.hostName);state=response.state;render();scrollTo(0,0)}catch(e){notify(e.message)}finally{busy=false}
}
// BLV ID: one tap, and the games you play stay on your record. The phone keeps a signed note, never a BLV session.
let blv=null,claimed='',claiming=false,claimAt=0,games=null;
const signedOutAt=()=>Number((String(document.cookie||'').match(/(?:^|; )blv_out=(\d+)/)||[])[1])||0;
try{blv=JSON.parse(localStorage.getItem('world-blv')||'null');if(blv&&blv.at<signedOutAt()){blv=null;localStorage.removeItem('world-blv')}}catch{}
const blvPost=(path,body,token)=>fetch(path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(blv?{'X-BLV-Id':blv.id}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});
const isSaved=()=>!!session&&claimed===session.token+':finished';
function paintBlv(){
 const b=document.querySelector('#blv');if(!b)return;b.hidden=!!boardCode;b.className=blv?'on':'';b.textContent=blv?'✓ '+blv.name.split(' ')[0]:'Sign in with BLV ID';
 b.title=blv?'Your games are saved to your BLV ID':'';
 if(blv)for(const i of document.querySelectorAll('[name=name],[name=hostName]'))if(!i.value)i.value=blv.name;
}
async function useCode(code,quiet){
 try{const r=await blvPost('/api/signin',{code}),d=await r.json();if(!r.ok)throw new Error(d.error);
  blv={id:d.id,name:d.name,at:Date.now()};localStorage.setItem('world-blv',JSON.stringify(blv));claimed='';games=null;paintBlv();void drawGames();void claim(true);if(!quiet)notify('Signed in as '+d.name+'.');
 }catch(e){if(!quiet)notify(e.message||'Sign-in did not work. Try again.')}
}
function signIn(){location.href='https://bestlifeventures.com/play/sign-in/?return='+encodeURIComponent(location.origin+'/'+(joinCode?'?join='+joinCode:''))}
// Puts this seat on the signed-in person's record: once while playing, once more when the game is finished.
async function claim(now){
 if(!blv||!session||!state?.me||boardCode||claiming)return;const want=session.token+(state.phase==='finished'?':finished':':playing');
 if(claimed===want||!now&&Date.now()-claimAt<8000)return;claiming=true;claimAt=Date.now();
 try{const r=await blvPost('/api/rooms/'+session.code+'/claim',{},session.token),d=await r.json();
  if(r.status===401&&/BLV ID/.test(d.error||'')){blv=null;localStorage.removeItem('world-blv');paintBlv()}
  else if(r.ok&&d.ok){claimed=want;games=null}
  else if(r.ok){claimed=want+':no';notify(d.why==='other_seat'?'You already have another player in this game on your record.':'This player is already on someone else’s record.')}
 }catch{}finally{claiming=false}
 if(state?.phase==='finished')render();
}
const recordCard=()=>boardCode?'':'<section class="card stack"><h2>Your record</h2>'+(!blv?'<p class="muted">Sign in and this game stays on your BLV ID.</p>'+button('Sign in with BLV ID','blv',''):isSaved()?'<p>Saved to your BLV ID, '+esc(blv.name)+'.</p>':claimed.endsWith(':no')?'<p class="muted">This game is not on your record.</p>':'<p class="muted">Saving to your BLV ID…</p>')+'</section>';
async function drawGames(){
 if(!blv||state||boardCode)return;if(!games)try{const r=await blvPost('/api/my-games');if(!r.ok)return;games=(await r.json()).games}catch{return}
 const box=document.querySelector('[data-games]');if(!box||!games?.length)return;
 box.innerHTML='<section class="card"><h2>Your games</h2>'+games.map(g=>'<div class="line row"><div><strong>'+esc(g.character_name||'Player')+'</strong><br><small>'+new Date(g.finished_at).toLocaleDateString()+' · '+(g.escaped?'Reached safety':'Did not reach safety')+'</small></div><div style="text-align:right"><strong>#'+g.place+' of '+g.players+'</strong><br><small>'+fmt(g.score)+' pts</small></div></div>').join('')+'</section>';
}
// Signed in on another BLV page already? Ask quietly in a hidden frame; nobody is moved or prompted.
function askHub(){
 const tried=Number(sessionStorage.getItem('world-hub'))||0;
 if(blv||boardCode||location.protocol!=='https:'||!String(location.hostname).endsWith('.bestlifeventures.com')||window.self!==window.top||Date.now()-tried<1800000)return;
 sessionStorage.setItem('world-hub',Date.now());
 const f=document.createElement('iframe');f.setAttribute('aria-hidden','true');f.tabIndex=-1;f.style.cssText='position:absolute;width:0;height:0;border:0;visibility:hidden';
 const done=()=>{clearTimeout(t);removeEventListener('message',on);f.remove()},t=setTimeout(done,7000);
 const on=e=>{if(e.origin!=='https://bestlifeventures.com'||e.source!==f.contentWindow||e.data?.type!=='blv-sso')return;done();if(e.data.blv_code)void useCode(e.data.blv_code,true)};
 addEventListener('message',on);f.src='https://bestlifeventures.com/sso?frame=1&origin='+encodeURIComponent(location.origin);document.body.appendChild(f);
}
function startBlv(){
 const u=new URLSearchParams(location.search),code=u.get('blv_code'),said=u.get('blv_sso');
 if(code||said){u.delete('blv_code');u.delete('blv_sso');history.replaceState(null,'','/'+(u.size?'?'+u:''));sessionStorage.setItem('world-hub',Date.now())}
 paintBlv();if(code)void useCode(code);else askHub();
}
function clock(){const seconds=Math.max(0,Math.ceil((state?.deadline-Date.now())/1000)||0);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}
// The real narrator when the server has one; the device's own voice only when it does not.
const voiceOn=()=>!sound.paused&&!sound.ended||deviceVoice;
let voiceLoading=false;
const voiceLabel=()=>voiceLoading?'Getting the narrator…':voiceOn()?'Stop':boardCode&&!autoVoice?'Turn on the narrator':'Read aloud';
function paintVoice(){document.querySelectorAll('[data-act=narrate]').forEach(b=>b.textContent=voiceLabel())}
function quiet(){sound.pause();voiceLoading=false;autoVoice=false;if(deviceVoice)speechSynthesis.cancel();deviceVoice=false;paintVoice()}
function deviceRead(){if(!window.speechSynthesis)return notify('The voice is unavailable. Read it aloud.');const u=new SpeechSynthesisUtterance(state.story);u.rate=.95;u.onend=()=>{deviceVoice=false;paintVoice()};deviceVoice=true;speechSynthesis.speak(u);paintVoice()}
async function speak(){
 const url=state?.voice?.url;if(!url)return state?.voicePending?notify('The narrator is still writing. One moment.'):deviceRead();
 heard=url;voiceLoading=true;paintVoice();try{sound.src=url;await sound.play()}catch(e){if(e.name==='NotAllowedError'){autoVoice=false;heard=null}else if(e.name!=='AbortError')deviceRead()}voiceLoading=false;paintVoice();
}
// The shared screen reads each new story by itself once someone has turned the narrator on.
function followStory(){if(boardCode&&autoVoice&&state?.voice?.url&&state.voice.url!==heard)void speak()}
const joinForm=()=>'<form id="join" class="card stack"><h2>'+(joinCode?'Join game '+joinCode:'Join a game')+'</h2>'+(joinCode?'<input type="hidden" name="code" value="'+joinCode+'">':label('Room code','<input name="code" maxlength="6" pattern="[A-Fa-f0-9]{6}" placeholder="A1B2C3" required autocomplete="off" style="text-transform:uppercase">'))+label('Your name','<input name="name" placeholder="Name" required maxlength="30" autocomplete="given-name">')+'<button class="btn'+(joinCode?'':' secondary')+'">Join room</button>'+(joinCode?'':button('Show on this TV or laptop','tv','ghost'))+'</form>';
const backCard=()=>last&&(!joinCode||last.code===joinCode)?'<section class="card stack"><h2>Back to game '+esc(last.code)+'</h2>'+button('Continue as '+esc(last.name||'yourself'),'back','')+'</section>':'';
function landing(){
 if(joinCode)return '<div class="stack"><section class="hero island"><div class="eyebrow">You are invited</div><h1>The Last<br>Departure.</h1><p>An island in crisis. Talk, trade and act together to get everyone out.</p></section>'+backCard()+joinForm()+button('This is the TV: just show the game','tv','ghost')+'</div>';
 return html`<div class="stack"><section class="hero island"><div class="eyebrow">A game about people</div><h1>The Last<br>Departure.</h1><p>An island in crisis. Different lives. One shared destination. Negotiate, act and discover what changes when you work together.</p></section>
 ${backCard()}<div class="grid"><form id="create" class="card stack"><h2>Host a game</h2>${label('Your name','<input name="hostName" placeholder="Name" required maxlength="30">')}${label('Host code','<input name="accessCode" type="password" maxlength="500" autocomplete="off">')}${label('Narrator',opt('voice',[['draco','Draco'],['athena','Athena'],['zeus','Zeus'],['orion','Orion'],['luna','Luna']],'draco'))}${label('Duration',opt('duration',[[30,'30 minutes'],[45,'45 minutes'],[60,'60 minutes']],45))}<label class="check"><input type="checkbox" name="balanced" checked> Balanced · stronger characters get harder goals</label><label class="check"><input type="checkbox" name="christmas"> Christmas characters · Santa and Elf</label><label class="check"><input type="checkbox" name="fast"> Quick test · 2-minute rounds</label><button class="btn">Create room</button></form>
 <form id="join" class="card stack"><h2>Join a game</h2>${label('Room code','<input name="code" maxlength="6" pattern="[A-Fa-f0-9]{6}" placeholder="A1B2C3" required style="text-transform:uppercase">')}${label('Your name','<input name="name" placeholder="Name" required maxlength="30">')}<button class="btn secondary">Join room</button></form></div>
 <div data-games></div><p class="footer">Private test. Characters and rules may still change.</p></div>`;
}
function lobby(){
 const mine=state.players.find(p=>p.id===me()?.id),selected=me()?.character;
 const card=r=>{const count=state.players.filter(p=>p.fixtureId===r.id&&p.id!==me()?.id).length,disabled=count>=(state.christmas?2:1);return '<button class="profile-button '+(mine?.fixtureId===r.id?'selected':'')+'" data-act="profile" data-id="'+r.id+'">'+portrait(r.portrait,r.name,'selector-portrait')+'<span class="selector-caption"><strong>'+esc(r.name)+'</strong><small>'+(mine?.fixtureId===r.id?'Selected':disabled?'Taken':count?'One other life in play':'Available')+'</small></span></button>'};
 const named=state.roster.filter(r=>r.collection!=='Guest'),guests=state.roster.filter(r=>r.collection==='Guest');
 return html`<div class="stack"><section class="hero"><div class="row"><div><div class="eyebrow">Room code</div><h1>${state.code}</h1></div>${pill(state.players.length+'/12 joined','good')}</div><p>Point a phone camera here to join. Everyone plays on their own phone.</p>${qrBox()}<div class="top-actions">${button('Send the link','invite','')}${button('Open shared screen','shared')}</div></section>
 <div class="split"><section class="card stack"><h2>Choose a character</h2>
 ${state.vault?.length?'<div class="stack"><h3>Continue a life</h3>'+state.vault.map(v=>'<div class="card flat stack"><div class="row"><div class="person-line">'+portrait(v.portrait,v.name)+'<div><strong>'+esc(v.name)+'</strong><br><small>Level '+v.level+' · '+fmt(v.wealth)+' wealth</small></div></div>'+button(me()?.variationId===v.id?'Selected':'Continue','continue',me()?.variationId===v.id?'':'secondary','data-id="'+v.id+'" '+(v.active||!state.roster.some(r=>r.id===v.fixtureId)?'disabled':''))+'</div>'+button('Retire and restart','retire','ghost','data-id="'+v.id+'" '+(v.active||!state.roster.some(r=>r.id===v.fixtureId)?'disabled':''))+'</div>').join('')+'</div>':''}<h3>Start a new life</h3><div class="character-grid">${named.map(card).join('')}</div>${guests.length?'<details class="extra-profiles" '+(state.players.length>6&&!state.christmas?'open':'')+'><summary>Extra-seat playtest guests</summary><div class="character-grid">'+guests.map(card).join('')+'</div></details>':''}
 ${selected?'<section class="card flat stack"><div class="row"><h3>'+esc(selected.name)+'</h3>'+pill(fmt(selected.startingCoin)+' base Coin')+'</div><p>'+esc(selected.background)+'</p><small>Development opportunity: '+esc(selected.development||'')+'</small></section>':''}
 ${selected?'<div class="row"><div><small>Ambition</small><br><strong>'+esc(me().ambition)+'</strong></div>'+button('Change','ambition','ghost')+'</div>':''}
 </section><section class="card stack"><h2>The table</h2>${state.players.map(p=>'<div class="row line"><strong>'+esc(p.name)+'</strong><div class="row">'+pill(p.profile?esc(p.profile):'Choosing')+(isHost()&&p.id!==me().id?button('Remove','remove','ghost small','data-id="'+p.id+'" aria-label="Remove '+esc(p.name)+'"'):'')+'</div></div>').join('')}${isHost()?button(state.christmas?'Remove Santa and Elf':'Add Santa and Elf','christmas','ghost'):''}${isHost()&&state.players.length<12?button('Add a practice player','bot','ghost'):''}${isHost()&&state.players.length<3?'<small>You need at least 3. Practice players are run by the game, so you can try it alone.</small>':''}${state.players.some(p=>!p.profile)?'<small class="waiting">Waiting for '+state.players.filter(p=>!p.profile).map(p=>p.id===me()?.id?'you':esc(p.name)).join(', ')+' to choose a character.</small>':''}${isHost()?button('Start world','start','',state.players.length<3||state.players.some(p=>!p.profile)?'disabled':''):'<p class="muted">Waiting for the host to start.</p>'}</section></div>
 ${button('Leave this device session','leave','ghost')}</div>${previewModal()}${ambitionModal()}`;
}
// Right after a character is chosen. The numbers match the personal goal in the engine; a higher level can ask for a little more.
let askAmbition=false;
const AMBITIONS=[['Steady','The easy goal',1,6],['Balanced','The middle goal',3,10],['Ambitious','The hard goal',5,14]];
function ambitionModal(){
 if(!askAmbition||!me()?.character)return '';
 return '<div class="modal-shade"></div><div class="modal stack preview ambitions" role="dialog" aria-modal="true" aria-label="Choose your ambition"><h2>How ambitious is '+esc(me().character.name)+'?</h2><p class="muted">A personal goal, on top of getting off the island.</p>'+AMBITIONS.map(([k,t,n,pts])=>'<button type="button" class="ambition '+k.toLowerCase()+'" data-act="setambition" data-id="'+k+'"><strong>'+k+'</strong><span>'+t+': at least '+n+' successful action'+(n>1?'s':'')+'</span><b>'+pts+' points</b></button>').join('')+'</div>';
}
function previewModal(){
 const r=state.roster?.find(x=>x.id===preview),a=details[preview];if(!r||!a)return '';
 const mine=me()?.fixtureId===r.id||state.players.find(p=>p.id===me()?.id)?.fixtureId===r.id,taken=state.players.filter(p=>p.fixtureId===r.id&&p.id!==me()?.id).length>=(state.christmas?2:1);
 const row=(t,list)=>'<div class="line"><small>'+t+'</small><div class="row wrap" style="justify-content:flex-start;margin-top:6px">'+list.map(x=>pill(esc(x))).join('')+'</div></div>';
 return '<div class="modal-shade" data-act="closepreview"></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="'+esc(r.name)+'"><div class="public-hero">'+portrait(r.portrait,r.name,'public-portrait')+'<div><h2>'+esc(r.name)+'</h2><small>Starts with '+fmt(a.coin)+' Coin</small></div></div><p>'+esc(a.background)+'</p>'+(a.charts?'<div class="chart-tabs">'+['capabilities','personality','motivations'].map(k=>button(k[0].toUpperCase()+k.slice(1),'chart',k===chart?'':'ghost','data-id="'+k+'"')).join('')+'</div>'+radar(a.charts[chart]):'')+row('Best at',a.strengths)+row('By nature',a.nature)+row('Cares most about',a.cares)+row('Works best by',a.styles)+'<div class="line"><small>Room to grow</small><p style="margin:6px 0 0">'+esc(a.development)+'</p></div><div class="preview-actions">'+button(mine?'Keep '+esc(r.name):taken?'Taken':'Choose '+esc(r.name),mine?'closepreview':'choose','','data-id="'+r.id+'" '+(taken&&!mine?'disabled':''))+button('Back','closepreview','ghost')+'</div></div>';
}
// Sections that open with a tap. What a player opened stays open while the page refreshes itself.
const folds=new Set(['goals']);
const sec=(icon,title,extra='')=>'<header class="sec"><span aria-hidden="true">'+icon+'</span><h2>'+title+'</h2>'+extra+'</header>';
const fold=(id,title,extra,body,open=false)=>'<details class="fold" data-fold="'+id+'" '+(open||folds.has(id)?'open':'')+'><summary><span>'+title+'</span>'+(extra||'')+'</summary><div class="stack">'+body+'</div></details>';
// Between rounds: what you did, what came of it, what moved. Round 1 explains the game instead.
let recapSeen=sessionStorage.getItem('world-recap')||'',recapAgain=false,npcDeal=null;
const recapKey=()=>state.code+':'+state.round;
const MARK={exceptional:'★',success:'✓',partial:'~',failure:'✗',complication:'!',unavailable:'–',skipped:'–'};
// Pictures first: one icon per way out and per kind of action, points as dots, and short chips for what changed.
const WAY={ferry:'⛴️',rescue:'📻',air:'🛩️',shelter:'⛰️'};
const wayIcon=r=>WAY[r?.id]||(r?.invented?'💡':'🛟');
const DO={advance:'🔨',discover:'🔎',contact:'💬',acquire:'📦',protect:'🛡️',passage:'🎟️',activate:'🔑',develop:'📘',invent:'💡',trade:'🤝',improvise:'✨'};
const doIcon=a=>['advance','protect','passage'].includes(a.intent)&&WAY[a.target]||DO[a.intent]||'✨';
const guess=t=>/^(Investigate)/.test(t)?'🔎':/^Acquire/.test(t)?'📦':/^Negotiate/.test(t)?'💬':/^(Practice|Learn|Reflect)/.test(t)?'📘':/^Organize/.test(t)?'🔑':'🔨';
const dots=(left,total,small)=>'<span class="dots'+(small?' small':'')+'" role="img" aria-label="'+left+' of '+total+' action points">'+Array.from({length:total},(_,i)=>'<i class="'+(i<left?'on':'')+'"></i>').join('')+'</span>';
const cost=n=>'<span class="cost" aria-label="Costs '+n+' action point'+(n===1?'':'s')+'">−'+n+'<i></i></span>';
const usedPoints=()=>me().actions.reduce((n,a)=>n+a.ap,0);
const chip=(t,cls='')=>'<span class="chip '+cls+'">'+esc(t)+'</span>';
// The long sentences stay under Details; a chip says the same thing in a few words.
const SHORT=[[/^([A-Z][A-Za-z]+) \+(\d+)$/,m=>['⬆ '+m[1],'']],[/^You learned: /,()=>['🔑 New secret','new']],[/^Discovered a new private opportunity: (.+)\.$/,m=>['🗺️ Found '+m[1],'new']],
 [/^You earned (\d+) Coin/,m=>['🪙 +'+m[1],'new']],[/^You came away with (\d+) (\w+)/,m=>['📦 +'+m[1]+' '+m[2],'new']],[/^Acquired (\d+) (\w+)/,m=>['📦 +'+m[1]+' '+m[2],'new']],[/^Used (\d+) (\w+)/,m=>['📦 −'+m[1]+' '+m[2],'']],
 [/^(\d+) Coin accepted/,m=>['🪙 −'+m[1],'']],[/^Everyone works better/,()=>['💪 Team boost','new']],[/^You set (.+) up well/,m=>['💪 Boosted '+m[1],'new']],[/^(.+) helped you out/,m=>['💪 '+m[1]+' helped you','new']],
 [/kept the deal: (.+)\.$/,m=>['🤝 '+m[1],'new']],[/^Your idea holds up: ([^.]+)\./,m=>['💡 Opened '+m[1],'new']],[/^Your effort opened ([^.]+)\./,m=>['🚪 Opened '+m[1],'new']],[/time back/,()=>['↩ Points back','']],[/^A setback/,()=>['⚠️ Setback','bad']],
 [/nothing new\.$/,()=>['Nothing new','']],[/^Nothing changed/,()=>['No change','']],[/^(The .+) knows you now/,m=>['💬 Met t'+m[1].slice(1),'new']],[/^Action skipped: Coin/,()=>['Not enough Coin','bad']],[/no longer available locally/,()=>['All gone','bad']],[/already done, so your work/,()=>['🪑 Making room','new']],
 [/^Agreement fulfilled/,()=>['🤝 Deal kept','new']],[/^Agreement attempted/,()=>['🤝 Deal tried','']],[/^Agreement broken/,()=>['💔 Deal broken','bad']]];
function inShort(t){for(const [re,say] of SHORT){const m=t.match(re);if(m){const [w,c]=say(m);return chip(w,c)}}return ''}
function whatHappened(){
 const done=me()?.lastActions??[],last=state.last;if(!last)return '';
 const told=new Set(done.flatMap(a=>a.told)),more=(me()?.privateUpdates??[]).filter(t=>!told.has(t)&&!done.some(a=>t===a.detail+': '+a.text)),of=state.players.length,seats=state.routes.filter(r=>r.progress>=r.required).reduce((n,r)=>n+r.capacity,0);
 const long=[...done.flatMap(a=>a.told),...more].filter(t=>!/ \+\d+$/.test(t)&&!/^(Nothing changed|It went fine)/.test(t)),extra=more.map(inShort).filter(Boolean).join('');
 return (me()?(done.length?done.map(a=>'<div class="did '+esc(a.result)+'"><span class="tile" aria-hidden="true">'+doIcon(a)+'<b>'+(MARK[a.result]||'–')+'</b></span><div><p class="one">'+esc(a.text)+'</p><div class="chips">'+chip(a.detail,'res')+(a.gain?chip('+'+fmt(a.gain)+' work','new'):'')+[...new Set(a.told.map(inShort))].join('')+'</div></div></div>').join(''):'<p class="muted">You did nothing this round.</p>')+(extra?'<div class="chips">'+extra+'</div>':''):'')
 +'<div class="ways-now">'+last.routes.map(r=>{const now=state.routes.find(x=>x.id===r.id)??r,up=r.to-r.from,ready=r.to>=r.required;return '<div class="way-now'+(up>0||r.fresh?' up':'')+'"><span aria-hidden="true">'+wayIcon(now)+'</span><div><small>'+esc(r.name)+'</small><span class="fill"><i style="width:'+Math.min(100,r.from/r.required*100)+'%"></i><i class="gain" style="width:'+Math.min(100-Math.min(100,r.from/r.required*100),Math.max(0,up)/r.required*100)+'%"></i></span></div><strong>'+(ready?'✓':r.fresh?'New':up>0?'+'+fmt(up):'')+'</strong></div>'}).join('')+'</div>'
 +'<div class="seats" role="img" aria-label="Room for '+Math.min(seats,of)+' of '+of+' people">'+Array.from({length:of},(_,i)=>'<span class="'+(i<seats?'on':'')+'">🧍</span>').join('')+'<small>'+(seats>=of?'Room for everyone':'Room for '+seats+' of '+of)+'</small></div>'
 +(long.length||last.events.length?'<details class="more"><summary>Details</summary>'+[...long,...last.events].map(t=>'<p>'+esc(t)+'</p>').join('')+'</details>':'');
}
function recapModal(){
 if(!me()||state.phase!=='connect'||!recapAgain&&recapSeen===recapKey())return '';
 const first=!state.last,left=state.rounds-state.round;
 return '<div class="modal-shade"></div><div class="modal stack preview recap" role="dialog" aria-modal="true" aria-label="'+(first?'How this works':'Round results')+'">'+(first
  ?'<h2>How a round works</h2><div class="steps"><span>💬</span><div><strong>Talk</strong><small>Out loud. Make deals.</small></div><span>⚡</span><div><strong>Act</strong><small>Spend your '+me().ap+' action points.</small></div><span>🛟</span><div><strong>Pick a way out</strong><small>Finished, with room for you.</small></div><span>✅</span><div><strong>Tap Ready</strong><small>Then see what happened.</small></div></div>'
  :'<h2>Round '+state.last.round+' results</h2>'+whatHappened())+'<div class="preview-actions">'+button(recapAgain?'Close':first?'Start':left?'Start round '+state.round:'Start the last round','closerecap','')+'</div></div>';
}
function npcModal(){
 const n=npcDeal&&state.npcs.find(x=>x.id===npcDeal);if(!n||n.done)return '';
 return '<div class="modal-shade" data-act="closenpc"></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="Make this deal"><h2>'+esc(n.role)+'</h2><p class="muted">'+esc(n.interest)+'</p><div class="line"><small>You give</small><br><strong>'+esc(n.wants)+'</strong></div><div class="line"><small>You get</small><br><strong>'+esc(n.gives)+'</strong></div><div class="row"><span>'+cost(n.cost||1)+'</span>'+dots(me().ap,me().ap+usedPoints())+'</div>'+(askProblem?'<p class="notice" role="alert">'+esc(askProblem)+'</p>':'')+'<div class="preview-actions">'+button(asking?'Working it out…':'Make the deal','npcyes','',asking?'disabled':'')+button('Not now','closenpc','ghost')+'</div></div>';
}
const knows=(n,of)=>n>=of?'Everyone knows this':n<=1?'Only you know this · 1 of '+of:n+' of '+of+' know this';
const scene=()=>state.sceneImage?.status==='ready'&&/^\/api\/rooms\/[A-F0-9]{6}\/scene\?round=\d+$/.test(state.sceneImage.url)?'<figure class="round-scene"><img src="'+esc(state.sceneImage.url)+'" alt="Illustration of the island in this round"><figcaption>Scene illustration · decisions use the world facts above.</figcaption></figure>':'';
// The phone's World: the story, your message, then one line per way out, person and player. Tap a line for the rest.
function phoneWorld(){
 const room=state.routes.filter(r=>r.progress>=r.required).reduce((s,r)=>s+r.capacity,0),of=state.players.length,gain=id=>{const x=state.last?.routes.find(r=>r.id===id);return x&&x.to>x.from?'+'+fmt(x.to-x.from):''};
 const people=state.npcs.filter(n=>n.wants&&!n.done).length;
 return html`<div class="stack world"><section class="hero"><p class="story">${esc(state.story)}</p>${state.condition&&!state.story.includes(state.condition)?'<p class="notice">'+esc(state.condition)+'</p>':''}<div class="row wrap">${pill('Room for '+Math.min(room,of)+' of '+of,'good')}${state.last?button('Last round','recap','ghost small'):button('How it works','recap','ghost small')}${button(voiceLabel(),'narrate','ghost small')}</div></section>
 ${me().note?'<section class="card stack private-note"><div class="row"><div class="eyebrow">Private message</div>'+pill(me().noteShared?'Everyone knows this':knows(1,of),'gold')+'</div><p>'+esc(me().note)+'</p>'+(me().noteShared?'':button('Share with everyone','sharenote','ghost small'))+'</section>':''}
 ${(state.sharedNotes??[]).filter(n=>n.id!==me().id).map(n=>'<section class="card stack private-note"><div class="row"><div class="eyebrow">Shared by '+esc(n.name)+'</div>'+pill('Everyone knows this','gold')+'</div><p>'+esc(n.text)+'</p></section>').join('')}
 <section class="card ways">${sec('🛟','Ways out','<small>'+(me().plan?'Tap to change':'Tap to choose')+'</small>')}${state.routes.map(r=>{const ready=r.progress>=r.required;return fold('way-'+r.id,'<strong><span class="ico" aria-hidden="true">'+wayIcon(r)+'</span>'+esc(r.name)+(me().plan===r.id?' ✓':'')+'</strong><span class="progress"><span style="width:'+Math.min(100,r.progress/r.required*100)+'%"></span></span>','<span class="side">'+pill(ready?'Ready':fmt(r.progress)+'/'+fmt(r.required)+(gain(r.id)?' · '+gain(r.id):''),ready?'good':'')+'<small>'+r.planned+' going, room for '+r.capacity+'</small></span>','<p class="muted">'+esc(r.description)+'</p>'+(r.resourceAssist?'<small>'+esc(r.resourceAssist[0].toUpperCase()+r.resourceAssist.slice(1))+' can assist.'+(r.invented?' A player\'s own idea.':r.dynamic?' Discovered by the table.':'')+'</small>':'')+(ready&&r.placeCost?'<small>Extra work makes room: '+(r.placeWork||0)+'/'+r.placeCost+'</small>':'')+button(me().plan===r.id?'Your plan ✓':'Choose this route','plan',me().plan===r.id?'':'secondary','data-id="'+esc(r.id)+'"'))}).join('')}</section>
 ${scene()}
 ${fold('people','<strong><span class="ico">👥</span>Known people</strong>',pill(people?people+' with a deal':state.npcs.length+''),state.npcs.map(n=>'<div class="line stack"><div class="row"><strong>'+esc(n.role)+'</strong>'+(n.private?pill(knows(n.knownBy,of),'gold'):'')+'</div><small>'+esc(n.interest)+'</small>'+(n.wants?'<small>'+(n.done?'Has made a deal.':'Wants '+esc(n.wants)+'. Offers '+esc(n.gives)+'.')+'</small>'+(n.done?'':button('Make this deal','deal-npc','ghost small','data-id="'+esc(n.id)+'"')):'')+(n.stock?'<small>Available: '+fmt(n.stock.equipment)+' equipment · '+fmt(n.stock.supplies)+' supplies</small>':'')+'</div>').join(''))}
 ${fold('table','<strong><span class="ico">🎲</span>The table</strong>',pill(of+' players'),state.players.map(p=>'<div class="row line"><div class="person-line">'+portrait(p.portrait,p.profile)+'<div><strong>'+esc(p.name)+'</strong><br><small>'+esc(p.profile)+' · Level '+p.level+'</small></div></div>'+button('Public profile','public','ghost small','data-id="'+p.id+'"')+'</div>').join(''))}</div>`;
}
function worldBoard(){
 if(!boardCode&&me())return phoneWorld();
 const progress=state.routes.filter(r=>r.progress>=r.required).reduce((s,r)=>s+r.capacity,0);
 return html`<div class="stack"><section class="hero"><div class="row"><div><div class="eyebrow">Round ${state.round} of ${state.rounds} · Talk, then act</div><h1>Reach safety.</h1></div>${boardCode?'<div class="clock" data-clock>'+clock()+'</div>':''}</div><p class="story">${esc(state.story)}</p>${state.condition&&!state.story.includes(state.condition)?'<p class="notice">'+esc(state.condition)+'</p>':''}<div class="row wrap">${pill('Room for '+Math.min(progress,state.players.length)+' of '+state.players.length+' so far','good')}${button(voiceLabel(),'narrate',boardCode&&!autoVoice?'':'ghost')}</div></section>
 ${!boardCode&&me()?.note?'<section class="card stack private-note"><div class="eyebrow">Only you see this</div><p class="story">'+esc(me().note)+'</p></section>':''}
 ${state.sceneImage?.status==='ready'&&/^\/api\/rooms\/[A-F0-9]{6}\/scene\?round=\d+$/.test(state.sceneImage.url)?'<figure class="round-scene"><img src="'+esc(state.sceneImage.url)+'" alt="Illustration of the island in this round"><figcaption>Scene illustration · decisions use the world facts above.</figcaption></figure>':''}
 ${state.last?'<section class="card stack"><h2>Round '+state.last.round+' results</h2>'+whatHappened()+'</section>':''}
 <section class="stack"><div class="row"><h2>Paths to safety</h2><small>${boardCode?'What is ready, and how many fit':me()?.plan?'Change your plan any time':'Choose your safety plan below'}</small></div><div class="grid">${state.routes.map(r=>html`<article class="card ${r.progress>=r.required?'route-ready':''}"><div class="row"><h3>${esc(r.name)}</h3>${pill(r.progress>=r.required?'Ready':'Needs work',r.progress>=r.required?'good':'')}</div><p class="muted">${esc(r.description)}</p>${r.resourceAssist?'<small>'+esc(r.resourceAssist[0].toUpperCase()+r.resourceAssist.slice(1))+' can assist.'+(r.invented?' A player\'s own idea.':r.dynamic?' Discovered by the table.':'')+'</small>':''}<div class="progress"><span style="width:${Math.min(100,r.progress/r.required*100)}%"></span></div><div class="row"><small>${r.progress>=r.required?(r.placeCost?'Extra work makes room: '+(r.placeWork||0)+'/'+r.placeCost:'Done'):r.progress+' of '+r.required+' work done'}</small><small>${r.planned} going · room for ${r.capacity}</small></div>${!boardCode&&me()?button(me().plan===r.id?'Your plan ✓':'Choose this route','plan',me().plan===r.id?'':'secondary','data-id='+esc(r.id)):''}</article>`).join('')}</div></section>
 <div class="split"><section class="card"><h2>The table</h2>${state.players.map(p=>'<div class="row line"><div class="person-line">'+portrait(p.portrait,p.profile)+'<div><strong>'+esc(p.name)+'</strong><br><small>'+esc(p.profile)+' · Level '+p.level+'</small></div></div>'+(boardCode?pill(p.ready?'Ready':'Talking'):button('Public profile','public','ghost','data-id="'+p.id+'"'))+'</div>').join('')}</section><section class="card"><h2>Known people</h2>${state.npcs.map(n=>'<div class="line"><strong>'+esc(n.role)+'</strong>'+(n.private?' '+pill('Only you know','gold'):'')+'<br><small>'+esc(n.interest)+'</small>'+(n.wants?'<br><small>'+(n.done?'Has made a deal.':'Wants '+esc(n.wants)+'. Offers '+esc(n.gives)+'.')+'</small>'+(!n.done&&!boardCode&&me()?button('Make this deal','deal-npc','ghost','data-text="Give the '+esc(n.role.toLowerCase())+' '+esc(n.wants)+'"'):''):'')+(n.stock?'<br><small>Available: '+fmt(n.stock.equipment)+' equipment · '+fmt(n.stock.supplies)+' supplies</small>':'')+'</div>').join('')}</section></div></div>`;
}
function radar(values){
 const entries=Object.entries(values||{});if(!entries.length)return '<p class="muted">No public evidence yet.</p>';
 const n=entries.length,rad=93,cx=165,cy=135;
 const pos=(i,v)=>[cx+rad*v*Math.sin(i*2*Math.PI/n),cy-rad*v*Math.cos(i*2*Math.PI/n)];
 const points=(f)=>entries.map((x,i)=>pos(i,f(x,i)).join(',')).join(' ');
 return '<svg class="radar '+chart+'" role="img" aria-label="Character attribute radar chart" viewBox="0 0 330 270">'+[.25,.5,.75,1].map(v=>'<polygon points="'+points(()=>v)+'"/>').join('')+entries.map(([k,v],i)=>{const [x,y]=pos(i,1.23),[a,b]=pos(i,1);return '<line x1="'+cx+'" y1="'+cy+'" x2="'+a+'" y2="'+b+'" stroke="#b9b4c4" stroke-opacity=".6"/><text text-anchor="middle" x="'+x+'" y="'+(y+3)+'">'+esc(k)+'</text>'}).join('')+'<polygon class="data" points="'+points(x=>(x[1]??0)/100)+'"/></svg>';
}
function reputationPanel(values){
 const labels={wealth:'Wealth',impact:'Impact',reliability:'Reliability'};
 const descriptions={wealth:'Demonstrated purchasing power, not actual balance.',impact:'Verified contributions known to the world.',reliability:'Follow-through on publicly recorded promises.'};
 return '<details class="reputation"><summary>Reputation</summary><small>How the fictional world sees this character.</small>'+Object.keys(labels).map(k=>{const v=values?.[k];return '<div class="line"><div class="row"><strong>'+labels[k]+'</strong><small>'+(Number.isFinite(v)?v+'/100':'Unknown')+'</small></div>'+(Number.isFinite(v)?'<div class="progress" role="meter" aria-label="'+labels[k]+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+v+'"><span style="width:'+v+'%"></span></div>':'')+'<small>'+descriptions[k]+'</small></div>'}).join('')+'</details>';
}
function character(){
 const p=me(),c=p.character;return html`<div class="stack"><section class="card stack"><div class="character-hero">${portrait(c.portrait,c.name,'hero-portrait')}<div class="title-group"><small>Your character</small><h1>${esc(c.name)}</h1><small>Level ${p.level} · ${esc(p.ambition)} ambition · ${fmt(p.wealth)} wealth</small>${c.unapproved?pill('Extra-seat profile'):''}</div></div><div class="grid three stats"><div class="card flat"><small>Coin</small><div class="stat">${fmt(p.coin)}</div></div><div class="card flat"><small>Equipment</small><div class="stat">${fmt(p.inventory.equipment)}</div></div><div class="card flat"><small>Supplies</small><div class="stat">${fmt(p.inventory.supplies)}</div></div></div><div class="chart-tabs">${['capabilities','personality','motivations'].map(k=>button(k[0].toUpperCase()+k.slice(1),'chart',k===chart?'':'ghost','data-id="'+k+'"')).join('')}</div>${radar(c[chart])}<div class="grid three scores">${Object.entries(c[chart]).map(([k,v])=>'<div class="row"><small>'+esc(k)+'</small><strong>'+v+'</strong></div>').join('')}</div><div class="row wrap"><small>Natural work styles</small>${c.styles.map(s=>pill(esc(s))).join('')}</div><details class="backstory"><summary>Backstory</summary><p>${esc(c.background)}</p><p><strong>Development opportunity</strong><br>${esc(c.development||'Explore how this life develops.')}</p></details></section>
 ${fold('goals','<strong><span class="ico">🎯</span>Your objectives</strong>',pill(p.objectives.filter(o=>o.done).length+' of '+p.objectives.length+' done'),p.objectives.map(o=>'<div class="line objective"><span class="dot '+(o.done?'done':'')+'"></span><div class="desc">'+esc(o.label)+'</div><strong>'+o.points+' pts</strong></div>').join(''))}
 ${p.standing?fold('word','<strong><span class="ico">🤞</span>Your word</strong>',pill((p.standing.points>0?'+':'')+p.standing.points+' pts',p.standing.points<0?'gold':'good'),standingPanel(p)):''}
 <section class="card">${reputationPanel(state.players.find(x=>x.id===p.id)?.reputation)}</section>
 ${fold('secrets','<strong><span class="ico">🔑</span>Private discoveries</strong>',pill(p.knowledge.length+''),p.knowledge.map(k=>'<div class="line stack"><div class="row"><strong>'+esc(k.title)+'</strong>'+pill(knows(k.informed,k.total),'gold')+'</div><p>'+esc(k.text)+'</p><small>'+esc(k.source)+'</small></div>').join('')||'<p class="muted">Nothing yet.</p>')}
 ${p.sharedHistory?.length?'<section class="card"><h2>Shared experiences</h2>'+p.sharedHistory.map(h=>'<div class="line"><strong>'+esc(h.player)+'</strong><p>'+h.experiences+' shared experiences · '+h.fulfilled+' verified fulfilled agreements · '+h.broken+' broken promises</p></div>').join('')+'</section>':''}
 ${state.last?button('See last round\'s results','recap','ghost'):''}</div>`;
}
function agreements(){
 const p=me();
 const deals=p.proposals.slice().reverse();
 return html`<div class="stack"><section class="card row"><div><h2>Deals</h2><small>Agree out loud, then send it.</small></div>${button('New deal','newdeal','')}</section>${dealForm?dealEditor():''}${deals.length?deals.map(d=>{
 const incoming=d.to===p.id,other=incoming?d.fromName:d.toName;return html`<section class="card stack"><div class="row"><div><small>${incoming?'From':'To'} ${esc(other)}</small><h3>${esc(d.kind[0].toUpperCase()+d.kind.slice(1))} agreement</h3></div>${pill(esc(d.status),d.status==='accepted'?'good':'')}</div>
 ${d.coin?'<div class="row"><span>'+esc(d.fromName)+' pays</span><strong>'+fmt(d.coin)+' Coin</strong></div>':''}${d.requestCoin?'<div class="row"><span>'+esc(d.toName)+' pays</span><strong>'+fmt(d.requestCoin)+' Coin</strong></div>':''}${d.quantity?'<div>'+d.quantity+' '+esc(d.resource)+' transferred</div>':''}${d.information?'<div>Private information revealed upon acceptance.</div>':''}${d.effort?'<div>'+esc(d.toName)+' commits '+d.effort+' action point'+(d.effort===1?'':'s')+' to '+esc(state.routes.find(r=>r.id===d.undertaking)?.name||d.undertaking)+'.</div>':''}
 ${d.coin&&d.effort?'<small>Payment '+(d.refund?'only on verified success':'upfront; no automatic refund')+'</small>':''}${d.publicReputation?'<small>Both parties agree to count verified outcomes toward public reputation. Deal terms remain private.</small>':''}${d.fulfillment?'<small>Result: '+esc(d.fulfillment)+'</small>':''}${d.note?'<p>'+esc(d.note)+'</p>':''}
 ${d.status==='pending'&&state.phase==='connect'?'<div class="grid">'+(incoming?button('Decline','decline','ghost','data-id="'+d.id+'"')+button('Accept','accept','','data-id="'+d.id+'"'):button('Withdraw','decline','ghost','data-id="'+d.id+'"')+button('Edit','editdeal','secondary','data-id="'+d.id+'"'))+'</div>':''}</section>`
 }).join(''):'<div class="card empty">No agreements yet. Start with a conversation.</div>'}</div>`;
}
function dealEditor(){
 const d=dealForm;const p=me(); const people=state.players.filter(x=>x.id!==p.id);
 return html`<form id="deal" class="card stack"><div class="row"><h3>${d.replace?'Edit proposal':'New proposal'}</h3>${button('Close','closedeal','ghost')}</div>
 <label>Say the deal, with their name<textarea id="deal-text" placeholder="I'll pay Austin 150 Coin if he works on the ferry.">${esc(d.note||'')}</textarea></label><div class="grid duo">${button('🎤 Talk','speakdeal','ghost')}${button('Fill in the terms','draftdeal','secondary')}</div>
 ${label('Recipient',opt('to',[[ '', 'Choose player'],...people.map(x=>[x.id,x.name])],d.to||''))}
 <details class="fold" data-fold="terms" ${folds.has('terms')||d.coin||d.requestCoin||d.effort||d.quantity||d.information?'open':''}><summary><strong>Terms</strong><small>Coin, goods, work</small></summary><div class="stack">${label('Agreement type',opt('kind',[['immediate','Immediate exchange'],['commitment','Upfront payment + effort promise'],['conditional','Payment on successful effort']],d.kind||'immediate'))}
 <div class="grid">${label('Coin you offer','<input name="coin" type="number" min="0" value="'+esc(d.coin||0)+'">')}${label('Coin you request','<input name="requestCoin" type="number" min="0" value="'+esc(d.requestCoin||0)+'">')}</div>
 ${label('Information you offer',opt('information',[[ '', 'None'],...p.knowledge.map(k=>[k.id,k.title])],d.information||''))}
 <div class="grid">${label('Resource you offer',opt('resource',[['','None'],['equipment','Equipment'],['supplies','Supplies']],d.resource||''))}${label('Quantity','<input type="number" name="quantity" min="0" max="20" value="'+esc(d.quantity||0)+'">')}</div>
 <div class="grid">${label('Their action points',opt('effort',[[0,'0'],[1,'1'],[2,'2'],[3,'3']],d.effort||0))}${label('Effort target',opt('undertaking',[[ '', 'None'],...state.routes.map(r=>[r.id,r.name])],d.undertaking||''))}</div></div></details>
 <label class="check"><input type="checkbox" name="publicReputation" ${d.publicReputation?'checked':''}> Count verified outcomes toward public reputation (terms stay private)</label><small>Conditional offers currently support Coin for successful route effort. Read and check the terms before sending.</small><button class="btn">Send proposal</button></form>`;
}
function actions(){
 const p=me(),used=usedPoints(),total=p.ap+used,out=!p.ap;
 const r=state.routes.filter(x=>x.progress<x.required)[0]||state.routes[0];
 const samples=p.opportunities||['Help restore the '+r.name,'Investigate the '+r.name+' for opportunities','Practice Adaptability'];
 const row=a=>'<div class="move"><span class="tile" aria-hidden="true">'+doIcon({...a,target:a.target})+'</span><div><p>'+esc(a.text)+'</p><div class="chips">'+(a.fit==='suits'?chip('👍 Suits you','new'):a.fit==='stretch'?chip('A stretch for you'):'')+(a.spend?chip('🪙 −'+a.spend):'')+(a.resourceUse?chip('📦 −'+fmt(a.resourceUse.quantity)+' '+a.resourceUse.resource):'')+'</div>'+(a.ruling?.means||a.idea?'<small>If it works: '+esc(a.ruling?.means||a.idea.about)+'</small>':'')+'</div>'+cost(a.ap)+'<button type="button" class="undo" data-act="cancel" data-id="'+esc(a.id)+'" aria-label="Take this back">✕</button></div>';
 return html`<div class="stack"><section class="card stack">${sec('⚡','Your round','<strong>'+p.ap+' of '+total+' left</strong>')}<div class="big-dots">${dots(p.ap,total)}</div>${p.actions.length?p.actions.map(row).join(''):'<p class="muted">Nothing yet. Pick a move or say your own.</p>'}${out?'<p class="notice good">All points spent. Tap Ready.</p>':''}</section>
 ${out?'':html`<section class="card stack">${sec('💡','Your own idea')}<form id="action" class="stack"><textarea name="text" id="action-text" aria-label="What do you do?" placeholder="What do you do, and how?" maxlength="1000" required>${esc(actionDraft)}</textarea>${askProblem?'<p class="notice" role="alert">'+esc(askProblem)+'</p>':''}<div class="grid duo">${button('🎤 Talk','speakact','ghost')}<button class="btn" ${asking?'disabled':''}>${asking?'Working it out…':'Add it'}</button></div></form><div class="sizes"><span>Small ${cost(1)}</span><span>Big ${cost(2)}</span><span>Huge ${cost(3)}</span></div>${state.ai?'':'<small>The AI is off right now, so name a way out or a trait.</small>'}</section>
 <section class="card stack">${sec('👆','Quick moves')}<div class="moves">${samples.map(t=>'<button type="button" class="quick" data-act="suggest" data-text="'+esc(t)+'"><span aria-hidden="true">'+guess(t)+'</span><strong>'+esc(t)+'</strong>'+cost(1)+'</button>').join('')}</div></section>`}</div>`;
}
function results(){
 const r=state.results;return html`<div class="stack"><section class="hero"><div class="eyebrow">Experience complete</div><h1>${r.filter(x=>x.escaped).length} of ${r.length} safe.</h1><p>${esc(state.story)}</p><div class="row">${pill('Everyone keeps '+Math.round(r[0].teamMultiplier*100)+'% of their XP','good')}${button(voiceLabel(),'narrate','ghost')}</div></section>${recordCard()}${me()&&state.last?'<section class="card stack"><h2>The last round</h2>'+whatHappened()+'</section>':''}<section class="card"><h2>Individual results</h2>${r.map((x,i)=>'<div class="line row"><div><small>#'+(i+1)+' · '+esc(x.profile)+'</small><br><strong>'+esc(x.name)+'</strong><br><small>'+(x.escaped?'Reached safety':'Did not reach safety')+(x.impact>1?' · +'+Math.round((x.impact-1)*100)+'% for helping':'')+(x.partners?.length?' · trusted by '+x.partners.map(esc).join(', '):'')+'</small></div><div style="text-align:right"><div class="stat">'+fmt(x.score)+'</div><small>+'+fmt(x.xp)+' XP</small></div></div>').join('')}</section>${me()?html`<section class="card stack"><h2>Your development</h2><div class="row"><div><small>Level</small><div class="stat">${me().level}</div></div><div><small>Wealth</small><div class="stat">${fmt(me().wealth)} Coin</div></div><div><small>XP</small><div class="stat">${me().xp}</div></div></div>${me().privateUpdates.map(t=>'<p class="line">'+esc(t)+'</p>').join('')}</section>${button('Return to lobby screen','leave','secondary')}`:''}</div>`;
}
function standingPanel(p){
 const s=p.standing;if(!s)return '';
 return '<p class="muted">Keep a promise and working together gets easier. Break one and it stops, until you make good with that person.</p>'+(s.partners.length?'<div class="row wrap"><small>Trust you</small>'+s.partners.map(n=>pill(esc(n),'good')).join('')+'</div>':'')+(s.owed.length?'<div class="row wrap"><small>You let down</small>'+s.owed.map(n=>pill(esc(n),'gold')).join('')+'</div>':'')+(!s.partners.length&&!s.owed.length?'<small>Nobody has a reason to trust or doubt you yet.</small>':'');
}
function publicModal(){
 const p=state.players.find(x=>x.id===selectedPublic);if(!p)return '';return html`<div class="modal stack" role="dialog" aria-modal="true"><div class="row"><h2>${esc(p.name)}</h2>${button('Close','closepublic','ghost')}</div><div class="public-hero">${portrait(p.portrait,p.profile,'public-portrait')}<div><h2>${esc(p.profile)}</h2><small>Level ${p.level}</small></div></div><p>${esc(p.publicHistory)}</p>${reputationPanel(p.reputation)}</div>`;
}
function render(){
 needsRender=false;
 const modalAt=document.querySelector('.preview')?.scrollTop;if(modalAt)requestAnimationFrame(()=>{const m=document.querySelector('.preview');if(m)m.scrollTop=modalAt});
 const openReputation=!!document.querySelector('details.reputation[open]');
 const oldAction=document.querySelector('#action-text');if(oldAction&&tab==='actions')actionDraft=oldAction.value;
 document.querySelector('#top-status').textContent=state?state.code+' · '+(state.phase==='connect'?'Round '+state.round:state.phase):'Playtest';
 if(!state){el.innerHTML=boardCode?'<div class="card empty">Connecting to shared screen…</div>':landing();paintBlv();void drawGames();return;}
 if(state.phase!=='connect')endMic(false);
 if(state.phase==='finished'){el.innerHTML=results();return;}
 if(state.phase==='lobby'){el.innerHTML=boardCode?'<div class="hero join-screen"><div><div class="eyebrow">Join the game</div><h1>'+state.code+'</h1><p>Point your phone camera at the code, or go to '+esc(location.host)+' and type '+state.code+'.</p>'+state.players.map(p=>'<div class="line"><strong>'+esc(p.name)+'</strong> <small>'+esc(p.profile||'Choosing a character')+'</small></div>').join('')+'</div>'+qrBox()+'</div>':lobby();void drawQr();return;}
 if(boardCode){el.innerHTML=worldBoard();return;}
 const pending=me().proposals.filter(d=>d.to===me().id&&d.status==='pending').length;
 const tabs=[['board','World','🏝️'],['character','Character','🙂'],['agreements','Deals'+(pending?' ('+pending+')':''),'🤝'],['actions','Act','⚡']];
 el.innerHTML='<div class="stack page p-'+tab+'"><div class="gamebar"><nav class="tabbar">'+tabs.map(([k,t,icon])=>'<button class="t-'+k+(tab===k?' active':'')+'" data-act="tab" data-id="'+k+'"><span aria-hidden="true">'+icon+'</span>'+t+'</button>').join('')+'</nav><div class="status"><small>Round '+state.round+' of '+state.rounds+'</small>'+dots(me().ap,me().ap+usedPoints())+'<span class="clock" data-clock>'+clock()+'</span></div></div>'+(tab==='board'?worldBoard():tab==='character'?character():tab==='agreements'?agreements():actions())+'<section class="ready-bar'+(tab==='agreements'&&dealForm?' away':'')+'"><small>'+state.players.filter(x=>x.ready).length+' of '+state.players.length+' ready</small>'+button(me().ready?'Not yet':'Ready','ready',me().ready?'ghost':me().ap?'':'glow')+(isHost()&&(state.fast||state.players.every(x=>x.ready))?button('End round','resolve','secondary'):'')+'</section></div>'+(recapModal()||npcModal())+publicModal();
 if(openReputation)document.querySelector('details.reputation')?.setAttribute('open','');
}
// The microphone is on only while the listening window is open. It turns off when they stop talking, tap Done, leave the
// page or lock the phone, when the round or the game ends, and after 40 seconds no matter what.
const Listener=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
function micLayer(inside){
 let n=document.querySelector('#mic');if(!n){if(!inside)return;n=document.createElement('div');n.id='mic';document.body.append(n);
  n.addEventListener('click',e=>{const a=e.target.closest('[data-mic]');if(!a)return;const t=n.dataset.target;
   if(a.dataset.mic==='yes'){localStorage.setItem('world-mic','1');startMic(t)}
   else if(a.dataset.mic==='keyboard'){micLayer('');document.querySelector(t)?.focus()}
   else endMic(a.dataset.mic==='done')})}
 n.innerHTML=inside?'<div class="modal-shade"></div><div class="modal stack mic-card" role="dialog" aria-modal="true" aria-label="Talk instead of typing">'+inside+'</div>':'';
 return n;
}
function speech(target){
 if(!Listener){document.querySelector(target)?.focus();return notify('Tap the microphone on your keyboard to talk.')}
 if(localStorage.getItem('world-mic'))return startMic(target);
 micLayer('<div class="mic-dot still" aria-hidden="true">🎤</div><h2>Talk instead of typing</h2><p>It listens only while this window is open, then turns off. We get the words, never the sound.</p><button type="button" class="btn" data-mic="yes">Accept</button><button type="button" class="link" data-mic="keyboard">Use my keyboard instead</button>').dataset.target=target;
}
function startMic(target){
 endMic(false);const r=new Listener(),m={r,target,text:''};mic=m;
 r.lang='en-US';r.interimResults=true;r.continuous=!/Android/.test(navigator.userAgent);
 micLayer('<div class="mic-dot" aria-hidden="true">🎤</div><h2>Listening</h2><p class="heard" aria-live="polite">Hold the phone close and talk.</p><button type="button" class="btn" data-mic="done">Done</button><button type="button" class="link" data-mic="cancel">Cancel</button>').dataset.target=target;
 const hush=ms=>{clearTimeout(m.quiet);m.quiet=setTimeout(()=>mic===m&&endMic(),ms)};
 r.onstart=()=>{if(mic!==m)r.abort()}; // closed while the phone was still asking
 r.onresult=e=>{if(mic!==m)return;m.text=[...e.results].map(x=>x[0].transcript.trim()).join(' ').trim();const box=document.querySelector('#mic .heard');if(box&&m.text)box.textContent=m.text;hush(2500)};
 r.onerror=e=>{if(mic!==m)return;endMic();if(/not-allowed|service/.test(e.error)){localStorage.removeItem('world-mic');notify('The microphone is blocked for this page. Use the one on your keyboard.')}else if(!m.text&&e.error!=='aborted')notify('Did not catch that. Try again, closer to the phone.')};
 r.onend=()=>{if(mic===m)endMic()};
 m.cap=setTimeout(()=>mic===m&&endMic(),40000);
 try{r.start()}catch{endMic(false)}
}
function endMic(keep=true){
 const m=mic;mic=null;micLayer('');if(!m)return;clearTimeout(m.quiet);clearTimeout(m.cap);m.r.onresult=m.r.onerror=m.r.onend=null;try{m.r.abort()}catch{}
 if(!keep||!m.text)return;const box=document.querySelector(m.target);if(!box)return;box.value=m.text.slice(0,1000);if(m.target==='#deal-text')void draftDeal();else actionDraft=box.value;
}
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)endMic()});
globalThis.addEventListener?.('pagehide',()=>endMic(false));
// Fills the deal from what was said or typed: who it is for, then the terms. Nothing is sent until they tap Send.
async function draftDeal(){
 stashDeal();if(busy||!dealForm?.note)return;busy=true;notify('Filling in the terms…');
 try{const {draft}=await request('/api/rooms/'+session.code+'/draft','POST',{text:dealForm.note,expectedRound:state?.round});dealForm={...dealForm,...draft,to:draft.to||dealForm.to||'',note:dealForm.note,publicReputation:dealForm.publicReputation===true};render();if(!dealForm.to)notify('Who is it for? Choose them in the list.')}catch(e){notify(e.message)}finally{busy=false}
}
function namedIn(text){
 const said=' '+text.toLowerCase().replace(/[^\p{L}\s]/gu,' ').replace(/\s+/g,' ')+' ',hits=state.players.filter(p=>p.id!==me().id&&[p.name,p.name.split(' ')[0],p.profile].some(n=>n&&n.length>1&&said.includes(' '+n.toLowerCase()+' ')));
 return hits.length===1?hits[0].id:'';
}
function stashDeal(){const form=document.querySelector('#deal');if(!form)return;dealForm={...dealForm,...Object.fromEntries(new FormData(form)),note:document.querySelector('#deal-text')?.value||'',publicReputation:form.elements.publicReputation.checked};}
el.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,body=Object.fromEntries(new FormData(f));
 if(f.id==='create')return enter('create',{...body,duration:Number(body.duration),balanced:!!body.balanced,fast:!!body.fast,christmas:!!body.christmas});
 if(f.id==='join')return enter('join',body);
 if(f.id==='action'){
  if(busy)return;const before=me().actions.length;actionDraft=body.text;asking=true;askProblem='';const b=f.querySelector('.btn:not([type=button])');if(b){b.disabled=true;b.textContent='Working it out…'}
  await mutate('act',body);asking=false;const added=me()&&me().actions.length>before;
  if(added){actionDraft='';const box=document.querySelector('#action-text');if(box)box.value=''}
  render();if(added){notify('Added. '+me().ap+' action point'+(me().ap===1?'':'s')+' left.');scrollTo({top:0,behavior:'smooth'})}return;
 }
 if(f.id==='deal'){stashDeal();const send={...dealForm};dealForm=null;const sent=await mutate('propose',send);if(!sent){dealForm=send;render()}return;}
});
el.addEventListener('input',e=>{
 if(e.target.id==='deal-text'){const who=namedIn(e.target.value),pick=document.querySelector('#deal [name=to]');if(who&&pick)pick.value=who}
});
el.addEventListener('toggle',e=>{const id=e.target.dataset?.fold;if(id)e.target.open?folds.add(id):folds.delete(id)},true);
el.addEventListener('click',async e=>{
 const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,k=b.dataset.id;
 if(busy)return;
 if(a==='tab'){stashDeal();askProblem='';tab=k;render();scrollTo(0,0);return}
 if(a==='chart'){chart=k;render();return}
 if(a==='public'){selectedPublic=k;render();return}
 if(a==='closepublic'){selectedPublic=null;render();return}
 if(a==='leave'){sessionStorage.removeItem('world-session');session=null;state=null;tab='board';render();return}
 if(a==='back')return comeBack();
 if(a==='blv')return signIn();
 if(a==='tv'){const c=document.querySelector('#join [name=code]').value.trim().toUpperCase();if(!/^[A-F0-9]{6}$/.test(c))return notify('Type the room code first.');location.href='/?board='+c;return}
 if(a==='invite'){const url=joinLink();if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({title:'Jive Life',text:'Join my game. Room '+state.code,url})}catch{}return}try{await navigator.clipboard.writeText(url);notify('Join link copied.')}catch{notify(url)}return}
 if(a==='shared'){window.open(location.origin+'/?board='+state.code,'_blank','noopener');return}
 if(a==='profile'){if(!details[k])try{details=await request('/api/characters')}catch{}if(details[k]){preview=k;render();return}} // no details: a tap picks, as before

 if(a==='closepreview'){preview=null;render();return}
 if(a==='choose'||a==='profile'){preview=null;if(state.vault.filter(v=>v.fixtureId===k).length>=2)return notify('Two lives already owned. Choose Continue or Retire and restart.');const ok=await mutate('select',{fixtureId:k,ambition:me()?.ambition||'Balanced'});if(ok){askAmbition=true;render()}return}
 if(a==='ambition'){askAmbition=true;render();return}
 if(a==='setambition'){const x=me(),mine=state.players.find(p=>p.id===x.id);askAmbition=false;if(await mutate('select',{fixtureId:mine.fixtureId,variationId:x.variationId,ambition:k,retireId:x.retireId,confirmRetire:!!x.retireId}))return;askAmbition=true;render();return}
 if(a==='remove'){const who=state.players.find(p=>p.id===k);if(who&&confirm('Remove '+who.name+' from this game?'))return mutate('remove',{id:k});return}
 if(a==='continue'||a==='retire'){const v=state.vault.find(v=>v.id===k);if(!v)return;if(a==='retire'&&!confirm('Retire this specific life when the game starts? Its history remains archived, but you cannot play it again.'))return;const ok=await mutate('select',{fixtureId:v.fixtureId,variationId:a==='continue'?v.id:null,retireId:a==='retire'?v.id:null,confirmRetire:a==='retire',ambition:me()?.ambition||'Balanced'});if(ok){askAmbition=true;render()}return}
 if(a==='start')return mutate('start');
 if(a==='resolve')return mutate('resolve');
 if(a==='christmas')return mutate('christmas',{on:!state.christmas});
 if(a==='bot')return mutate('bot');
 if(a==='ready')return mutate('ready',{ready:!me().ready});
 if(a==='plan')return mutate('plan',{route:k});
 if(a==='cancel')return mutate('cancel',{id:k});
 if(a==='accept'||a==='decline')return mutate(a,{id:k});
 if(a==='newdeal'){dealForm={};render();return}
 if(a==='closedeal'){dealForm=null;render();return}
 if(a==='editdeal'){const d=me().proposals.find(x=>x.id===k);dealForm={...d,replace:d.id};render();return}
 if(a==='deal-npc'){askProblem='';npcDeal=k;render();return}
 if(a==='closenpc'){askProblem='';npcDeal=null;render();return}
 if(a==='npcyes'){const n=state.npcs.find(x=>x.id===npcDeal);if(!n)return;const had=me().actions.length;asking=true;render();const ok=await mutate('act',{npc:n.id,text:'Give the '+n.role.toLowerCase()+' '+n.wants});asking=false;if(ok&&me().actions.length>had){npcDeal=null;notify('Deal set. You will see it in the round results.')}render();return}
 if(a==='recap'){recapAgain=true;render();return}
 if(a==='closerecap'){recapAgain=false;recapSeen=recapKey();sessionStorage.setItem('world-recap',recapSeen);render();return}
 if(a==='sharenote')return mutate('sharenote');
 if(a==='tv'){location.href='/?board='+joinCode;return}
 if(a==='suggest'){askProblem='';const ok=await mutate('act',{quick:true,text:b.dataset.text});if(ok){notify('Added. '+me().ap+' action point'+(me().ap===1?'':'s')+' left.');scrollTo({top:0,behavior:'smooth'})}else{render();notify(askProblem)}return}
 if(a==='speakact')return speech('#action-text');
 if(a==='speakdeal')return speech('#deal-text');
 if(a==='draftdeal')return draftDeal();
 if(a==='narrate'){if(voiceOn())return quiet();autoVoice=true;return void speak()}
});
async function poll(){
 if(busy||(!session&&!boardCode))return;const now=Date.now();if(now-lastPoll<1200)return;lastPoll=now;
 try{const before=state;const next=await request('/api/rooms/'+(boardCode||session.code)+'/'+(boardCode?'board':'state'),'GET',null,boardCode?null:session.token);
 if(busy||state!==before)return;
 const change=!state||next.phase!==state.phase||next.round!==state.round;
 const newer=JSON.stringify(state)!==JSON.stringify(next);
 // Avoid stealing focus while negotiating or dictating. A new phase always replaces stale input.
 const editing=!!document.activeElement?.closest('form');
 state=next;followStory();void claim();needsRender=needsRender||newer;if(change){endMic(false);askProblem='';dealForm=null;selectedPublic=null;actionDraft='';const box=document.querySelector('#action-text');if(box)box.value='';render()}else if(needsRender&&!editing){stashDeal();render()}
 }catch(e){if(state&&session&&/player session is invalid/i.test(e.message)){sessionStorage.removeItem('world-session');localStorage.removeItem('world-last');last=null;session=null;state=null;askAmbition=false;render();notify('The host removed this player. You can join again.')}else if(!state&&session&&/not found|token|sign|auth|session/i.test(e.message)){sessionStorage.removeItem('world-session');session=null;render()}else if(!state)notify(e.message)}
}
setInterval(()=>{document.querySelectorAll('[data-clock]').forEach(x=>x.textContent=clock());void poll()},500);
document.querySelector('#blv')?.addEventListener('click',()=>blv?notify('Signed in as '+blv.name+'. Your games are saved to your BLV ID.'):signIn());
render();startBlv();void poll();
