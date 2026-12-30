const el=document.querySelector('#app');
const toast=document.querySelector('#toast');
let session=JSON.parse(sessionStorage.getItem('world-session')||'null');let vaultToken=localStorage.getItem('world-vault')||'';
const room=k=>{const c=(new URLSearchParams(location.search).get(k)||'').toUpperCase();return /^[A-F0-9]{6}$/.test(c)?c:null};
let boardCode=room('board')||new URLSearchParams(location.search).get('board');
let joinCode=room('join');
let tvCode=(new URLSearchParams(location.search).get('tv')||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4); /* scanned from a TV that is waiting for a game */
const tvSend=async(letters,game)=>{const r=await fetch('/api/tv/'+encodeURIComponent(letters),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({room:game})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'That did not work.');};
const tvCard=()=>tvCode?'<section class="card stack tvcard"><h2>Put a game on that TV</h2><p class="muted">TV '+esc(tvCode)+'. Type the code of the game, shown at the top of the game on any phone.</p><div class="row"><input id="tv-game" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="Game code" aria-label="Game code" value="'+esc(session?.code||joinCode||'')+'">'+button('Show it','tvshow','')+'</div></section>':'';
const tvFold=()=>fold('tv','<strong>'+ic('tv')+'Show on a TV</strong>','','<small>On the TV, open '+esc(location.host)+'/tv and type its four letters here. Every TV shows the same main screen.</small><div class="row"><input id="tv-letters" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="4 letters" aria-label="The letters on the TV" value="'+esc(tvCode)+'">'+button('Show it','tvpair','')+'</div>');
// A phone that closed the page can come back as the same player instead of joining twice.
let last=null;try{last=JSON.parse(localStorage.getItem('world-last')||'null')}catch{}
if(joinCode&&session&&session.code!==joinCode)session=null;
let myBank=0,actionDraft='',state=null,tab='board',chart='capabilities',busy=false,askProblem='',mic=null,dealForm=null,selectedPublic=null,preview=null,details={},lastPoll=0,needsRender=false,autoVoice=true,heard=null,asking=false;
const sound=typeof Audio==='function'?new Audio():{paused:true,ended:true,pause(){},play:async()=>{}};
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
// A portrait is one of the game's own files or one of its own Cloudinary pictures; anything else shows the initial.
// A character in a few sentences: a button, and a small card that pops up over whatever is open. Works anywhere on the page.
const summaryButton=(name,text,note='')=>'<button type="button" class="btn ghost small sum-btn" data-pop="'+esc(text)+'" data-pop-title="'+esc(name)+' in short" data-pop-note="'+esc(note)+'">'+ic('book')+'Summary</button>';
document.addEventListener?.('click',e=>{const b=e.target.closest?.('[data-pop]');if(b){e.stopPropagation();document.querySelector('#pop')?.remove();const n=document.createElement('div');n.id='pop';n.innerHTML='<div class="modal-shade" data-pop-close></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="'+esc(b.dataset.popTitle)+'"><h2>'+esc(b.dataset.popTitle)+'</h2>'+(b.dataset.popNote?'<small>'+esc(b.dataset.popNote)+'</small>':'')+'<p>'+esc(b.dataset.pop)+'</p><div class="preview-actions"><button type="button" class="btn" data-pop-close>Got it</button></div></div>';document.body.append(n);return}if(e.target.closest?.('[data-pop-close]'))document.querySelector('#pop')?.remove()},true);
const skillLine=k=>k?'<p class="skill"><strong>'+esc(k.name)+'</strong> <span>('+esc(k.explain)+')</span></p>':'';
const portrait=(path,name,cls='avatar')=>/^\/art\/characters\/(kai|maya|ellis|joe|austin|fiona|santa|elf)\.webp$/.test(path||'')||/^https:\/\/res\.cloudinary\.com\/dj0spw2w8\/image\/upload\/[\w,]+\/BLV%20Assets\/Jive%20Life\/(Origins|Seasonal|Locals)\/[a-z-]+\.(png|webp)$/.test(path||'')?'<img class="'+cls+'" src="'+esc(path)+'" alt="'+esc(name)+'" decoding="async">':'<span class="'+cls+' portrait-placeholder" aria-hidden="true">'+esc((name||'?').charAt(0))+'</span>';

// A local's face, close up: the pictures are whole bodies, so a small circle takes the top of it.
const localFace=(n,cls='avatar local')=>n?.portrait?portrait(n.portrait,n.name??n.role,cls).replace('/f_auto,q_auto,w_640,c_limit/','/c_crop,g_north,w_680,h_680/f_auto,q_auto,w_'+(/public/.test(cls)?320:160)+'/'):'';

// Drawn for this game: one line weight, soft fill, takes the color of the text around it.
const ICON={
 ferry:'<path class="f" d="M2.5 13.5h19l-3 6h-13z"/><path d="M6 13.5V9h9.5l3 4.5M9 9V4.5h3.5V9"/>',
 rescue:'<rect class="f" x="3" y="9" width="18" height="11.5" rx="2.5"/><circle cx="8.3" cy="14.8" r="2.6"/><path d="M14 13h4M14 16.5h4M7 9l10-5.5"/>',
 air:'<path class="f" d="M12 2.5c1.2 0 1.8 1.4 1.8 2.8v3.9l7.2 4.6v2l-7.2-2.3v4l2.3 1.8v1.8L12 20l-4.1 1.1v-1.8l2.3-1.8v-4L3 15.8v-2l7.2-4.6V5.3c0-1.4.6-2.8 1.8-2.8z"/>',
 shelter:'<path class="f" d="M2 20 9 6.5l4 7 2.5-3.5L22 20z"/><path d="m6.7 11 2.3 1.6 2-1.7"/>',
 letters:'<rect class="f" x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6.5L20.5 7"/>',
 shop:'<rect class="f" x="4" y="11" width="16" height="9.5" rx="1.5"/><path d="M3 7.5h18V11H3zM12 7.5v13M12 7.5C10 3 6.5 3.5 7 6c.2 1 1.500 1.500 5 1.500 3.500 0 4.800-.5 5-1.500.5-2.500-3-3-5 1.500"/>',
 bench:'<rect class="f" x="5" y="4.5" width="14" height="16" rx="2"/><path d="M9 3h6v3H9zM8.500 13.500l2.500 2.500 4.500-5"/>',
 sleigh:'<path class="f" d="M4 7c0 5 1 8.500 4 8.500h9c2.500 0 3.500-2.500 3.500-6h-4c-.5 2-1.500 2.500-3.500 2.500H9.500C7.500 12 7 10 7 7z"/><path d="M8 15.500v4M16 15.500v4M3 19.500h15.500c2 0 3-1 3-2.500"/>',
 ring:'<circle class="f" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.8"/><path d="m5.7 5.7 3.6 3.6M18.3 5.7l-3.6 3.6M5.7 18.3l3.6-3.6M18.3 18.3l-3.6-3.6"/>',
 bulb:'<path class="f" d="M12 3a6.5 6.5 0 0 0-4 11.6c.8.7 1 1.4 1 2.4h6c0-1 .2-1.7 1-2.4A6.5 6.5 0 0 0 12 3z"/><path d="M10 20.5h4"/>',
 hammer:'<path class="f" d="m10 7.5 4.5-4.5 6.5 6.5-2.8 2.8-2-1-1.7 1.7z"/><path d="m12 9.8-8 8a1.9 1.9 0 0 0 2.7 2.7l8-8"/>',
 search:'<circle class="f" cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
 talk:'<path class="f" d="M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4.5V16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M8 8.5h8M8 12h5"/>',
 box:'<path class="f" d="M12 3l8.5 4.5v9L12 21l-8.5-4.5v-9z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
 shield:'<path class="f" d="m12 3 8 3v5.5c0 4.8-3.4 8-8 9.5-4.6-1.5-8-4.7-8-9.5V6z"/>',
 ticket:'<path class="f" d="M3 7h18v3.2a1.9 1.9 0 0 0 0 3.6V17H3v-3.2a1.9 1.9 0 0 0 0-3.6z"/><path d="M14.5 7v10"/>',
 key:'<circle class="f" cx="8" cy="15.5" r="4.5"/><path d="M11.3 12.3 20 3.5M16.5 7l3 3"/>',
 book:'<path class="f" d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
 swap:'<path d="M4 8.5h15.5L15.5 4.5M20 15.5H4.5l4 4"/>',
 star:'<path class="f" d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>',
 globe:'<circle cx="12" cy="10" r="7.5"/><path class="f" d="M6 18.5h12l1.5 3.5h-15z"/><path class="f" d="M12 6.5l3 5h-6z"/><path d="M12 11.5v2.5M8 8.5v.01M16.2 7.6v.01M15.5 13v.01M8.6 12.6v.01"/>',island:'<path class="f" d="M2.5 20c2.5-5 16.5-5 19 0z"/><path d="M11 16c0-3.5.5-5.5 2-8M13 8c-2.5-3-6-2.5-7.5.5M13 8c2.5-3 6-2.5 7.5.5M13 8c-.5-2-2-3.5-4-4M13 8c.5-2 2-3.5 4-4"/>',
 person:'<circle class="f" cx="12" cy="7.5" r="4"/><path class="f" d="M4 20.5c0-4.5 3.5-7 8-7s8 2.5 8 7z"/>',
 people:'<circle class="f" cx="9" cy="8" r="3.5"/><path class="f" d="M2.5 20c0-4 2.8-6.5 6.5-6.5s6.5 2.5 6.5 6.5z"/><path d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.3c2.2.9 3.5 3 3.5 5.7"/>',
 pause:'<path d="M9 6v12M15 6v12"/>',
 wrench:'<path class="f" d="M20.5 7.2a5 5 0 0 1-6.7 5.5l-6.9 6.9a2 2 0 0 1-2.9-2.9l6.9-6.9a5 5 0 0 1 5.9-6.6l-2.9 2.9.6 2.6 2.6.6z"/>',
 bolt:'<path class="f" d="M13 2.5 4.5 14H11l-1 7.5L19 10h-6.5z"/>',
 coin:'<circle class="f" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.8"/>',
 up:'<path d="M12 20V5M6 11l6-6 6 6"/>',back:'<path d="M4 9h10.5a5.8 5.8 0 0 1 0 11.5H9M8.5 4.5 4 9l4.5 4.5"/>',
 warn:'<path class="f" d="M12 3.5 21.5 20h-19z"/><path d="M12 10v4.5M12 17.2v.1"/>',
 cross:'<path d="m6 6 12 12M18 6 6 18"/>',check:'<path d="m4.5 12.5 5 5 10-11"/>',half:'<path d="M5 12h14"/>',
 target:'<circle class="f" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 flag:'<path class="f" d="M5 4h14l-3.5 4.5L19 13H5z"/><path d="M5 21V4"/>',
 mic:'<rect class="f" x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V21M8.5 21h7"/>',
 lock:'<rect class="f" x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 tv:'<rect class="f" x="2.5" y="4" width="19" height="13" rx="2.5"/><path d="M8 21h8M12 17v4"/>',
 phone:'<rect class="f" x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
 storm:'<path class="f" d="M7 15a4.5 4.5 0 0 1 .5-9A6 6 0 0 1 19 8a3.6 3.6 0 0 1-.5 7z"/><path d="m13 11-3.5 5H13l-2 5"/>',
 door:'<path class="f" d="M6 21V4h12v17z"/><path d="M3 21h18M14.5 12.5v.1"/>'};
const ic=n=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">'+(ICON[n]||ICON.star)+'</svg>';
function notify(message){toast.textContent=message;toast.hidden=false;setTimeout(()=>toast.hidden=true,4200)}
async function request(path,method='GET',payload,token=session?.token){
 const res=await fetch(path,{method,signal:globalThis.AbortSignal?.timeout?.(method==='GET'?12000:60000),headers:{...(token?{Authorization:'Bearer '+token}:{}),...(payload?{'Content-Type':'application/json'}:{}),...(path==='/api/rooms'&&typeof blv!=='undefined'&&blv?{'X-BLV-Id':blv.id}:{})},body:payload?JSON.stringify(payload):undefined});
 const data=await res.json();if(!res.ok)throw new Error(data.error||'Request failed.');return data;
}
async function mutate(op,payload={}){if(busy)return false;busy=true;try{state=await request('/api/rooms/'+session.code+'/'+op,'POST',{...payload,expectedRound:v3()?undefined:state?.round});render();return true;}catch(e){askProblem=op==='act'?e.message:'';if(op!=='act')notify(e.message);return false;}finally{busy=false}}
// A game started signed in on a phone spends that person's O credits. Real games so far used about $0.50 to $2 of credits each
// (2026-12-21 to 12-26), so under $3 is close enough to say so before it starts.
let credits=null,creditsAsked=false;const GAME_COST=[.5,2],CLOSE=3e6;
async function loadCredits(){if(!blv||creditsAsked)return;creditsAsked=true;try{const r=await blvPost('/api/my-credits');if(r.ok){credits=(await r.json()).micros;render()}}catch{}}
const creditLine=()=>{if(!blv||hostWhere==='screen')return hostWhere==='screen'&&blv?'<small class="muted">Started on a TV, a game uses nobody\'s O credits yet.</small>':'';if(credits==null){loadCredits();return ''}
 const have='$'+(credits/1e6).toFixed(2),low=credits<CLOSE;
 return '<p class="'+(low?'notice':'muted')+' creditline"'+(low?' role="alert"':'')+'>'+(low?'<strong>Your O credits are low: '+have+'.</strong> A game uses about $'+GAME_COST[0].toFixed(2)+' to $'+GAME_COST[1]+'. You may run out before it ends.':'Your O credits: '+have+'. A game uses about $'+GAME_COST[0].toFixed(2)+' to $'+GAME_COST[1]+'.')+'</p>'};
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
// Signing out also takes that person's characters off this phone. They stay on the BLV ID.
function forgetBlv(){blv=null;localStorage.removeItem('world-blv');if(localStorage.getItem('world-vault-owned')){vaultToken='';localStorage.removeItem('world-vault');localStorage.removeItem('world-vault-owned')}}
const signedOutAt=()=>Number((String(document.cookie||'').match(/(?:^|; )blv_out=(\d+)/)||[])[1])||0;
try{blv=JSON.parse(localStorage.getItem('world-blv')||'null');if(blv&&blv.at<signedOutAt())forgetBlv()}catch{}
const blvPost=(path,body,token)=>fetch(path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(blv?{'X-BLV-Id':blv.id}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});
const isSaved=()=>!!session&&claimed===session.token+':finished';
function paintBlv(){
 const b=document.querySelector('#blv');if(!b)return;b.hidden=!!boardCode;b.className=blv?'on':'';b.textContent=blv?blv.name.split(' ')[0]:'Sign in with BLV ID';
 b.title=blv?'Your games are saved to your BLV ID':'';
 if(blv)for(const i of document.querySelectorAll('[name=name],[name=hostName]'))if(!i.value)i.value=blv.name;
}
async function useCode(code,quiet){
 try{const r=await blvPost('/api/signin',{code}),d=await r.json();if(!r.ok)throw new Error(d.error);
  blv={id:d.id,name:d.name,at:Date.now()};localStorage.setItem('world-blv',JSON.stringify(blv));claimed='';games=null;myCards=null;paintBlv();void drawGames();void drawCards();void claim(true);if(!quiet)notify('Signed in as '+d.name+'.');
 }catch(e){if(!quiet)notify(e.message||'Sign-in did not work. Try again.')}
}
function signIn(){location.href='https://bestlifeventures.com/play/sign-in/?return='+encodeURIComponent(location.origin+'/'+(joinCode?'?join='+joinCode:''))}
// Puts this seat on the signed-in person's record: once while playing, once more when the game is finished.
async function claim(now){
 if(!blv||!session||!state?.me||boardCode||claiming||state.phase==='ended')return;const want=session.token+(state.phase==='finished'?':finished':':playing');
 if(claimed===want||!now&&Date.now()-claimAt<8000)return;claiming=true;claimAt=Date.now();
 try{const r=await blvPost('/api/rooms/'+session.code+'/claim',{},session.token),d=await r.json();
  if(r.status===401&&/BLV ID/.test(d.error||'')){forgetBlv();paintBlv()}
  else if(r.ok&&d.ok){claimed=want;games=null;if(state?.phase==='finished')void loadCards().catch(()=>{})}
  else if(r.ok){claimed=want+':no';notify(d.why==='other_seat'?'You already have another player in this game on your record.':'This player is already on someone else’s record.')}
 }catch{}finally{claiming=false}
 if(state?.phase==='finished')render();
}
const recordCard=()=>boardCode?'':'<section class="card stack"><h2>Your record</h2>'+(!blv?'<p class="muted">Sign in and this game stays on your BLV ID.</p>'+button('Sign in with BLV ID','blv',''):isSaved()?'<p>Saved to your BLV ID, '+esc(blv.name)+'.</p>':claimed.endsWith(':no')?'<p class="muted">This game is not on your record.</p>':'<p class="muted">Saving to your BLV ID…</p>')+'</section>';
let myCards=null,cardsLinked=false,drawingCards=false;
const grewList=list=>list?.length?'<div class="grew">'+list.map(g=>'<div><span>'+ic('up')+esc(g.trait)+'</span><strong><small>'+fmt(g.from)+'</small> '+fmt(g.to)+'</strong></div>').join('')+'</div>':'<p class="muted">No trait changes yet.</p>';
async function loadCards(){
 if(!blv&&!vaultToken){myCards=[];return}
 const r=await blvPost('/api/my-characters',{vaultToken});if(!r.ok)throw new Error();const d=await r.json();if(blv&&!d.linked){forgetBlv();paintBlv()}
 myCards=d.characters;myBank=d.bank??0;cardsLinked=d.linked;if(d.linked){vaultToken=d.vaultToken;localStorage.setItem('world-vault',vaultToken);localStorage.setItem('world-vault-owned','1')}
}
// Every character: the ones you have played, with their level, then the ones you have not.
async function drawCards(){
 if(state||boardCode||drawingCards)return;
 if(!myCards){drawingCards=true;try{await loadCards();if(!Object.keys(details).length)details=await request('/api/characters')}catch{return}finally{drawingCards=false}}
 const box=document.querySelector('[data-cards]');if(!box||state||!myCards)return;
 const face=(id,c,level,cls='')=>'<button type="button" class="face '+cls+'" data-act="life" data-id="'+esc(id)+'">'+portrait(c.portrait,c.name,'face-art')+'<strong>'+esc(c.name)+'</strong><small>'+level+'</small></button>';
 const rest=Object.entries(details).filter(([id,c])=>!['Guest','Core','Christmas'].includes(c.collection)&&!myCards.some(m=>m.fixtureId===id));
 box.innerHTML='<section class="card stack" id="your-characters"><h2>Your characters</h2><p class="bankline">Your bank: <strong>'+fmt(myBank)+' Coin</strong>. A character who gets out banks the Coin they hold. The bank unlocks characters.</p>'+(myCards.length?(cardsLinked?'':'<p class="muted">Saved on this phone only. Sign in to keep them on your BLV ID.</p>')+'<div class="faces">'+myCards.map(c=>face(c.id,c,'Level '+c.level)).join('')+'</div>':'<p class="muted">'+(blv?'Play a game and your character shows up here.':'Sign in with your BLV ID to see the ones you have played.')+'</p>')+(rest.length?'<h3>Not played yet</h3><div class="faces">'+rest.map(([id,c])=>face(id,c,'Level 1','new')).join('')+'</div>':'')+'</section>';
}
const saved=n=>fmt(Math.abs(n))+' Coin '+(n<0?'lost':'saved');
let lifeOpen=null,lifeChart='capabilities';
function openLife(id){lifeOpen=id;lifeChart='capabilities';paintLife()}
function paintLife(){
 let n=document.querySelector('#life');const mine=myCards?.find(c=>c.id===lifeOpen),c=mine||details[lifeOpen];
 if(!c){n?.remove();return}
 if(!n){n=document.createElement('div');n.id='life';document.body.append(n);n.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;if(b.dataset.act==='lifechart'){lifeChart=b.dataset.id;paintLife()}else if(b.dataset.act==='train'){request('/api/train','POST',{vaultToken,id:lifeOpen,trait:b.dataset.id}).then(d=>{myCards=d.characters;myBank=d.bank;paintLife();void drawCards();notify('Trained. '+b.dataset.id+' +1.')}).catch(e=>notify(e.message))}else{lifeOpen=null;paintLife()}})}
 const grew=t=>mine?.grew.find(g=>g.trait===t);
 n.innerHTML='<div class="modal-shade" data-act="closelife"></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="'+esc(c.name)+'"><div class="public-hero">'+portrait(c.portrait,c.name,'public-portrait')+'<div><h2>'+esc(c.name)+'</h2>'+skillLine(c.skill)+'<strong>Level '+(mine?mine.level:1)+'</strong><br><small>'+(mine?fmt(mine.xp)+' of '+fmt(mine.next)+' XP to level '+(mine.level+1)+' · '+saved(mine.wealth):'Not played yet')+'</small></div></div>'+(c.summary?summaryButton(c.name,c.summary,mine?'As this one is now':''):'')+(mine?'<div class="progress"><span style="width:'+Math.min(100,mine.xp/mine.next*100)+'%"></span></div>':'')
 +'<div class="chart-tabs">'+['capabilities','personality','motivations'].map(k=>button(TALENT[k]??k[0].toUpperCase()+k.slice(1),'lifechart',k===lifeChart?'':'ghost','data-id="'+k+'"')).join('')+'</div>'+radar(c.charts[lifeChart])
 +'<div>'+Object.entries(c.charts[lifeChart]).sort((a,b)=>b[1]-a[1]).map(([t,v])=>'<div class="trait"><div class="row"><strong>'+esc(t)+'</strong><strong>'+(grew(t)?'<span class="up">'+ic('up')+'+'+fmt(v-grew(t).from)+'</span> ':'')+fmt(v)+'</strong></div>'+(lifeChart==='motivations'?'':'<small>Good for '+(GOOD_FOR[t]||'ideas of your own')+'</small>')+(mine&&lifeChart!=='motivations'&&mine.trainLeft&&myBank>=mine.trainPrice?'<button type="button" class="link" data-act="train" data-id="'+esc(t)+'">Train +1 · '+fmt(mine.trainPrice)+' Coin</button>':'')+'</div>').join('')+'</div>'+(mine?'<p class="muted">Bank: '+fmt(myBank)+' Coin. Training is '+fmt(mine.trainPrice)+' Coin a point, '+mine.trainLeft+' left at this level. Playing grows a character faster.</p>':'')+'<p class="muted">'+esc(c.background)+'</p><div class="preview-actions">'+button('Close','closelife','')+'</div></div>';
}
async function drawGames(){
 if(!blv||state||boardCode)return;if(!games)try{const r=await blvPost('/api/my-games');if(!r.ok)return;games=(await r.json()).games}catch{return}
 const box=document.querySelector('[data-games]');if(!box||!games?.length)return;
 box.innerHTML='<details class="card more"><summary>Past games</summary>'+games.map(g=>'<div class="line row"><div><strong>'+esc(g.character_name||'Player')+'</strong><br><small>'+new Date(g.finished_at).toLocaleDateString()+' · '+(g.escaped?'Reached safety':'Did not reach safety')+'</small></div><div style="text-align:right"><strong>#'+g.place+' of '+g.players+'</strong><br><small>'+fmt(g.score)+' pts</small></div></div>').join('')+'</details>';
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
function clock(){if(v3()&&state.opening)return mmss(state.clock.left);if(v3()&&!state.paused)return mmss((storming()?state.clock.commitUntil:state.clock.stormAt)-Date.now());const seconds=Math.max(0,Math.ceil((state?.paused?state.paused.left:state?.deadline-Date.now())/1000)||0);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}
// The narrator speaks from recordings loaded whole before they play, so a slow connection never makes a stutter.
// A browser only allows sound after a tap: until then the button says so, and the first tap anywhere turns it on.
let playing=null,voiceLoading=false,blocked=false,unlocked=false,soundAt=0;const clips=new Map();
function clip(url){
 if(!clips.has(url)){const p=fetch(url).then(r=>{if(!r.ok)throw new Error('No voice');return r.blob()}).then(b=>URL.createObjectURL(b));p.catch(()=>clips.delete(url));clips.set(url,p);
  if(clips.size>30){const [old,was]=clips.entries().next().value;clips.delete(old);was.then(u=>URL.revokeObjectURL(u)).catch(()=>{})}}
 return clips.get(url);
}
function hush_(){const p=playing;playing=null;p?.stop?.();sound.pause();if(deviceVoice)speechSynthesis.cancel();deviceVoice=false;voiceLoading=false}
async function playClips(urls){
 hush_();const run=playing={};voiceLoading=true;paintVoice();urls.forEach(u=>clip(u).catch(()=>{}));
 try{for(const u of urls){
  const src=await clip(u);if(playing!==run)return false;
  const over=new Promise(done=>{run.stop=done;sound.onended=done;sound.onerror=done});sound.src=src;await sound.play();voiceLoading=false;paintVoice();await over;if(playing!==run)return false;
 }playing=null;paintVoice();return true}
 catch(e){if(playing===run){playing=null;voiceLoading=false}if(e.name==='NotAllowedError')blocked=true;paintVoice();if(e.name==='AbortError')return false;throw e}
}
const SILENT=()=>'data:audio/wav;base64,'+btoa('RIFF\xb4\x01\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x40\x1f\0\0\x01\0\x08\0data\x90\x01\0\0'+'\x80'.repeat(400));
function unlock(){if(unlocked||playing)return;unlocked=true;if(blocked){soundAt=Date.now();againNews()}blocked=false;sound.onended=sound.onerror=null;sound.src=SILENT();sound.play().then(()=>followStory()).catch(e=>{if(e.name==='NotAllowedError')unlocked=false})}
const voiceOn=()=>!!playing||deviceVoice;
const voiceLabel=()=>boardCode?(state?.narrator===false?'No narrator right now':blocked?'Tap for the narrator':autoVoice?'Narrator is on':'Narrator is off'):voiceLoading?'Getting the narrator…':voiceOn()?'Stop':'Read aloud';
function paintVoice(){document.querySelectorAll('[data-act=narrate]').forEach(b=>b.textContent=voiceLabel())}
function quiet(){hush_();paintVoice()}
function deviceRead(){if(!window.speechSynthesis)return notify('The voice is unavailable. Read it aloud.');const u=new SpeechSynthesisUtterance(state.spoken||state.story);u.rate=.95;u.onend=()=>{deviceVoice=false;paintVoice()};deviceVoice=true;speechSynthesis.speak(u);paintVoice()}
async function speak(){
 const v=state?.voice;if(!v?.url)return state?.voicePending?notify('The narrator is still writing. One moment.'):deviceRead();
 heard=v.url;try{await playClips(v.urls??[v.url])}catch{if(blocked)heard=null;else deviceRead()}
}
// The shared screen reads each new story by itself, after the opening has been told.
function followStory(){if(!boardCode||!autoVoice||blocked)return;state?.intro?.forEach(u=>clip(u).catch(()=>{}));if(v3()&&(state?.phase==='connect'||newsNow||news.length))return boardNews();if(state?.voice?.url&&state.voice.url!==heard&&!introDue())void speak()}
// News on the shared screen: it pops up over everything the moment something happens, and is read out loud. One at a time, in order.
// Small steps of work stay in the line at the bottom. Nothing pops up before its recording is here, so words and voice start together.
let news=[],newsRoom='',newsNow=null,newsSeen=new Set();const newsAt=new Map(),wait=ms=>new Promise(ok=>setTimeout(ok,ms));
const leadNews=()=>(state?.broadcasts||[]).filter(b=>b.level!=='written').at(-1);
function boardNews(){
 if(!boardCode||!state||!v3())return;
 const all=state.broadcasts||[];
 if(newsRoom!==state.code){newsRoom=state.code;news=[];newsNow=null;newsSeen=new Set(introDue()?[]:all.map(b=>b.id))}
 if(!inPlay()){news=[];closeNews();return}
 for(const b of all)if(!newsSeen.has(b.id)){newsSeen.add(b.id);if(b.level!=='written'){news.push(b.id);newsAt.set(b.id,Date.now())}}
 if(news.length>4)news=news.slice(-4); // a busy minute: the newest matter, the rest stay in the list
 void nextNews();
}
function closeNews(){const on=newsNow;newsNow=null;document.querySelector('#news')?.remove();if(on)quiet()}
function againNews(){const b=leadNews();if(v3()&&inPlay()&&b&&!newsNow&&!news.includes(b.id))news.unshift(b.id)}
// Who and what a piece of news is about, found by the names in it, so news from any world and any moment gets its pictures.
const named=(text,name,flags='')=>!!name&&new RegExp('(^|[^A-Za-z])'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![A-Za-z])',flags).test(text);
function inNews(raw){
 const told=relexText(raw),has=(n,f)=>named(raw,n,f)||named(told,relexText(n||''),f);
 return {people:state.players.filter(p=>has(p.profile)),locals:(state.npcs||[]).filter(n=>has(n.name)||has(n.role,'i')),ways:state.routes.filter(w=>has(w.name))};
}
function newsArt(raw,big=false){
 // The pictures match the headline; only when it names nobody do they come from the rest.
 const seen=inNews(sentences(raw)[0]),{people,locals,ways}=seen.people.length||seen.locals.length||seen.ways.length?seen:inNews(raw),who=people.length||locals.length||ways.length?people:big?state.players:[],most=big?6:4,cls=big?'news-face':'avatar';
 const all=[...who.map(p=>[whoFace(p,cls),p.profile||p.name]),...locals.map(n=>[localFace(n,cls+' public')||portrait('',n.role,cls),n.name||n.role])];
 const faces=all.slice(0,most).map(([img,name])=>'<figure>'+img+(big?'<figcaption>'+esc(name)+'</figcaption>':'')+'</figure>').join('')+(all.length>most?'<figure class="news-more">+'+(all.length-most)+'</figure>':'');
 const places=ways.slice(0,big?2:1).map(w=>{const ready=w.progress>=w.required;return '<figure class="news-place">'+tile(wayName(w),ready?'check':'')+(big?'<figcaption>'+esc(w.name)+'</figcaption>'+bar(w)+'<small>'+(ready?'Ready'+(state.setting?.noPassage?'':' · room for '+w.capacity):Math.round(100*w.progress/w.required)+'%')+'</small>':'')+'</figure>'}).join('');
 return faces||places?'<div class="news-art'+(big?' big" style="--n:'+Math.min(all.length,most+1)*1+';--w:'+Math.min(ways.length,2):'')+'">'+faces+places+'</div>':'';
}
const bar=w=>'<div class="news-bar" role="img" aria-label="'+Math.round(Math.min(100,100*w.progress/w.required))+' percent done"><i style="width:'+Math.min(100,100*w.progress/w.required)+'%"></i></div>';
function paintNews(raw){
 let n=document.querySelector('#news');if(!n){n=document.createElement('div');n.id='news';document.body.append(n);n.addEventListener('click',()=>{if(Date.now()-soundAt<500&&newsNow)news.unshift(newsNow.id);closeNews();void nextNews()})}
 n.innerHTML='<div class="modal-shade"></div><section class="news-flash" role="alert"><div class="onair"><strong>ISLAND NEWS</strong><span class="live">LIVE</span></div>'+newsArt(raw,true)+'<h1'+(sentences(relexText(raw))[0].length>70?' class="long"':'')+'>'+esc(sentences(relexText(raw))[0])+'</h1>'+(/Choose your way out/.test(relexText(raw))?'<p>Choose your way out.</p>':'')+'<small data-sound '+(blocked?'':'hidden')+'>Click once to hear the news.</small></section>';
}
// When there is no recording the computer's own voice reads it, so news is never silent.
const sayDevice=text=>new Promise(done=>{if(!window.speechSynthesis)return done();const u=new SpeechSynthesisUtterance(text);u.rate=.95;u.onend=u.onerror=()=>{deviceVoice=false;done()};deviceVoice=true;speechSynthesis.speak(u);setTimeout(done,45000)});
async function nextNews(){
 if(!document.body||newsNow||!news.length||!inPlay()||state.paused||introDue()||voiceOn())return;
 const id=news[0],find=()=>state?.broadcasts?.find(b=>b.id===id),b=find();if(!b){news.shift();return}
 if(b.level==='broadcast'&&state.voicePending&&Date.now()-newsAt.get(id)<30000)return; // the narrator is still writing it
 const run=newsNow={id},story=b.level==='broadcast',talk=autoVoice&&!blocked,urls=!state.narrator?[]:story?(state.voice?.urls||[]).slice(0,1):['/api/rooms/'+state.code+'/voice?id=news-'+id+'&part=0'];
 if(talk&&urls.length)await Promise.race([clip(urls[0]).catch(()=>{}),wait(10000)]);
 if(newsNow!==run)return;news.shift();const raw=find()?.text||b.text,all=relexText(raw),text=story?sentences(all)[0]:all;if(story)heard=state.voice?.url??heard;paintNews(raw);render();
 const least=wait(talk?4500:Math.max(5000,text.split(' ').length*330));let whole=true;
 if(talk)try{if(!urls.length)throw new Error('No recording');whole=await Promise.race([playClips(urls),wait(90000)])}
  catch{if(blocked){const h=document.querySelector('#news [data-sound]');if(h)h.hidden=false;await wait(6000)}else if(newsNow===run)await sayDevice(text)}
 await least;if(newsNow!==run)return;
 if(whole===false&&state?.paused)news.unshift(id);closeNews();render();void nextNews();
}
// An opening scene waits for its own recording too; if that takes too long the story goes on without it.
const settled=new Set(),holding=new Set();
function sceneReady(at){
 const u=boardCode&&autoVoice&&!blocked&&state.intro?.[at];if(!u||settled.has(u))return true;
 if(!holding.has(u)){holding.add(u);void Promise.race([clip(u).catch(()=>{}),wait(12000)]).then(()=>{settled.add(u);holding.delete(u);paintIntro()})}
 return false;
}
const joinForm=()=>'<form id="join" class="card stack"><h2>'+(joinCode?'Join game '+joinCode:'Join a game')+'</h2>'+(joinCode?'<input type="hidden" name="code" value="'+joinCode+'">':label('Room code','<input name="code" maxlength="6" pattern="[A-Fa-f0-9]{6}" placeholder="A1B2C3" required autocomplete="off" style="text-transform:uppercase">'))+label('Your name','<input name="name" placeholder="Name" required maxlength="30" autocomplete="given-name">')+'<button class="btn'+(joinCode?'':' secondary')+'">Join room</button>'+(joinCode?'':button('Show on this TV or laptop','tv','ghost'))+'</form>';
const backCard=()=>last&&(!joinCode||last.code===joinCode)?'<section class="card stack"><h2>Back to game '+esc(last.code)+'</h2>'+button('Continue as '+esc(last.name||'yourself'),'back','')+'</section>':'';
// Where a game runs. A TV or computer only shows it; a phone also plays.
const WHERE=[['screen','tv','On this screen','TV or computer. Everyone joins by phone.'],['phone','phone','On my phone','I am playing too.']];
// Inside a Bubble games room every person plays on their own screen, so a game started there is always "On my phone".
const inRoom=(()=>{try{return window.self!==window.top}catch{return true}})(),ROOM='https://bubble.bestlifeventures.com';
let hostWhere=inRoom||new URLSearchParams(location.search).get('where')==='phone'?'phone':typeof innerWidth!=='undefined'&&innerWidth>=900?'screen':'phone';
// The room keeps one link for everyone: say it as soon as there is a game, and again if it changes.
// The room says when not everyone hears you; the Talk tab carries the same mark as the room's People button.
let heardAll=true;if(inRoom&&typeof addEventListener==='function')addEventListener('message',e=>{if(e.origin===ROOM&&e.data?.type==='blv-hear'){heardAll=e.data.all!==false;if(state)render()}});
let toldRoom='';const tellRoom=()=>{if(!inRoom||!state?.code||!session)return;const link=location.origin+'/?join='+state.code;if(link===toldRoom)return;toldRoom=link;try{window.parent.postMessage({type:'blv-game',game:'jive',link},ROOM)}catch{}};
let screenKey='';try{const k=JSON.parse(localStorage.getItem('world-screen')||'null');if(k&&k.code===boardCode?.toUpperCase())screenKey=k.token}catch{}
function openBoard(code,key=''){boardCode=code;screenKey=key;state=null;lastPoll=0;history.pushState(null,'','/?board='+code);render();paintBlv();scrollTo(0,0)}
async function startOnScreen(body){
 busy=true;try{const d=await request('/api/rooms','POST',{...body,screen:true},null);localStorage.setItem('world-screen',JSON.stringify({code:d.code,token:d.screenToken}));openBoard(d.code,d.screenToken)}catch(e){notify(e.message)}finally{busy=false}
}
async function screenDo(op,body={}){
 if(busy)return;busy=true;try{state=await request('/api/rooms/'+boardCode+'/'+op,'POST',{...body,expectedRound:state.round},screenKey);needsRender=true}catch(e){notify(e.message)}finally{busy=false}render();
}
const screenButton=(text,op,cls='secondary',extra='')=>button(text,'screen',cls,'data-op="'+op+'" '+extra);
function joinScreen(){
 const ps=state.players,choosing=ps.filter(p=>!p.profile),ready=ps.length>=2&&!choosing.length;
 return '<div class="hero join-screen"><div class="stack"><div><div class="eyebrow">Join the game</div><h1>'+state.code+'</h1><p>Point your phone camera at the code, or go to '+esc(location.host)+' and type '+state.code+'.</p></div><div>'+ps.map(p=>'<div class="line row">'+(p.profile?whoRow(p,esc(p.profile)):'<div><strong>'+esc(p.name)+'</strong> <small>Choosing a character</small></div>')+(screenKey?screenButton('Remove','remove','ghost small','data-id="'+p.id+'" aria-label="Remove '+esc(p.name)+'"'):'')+'</div>').join('')+'</div>'
 +(screenKey?'<div class="row wrap">'+screenButton('Start game','start','',ready?'':'disabled')+(ps.length<12?screenButton('Add a practice player','bot','ghost'):'')+'</div>':'')+'<div class="row">'+button(voiceLabel(),'narrate','ghost small')+'</div>'
 +'<p class="muted">'+(ps.length<2?(ps.length?'1 more to start.':'Waiting for phones. You need at least 2 players.'):choosing.length?'Waiting for '+choosing.map(p=>esc(p.name)).join(', ')+' to choose a character.':screenKey?'Everyone is ready.':'Ready to start.')+'</p></div>'+qrBox()+'</div>';
}
const WORLDS=[['island','World: Island-001','Island Storm','A storm-hit island. Get everyone off.',0,false],['christmas','World: Christmas-001','Toys, Toys, Toys','Christmas Eve at the North Pole. One delivery: on time, correct and working.',3000,false]];
// Named, not built yet (the last two names are working names). Always listed after the worlds that can be played.
const SOON=[['wizardry','World: Wizardry-001','School of Wizardry','Learn, choose, and face the Showdown.',0,true],['arena','World: Arena-001','Last One Standing','Everyone enters. One is left.',0,true],['cover','World: Cover-001','Under Cover','One crew, borrowed names, one good deed.',0,true],['draft','World: Draft-001','Draft Hoops','Build a team. Win the league.',0,'/hoops/']];
// What kind of night each world is, said before anyone picks it: its vibe, its objective, three ratings out of 5 and how long a game runs.
const WORLD_CARD={island:{vibe:'Team Survival',goal:'Get off the island',rate:[3.5,3,4],minutes:[30,60]},christmas:{vibe:'Jolly Spirits',goal:'Deliver the presents',rate:[5,2.5,1],minutes:[15,60]},wizardry:{vibe:'Become the Ultimate Wizard',goal:'Pass the Trial, top the class',rate:[3,5,3.5],minutes:[20,45]},arena:{vibe:'Survival of the Fittest',goal:'Be the last one standing',rate:[2,3.5,5],minutes:[15,25]}};
const worldCard=k=>{const c=WORLD_CARD[k];if(!c)return '';return '<span class="wcard"><b class="vibe">'+c.vibe+'</b><small>Objective: '+c.goal+' · '+c.minutes[0]+' to '+c.minutes[1]+' minutes</small>'+['Teamwork','Creativity','Temptation'].map((t,i)=>'<span class="wrate"><small>'+t+'</small><i><u style="width:'+c.rate[i]*20+'%"></u></i><small>'+c.rate[i]+'</small></span>').join('')+'</span>'};
const TALENT={capabilities:'Talents',personality:'Personality',motivations:'Motivations'};
// While the Christmas world is free (through January 1) it comes first and is the one picked. After that the island is, by itself.
const xmasNow=(at=Date.now())=>at<new Date(2027,0,2).getTime();
if(xmasNow())WORLDS.reverse();WORLDS.push(...SOON);
let hostWorld=xmasNow()?'christmas':'island';
const noSeats=()=>!!state?.setting?.noPassage;
// A world that scores the night: one bar for each thing measured, and the overall number.
// The village: one painting, and each station's own things pile up on the snow beside it as that station fills.
const VILLAGE={letters:[.07,.38],shop:[.1,.88],bench:[.7,.9],sleigh:[.76,.41]};
const village=(sc,m)=>'<figure class="village"><img src="/art/northpole.jpg" alt="The North Pole village" decoding="async">'+m.map(([k,done,now,id])=>{const at=VILLAGE[id];if(!at)return '';return Array.from({length:Math.min(5,Math.floor((sc[k]||0)*5+.001))},(_,i)=>'<img class="np" src="/art/np-'+id+'.png" alt="" style="left:'+((at[0]+i*.045)*100).toFixed(1)+'%;top:'+((at[1]-(i%2)*.035)*100).toFixed(1)+'%">').join('')}).join('')+'</figure>';
const scoreCard=big=>{const sc=state?.score,m=state?.setting?.measures;if(!sc||!m)return '';const n=x=>Math.round(x*100),rows=m.map(([k,done,now,id])=>'<div class="meter"><div class="row"><small>'+(id?ic(id):'')+(big?done:now||done)+'</small><small>'+n(sc[k])+'%</small></div><span class="progress"><span style="width:'+n(sc[k])+'%"></span></span></div>').join('');
 return '<section class="card stack scorecard">'+(big?'':sec('ring','The delivery','<small>Needs '+n(state.setting.floor??.5)+'%</small>'))+'<div class="row"><strong>'+(big?'Overall':'If it left now')+'</strong>'+pct(sc.rate*100)+'</div>'+village(sc,m)+rows+'<small>'+(big?'On time, correct and working only count for toys that were delivered.':'A toy only counts if it is built. Then the sleigh, the letters and the testing each count for a third.')+'</small></section>'};
// Posts: who runs what, and which of their stations comes first.
const postsCard=()=>{const ps=state?.posts;if(!ps?.length||state.phase!=='connect')return '';const way=id=>state.routes.find(r=>r.id===id)?.name??id;return '<section class="card stack posts">'+sec('person','Who runs what','<small>Their first station goes better for everyone</small>')+ps.map(x=>{const mine=x.holder===me().id;return '<div class="line stack"><div class="row"><div><strong>'+esc(x.name)+'</strong><br><small>'+(x.holder?esc(x.holderName)+' · '+esc(way(x.priority))+' first · +'+x.boost+'% there':'Nobody yet. No boost.')+'</small></div>'+(mine?button('Step down','post','ghost small','data-id="'+x.id+'" data-op="leave"'):x.holder?'':button('Take it','post','small','data-id="'+x.id+'" data-op="take"'))+'</div>'+(mine?'<div class="grid duo">'+x.routes.map(r=>button(way(r)+' first','post',x.priority===r?'':'ghost','data-id="'+x.id+'" data-op="priority" data-route="'+r+'"')).join('')+'</div>':'')+'</div>'}).join('')+'</section>'};
const costOf=id=>state?.bank?.prices?.[id]??0,owns=id=>!!state?.bank?.unlocked?.includes(id);
const priceTag=n=>'<span class="price"><s>'+n.toLocaleString()+'</s> <b>0</b> Coin</span>';
// Each world tells its own story in its own words. The words arrive with the game and are swapped in as the page is drawn.
let lexId=null,lexRx=null,lexMap=null;
function relexText(t){const s=state?.setting;if(!s?.words||!t)return t;if(lexId!==s.id){lexMap=new Map(s.words);const edge=k=>(/^[A-Za-z]/.test(k)?'(?<![A-Za-z])':'')+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(/[A-Za-z]$/.test(k)?'(?![A-Za-z])':'');lexRx=new RegExp([...lexMap.keys()].sort((a,b)=>b.length-a.length).map(edge).join('|'),'g');lexId=s.id}return t.replace(lexRx,k=>lexMap.get(k)??k)}
function relexNode(n){if(n.nodeType===3){if(n.parentNode?.nodeName==='TEXTAREA'||n.parentNode?.nodeName==='SCRIPT'||n.parentNode?.nodeName==='STYLE')return;const t=relexText(n.nodeValue);if(t!==n.nodeValue)n.nodeValue=t;return}if(n.nodeType!==1)return;for(const a of ['placeholder','aria-label'])if(n.hasAttribute?.(a)){const v=relexText(n.getAttribute(a));if(v!==n.getAttribute(a))n.setAttribute(a,v)}for(const c of n.childNodes)relexNode(c)}
if(typeof MutationObserver!=='undefined'&&typeof document!=='undefined')new MutationObserver(ms=>{if(!state?.setting?.words)return;for(const m of ms){if(m.type==='characterData')relexNode(m.target);else for(const n of m.addedNodes)relexNode(n)}}).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
// An invitation wears the world of the game it leads to. Until the game answers it shows no world at all, so the wrong one never flashes up.
let invite=null;
const INVITES={island:['The Last<br>Departure.','A storm broke the island. Another one is coming. Get off together before it hits.'],christmas:['Toys, Toys,<br>Toys.','A blizzard shut the North Pole down on Christmas Eve. One delivery has to go out tonight. Get it ready together.']};
const HOME={island:'A storm broke the island. Another one is coming. Talk, trade and work together to get off before it hits.',christmas:'A blizzard shut the North Pole down on Christmas Eve. Talk, trade and work together to get one delivery out tonight.'};
const inviteHero=()=>{const w=INVITES[invite]?invite:null,[t,d]=INVITES[w]||['Jive Life.','Finding your game…'];return '<section class="hero invite'+(w?' '+w:'')+'" data-invite><div class="eyebrow">You are invited</div><h1>'+t+'</h1><p>'+d+'</p></section>'};
async function findInvite(){
 if(!joinCode||session)return;
 try{const g=await request('/api/rooms/'+joinCode+'/board','GET',null,null);invite=g.setting?.theme==='ice'?'christmas':'island'}catch{invite='island'}
 if(state||!joinCode)return;const n=document.querySelector('[data-invite]');if(n)n.outerHTML=inviteHero(); // only the picture: a name being typed stays
 paintWorld();
}
function landing(){
 if(joinCode)return '<div class="stack">'+inviteHero()+backCard()+joinForm()+button('This is the TV: just show the game','tv','ghost')+'</div>';
 return html`<div class="stack"><section class="hero invite ${hostWorld}" data-home><div class="eyebrow">A game about people</div><h1>${INVITES[hostWorld][0]}</h1><p>${HOME[hostWorld]}</p>${button(ic('person')+'Your characters','characters','')}${button('How to play','howto','secondary')}</section>
 ${howModal()}${backCard()}${tvCard()}${inRoom?'':'<p class="apart">Playing apart? <a href="https://bubble.bestlifeventures.com/play?game=jive" target="_blank" rel="noopener">Start a room</a> to talk while you play. Up to 8.</p>'}<div class="grid"><form id="create" class="card stack"><h2>Start a game</h2><div class="worlds">${WORLDS.map(([k,n,t,d,cost,soon])=>typeof soon==='string'?'<a class="world w-'+k+'" href="'+soon+'" style="text-decoration:none;color:inherit;display:block"><small class="wnum">'+n+'</small><strong>'+t+'</strong><small>'+d+'</small>'+worldCard(k)+'<small class="until">Play now · its own game</small></a>':'<button type="button" class="world w-'+k+'" '+(soon?'disabled':'data-act="world" data-id="'+k+'"')+' aria-pressed="'+(hostWorld===k)+'"><small class="wnum">'+n+'</small><strong>'+t+'</strong><small>'+d+'</small>'+worldCard(k)+(cost?priceTag(cost):'')+(soon?'<small class="until">Coming soon</small>':cost?'<small class="until">Free through January 1</small>':'')+'</button>').join('')}</div><input type="hidden" name="world" value="${hostWorld}"><div class="where">${WHERE.map(([k,icon,t,d])=>'<button type="button" data-act="where" data-id="'+k+'" aria-pressed="'+(hostWhere===k)+'">'+ic(icon)+'<strong>'+t+'</strong><small>'+d+'</small></button>').join('')}</div><div data-hostname ${hostWhere==='screen'?'hidden':''}>${label('Your name','<input name="hostName" placeholder="Name" maxlength="30">')}</div>${blv&&hostWhere!=='screen'?'<small>Signed in as '+esc(blv.name)+': no host code needed. The game uses your O credits.</small>':label('Host code','<input name="accessCode" type="password" maxlength="500" autocomplete="off" required>')+'<small>Message Miles for the code, or sign in with your BLV ID and start it on your phone. Joining a game needs no code.</small>'}${label('How long',opt('duration',[10,15,20,30,45,60].filter(m=>m>=(WORLD_CARD[hostWorld]?.minutes[0]??10)&&m<=(WORLD_CARD[hostWorld]?.minutes[1]??60)).map(m=>[m,m+' minutes']),WORLD_CARD[hostWorld]?.minutes[0]??15))}<small>The clock starts after the intro. Short games are the same game on a faster clock.</small><details class="more"><summary>Settings</summary><div class="stack">${label('Narrator',opt('voice',[['draco','Draco'],['athena','Athena'],['zeus','Zeus'],['orion','Orion'],['luna','Luna']],'draco'))}<label class="check"><input type="checkbox" name="hints"> Hints · shows the steps, who suits a job, ideas to tap, and who to send a deal to</label><label class="check"><input type="checkbox" name="balanced" checked> Balanced · experienced characters get harder goals</label><label class="check"><input type="checkbox" name="christmas" checked> Santa and Elf · free through January 1</label><label>How hard<select name="difficulty"><option value="easy">Easy</option><option value="standard" selected>Standard</option><option value="hard">Hard</option></select></label></div></details>${creditLine()}<button class="btn" data-go>${hostWhere==='screen'?'Show the QR code':'Create game'}</button></form>
 <form id="join" class="card stack"><h2>Join a game</h2>${label('Room code','<input name="code" maxlength="6" pattern="[A-Fa-f0-9]{6}" placeholder="A1B2C3" required style="text-transform:uppercase">')}${label('Your name','<input name="name" placeholder="Name" required maxlength="30">')}<button class="btn secondary">Join room</button></form></div>
 <div data-cards></div><div data-games></div></div>`;
}
function lobby(){
 const mine=state.players.find(p=>p.id===me()?.id),selected=me()?.character;
 const card=r=>{const count=state.players.filter(p=>p.fixtureId===r.id&&p.id!==me()?.id).length,disabled=count>=(state.christmas?2:1);return '<button class="profile-button '+(mine?.fixtureId===r.id?'selected':'')+'" data-act="profile" data-id="'+r.id+'">'+portrait(r.portrait,r.name,'selector-portrait')+'<span class="selector-caption"><strong>'+esc(r.name)+'</strong><small>'+(mine?.fixtureId===r.id?'Selected':disabled?'Taken':count?'One other life in play':'Available')+'</small>'+(owns(r.id)?'':/seasonal/.test(r.id)?(costOf(r.id)?'<span class="price"><b>'+fmt(costOf(r.id))+'</b> Coin</span>':priceTag(2500)):costOf(r.id)?'<span class="price"><b>'+fmt(costOf(r.id))+'</b> Coin</span>':state.bank&&/^origin-/.test(r.id)?'<span class="price">Free pick</span>':'')+'</span></button>'};
 const named=state.roster.filter(r=>r.collection!=='Guest'),guests=state.roster.filter(r=>r.collection==='Guest');
 return html`<div class="stack"><section class="hero${state.setting?.theme==='ice'?' christmas':''}"><div class="row"><div><div class="eyebrow">Room code</div><h1>${state.code}</h1></div>${pill(state.players.length+'/12 joined','good')}</div><p>Others join with this code on their own phone.</p>${qrOpen?'<div class="qr-pop">'+qrBox()+'</div>':''}<div class="top-actions">${button(qrOpen?'Hide the QR code':'Show a QR code','toggleqr','ghost')}${button('Send the link','invite','')}${button('Open shared screen','shared')}</div></section>
 <div class="split"><section class="card stack"><h2>Choose a character</h2>${state.bank?'<p class="muted bankline">Your bank: <strong>'+fmt(state.bank.coin)+' Coin</strong>'+(state.bank.freePicks?' · '+state.bank.freePicks+' free '+(state.bank.freePicks===1?'pick':'picks')+' left':'')+'</p>':''}
 ${state.vault?.length?'<div class="stack"><h3>Continue a life</h3>'+state.vault.map(v=>'<div class="card flat stack"><div class="row"><div class="person-line">'+portrait(v.portrait,v.name)+'<div><strong>'+esc(v.name)+'</strong><br><small>Level '+v.level+' · '+fmt(v.wealth)+' wealth</small></div></div>'+button(me()?.variationId===v.id?'Selected':'Continue','continue',me()?.variationId===v.id?'':'secondary','data-id="'+v.id+'" '+(v.active||!state.roster.some(r=>r.id===v.fixtureId)?'disabled':''))+'</div>'+button('Retire and restart','retire','ghost','data-id="'+v.id+'" '+(v.active||!state.roster.some(r=>r.id===v.fixtureId)?'disabled':''))+'</div>').join('')+'</div>':''}<h3>Start a new life</h3><div class="character-grid">${named.map(card).join('')}</div>${guests.length?'<details class="extra-profiles" '+(state.players.length>6&&!state.christmas?'open':'')+'><summary>More seats</summary><div class="character-grid">'+guests.map(card).join('')+'</div></details>':''}
 ${selected?'<section class="card flat stack"><div class="row"><h3>'+esc(selected.name)+'</h3>'+pill(fmt(selected.startingCoin)+' Coin to start')+'</div><p>'+esc(selected.background)+'</p><small>Development opportunity: '+esc(selected.development||'')+'</small></section>':''}
 ${selected?'<div class="row"><div><small>Ambition</small><br><strong>'+esc(me().ambition)+'</strong></div>'+button('Change','ambition','ghost')+'</div>':''}
 </section><section class="card stack"><h2>The table</h2>${state.players.map(p=>'<div class="row line">'+whoRow(p,esc(p.profile)+' · Tap to see')+'<div class="row">'+(p.id===me()?.id?button('Change name','rename','ghost small'):'')+(p.profile?'':pill('Choosing'))+(isHost()&&p.id!==me().id?button('Remove','remove','ghost small','data-id="'+p.id+'" aria-label="Remove '+esc(p.name)+'"'):'')+'</div></div>').join('')}${isHost()?button(state.christmas?'Remove Santa and Elf':'Add Santa and Elf','christmas','ghost'):''}${isHost()&&state.players.length<12?button('Add a practice player','bot','ghost'):''}${isHost()&&state.players.length<2?'<small>You need at least 2. Practice players are run by the game, so you can try it alone.</small>':''}${state.players.some(p=>!p.profile)?'<small class="waiting">Waiting for '+state.players.filter(p=>!p.profile).map(p=>p.id===me()?.id?'you':esc(p.name)).join(', ')+' to choose a character.</small>':''}${isHost()?button('Start the game','start','',state.players.length<3||state.players.some(p=>!p.profile)?'disabled':''):(state.hostId?'<p class="muted">Waiting for the host to start.</p>':'<p class="muted">Waiting for the shared screen to start the game.</p>')}</section></div>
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
 // Each heading opens a line that says what it means in the game. Tap the i.
 const WHAT={'Best at':'Capabilities. Every way out needs six kinds of work: investigate, persuade, gather, design, build and organize. Each leans on one of these. The higher it is, the more often that kind of work succeeds for this character.','By nature':'Personality: how your character carries themselves. Each kind of work leans on one talent and one of these, equally. Patience: investigate. Confidence: persuade. Assertiveness: gather. Adaptability: design. Composure: build. Trust: organize. You make every choice; these decide how well it goes.','Cares most about':'Motivations. Each becomes a personal goal for this game. What the character cares about most is worth the most points.','Works best by':'Work styles. Work done this way costs this character less energy, so they can do more of it.','Room to grow':'Where this character starts out weakest. Everything can be trained by doing it.'};
 const head=t=>'<details class="what"><summary><small>'+t+'</small><span class="i" aria-label="What does this mean?">i</span></summary><p class="muted">'+WHAT[t]+'</p></details>';
 const row=(t,list)=>'<div class="line">'+head(t)+'<div class="row wrap" style="justify-content:flex-start;margin-top:6px">'+esc(list.join(', '))+'</div></div>';
 return '<div class="modal-shade" data-act="closepreview"></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="'+esc(r.name)+'"><div class="public-hero">'+portrait(r.portrait,r.name,'public-portrait')+'<div><h2>'+esc(r.name)+'</h2><small>Starts with '+fmt(a.coin)+' Coin</small>'+skillLine(a.skill)+'</div></div>'+(a.summary?summaryButton(r.name,a.summary):'')+'<p>'+esc(a.background)+'</p>'+(a.charts?'<div class="chart-tabs">'+['capabilities','personality','motivations'].map(k=>button(TALENT[k]??k[0].toUpperCase()+k.slice(1),'chart',k===chart?'':'ghost','data-id="'+k+'"')).join('')+'</div>'+radar(a.charts[chart]):'')+row('Best at',a.strengths)+row('By nature',a.nature)+row('Cares most about',a.cares)+row('Works best by',a.styles)+(a.workStyles?'<div class="line workstyles stack"><small>How fast each kind of work goes. A fuller bar is faster for this character.</small>'+Object.entries(a.workStyles).map(([k,v])=>'<div class="ws"><div class="row"><strong>'+esc(k)+'</strong><small>'+(v>=80?'Very efficient':v>=62?'Efficient':v>=40?'Average':v>=25?'Less efficient':'Low efficiency')+'</small></div><div class="ws-bar"><i style="width:'+v+'%;background:hsl('+Math.round(v*1.2)+' 70% 48%)"></i></div></div>').join('')+'</div>':'')+'<div class="line">'+head('Room to grow')+'<p style="margin:6px 0 0">'+esc(a.development)+'</p></div><div class="preview-actions">'+(!mine&&!taken&&costOf(r.id)?'<p class="muted">Your bank: '+fmt(state.bank.coin)+' Coin. Unlocked characters stay yours.</p>':'')+button(mine?'Keep '+esc(r.name):taken?'Taken':costOf(r.id)?(state.bank.coin>=costOf(r.id)?'Unlock for '+fmt(costOf(r.id))+' Coin':fmt(costOf(r.id))+' Coin to unlock'):'Choose '+esc(r.name),mine?'closepreview':costOf(r.id)?'unlock':'choose','','data-id="'+r.id+'" '+((taken&&!mine)||(!mine&&costOf(r.id)>(state.bank?.coin??0))?'disabled':''))+button('Back','closepreview','ghost')+'</div></div>';
}
// Sections that open with a tap. What a player opened stays open while the page refreshes itself.
const folds=new Set(['goals']);
const sec=(icon,title,extra='')=>'<header class="sec">'+ic(icon)+'<h2>'+title+'</h2>'+extra+'</header>';
const fold=(id,title,extra,body,open=false)=>'<details class="fold" data-fold="'+id+'" '+(open||folds.has(id)?'open':'')+'><summary><span>'+title+'</span>'+(extra||'')+'</summary><div class="stack">'+body+'</div></details>';
// Between rounds: what you did, what came of it, what moved. Round 1 explains the game instead.
let recapSeen=sessionStorage.getItem('world-recap')||'',recapAgain=false,npcDeal=null,handAt=null,stuckOpen=false;
const recapKey=()=>state.code+':'+state.round;
const MARK={exceptional:'star',success:'check',partial:'half',failure:'cross',complication:'warn',unavailable:'half',skipped:'half'};
// Pictures first: one icon per way out and per kind of action, points as dots, and short chips for what changed.
const WAY=['ferry','rescue','air','shelter'];
// What a way out needs right now: the stage, in words, and the strengths it leans on. Never who should do it.
const stageLine=r=>r.stage?'<div class="stage-now"><small>Needs now</small><strong>'+esc(r.stage.name)+'</strong><small>'+esc(r.stage.does[0].toUpperCase()+r.stage.does.slice(1))+'. Goes best for a character strong in '+r.stage.traits.map(esc).join(' and ')+'.</small>'+goodsHint(r.stage)+'</div>':'';
// The whole goal, taken apart: each part says how far it is and what is stopping it, and opens into its steps in order.
const partStop=r=>r.progress>=r.required?'<small class="part-ok">Done</small>':(r.stopping||[]).slice(0,1).map(t=>'<small class="part-stop">'+esc(t)+'</small>').join('');
function partSteps(r){
 if(!r.stages)return '';
 // Hints off: the problem is said, and how to solve it is the table's to work out.
 if(!state.hints)return (r.progress>=r.required?'':'<div class="stage-now">'+(r.stopping||[]).map(t=>'<strong class="part-stop">'+esc(t)+'</strong>').join('')+'<small>How you get past it is up to the table. Say what your character does on the Act tab.</small></div>')+((me()?.knowledge||[]).filter(k=>k.plan&&k.route===r.id).slice(-1).map(k=>'<div class="stage-now"><small>Your plan, only you see it</small><small>'+esc(k.text)+'</small></div>').join(''));
 const plan=(me()?.knowledge||[]).filter(k=>k.plan&&k.route===r.id).at(-1);
 return '<ol class="part-steps">'+r.stages.map(x=>{const done=x.done>=x.need;return '<li class="'+(done?'done':'now')+'">'+ic(done?'check':'warn')+'<div><strong>'+esc(x.name)+'</strong>'+(done?'<small>Done</small>':'<small>'+esc(x.does[0].toUpperCase()+x.does.slice(1))+'. Goes best for '+x.traits.map(esc).join(' and ')+'.</small>')+'</div></li>'}).join('')+'</ol><small>Any open part can be worked on, in any order. Some go easier once another is done.</small>'+(plan?'<div class="stage-now"><small>Your plan, only you see it</small><small>'+esc(plan.text)+'</small></div>':'');
}
const goalLine=()=>{const n=state.routes.length,done=state.routes.filter(r=>r.progress>=r.required).length;return noSeats()?done+' of '+n+' parts done. All of them feed the one delivery.':done+' of '+n+' ways out ready. Together they need room for all '+state.players.length+' of you.'};
const goalHead=()=>{const sc=state.score;return sc?'<div class="row goal-now"><div><strong>If it left now</strong><small>It needs '+Math.round((state.setting.floor??.5)*100)+'% to go out</small></div>'+pct(sc.rate*100)+'</div><small>'+goalLine()+'</small>':'<small>'+goalLine()+'</small>'};
const partName=r=>{const m=state.setting?.measures?.find(x=>x[3]===r.id);return m?esc(r.name)+' <small>· '+m[2]+'</small>':esc(r.name)};
const goalTitle=()=>noSeats()?'The delivery':'Getting everyone out';
// The same thing on the shared screen, with the current step of every part in the open.
const goalBoard=()=>'<section class="card stack goal"><h2>'+ic('target')+goalTitle()+'</h2>'+goalHead()+'<div class="grid parts">'+state.routes.map(r=>{const ready=r.progress>=r.required;return '<article class="part'+(ready?' ready':'')+'">'+partPic(r)+'<div class="part-top">'+tile(wayName(r),ready?'check':'')+'<div><strong>'+partName(r)+'</strong>'+(noSeats()?'':'<small>'+r.planned+' going · room for '+r.capacity+'</small>')+'</div>'+pct(100*Math.min(1,r.progress/r.required))+'</div>'+stagePips(r)+(ready?partStop(r):(r.stage&&state.hints?'<small>Open: '+r.stages.filter(x=>x.done<x.need).map(x=>esc(x.name)).join(' · ')+'</small>':'')+(r.stopping||[]).map(t=>'<strong class="part-stop">'+esc(t)+'</strong>').join(''))+'</article>'}).join('')+'</div></section>';
const goodsHint=st=>{const g=st.goods||{},w=Object.keys(g).filter(k=>g[k]==='work'),o=Object.keys(g).filter(k=>g[k]==='odds'),cap=x=>x[0].toUpperCase()+x.slice(1);return w.length||o.length?'<small>'+[w.length?cap(w.join(' and '))+' takes it further':'',o.length?cap(o.join(' and '))+' improves the chance':''].filter(Boolean).join('. ')+'.</small>':'<small>Nothing you carry helps here.</small>'};
const stagePips=r=>r.stages?'<div class="pips" role="img" aria-label="'+r.stages.filter(x=>x.done>=x.need).length+' of '+r.stages.length+' parts done">'+r.stages.map(x=>'<i class="'+(x.done>=x.need?'done':x.done>0||r.stage?.key===x.key?'now':'')+'" title="'+esc(x.name)+'"></i>').join('')+'</div>':'';
const wayName=r=>[...WAY,'letters','shop','bench','sleigh'].includes(r?.id)?r.id:r?.invented?'bulb':'ring';
const DO={advance:'hammer',discover:'search',contact:'talk',acquire:'box',protect:'shield',passage:'ticket',activate:'key',develop:'book',invent:'bulb',trade:'swap',improvise:'star'};
const doName=a=>['advance','protect','passage'].includes(a.intent)&&WAY.includes(a.target)?a.target:DO[a.intent]||'star';
const tile=(name,mark='')=>'<span class="tile c-'+name+'">'+ic(name)+(mark?'<b>'+ic(mark)+'</b>':'')+'</span>';
const ODDS={good:'Good odds',even:'Even odds',long:'Long shot',sure:'Sure thing'};
// Why a move suits this character: the trait it leans on, and the odds.
// A chance is a number, colored from red at 0 to green at 100. No words for it.
const pct=n=>'<b class="pct" style="color:hsl('+Math.round(Math.max(0,Math.min(100,n))*1.25)+' 80% 58%)">'+Math.round(n)+'%</b>';
const reads=m=>'<span class="reads">'+(m.uses?'<small>'+(m.fit==='suits'?'Plays to your '+esc(m.uses):m.fit==='stretch'?esc(m.uses)+' is not your thing':'Uses '+esc(m.uses))+'</small>':'')+'</span>';
// With energy (100 a round) the dots become one bar; older games keep their dots.
const v2=()=>(state?.rules||1)>=2;
// Continuous play: no rounds. The storm has a clock; when it arrives there is a protected time to choose a way out.
const v3=()=>(state?.rules||1)>=3,inPlay=()=>state?.phase==='connect'||state?.phase==='commit',storming=()=>state?.phase==='commit';
const mmss=ms=>{const t=Math.max(0,Math.ceil(ms/1000));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
const ago=at=>{const m=Math.floor(Math.max(0,(state.clock?.now||Date.now())-at)/60000);return m<1?'just now':m+' min ago'};
const dots=(left,total,small)=>total>12?'<span class="energy-bar'+(small?' small':'')+'" role="img" aria-label="'+left+' of '+total+' energy"><i style="width:'+Math.max(0,Math.min(100,left/total*100))+'%"></i></span>':'<span class="dots'+(small?' small':'')+'" role="img" aria-label="'+left+' of '+total+' energy">'+Array.from({length:total},(_,i)=>'<i class="'+(i<left?'on':'')+'">'+ic('bolt')+'</i>').join('')+'</span>';
const cost=n=>'<span class="cost" aria-label="Costs '+n+' energy">−'+n+ic('bolt')+'</span>';
const GOODS={supplies:'box',equipment:'wrench'};
// What is left to spend this round: everything already promised to an action is taken off.
function purse(){
 const p=me(),spent=p.actions.reduce((n,a)=>n+(a.spend||0),0),free=k=>(p.inventory[k]||0)-p.actions.reduce((n,a)=>n+(a.resourceUse?.resource===k?a.resourceUse.quantity:0),0);
 return '<div class="purse">'+[...(v3()?[]:[['bolt','Energy',p.ap+'<small>/'+(p.ap+usedPoints())+'</small>']]),['coin','Coin',fmt(p.coin-spent-(p.heldCoin||0))],['box','Supplies',fmt(free('supplies'))],['wrench','Equipment',fmt(free('equipment'))]].map(([i,t,v])=>'<button type="button" class="k-'+i+'" data-act="about" data-id="'+t.toLowerCase()+'" aria-label="'+t+': what is this?">'+ic(i)+'<div><strong>'+v+'</strong><small>'+t+(t==='Coin'&&p.heldCoin?' · '+fmt(p.heldCoin)+' held for a deal':'')+'</small></div></button>').join('')+'</div>';
}
const usedPoints=()=>me().actions.reduce((n,a)=>n+a.ap,0);
const chip=(t,cls='',icon='')=>'<span class="got '+cls+'">'+(icon?ic(icon):'')+esc(t)+'</span>';
// The long sentences stay under Details; a chip says the same thing in a few words.
const SHORT=[[/^([A-Z][A-Za-z]+) \+(\d+)$/,m=>[''+m[1],'','up']],[/^You learned: /,()=>['New secret','new','key']],[/^Personal objective done: (.+)\.$/,m=>['Objective done: '+m[1],'new','target']],[/^Discovered a new private opportunity: (.+)\.$/,m=>['Found '+m[1],'new','flag']],
 [/^You earned (\d+) Coin/,m=>['+'+m[1],'new','coin']],[/^You came away with (\d+) (\w+)/,m=>['+'+m[1]+' '+m[2],'new',GOODS[m[2]]||'box']],[/^Acquired (\d+) (\w+)/,m=>['+'+m[1]+' '+m[2],'new',GOODS[m[2]]||'box']],[/^Used (\d+) (\w+)/,m=>['−'+m[1]+' '+m[2],'',GOODS[m[2]]||'box']],
 [/^You paid (\d+) Coin/,m=>['−'+m[1],'','coin']],[/^Everyone works better/,()=>['Team boost','new','bolt']],[/^You set (.+) up well/,m=>['Boosted '+m[1],'new','bolt']],[/^(.+) helped you out/,m=>[''+m[1]+' helped you','new','bolt']],
 [/kept the deal: (.+)\.$/,m=>[''+m[1],'new','swap']],[/^Your idea holds up: ([^.]+)\./,m=>['Opened '+m[1],'new','bulb']],[/^Your effort opened ([^.]+)\./,m=>['Opened '+m[1],'new','door']],[/energy back/,()=>['Energy back','','back']],[/^A setback/,()=>['Setback','bad','warn']],
 [/nothing new\.$/,()=>['Nothing new','']],[/^Nothing changed/,()=>['No change','']],[/^(The .+) knows you now/,m=>['Met t'+m[1].slice(1),'new','talk']],[/^Action skipped: Coin/,()=>['Not enough Coin','bad']],[/no longer available locally/,()=>['All gone','bad']],[/already done, so your work/,()=>['Making room','new','people']],
 [/^Agreement fulfilled/,()=>['Deal kept','new','swap']],[/^Agreement attempted/,()=>['Deal tried','','swap']],[/^Agreement broken/,()=>['Deal broken','bad','cross']]];
// The part a trait played. Only said when it is true: a strong trait on a win, a weak one on a miss, luck otherwise.
const why=a=>!a.uses?'':['exceptional','success'].includes(a.result)?(a.fit==='suits'?'Your '+a.uses+' paid off':a.odds==='long'?'Against the odds':''):['failure','complication'].includes(a.result)?(a.fit==='stretch'?a.uses+' is not your thing':a.odds==='good'?'Good odds, bad luck':''):'';
function inShort(t){for(const [re,say] of SHORT){const m=t.match(re);if(m){const [w,c,n]=say(m);return chip(w,c,n)}}return ''}
function whatHappened(){
 const done=me()?.lastActions??[],last=state.last;if(!last)return '';
 const told=new Set(done.flatMap(a=>a.told)),more=(me()?.privateUpdates??[]).filter(t=>!told.has(t)&&!done.some(a=>t===a.detail+': '+a.text)),of=state.players.length,seats=state.routes.filter(r=>r.progress>=r.required).reduce((n,r)=>n+r.capacity,0);
 const long=[...done.flatMap(a=>a.told),...more].filter(t=>!/ \+\d+$/.test(t)&&!/^(Nothing changed|It went fine)/.test(t)),extra=more.map(inShort).filter(Boolean).join('');
 return (me()?(done.length?done.map(a=>'<div class="did '+esc(a.result)+'">'+tile(doName(a),MARK[a.result]||'half')+'<div><strong class="res">'+esc(a.detail)+'</strong><p class="one">'+esc(a.text)+'</p><div class="chips">'+(why(a)?chip(why(a),'why'):'')+(a.gain?chip('+'+fmt(a.gain)+' work','new','hammer'):'')+[...new Set(a.told.map(inShort))].join('')+'</div></div></div>').join(''):'<p class="muted">You did nothing this round.</p>')+(extra?'<div class="chips">'+extra+'</div>':''):'')
 +'<div class="ways-now">'+last.routes.map(r=>{const now=state.routes.find(x=>x.id===r.id)??r,up=r.to-r.from,ready=r.to>=r.required;return '<div class="way-now'+(up>0||r.fresh?' up':'')+'"><span class="c-'+wayName(now)+'">'+ic(wayName(now))+'</span><div><small>'+esc(r.name)+'</small><span class="fill"><i style="width:'+Math.min(100,r.from/r.required*100)+'%"></i><i class="gain" style="width:'+Math.min(100-Math.min(100,r.from/r.required*100),Math.max(0,up)/r.required*100)+'%"></i></span></div><strong>'+(ready?ic('check'):r.fresh?'New':up>0?'+'+fmt(up):'')+'</strong></div>'}).join('')+'</div>'
 +'<div class="seats" role="img" aria-label="Room for '+Math.min(seats,of)+' of '+of+' people">'+Array.from({length:of},(_,i)=>'<span class="'+(i<seats?'on':'')+'">'+ic('person')+'</span>').join('')+'<small>'+(seats>=of?'Room for everyone':'Room for '+seats+' of '+of)+'</small></div>'
 +(long.length||last.events.length?'<details class="more"><summary>Details</summary>'+[...long,...last.events].map(t=>'<p>'+esc(t)+'</p>').join('')+'</details>':'');
}
// The last chance to choose. Without a way out picked, a player is left behind even when there is room.
const noWayOut=()=>inPlay()&&state.round>=state.rounds&&!me()?.plan;let warnedWay='';
const steps=()=>'<div class="steps">'+(v3()?[['talk','Talk','Out loud, at the table. Make deals. Always free.'],['bolt','Act','One thing at a time, and it takes time. A way out needs six kinds of work. See what suits you, and talk about who suits the rest.'],['box','Use what you have','Tap Coin, Supplies or Equipment at the top to see what each is for.'],['ring','Pick a way out','It has to be finished, with room for you.'],['storm','When the storm hits','Lock in your way out. Then see who made it.']]:[['talk','Talk','Out loud, at the table. Make deals.'],['bolt','Act','Spend your energy on what your character does.'],['ring','Pick a way out','It has to be finished, with room for you.'],['check','Tap Ready','Then see what happened.']]).map(([n,t,d])=>tile(n)+'<div><strong>'+t+'</strong><small>'+d+'</small></div>').join('')+'</div>';
// The opening: who you are, what broke, why it is urgent. Lives outside the page so a refresh never restarts it.
let introAt=0,introNext=0;const introKey=()=>'world-intro-'+state.code+(boardCode?'-tv':'');
const numberWord=n=>['No','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve'][n]||n;
function introScenes(){
 const c=me()?.character,goal=me()?.objectives?.[0],best=c?Object.entries(c.capabilities).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]):[];
 return [
  '<div class="view island-view"></div><div class="say"><h1>A storm broke the island.</h1><p>The ferry won’t sail. The radio is dead. The runway is buried.</p><p><strong>Another storm is coming, and nobody can leave.</strong></p></div>',
  c?'<div class="view who"><img src="'+esc(/^\/art\/characters\/[a-z]+\.webp$/.test(c.portrait||'')?c.portrait:worldArt())+'" alt=""></div><div class="say"><small>You are</small><h1>'+esc(c.name)+'</h1><p>'+esc(c.background.split(/(?<=\.)\s+/).filter(t=>!/^Values/.test(t)).join(' '))+'</p><div class="who-row">'+tile('star')+'<div><small>You are good at</small><strong>'+esc([...new Set(best.flatMap(k=>(GOOD_FOR[k]||'').split(', ')).filter(Boolean))].slice(0,3).join(', ').replace(/^./,x=>x.toUpperCase()))+'</strong><small>Because of your '+esc(best.join(' and '))+'</small></div></div>'+(goal?'<div class="who-row">'+tile('target')+'<div><small>What you want most</small><strong>'+esc(goal.label)+'</strong></div></div>':'')+'</div>'
   :'<div class="say mid"><h1>'+numberWord(state.players.length)+' people are stuck here.</h1><div class="cast">'+state.players.map(p=>'<figure>'+portrait(p.portrait,p.profile,'cast-face')+'<figcaption><strong>'+esc(p.profile)+'</strong><small>'+esc(p.name)+'</small></figcaption></figure>').join('')+'</div></div>',
  '<div class="say mid"><h1>'+numberWord(state.routes.length)+' ways off. None of them work.</h1><p>Fix one together. Seats are limited, so not everyone may fit.</p><div class="outs">'+state.routes.map(r=>tile(wayName(r))+'<div><strong>'+esc(r.name)+'</strong><small>'+(noSeats()?esc(r.description||''):'Room for '+r.capacity+' of '+state.players.length)+'</small></div>').join('')+'</div></div>',
  '<div class="say mid"><h1>'+(v3()?'The storm is on its way.':numberWord(state.rounds)+' rounds until the storm.')+'</h1>'+steps()+'<p>Get off, or get left behind. The more people who make it, the better everyone does.</p></div>'];
}
const introDue=()=>state?.phase==='connect'&&state.round===1&&(me()?.character||boardCode)&&!sessionStorage.getItem(introKey());
// On the shared screen each scene stays up until the narrator has finished it.
function tellScene(at){
 const url=boardCode&&autoVoice&&!blocked&&state.intro?.[at];if(!url)return;
 introNext=Date.now()+40000;const next=ms=>{if(introAt===at)introNext=Date.now()+ms};
 playClips([url]).then(done=>next(done?700:5000)).catch(()=>{next(9000);const h=document.querySelector('#intro .sound-hint');if(h&&blocked)h.hidden=false});
}
function paintIntro(){
 if(!document.body)return;let n=document.querySelector('#intro');
 const on=introDue();
 if(!on){if(n)n.remove();introAt=0;return}
 if(n&&n.dataset.at===String(introAt))return;
 if(!n){n=document.createElement('div');n.id='intro';document.body.append(n);n.addEventListener('click',e=>{if(boardCode&&Date.now()-soundAt<500){n.querySelector('.sound-hint').hidden=true;return tellScene(introAt)}if(e.target.closest('[data-skip]'))introAt=99;else if(boardCode||e.target.closest('[data-next]'))introAt++;else return;nextIntro()})}
 if(!sceneReady(introAt)){introNext=Date.now()+15000;if(!n.innerHTML)n.innerHTML='<div class="scene"><div class="view island-view"></div></div>';return}
 const all=introScenes();n.dataset.at=introAt;introNext=Date.now()+9000;
 n.innerHTML='<div class="scene" role="dialog" aria-modal="true" aria-label="The story so far">'+all[introAt]+'<div class="intro-foot"><span class="bars">'+all.map((_,i)=>'<i class="'+(i<=introAt?'on':'')+'"></i>').join('')+'</span>'+(boardCode?'':button(introAt===all.length-1?'Begin':'Next','','',' data-next'))+(introAt<all.length-1&&!boardCode?'<button type="button" class="link" data-skip>Skip</button>':'')+(boardCode?'<button type="button" class="link" data-skip>Skip the intro</button><small class="sound-hint" '+(blocked?'':'hidden')+'>Tap the screen for sound</small>':'')+'</div></div>';
 tellScene(introAt);
}
function nextIntro(){
 if(introAt>3){if(boardCode)hush_();sessionStorage.setItem(introKey(),'1');if(v3()&&state?.opening&&(boardCode?screenKey:isHost()))void (boardCode?screenDo('begin',{}):mutate('begin'));if(!boardCode){recapSeen=recapKey();sessionStorage.setItem('world-recap',recapSeen)}render()}
 paintIntro();
}
// The ending: a short film of what really happened, made only from the final result. Nothing in it is chance or decoration that could mislead.
let film=null;const endKey=()=>'world-ending-'+state.code+(boardCode?'-tv':'');
const face=(id,mark='')=>{const p=state.players.find(x=>x.id===id);return p?'<figure class="end-one '+mark+'"><span><i class="clip end-face">'+portrait(p.portrait,p.profile,'')+'</i>'+(mark?'<b>'+ic(mark==='yes'?'check':'cross')+'</b>':'')+'</span><figcaption>'+esc(p.profile)+'</figcaption></figure>':''};
const faces=(list,mark)=>list.length?'<div class="end-faces">'+list.map(x=>face(x.playerId??x.id,typeof mark==='function'?mark(x):mark)).join('')+'</div>':'';
const names=list=>{const a=list.map(x=>x.profile);return a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||''};
function northFilm(){
 const s=state.score,n=Math.round(s.delivered*10),per=x=>Math.round(x*100)+'%',floor=Math.round((state.setting.floor??.5)*100),rate=Math.round(s.rate*100),low=state.setting.measures.map(m=>[m[2],s[m[0]]]).sort((a,b)=>a[1]-b[1])[0];
 const load='<div class="gifts">'+Array.from({length:10},(_,i)=>'<i class="'+(i<n?'on':'')+'" style="--i:'+i+'">'+ic('shop')+'</i>').join('')+'</div>',safe=state.results;
 const part=(t,v,d)=>'<div class="end-num"><strong>'+t+'</strong>'+pct(v*100)+'</div><p>'+d+'</p>';
 return {kind:'north',art:'/art/end-north.webp',ratio:1402/1122,beats:[
  {ms:2800,cam:[.62,.62,1.05],html:'<h1>Midnight at the North Pole.</h1><p>Time to count what is ready.</p>'},
  {ms:4200,cam:[.72,.74,1.7],html:part('Toys built',s.delivered,n?'About '+n+' in every 10 made it onto the sleigh.':'There is nothing to put on the sleigh.')+load},
  ...(n?[{ms:2900,cam:[.6,.78,1.7],html:part('Sleigh ready',s.onTime,per(s.onTime)+' of those would land on time.')},{ms:2900,cam:[.9,.4,2.1],html:part('Letters sorted',s.correct,per(s.correct)+' would reach the right child.')},{ms:2900,cam:[.88,.68,1.9],html:part('Toys tested',s.working,per(s.working)+' would work.')}]:[]),
  s.won?{ms:7500,cam:[.6,.42,1.0],go:'fly',html:'<h1>It went out!</h1><p>'+rate+'% of a perfect night. It needed '+floor+'%.</p>'}
   :{ms:6500,cam:[.62,.72,1.35],go:'stay',html:'<h1>It never left.</h1><p>'+rate+'% ready. It needed '+floor+'%.</p><p>Furthest behind: '+esc(low[0].toLowerCase())+', '+per(low[1])+'.</p>'},
  {last:true,cam:[.6,.5,1.0],go:s.won?'after':'stay',html:'<h1>'+(s.won?'Merry Christmas.':'Not this year.')+'</h1><p>'+rate+'% of a perfect night, by all of you.</p>'+faces(safe,'')}],
  props:'<img class="p-sleigh" src="/art/end-sleigh.webp" alt="">'+Array.from({length:s.won?n:0},(_,i)=>'<i class="p-gift" style="--i:'+i+';left:'+(46+(i*37%31))+'%">'+ic('shop')+'</i>').join(''),mood:s.won?'good':'bad'};
}
const PLACE={ferry:[.2,.72,2.1],rescue:[.5,.62,2],air:[.82,.62,2.1],shelter:[.68,.38,2.1]};
function islandFilm(){
 const all=state.results,out=all.filter(x=>x.escaped),left=all.filter(x=>!x.escaped),beats=[{ms:3000,cam:[.4,.4,1.05],flash:true,html:'<h1>The storm is here.</h1><p>Everyone runs for the way out they chose.</p>'}],idle=[],going=[];
 for(const r of state.routes){const here=all.filter(x=>x.did?.way===r.name),on=here.filter(x=>x.escaped),off=here.filter(x=>!x.escaped),ready=r.progress>=r.required,share=Math.round(100*r.progress/r.required);
  if(!here.length){idle.push([r.name,ready,share]);continue}
  const home=r.source??r.id;if(on.length&&home!=='shelter')going.push([r,on]);
  beats.push({ms:4300+here.length*250,cam:PLACE[home]??[.5,.55,1.3],html:'<div class="end-num"><strong>'+esc(r.name)+'</strong>'+(ready?'<b class="pct" style="color:#6fd08c">Ready</b>':pct(share))+'</div><p>'+(ready?(on.length?esc(names(on))+(on.length>1?' are':' is')+(home==='shelter'?' safe inside.':' aboard.'):'It was ready.')+(off.length?' There was no place for '+esc(names(off))+'.':''):'It was not finished, so it never left. '+esc(names(off))+(off.length>1?' were':' was')+' waiting for it.')+'</p>'+faces([...on,...off],x=>x.escaped?'yes':'no')})}
 const lost=all.filter(x=>!x.did?.way);if(lost.length)beats.push({ms:3600,cam:[.45,.55,1.2],html:'<h1>'+esc(names(lost))+'</h1><p>Never chose a way out.</p>'+faces(lost,'no')});
 if(idle.length)beats.push({ms:3600,cam:[.55,.5,1.05],html:'<h1>Nobody took these.</h1><p>'+idle.map(([n,ready,s])=>esc(n)+': '+(ready?'ready, and empty':s+'% done')).join('<br>')+'</p>'});
 if(going.length)beats.push({ms:7000,cam:[.2,.31,2.5],go:'sail',html:'<h1>They are away.</h1><p>'+going.map(([r,on])=>esc(names(on))+', by the '+esc(r.name)+'.').join('<br>')+'</p>'});
 beats.push({last:true,cam:[.5,.4,1.05],html:'<h1>'+(left.length?out.length?out.length+' of '+all.length+' made it.':'Nobody made it out.':'Everyone made it!')+'</h1>'+(left.length&&out.length?'<p>'+esc(names(left))+(left.length>1?' were':' was')+' left behind.</p>':'')+faces(all,x=>x.escaped?'yes':'no')});
 let k=0;const props=going.map(([r])=>{const h=r.source??r.id;return h==='ferry'?'<img class="p-ferry" src="/art/end-ferry.webp" alt="">':h==='air'?'<img class="p-plane" src="/art/end-plane.webp" alt="">':'<span class="p-other" style="--i:'+(k++)+'">'+tile(wayName(r))+'</span>'}).join('');
 return {kind:'storm',art:'/art/island.webp',ratio:1248/832,beats,props,mood:left.length?out.length?'mixed':'bad':'good'};
}
function filmCam(){const n=document.querySelector('#ending'),b=film?.beats[film.at];if(!n||!b)return;const s=n.querySelector('.end-stage'),W=innerWidth,H=innerHeight,w=Math.max(W,H*film.ratio),h=w/film.ratio,[x,y,z]=b.cam,hold=(v,min)=>Math.min(0,Math.max(min,v));
 s.style.width=w+'px';s.style.height=h+'px';s.style.transform='translate('+hold(W/2-x*w*z,W-w*z)+'px,'+hold(H*.62-y*h*z,H-h*z)+'px) scale('+z+')'}
function filmBeat(){const n=document.querySelector('#ending'),b=film?.beats[film.at];if(!n||!b)return;clearTimeout(film.timer);
 n.className='ending '+film.kind+' '+film.mood+(b.go?' go-'+b.go:'')+(b.flash?' flash':'');n.querySelector('.end-say').innerHTML='<div class="end-beat">'+b.html+'</div>';n.querySelector('.end-foot').innerHTML=b.last?button('See how everyone did','endclose',''):'<button type="button" class="link" data-act="endclose">Skip</button>';filmCam();
 film.timer=setTimeout(()=>{if(b.last){if(boardCode)endFilm()}else{film.at++;filmBeat()}},b.last?12000:b.ms)}
function startFilm(){endFilm(true);film={...(noSeats()&&state.score?northFilm():islandFilm()),at:0};const n=document.createElement('div');n.id='ending';n.setAttribute('role','dialog');n.setAttribute('aria-modal','true');n.setAttribute('aria-label','How it ended');
 n.innerHTML='<div class="end-stage"><img class="end-art" src="'+film.art+'" alt="">'+film.props+'</div><div class="end-weather"></div><div class="end-veil"></div><div class="end-say" aria-live="polite"></div><div class="end-foot"></div>';
 n.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('[data-act=endclose]'))endFilm();else if(film&&!film.beats[film.at].last){film.at++;filmBeat()}});document.body.append(n);filmBeat()}
function endFilm(quietly){if(film)clearTimeout(film.timer);film=null;document.querySelector('#ending')?.remove();if(!quietly)scrollTo(0,0)}
function paintEnding(){if(!document.body||!document.querySelector||typeof document.createElement!=='function')return;if(state?.phase!=='finished'||!state.results?.length){if(film)endFilm(true);return}
 if(!v3()||film||sessionStorage.getItem(endKey()))return;sessionStorage.setItem(endKey(),'1');closeNews();startFilm()}
globalThis.addEventListener?.('resize',()=>filmCam());
// How one character came out of the game: what grew, what the Coin did, what went well and what was missing.
function report(x){const r=x.review;if(!r)return '';const p=state.players.find(q=>q.id===x.playerId),d=r.coin[1]-r.coin[0],mine=me()?.id===x.playerId,list=(t,i,cls,a,none)=>'<div class="rep-list '+cls+'"><strong>'+ic(i)+t+'</strong>'+(a.length?'<ul>'+a.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>':'<small>'+none+'</small>')+'</div>';
 return '<details class="report"'+(boardCode||mine?' open':'')+'><summary><i class="clip rep-face">'+portrait(p?.portrait,x.profile,'')+'</i><span><strong>'+esc(x.profile)+(mine?' <small>· you</small>':'')+'</strong><small>'+esc(x.name)+' · '+r.worked+' of '+r.tried+' tries worked</small></span></summary>'
  +'<div class="rep-nums"><div><small>Level</small><strong>'+(r.level[1]>r.level[0]?fmt(r.level[0])+' → ':'')+fmt(r.level[1])+'</strong><small>+'+fmt(x.xp)+' XP</small></div><div><small>Coin</small><strong>'+fmt(r.coin[0])+' → '+fmt(r.coin[1])+'</strong><small class="'+(d>0?'up':d<0?'down':'')+'">'+(d?(d>0?'+':'−')+fmt(Math.abs(d)):'No change')+'</small></div></div>'
  +'<div class="chips">'+r.grew.slice(0,8).map(g=>'<span class="rep-chip">'+esc(g.trait)+' <b class="up">+'+fmt(g.to-g.from)+'</b> <small>'+fmt(g.to)+'</small></span>').join('')+r.fell.map(g=>'<span class="rep-chip">'+esc(g.trait)+' <b class="down">−'+fmt(g.from-g.to)+'</b> <small>'+fmt(g.to)+'</small></span>').join('')+(!r.grew.length&&!r.fell.length?'<small>No trait changed this game.</small>':'')+'</div>'
  +'<div class="rep-two">'+list('Did well','check','good',r.well,'Nothing landed this time.')+list('Lacked','cross','bad',r.lacked,'Nothing stood out.')+'</div><p class="muted">'+esc(r.summary)+'</p></details>'}
const reports=()=>state.results.some(x=>x.review)?'<section class="card stack"><h2>How each character came out</h2><div class="reports">'+state.results.map(report).join('')+'</div></section>':'';
function recapModal(){
 if(!me()||!inPlay()||!recapAgain&&recapSeen===recapKey())return '';
 if(v3()&&state.last&&!recapAgain)return ''; // no pop-ups mid-conversation: results sit quietly under Act
 const first=!state.last,left=state.rounds-state.round;
 return '<div class="modal-shade"></div><div class="modal stack preview recap" role="dialog" aria-modal="true" aria-label="'+(first?'How this works':'Round results')+'">'+(first
  ?'<h2>'+(v3()?'How to play':'How a round works')+'</h2>'+steps()+(v3()?button('How it all works: the manual','howto','secondary'):'')
  :'<h2>'+(v3()?'What changed':'Round '+state.last.round+' results')+'</h2>'+whatHappened())+'<div class="preview-actions">'+button(recapAgain?'Close':first?'Start':left?'Start round '+state.round:'Start the last round','closerecap','')+'</div></div>';
}
function npcModal(){
 const n=npcDeal&&state.npcs.find(x=>x.id===npcDeal);if(!n||n.done)return '';
 return '<div class="modal-shade" data-act="closenpc"></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="Make this deal"><div class="public-hero">'+localFace(n,'public-portrait')+'<div><h2>'+esc(n.name??n.role)+'</h2>'+(n.name?'<small>'+esc(n.role)+'</small>':'')+'</div></div><p class="muted">'+esc(n.interest)+'</p><div class="line"><small>You give</small><br><strong>'+esc(n.wants)+'</strong></div><div class="line"><small>You get</small><br><strong>'+esc(n.gives)+'</strong></div><div class="row"><span>'+cost(n.cost||1)+'</span>'+dots(me().ap,me().ap+usedPoints())+'</div>'+(askProblem?'<p class="notice" role="alert">'+esc(askProblem)+'</p>':'')+'<div class="preview-actions">'+button(asking?'Working it out…':'Make the deal','npcyes','',asking?'disabled':'')+button('Not now','closenpc','ghost')+'</div></div>';
}
const knows=(n,of)=>(n>=of?ic('people'):ic('lock'))+(n>=of?'Everyone knows this':n<=1?'Only you know this':n+' of '+of+' know this');
// Pictures of the world are always its own painting, moved in to the place that matters. Nothing here is ever generated.
const SPOT={ferry:[.21,.72,3],rescue:[.49,.6,3.2],air:[.83,.62,2.9],shelter:[.67,.37,3],shop:[.24,.66,2.6],sleigh:[.7,.24,2.6],letters:[.28,.24,2.8],bench:[.76,.64,2.8]};
const worldArt=()=>state?.setting?.theme==='ice'?'/art/northpole.jpg':'/art/island.webp';
const spotOf=r=>r&&SPOT[r.source??r.id];
const placePic=(r,cls)=>{let [x,y,z]=spotOf(r)??[.5,.6,1];if(cls==='wide')z=Math.max(1,z*.62);x=Math.min(1-.5/z,Math.max(.5/z,x)); // never past the painting's edge
 return '<div class="place '+cls+'"><img src="'+worldArt()+'" alt="" decoding="async" style="width:'+z*100+'%;transform:translate(-'+x*100+'%,-'+y*100+'%)"></div>'};
const partPic=r=>spotOf(r)?placePic(r,'strip'):'';
// The World picture goes to the place the latest news is about; with no place named it shows the whole world.
const newsPlace=()=>{const t=String((state.broadcasts||[]).at(-1)?.text||state.story||'').toLowerCase();return state.routes.filter(r=>spotOf(r)&&t.includes(r.name.toLowerCase())).sort((a,b)=>t.indexOf(a.name.toLowerCase())-t.indexOf(b.name.toLowerCase()))[0]};
const scene=()=>{const r=newsPlace();return '<figure class="round-scene">'+placePic(r,'wide')+(r?'<figcaption>'+esc(r.name)+'</figcaption>':'')+'</figure>'};
// The phone's World: the story, your message, then one line per way out, person and player. Tap a line for the rest.
const stormIn=()=>{if(v3())return ic('storm')+(storming()?'The storm is here. Choose your way out.':'The storm is coming');const n=state.rounds-state.round;return ic('storm')+(n>0?'The storm hits in '+(n+1)+' rounds':'Last round before the storm')};
const canLeave=(seats,of)=>seats>=of?'Room for everyone to leave':seats?seats+' of '+of+' can leave':'Nobody can leave yet';
function phoneWorld(){
 const room=state.routes.filter(r=>r.progress>=r.required).reduce((s,r)=>s+r.capacity,0),of=state.players.length,gain=id=>{const x=state.last?.routes.find(r=>r.id===id);return x&&x.to>x.from?'+'+fmt(x.to-x.from):''};
 const people=state.npcs.filter(n=>n.wants&&!n.done).length;
 return html`<div class="stack world"><section class="hero${v3()&&hidden.hero?' slim':''}"><div class="row"><div class="eyebrow">${stormIn()}</div>${v3()?tuck('hero','the story'):''}</div>${boardCode?newsLine():''}${v3()&&(state.broadcasts||[]).at(-1)?.text===state.story?'':'<p class="story">'+esc(state.story)+'</p>'}${state.condition&&!state.story.includes(state.condition)?'<p class="notice">'+esc(state.condition)+'</p>':''}<div class="row wrap">${pill(canLeave(room,of),room>=of?'good':'gold')}${v3()&&state.last?button('How to play','howto','ghost small'):''}${state.last?button(v3()?'What changed':'Last round','recap','ghost small'):button('How it works','recap','ghost small')}${button(voiceLabel(),'narrate','ghost small')}</div></section>
 ${me().note?'<section class="card stack private-note"><div class="row"><div class="eyebrow">Private message</div>'+pill(knows(me().noteShared?of:1,of),'gold')+'</div><p>'+esc(me().note)+'</p>'+(me().noteShared?'':button('Share with everyone','sharenote','ghost small'))+'</section>':''}
 ${(state.sharedNotes??[]).filter(n=>n.id!==me().id).map(n=>'<section class="card stack private-note"><div class="row"><div class="eyebrow">Shared by '+esc(n.name)+'</div>'+pill(knows(of,of),'gold')+'</div><p>'+esc(n.text)+'</p></section>').join('')}
 ${v3()&&WORLD_CARD[state.setting.id]?fold('aboutworld','<strong>'+ic('book')+'This world</strong>',pill(WORLD_CARD[state.setting.id].vibe),'<div class="wcard-in">'+worldCard(state.setting.id)+'</div>'):''}
 ${v3()?infoCard():''}
 ${v3()?tvFold():''}
 ${cast()}${postsCard()}<section class="card ways goal">${sec('target',v3()?goalTitle():'Ways out','<small>'+(v3()?'Tap a part':me().plan?'Tap to change':'Tap to choose')+'</small>')}${v3()?goalHead():''}${state.routes.map(r=>{const ready=r.progress>=r.required;return fold('way-'+r.id,'<strong><span class="ico" aria-hidden="true">'+ic(wayName(r))+'</span>'+(v3()?partName(r):esc(r.name))+(me().plan===r.id?' '+ic('check'):'')+'</strong>'+(v3()?partStop(r):'')+'<span class="progress"><span style="width:'+Math.min(100,r.progress/r.required*100)+'%"></span></span>','<span class="side">'+pill(ready?'Ready':(v3()?Math.round(100*r.progress/r.required)+'%':fmt(r.progress)+'/'+fmt(r.required))+(gain(r.id)?' · '+gain(r.id):''),ready?'good':'')+(noSeats()?'':'<small>'+(r.standing!=null?'Your standing '+r.standing+' · ':'')+r.planned+' going, room for '+r.capacity+(r.spokenFor?' · '+r.spokenFor+' spoken for':'')+(r.locals?' · '+r.locals+' locals aboard too':'')+'</small>')+'</span>',partPic(r)+(v3()?partSteps(r):'')+'<p class="muted">'+esc(r.description)+'</p>'+(r.resourceAssist&&!v3()?'<small>'+esc(r.resourceAssist[0].toUpperCase()+r.resourceAssist.slice(1))+' can assist.'+(r.invented?' A player\'s own idea.':r.dynamic?' Discovered by the table.':'')+'</small>':'')+(ready&&r.placeCost?'<small>Extra work makes room: '+(r.placeWork||0)+'/'+r.placeCost+'</small>':'')+button(me().plan===r.id?'Your plan':'Choose this route','plan',me().plan===r.id?'':'secondary','data-id="'+esc(r.id)+'"'))}).join('')}</section>
 ${scene()}
 ${v3()&&(state.broadcasts||[]).length?'<button type="button" class="card news-open" data-act="news"><strong>'+ic('storm')+'Island News</strong><small>'+esc(sentences(state.broadcasts.at(-1).text)[0]||'')+'</small><span>'+state.broadcasts.length+(state.broadcasts.length===1?' report':' reports')+' · Open</span></button>':''}
 ${publicPanels()}
 ${fold('people','<strong>'+ic('people')+(v3()?'Locals':'Known people')+'</strong>',pill(v3()&&state.met?state.met.known+' of '+state.met.total:people?people+' with a deal':state.npcs.length+''),(v3()&&state.met?'<small>The people your character knows about. '+(state.met.total-state.met.known>0?(state.met.total-state.met.known)+' more are out there. Meet one by working where they are, or say "I look for someone who can help with…".':'You know everyone on the island.')+'</small>':'')+state.npcs.map(n=>'<div class="line stack"><div class="row">'+localRow(n,localFace(n)+'<strong>'+(n.name?esc(n.name)+' the '+esc(n.kind)+' <small>· '+esc(n.role)+'</small>':esc(n.role))+'</strong>')+(n.private?pill(knows(n.knownBy,of),'gold'):'')+'</div>'+(n.manner?'<small>'+esc(n.manner[0].toUpperCase()+n.manner.slice(1))+'.</small>':'')+'<small>Wants: '+esc(n.interest)+'</small>'+(n.wants?'<small>'+(n.done?'Has made a deal.':'Wants '+esc(n.wants)+'. Offers '+esc(n.gives)+'.')+'</small>'+(n.done?'':button('Make this deal','deal-npc','ghost small','data-id="'+esc(n.id)+'"')):'')+(n.stock?'<small>Available: '+fmt(n.stock.equipment)+' equipment · '+fmt(n.stock.supplies)+' supplies</small>':'')+'</div>').join(''))}</div>`;
}
// The shared screen is a news channel playing in the background: one headline, the clock, how many can leave, the latest line.
function newsroom(seats){
 const all=(state.broadcasts||[]).filter(b=>!news.includes(b.id)),lead=all.findLast?.(b=>b.level==='broadcast'||b.level==='bulletin')||all.at(-1),latest=all.at(-1),text=String(lead?.text||state.story||''),[head,...more]=sentences(text),rest=more.length;
 const n=state.players.length;
 return '<section class="hero newsroom"><div class="row"><div class="onair"><strong>ISLAND NEWS</strong>'+(state.paused||state.opening?'':'<span class="live">LIVE</span>')+'</div>'+button(voiceLabel(),'narrate',autoVoice?'ghost small':'small')+'</div>'+newsArt(text)+'<h1'+(head.length>70?' class="long"':'')+'>'+esc(head)+'</h1>'+(rest?'<div>'+button('Read it all','news','ghost small')+'</div>':'')
  +'<div class="grid duo figures"><div><small>'+(storming()?'Choose by':state.opening?'Starts at':'Storm arrives in')+'</small><div class="stat" data-clock>'+clock()+'</div></div><div><small>Room to leave</small><div class="stat">'+Math.min(seats,n)+' of '+n+'</div></div></div>'
  +(latest&&latest!==lead?'<div class="ticker"><b>LATEST</b> '+esc(latest.text)+'</div>':'')+'</section>';
}
function worldBoard(){
 if(!boardCode&&me())return phoneWorld();
 const progress=state.routes.filter(r=>r.progress>=r.required).reduce((s,r)=>s+r.capacity,0);
 return html`<div class="stack">${boardCode&&v3()?newsroom(progress):`<section class="hero"><div class="row"><div><div class="eyebrow">${v3()?'Island News':'Round '+state.round+' of '+state.rounds}</div><h1>${stormIn()}</h1></div>${boardCode?'<div class="clock" data-clock>'+clock()+'</div>':''}</div><p class="story">${esc(state.story)}</p>${state.condition&&!state.story.includes(state.condition)?'<p class="notice">'+esc(state.condition)+'</p>':''}<div class="row wrap">${pill(canLeave(progress,state.players.length),progress>=state.players.length?'good':'gold')}${button(voiceLabel(),'narrate',boardCode&&!autoVoice?'':'ghost')}</div></section>`}
 ${!boardCode&&me()?.note?'<section class="card stack private-note"><div class="eyebrow">Only you see this</div><p class="story">'+esc(me().note)+'</p></section>':''}
 ${cast()}
 ${scene()}
 ${v3()&&(state.broadcasts||[]).length?'<section class="card stack"><h2>'+ic('storm')+'Island News</h2>'+state.broadcasts.slice().reverse().slice(0,6).map((b,i)=>'<div class="line'+(i?'':' latest')+'"><small>'+ago(b.at)+'</small><p>'+esc(b.text)+'</p></div>').join('')+'</section>':''}
 ${state.last&&!v3()?'<section class="card stack"><h2>Round '+state.last.round+' results</h2>'+whatHappened()+'</section>':''}
 ${v3()?goalBoard():html`<section class="stack"><div class="row"><h2>Paths to safety</h2><small>${boardCode?'What is ready, and how many fit':me()?.plan?'Change your plan any time':'Choose your safety plan below'}</small></div><div class="grid">${state.routes.map(r=>html`<article class="card ${r.progress>=r.required?'route-ready':''}"><div class="row"><h3>${esc(r.name)}</h3>${pill(r.progress>=r.required?'Ready':'Needs work',r.progress>=r.required?'good':'')}</div><p class="muted">${esc(r.description)}</p>${r.resourceAssist&&!v3()?'<small>'+esc(r.resourceAssist[0].toUpperCase()+r.resourceAssist.slice(1))+' can assist.'+(r.invented?' A player\'s own idea.':r.dynamic?' Discovered by the table.':'')+'</small>':''}<div class="progress"><span style="width:${Math.min(100,r.progress/r.required*100)}%"></span></div><div class="row"><small>${r.progress>=r.required?(r.placeCost?'Extra work makes room: '+(r.placeWork||0)+'/'+r.placeCost:'Done'):r.progress+' of '+r.required+' work done'}</small><small>${r.planned} going · room for ${r.capacity}</small></div>${!boardCode&&me()?button(me().plan===r.id?'Your plan':'Choose this route','plan',me().plan===r.id?'':'secondary','data-id='+esc(r.id)):''}</article>`).join('')}</div></section>`}
 <div class="split"><section class="card"><h2>Known people</h2>${state.npcs.map(n=>'<div class="line">'+localRow(n,localFace(n)+'<strong>'+(n.name?esc(n.name)+' <small>· '+esc(n.role)+'</small>':esc(n.role))+'</strong>')+(n.private?' '+pill('Only you know','gold'):'')+'<small>'+esc(n.interest)+'</small>'+(n.wants?'<br><small>'+(n.done?'Has made a deal.':'Wants '+esc(n.wants)+'. Offers '+esc(n.gives)+'.')+'</small>'+(!n.done&&!boardCode&&me()?button('Make this deal','deal-npc','ghost','data-text="Give the '+esc(n.role.toLowerCase())+' '+esc(n.wants)+'"'):''):'')+(n.stock?'<br><small>Available: '+fmt(n.stock.equipment)+' equipment · '+fmt(n.stock.supplies)+' supplies</small>':'')+'</div>').join('')}</section></div></div>`;
}
let traitOpen=null;
function radar(values,base=null,tap=false){
 const entries=Object.entries(values||{});if(!entries.length)return '<p class="muted">No public evidence yet.</p>';
 const n=entries.length,rad=93,cx=165,cy=135,grown=base&&entries.some(([k,v])=>v>(base[k]??v));
 const pos=(i,v)=>[cx+rad*v*Math.sin(i*2*Math.PI/n),cy-rad*v*Math.cos(i*2*Math.PI/n)];
 const points=(f)=>entries.map((x,i)=>pos(i,f(x,i)).join(',')).join(' ');
 return '<svg class="radar '+chart+'" role="img" aria-label="Character attribute radar chart" viewBox="0 0 330 270">'+[.25,.5,.75,1].map(v=>'<polygon points="'+points(()=>v)+'"/>').join('')+entries.map(([k,v],i)=>{const [x,y]=pos(i,1.23),[a,b]=pos(i,1);return '<line x1="'+cx+'" y1="'+cy+'" x2="'+a+'" y2="'+b+'" stroke="#b9b4c4" stroke-opacity=".6"/><text text-anchor="middle" x="'+x+'" y="'+(y+3)+'"'+(tap?' class="tap'+(traitOpen===k?' on':'')+'" data-act="trait" data-id="'+esc(k)+'" role="button" tabindex="0"':'')+'>'+esc(k)+'</text>'}).join('')+'<polygon class="data" points="'+points(x=>(x[1]??0)/100)+'"/>'+(grown?'<polygon class="base" points="'+points(x=>(base[x[0]]??x[1]??0)/100)+'"/>':'')+'</svg>'+(grown?'<p class="legend"><i class="l-base"></i>Level 1<i class="l-now"></i>Now</p>':'');
}
// What a tapped word on the web means in the game.
function traitPanel(p,c){
 const k=traitOpen,v=c[chart]?.[k];if(k==null||v==null)return '<p class="muted center">Tap a word on the web to see what it does in the game.</p>';
 const was=p.origin?.[chart]?.[k],goal=p.objectives?.find(o=>o.id===k);
 return '<div class="trait-card"><div class="row"><strong>'+esc(k)+'</strong><strong>'+v+(was!=null&&v>was?' <span class="up">+'+fmt(v-was)+' since level 1</span>':'')+'</strong></div><small>In the game</small><p>'+(chart==='motivations'?'Sets one of your goals: <strong>'+esc(goal?.label||'')+'</strong>, worth '+(goal?.points??0)+' points. The more your character cares, the more it is worth. It does not change your chances.':esc(GOOD_FOR[k]||'Ideas of your own')+'. A higher number means that kind of work succeeds more often.')+'</p></div>';
}
function reputationPanel(values){
 const labels={wealth:'Wealth',impact:'Impact',reliability:'Reliability'};
 const descriptions={wealth:'Demonstrated purchasing power, not actual balance.',impact:'Verified contributions known to the world.',reliability:'Follow-through on publicly recorded promises.'};
 return '<details class="reputation"><summary>Reputation</summary><small>How the fictional world sees this character.</small>'+Object.keys(labels).map(k=>{const v=values?.[k];return '<div class="line"><div class="row"><strong>'+labels[k]+'</strong><small>'+(Number.isFinite(v)?v+'/100':'Unknown')+'</small></div>'+(Number.isFinite(v)?'<div class="progress" role="meter" aria-label="'+labels[k]+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+v+'"><span style="width:'+v+'%"></span></div>':'')+'<small>'+descriptions[k]+'</small></div>'}).join('')+'</details>';
}
// What each trait is good for. It mirrors the jobs in the engine; the rest only count when your own idea calls on them.
const GOOD_FOR={Discernment:'Investigate: find out what is wrong',Patience:'Investigate: find out what is wrong',Communication:'Persuade: get people to agree',Confidence:'Persuade: get people to agree',Resourcefulness:'Gather: tracking down what a job needs and getting hold of it. Also used when getting supplies or equipment from a local or the island',Assertiveness:'Gather: ask for what is needed',Creativity:'Design: figure out how to fix it',Adaptability:'Design: figure out how to fix it',Execution:'Build: do the hands-on work',Composure:'Build, and fewer real setbacks',Reasoning:'Organize: plan who leaves and how',Trust:'Organize: people follow your plan'};
const CHART_SAYS={capabilities:'The higher it is, the more often that kind of job works.',personality:'Helps with some jobs, and with ideas of your own.',motivations:'What you care about most is worth the most points.'};
// What this character knows: what holds now, then what players have said (unchecked), then what is out of date.
// Nothing is ever removed. Sharing is free; telling everyone cannot be taken back, so it asks twice.
let tellAsk=null;
const infoRow=k=>{const p=me(),others=state.players.filter(x=>x.id!==p.id),old=k.status==='superseded',can=!old&&!k.public&&inPlay();
 return '<div class="line stack info'+(old?' old':'')+(k.claim?' claim':'')+'"><div class="row"><strong>'+esc(k.title)+'</strong>'+pill(k.claim?'Not checked':old?'Out of date':knows(k.informed,k.total),k.claim||old?'':'gold')+'</div><p>'+esc(k.text)+'</p>'+(k.note?'<small>'+esc(k.note)+'</small>':'')+(k.was?.length?'<details><summary>Earlier</summary>'+k.was.map(w=>'<p class="muted">'+esc(w.text)+' <small>(until round '+w.until+')</small></p>').join('')+'</details>':'')+'<small>'+esc(k.source||'')+(v3()?'':' · Round '+(k.round||1))+(k.from?' · From '+esc(k.from):'')+(k.public?' · Told to everyone':'')+'</small>'
  +(can?'<div class="row info-acts"><select aria-label="Share with">'+others.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.profile||o.name)+'</option>').join('')+'</select>'+button('Share','shareinfo','ghost small','data-id="'+esc(k.id)+'"')+button(tellAsk===k.id?'Sure? All will see':'Tell everyone','tellall','ghost small','data-id="'+esc(k.id)+'"')+'</div>':'')+'</div>'};
function knowledgePanel(p){
 const now=p.knowledge.filter(k=>k.status!=='superseded'&&!k.claim),said=p.knowledge.filter(k=>k.claim),old=p.knowledge.filter(k=>k.status==='superseded'&&!k.claim),others=state.players.filter(x=>x.id!==p.id);
 return (now.map(infoRow).join('')||'<p class="muted">Nothing yet.</p>')+(said.length?'<small class="eyebrow">Said by players</small>'+said.map(infoRow).join(''):'')+(old.length?'<small class="eyebrow">Out of date</small>'+old.map(infoRow).join(''):'')
  +(inPlay()?'<form id="claim" class="stack info-say"><small>Put something in your own words on the record. It is marked as not checked. Sharing and saying things are free.</small><input name="text" maxlength="200" aria-label="What you want on the record" placeholder="What do you want on the record?" required><div class="row"><select name="to" aria-label="Who sees it"><option value="">Everyone</option>'+others.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.profile||o.name)+'</option>').join('')+'</select><button class="btn ghost small">Put on record</button></div></form>':'');
}
// For the whole table: what has been told to everyone, and what has happened each round so far.
// Anything that piles up is shown one at a time, newest first, and moves sideways: buttons, a swipe, or the arrow keys.
// It stays on the one being read when something new arrives; whoever is on the newest follows the newest.
const pageAt={};let slid=null;
function pager(key,items){
 const n=items.length,at=Math.min(pageAt[key]??n-1,n-1),move=slid?.key===key?' '+slid.way:'';
 return '<div class="pager" data-pager="'+key+'" data-n="'+n+'"><div class="page-view"><div class="page-one'+move+'">'+items[at]+'</div></div>'+(n>1?'<div class="page-nav">'+button('Newer','page','ghost small','data-id="'+key+':1"'+(at===n-1?' disabled':''))+'<small>'+(n-at)+' of '+n+'</small>'+button('Older','page','ghost small','data-id="'+key+':-1"'+(at?'':' disabled'))+'</div>':'')+'</div>';
}
function turnPage(key,by){
 const box=document.querySelector('[data-pager="'+key+'"]');if(!box)return;const n=+box.dataset.n;
 if(box.dataset.loop){pageAt[key]=(((pageAt[key]??0)+by)%n+n)%n;infoMore=false;slid={key,way:by>0?'older':'newer'};stashDeal();render();slid=null;return}
 const at=Math.min(pageAt[key]??n-1,n-1),to=at+by;if(to<0||to>=n)return;
 if(to===n-1)delete pageAt[key];else pageAt[key]=to;slid={key,way:by<0?'older':'newer'};stashDeal();render();slid=null;
}
let touchFrom=null;
document.addEventListener?.('touchstart',e=>{const p=e.target.closest?.('[data-pager]'),t=e.touches[0];touchFrom=p&&e.touches.length===1?{key:p.dataset.pager,x:t.clientX,y:t.clientY}:null},{passive:true});
document.addEventListener?.('touchend',e=>{const f=touchFrom,t=e.changedTouches[0];touchFrom=null;if(!f)return;const x=t.clientX-f.x,y=t.clientY-f.y;if(Math.abs(x)>45&&Math.abs(x)>Math.abs(y)*1.5)turnPage(f.key,(x<0?-1:1)*(document.querySelector('[data-pager="'+f.key+'"]')?.dataset.loop?-1:1))},{passive:true});
document.addEventListener?.('keydown',e=>{if(!newsOpen||whoOpen)return;if(e.key==='Escape'){newsOpen=false;render()}else if(e.key==='ArrowRight'||e.key==='ArrowLeft')turnPage('news',e.key==='ArrowRight'?-1:1)});
const publicPanels=()=>((state.publicInfo||[]).length?fold('told','<strong>'+ic('people')+'Told to everyone</strong>',pill(state.publicInfo.length+''),pager('told',state.publicInfo.map(k=>'<div class="line stack info'+(k.status==='superseded'?' old':'')+(k.claim?' claim':'')+'"><div class="row"><strong>'+esc(k.title)+'</strong>'+pill(k.claim?'Not checked':k.status==='superseded'?'Out of date':'Checked',k.claim||k.status==='superseded'?'':'good')+'</div><p>'+esc(k.text)+'</p>'+(k.note?'<small>'+esc(k.note)+'</small>':'')+'<small>'+(k.claim?'':'Told by '+esc(k.by||''))+(v3()?'':' · Round '+(k.round||1))+'</small></div>'))):'')
 +((state.chronicle||[]).length?fold('sofar','<strong>'+ic('book')+'So far</strong>',pill(v3()?state.chronicle.length+'':state.chronicle.length+(state.chronicle.length===1?' round':' rounds')),pager('sofar',state.chronicle.map(c=>'<div class="line stack"><strong>'+(v3()?'Update '+c.round:'Round '+c.round)+'</strong>'+(c.condition?'<small>'+esc(c.condition)+'</small>':'')+(c.events.length?c.events.map(e=>'<p>'+esc(e)+'</p>').join(''):'<p class="muted">Nothing moved.</p>')+'</div>'))):'');
// Three things that find the player during the game: a private offer, a small trouble, and someone's job to join.
const leftOn=t=>{const n=Math.max(0,Math.round((t-(state.clock?.now??Date.now()))/1000));return n>=90?Math.round(n/60)+' min':n+'s'};
function offerCard(){const o=me().offer;return o?'<section class="card stack offer"><div class="eyebrow">'+ic('lock')+'Private offer · only you see this</div><p>'+esc(o.text)+'</p><small>The table will hear what happened to the station. It will not hear who agreed.</small><div class="grid duo">'+button('Turn it down','offerno','ghost')+button('Take '+fmt(o.coin)+' Coin','offeryes','')+'</div></section>':''}
function troubleCard(){return (state.troubles||[]).map(t=>'<section class="card stack trouble"><div class="row"><strong>'+ic('warn')+'Trouble at the '+esc(t.on||'')+'</strong>'+pill('Work there is harder')+'</div><p>'+esc(t.text)+'</p><small>Takes '+t.takes.map(esc).join(' and ')+'. Left alone, it costs that station a step.</small>'+(me().busy||me().assisting?'':button('See to it','fixtrouble','ghost','data-id="'+esc(t.id)+'"'))+'</section>').join('')}
function teamCard(){const p=me(),h=p.assisting;if(h)return '<section class="card stack team"><strong>'+ic('people')+'Helping '+esc(h.ownerName)+'</strong><small>'+esc(h.kind)+' at the '+esc(h.on)+' · about '+leftOn(h.endsAt)+' left. '+esc(p.character.name)+' is busy until then.</small>'+button('Step away','leavejob','ghost small')+'</section>';
 const jobs=p.joinable||[],mine=(p.actions||[])[0],others=state.players.filter(x=>x.id!==p.id),asked=mine?.asked||[];
 const ask=!state.open&&mine?.stage&&others.length?'<section class="card stack team"><strong>'+ic('people')+'Ask for help on this job</strong><small>Nobody sees what you are doing unless you ask them. Whoever joins makes it likelier, and it goes a step further.</small><div class="row">'+others.map(x=>'<button type="button" class="btn ghost small" data-act="askhelp" data-id="'+esc(x.id)+'"'+(asked.includes(x.id)?' disabled':'')+'>'+esc(x.profile||x.name)+(asked.includes(x.id)?' · asked':'')+'</button>').join('')+(others.length>1?button('Everyone','askall','ghost small'):'')+'</div></section>':'';
 if(!jobs.length)return ask;
 return ask+'<section class="card stack team"><strong>'+ic('people')+'Team up</strong><small>'+(state.open?'Join a job that is under way.':'These players asked for your help.')+' It is likelier to work, and goes a step further if it does.</small>'+jobs.map(x=>'<div class="row"><div><strong>'+esc(x.name)+'</strong><small>'+esc(x.kind)+' at the '+esc(x.on)+' · '+leftOn(x.endsAt)+' left'+(x.helpers?' · '+x.helpers+' helping':'')+'</small></div>'+(p.busy||x.helpers>=2?'':button('Join','joinjob','ghost small','data-id="'+esc(x.id)+'"'))+'</div>').join('')+'</section>'}
const tellsCard=()=>state.open||me().tells===undefined?'':'<section class="card row tells"><label class="row"><input type="checkbox" data-tells'+(me().tells?' checked':'')+'><span><strong>Put my name on my work</strong><small>'+(me().tells?'The news says it was you.':'Off: the news says what happened to a station, not who did it. Telling people is yours to do.')+'</small></span></label></section>';
// What this player knows, one at a time. Swipe or tap to go on; after the last comes the first again.
let infoMore=false;
function infoCard(){const ks=(me()?.knowledge||[]).filter(k=>k.status!=='superseded'&&!k.plan);if(!ks.length)return '';
 const n=ks.length,at=((pageAt.info??0)%n+n)%n,k=ks[at],long=k.text.length>150,text=long&&!infoMore?k.text.slice(0,130).replace(/\s+\S*$/,'')+'…':k.text,move=slid?.key==='info'?' '+slid.way:'';
 return '<section class="card stack info-card pager" data-pager="info" data-n="'+n+'" data-loop="1"><div class="row"><strong>'+ic('lock')+'Info</strong><small>'+(at+1)+' of '+n+(k.claim?' · not checked':'')+'</small></div><div class="page-view"><div class="page-one'+move+'"><strong>'+esc(k.title)+'</strong><p>'+esc(text)+'</p>'+(long?button(infoMore?'Less':'More','infomore','ghost small'):'')+'</div></div>'+(n>1?'<div class="page-nav">'+button('Back','page','ghost small','data-id="info:-1"')+'<small>Swipe</small>'+button('Next','page','ghost small','data-id="info:1"')+'</div>':'')+'</section>'}
// What a character has on them in this game. Coin here is this game's; the bank is the player's and never comes into a game.
const carryHtml=p=>html`<div class="grid three stats"><div class="card flat"><small>${ic('coin')} Coin</small><div class="stat">${fmt(p.coin)}</div></div><div class="card flat"><small>${ic('wrench')} Equipment</small><div class="stat">${fmt(p.inventory.equipment)}</div></div><div class="card flat"><small>${ic('box')} Supplies</small><div class="stat">${fmt(p.inventory.supplies)}</div></div></div>${p.seats?.length?'<p class="muted holds">You hold: '+p.seats.map(x=>esc(x.pass||x.name)+(x.hand===false?' (yours only)':'')).join(', ')+'</p>':''}`;
function character(){
 const p=me(),c=p.character;return html`<div class="stack"><section class="card stack${v3()&&hidden.me?' slim-me':''}">${v3()?'<div class="row"><small>'+esc(c.name)+' · '+fmt(p.coin)+' Coin</small>'+tuck('me','your character')+'</div>':''}<div class="character-hero">${portrait(c.portrait,c.name,'hero-portrait')}<div class="title-group"><small>Your character</small><h1>${esc(c.name)}</h1><small>Level ${p.level} · ${esc(p.ambition)} ambition · ${fmt(p.wealth)} saved${p.brought?' ('+fmt(p.brought)+' brought along)':''}</small>${p.record?'<small class="record">'+(p.record.games?'The Last Departure: escaped '+p.record.escapes+' of '+p.record.games:'The Last Departure: first time here')+'</small>':''}${skillLine(c.skill)}${p.summary?summaryButton(c.name,p.summary):''}${c.unapproved?pill('Extra-seat profile'):''}</div></div>${v3()?'':carryHtml(p)}${v3()?'<small class="eyebrow part">Who you are</small>':''}<div class="chart-tabs">${['capabilities','personality','motivations'].map(k=>button(TALENT[k]??k[0].toUpperCase()+k.slice(1),'chart',k===chart?'':'ghost','data-id="'+k+'"')).join('')}</div>${radar(c[chart],p.origin?.[chart],true)}${traitPanel(p,c)}${v3()&&p.fits?'<details class="fold" open><summary><strong>'+ic('flag')+'What '+esc(p.character.name)+' is good at</strong></summary><small>Every way out needs these six kinds of work. This is how likely each is to work for '+esc(p.character.name)+', and how long it takes.</small>'+fitTable(p)+'</details>':''}${v2()&&p.workStyles?.length?'<details class="fold ws-fold" '+(v3()?'':'open')+'><summary><strong>'+ic('bolt')+'Work styles</strong><small>what goes fastest for you</small></summary><div class="workstyles stack"><small>'+(v3()?'How fast each kind of work goes for you. A fuller bar is faster. The first six are the six kinds of work a way out needs.':'How much energy each kind of work costs you. A fuller bar costs less.')+'</small>'+p.workStyles.map(w=>'<div class="ws"><div class="row"><strong>'+esc(w.work||w.style)+'</strong><small>'+esc(w.band)+(w.rating>w.from?' <span class="up">+'+fmt(w.rating-w.from)+'</span>':'')+'</small></div><div class="ws-bar" role="meter" aria-label="'+esc(w.work||w.style)+' speed" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+w.rating+'"><i style="width:'+Math.min(w.from??w.rating,w.rating)+'%;background:hsl('+Math.round(w.rating*1.2)+' 70% 48%)"></i>'+(w.rating>w.from?'<i class="grown" style="width:'+(w.rating-w.from)+'%"></i>':'')+'</div><small>'+esc(w.style)+': '+esc(w.does.toLowerCase())+'</small></div>').join('')+'<p class="muted">'+esc(p.styleSummary)+'</p></div></details>':'<div class="row wrap"><small>Natural work styles</small><span>'+esc(c.styles.join(', '))+'</span></div>'}<details class="backstory"><summary>Backstory</summary><p>${esc(c.background)}</p><p><strong>Development opportunity</strong><br>${esc(c.development||'Explore how this life develops.')}</p></details></section>
 ${p.seats?.length?'<section class="card stack"><strong>'+ic('ticket')+'Places that are yours</strong>'+p.seats.map(x=>'<div class="line"><strong>'+esc(x.name)+'</strong><br><small>'+({arranged:'A local made room for you.',given:'Passed to you in a deal.'}[x.why]||'')+' Yours if you choose it. Nobody else is told whose it is.</small></div>').join('')+'</section>':''}
 ${v3()&&p.abilities?.length?'<section class="card stack goodhere"><small class="eyebrow part">Good at here</small><small>Where '+esc(c.name)+' starts comes from their talents. What they learn here stays with them in this world only, and each learned point adds 1.5 to the chance there.</small>'+p.abilities.map(x=>'<div class="line stack abil"><div class="row"><strong>'+esc(x.name)+'</strong><strong>'+fmt(x.total)+'</strong></div><div class="abil-bar" role="img" aria-label="'+esc(x.name)+' '+fmt(x.total)+' of '+x.of+'"><i class="from" style="width:'+x.start/x.of*100+'%"></i><i class="here" style="width:'+x.level/x.of*100+'%"></i></div><small>'+fmt(x.start)+' from who you are · '+x.level+' learned here'+(x.odds?' (+'+x.odds+' chance)':'')+'</small></div>').join('')+'</section>':''}
  ${v3()?'<section class="card stack"><small class="eyebrow part">Carrying</small>'+carryHtml(p)+'</section>':''}
 ${fold('goals','<strong>'+ic('target')+'Your objectives</strong>',pill(p.objectives.filter(o=>o.done).length+' of '+p.objectives.length+' done'),p.objectives.map(o=>'<div class="line objective"><span class="dot '+(o.done?'done':'')+'"></span><div class="desc">'+esc(o.label)+(o.done?'<small class="good">Done</small>':(o.how?'<small>'+esc(o.how)+'</small>':'')+(o.progress?'<small class="so-far">'+esc(o.progress)+'.</small>':''))+'</div><strong>'+o.points+' pts</strong></div>').join(''))}
 ${p.standing?fold('word','<strong>'+ic('shield')+'Your word</strong>',pill((p.standing.points>0?'+':'')+p.standing.points+' pts',p.standing.points<0?'gold':'good'),standingPanel(p)):''}
 <section class="card">${reputationPanel(state.players.find(x=>x.id===p.id)?.reputation)}</section>
 ${fold('secrets','<strong>'+ic('lock')+'What you know</strong>',pill(p.knowledge.filter(k=>k.status!=='superseded').length+''),knowledgePanel(p))}
 ${p.sharedHistory?.length?'<section class="card"><h2>Shared experiences</h2>'+p.sharedHistory.map(h=>'<div class="line"><strong>'+esc(h.player)+'</strong><p>'+h.experiences+' shared experiences · '+h.fulfilled+' verified fulfilled agreements · '+h.broken+' broken promises</p></div>').join('')+'</section>':''}
 ${state.last?button('See last round\'s results','recap','ghost'):''}</div>`;
}
// A deal in plain words, for the person sending it, the person getting it and the list.
const both=id=>{const p=state.players.find(x=>x.id===id);return p?p.name+(p.profile&&p.profile!==p.name?' ('+p.profile+')':''):'Someone'};
const DEAL={taken:'Someone else took it',waiting:'Agreed, waiting','fell through':'Fell through',countered:'Countered',pending:'Waiting',accepted:'Agreed',declined:'Declined',withdrawn:'Taken back',expired:'Ran out of time',superseded:'Changed',conflicted:'Replaced'};
function dealLines(d){
 const n=id=>id===me().id?'You':id==='each'?'Each of them':(state.players.find(x=>x.id===id)?.name.split(' ')[0]??'They'),v=(id,one,you)=>n(id)+' '+(id===me().id?you:one),out=[],way=state.routes.find(r=>r.id===d.undertaking)?.name;
 if(d.seat)out.push(['ticket',v(d.from,'gives','give')+' '+(d.from&&d.from!==me().id?'their':'your')+' place on the '+(state.routes.find(r=>r.id===d.seat)?.name||'way out')]);
 if(+d.effort)out.push(['bolt',v(d.to,'spends','spend')+' '+(v2()?(+d.effort===1?'one job':d.effort+' jobs'):d.effort+' energy')+' on '+(way||'a way out')]);
 if(+d.coin)out.push(['coin',v(d.from,'pays','pay')+' '+fmt(+d.coin)+' Coin'+(d.kind==='conditional'?(d.payOn==='tried'?', once they have tried':', only if the work succeeds'):+d.effort?', up front':'')]);
 if(+d.requestCoin)out.push(['coin',v(d.to,'pays','pay')+' '+fmt(+d.requestCoin)+' Coin']);
 if(+d.quantity&&d.resource)out.push([GOODS[d.resource]||'box',v(d.from,'gives','give')+' '+d.quantity+' '+d.resource]);
 if(+d.requestQuantity&&d.requestResource)out.push([GOODS[d.requestResource]||'box',v(d.to,'gives','give')+' '+d.requestQuantity+' '+d.requestResource]);
 if(d.information)out.push(['key',v(d.from,'shares','share')+' a secret']);
 {const w=typeof d.when==='string'?/^(ready|standing):(.+)$/.exec(d.when):d.when?[0,d.when.kind,d.when.route]:null,r=w&&state.routes.find(x=>x.id===w[2]);if(r)out.push(['clock',w[1]==='ready'?'Only once the '+r.name+' is ready':'Only once the '+r.name+' people trust '+n(d.from).toLowerCase().replace('you','you')])}
 return '<div class="deal-lines">'+out.map(([i,t])=>tile(i)+'<strong>'+esc(t)+'</strong>').join('')+'</div>';
}
// A new deal comes up on the phone by itself, whatever screen is open and even while typing.
const laterDeals=new Set();
function paintDeal(){
 if(!document.body)return;let n=document.querySelector('#deal-in');
 const d=state?.phase==='connect'&&me()?.character&&!introDue()&&!state.paused&&!mic&&!document.querySelector('.modal.recap')?me().proposals.find(x=>x.to===me().id&&x.status==='pending'&&!laterDeals.has(x.id)):null;
 if(!d){n?.remove();return}if(n?.dataset.id===d.id)return;n?.remove();
 n=document.createElement('div');n.id='deal-in';n.dataset.id=d.id;document.body.append(n);
 n.innerHTML='<div class="modal-shade"></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="New deal"><div class="eyebrow">New deal</div><h2>'+esc(both(d.from))+' wants a deal</h2>'+dealLines(d)+(d.first?'<p><strong>Only the first to accept gets it.</strong></p>':'')+(d.note?'<p class="muted">“'+esc(d.note)+'”</p>':'')+'<div class="preview-actions"><button type="button" class="btn" data-do="accept">Accept</button><div class="row links"><button type="button" class="link" data-do="later">Decide later</button><button type="button" class="link" data-do="decline">Decline</button></div></div></div>';
 n.addEventListener('click',async e=>{const b=e.target.closest('[data-do]');if(!b||busy)return;const op=b.dataset.do;if(op==='later'){laterDeals.add(d.id);paintDeal();return notify(v3()?'It is waiting under Deals.':'It is waiting under Deals until the round ends.')}
  stashDeal();if(await mutate(op,{id:d.id}))notify(op==='accept'?'Deal made with '+both(d.from)+'.':'Declined.');else laterDeals.add(d.id);paintDeal()});
}
// Tells the sender what became of it.
function dealNews(before){
 if(!before?.me||!state?.me)return;for(const d of state.me.proposals){const was=before.me.proposals.find(x=>x.id===d.id)?.status;
  if(d.from===me().id&&was==='pending'&&d.status!=='pending'){const say={accepted:' accepted your deal.',declined:' declined your deal.',expired:' did not answer in time. Your deal is gone.'}[d.status];if(say)notify(both(d.to)+say)}}
}
const hasTerms=d=>d.extra?.trim()||+d.coin||+d.requestCoin||+d.effort||+d.quantity&&d.resource||+d.requestQuantity&&d.requestResource||d.information||d.seat;
// One button: reads the sentence if nothing is filled in, checks it, then shows it in plain words before it goes.
async function checkDeal(){
 stashDeal();if(!hasTerms(dealForm)&&dealForm.note?.trim())await draftDeal();
 const d=dealForm;if(!d)return;const miss=m=>{folds.add('terms');render();notify(m)};
 if(!d.to)return miss('Who is it for? Tap at least one person.');if(d.seat&&many(d))d.first=true;
 if(!hasTerms(d))return miss('Fill in what you give, what you get, or both.');
 if(+d.effort&&!d.undertaking)return miss('Which way out should they work on?');
 // How it is paid follows from what is in it, so nobody has to pick a deal type.
 // Coin for work can wait until they have tried, or until it works. Anything else changes hands at once.
 d.payOn=['tried','done'].includes(d.payOn)?d.payOn:'now';d.kind=!+d.effort?'immediate':+d.coin&&d.payOn!=='now'?'conditional':'commitment';
 if(!+d.effort)d.undertaking='';if(!d.counter)d.from=me().id;d.check=true;document.activeElement?.blur?.();render();
}
// One offer to several people: each gets their own deal, and either everyone can take it or only the first.
const many=d=>!d.counter&&!d.replace&&(d.tos||[]).length>1;
const namesOf=ids=>{const l=ids.map(both);return l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1)};
function manyNote(d){
 if(!many(d))return '';if(d.first||d.seat)return '<p><strong>Only the first to accept gets it.</strong></p>';
 const n=d.tos.length,p=me(),gives=[[+d.coin,p.coin,'Coin'],[d.resource?+d.quantity:0,p.inventory?.[d.resource]??0,d.resource]].filter(x=>x[0]);
 return '<p><strong>Each of them can accept.</strong>'+gives.map(([each,have,what])=>' If all '+n+' do, you give '+fmt(each*n)+' '+what+(each*n>have?'. You have '+fmt(have)+', so not everyone will be able to':'')+'.').join('')+'</p>';
}
// An answer from the game can turn into a deal: with a local it mentions, or with other players. What it said stays on this phone.
const answerDeals=m=>{
 if(m.who!=='gm'||m.kind==='started'||!inPlay()||state.players.length<2)return '';
 const said=' '+m.text.toLowerCase()+' ',local=me().busy?[]:state.npcs.filter(n=>n.wants&&!n.done&&(said.includes(n.role.toLowerCase())||n.name&&said.includes(' '+n.name.toLowerCase()+' '))).slice(0,2);
 return '<div class="row links">'+local.map(n=>'<button type="button" class="link" data-act="deal-npc" data-id="'+esc(n.id)+'">Deal with the '+esc(n.role.toLowerCase())+'</button>').join('')+'<button type="button" class="link" data-act="handoff" data-id="'+m.at+'">Hand off</button></div>'+(handAt===String(m.at)?handTo(m):'');
};
// Hand off: pick who gets it, and the answer opens as a deal to them. Nothing is sent until they tap Send.
// What an answer taught this player, if they still hold it and the table does not have it yet.
const learnedIn=m=>(me().knowledge||[]).find(k=>k.status!=='superseded'&&!k.claim&&!k.public&&k.text&&m.text.includes(k.text.slice(0,40)));
const handTo=m=>{const others=state.players.filter(x=>x.id!==me().id),k=learnedIn(m),chip=(act,id,to,t,more)=>'<button type="button" class="btn ghost small" data-act="'+act+'" data-id="'+esc(id)+'" data-to="'+esc(to)+'"'+(more||'')+'>'+esc(t)+'</button>',
 row=(t,act,id,more,all)=>'<small>'+t+'</small><div class="row">'+others.map(x=>chip(act,id,x.id,x.name.split(' ')[0],more)).join('')+(others.length>1?chip(act,id,'all',all||'Everyone',more):'')+'</div>';
 return '<div class="hand-to">'+(k?'<strong>'+esc(k.title)+'</strong>'+row('Share it, free','shareto',k.id,'',tellAsk===k.id?'Sure? All will see':'Everyone')+row('Or make a deal on it with','dealfrom',m.at,' data-info="'+esc(k.id)+'"'):row('Send as a deal to','dealfrom',m.at,''))+'</div>'};
// Hand off a job: pick the person, add pay if you want, Send. It arrives as a deal they can accept, counter or decline.
let handSheet=null;
const HAND_PAY=[['','Nothing'],['coin','Coin'],['supplies','Supplies'],['equipment','Equipment']];
function handSheetHtml(a){const h=handSheet,others=state.players.filter(x=>x.id!==me().id);
 return '<div class="modal-shade"></div><div class="modal stack preview handsheet" role="dialog" aria-modal="true" aria-label="Hand off this job"><h2>Hand off this job</h2><p>'+esc(a.text)+'</p><small class="eyebrow">Who</small><div class="chips">'+others.map(o=>'<button type="button" class="chip'+(h.to===o.id?' on':'')+'" data-act="handpick" data-id="'+esc(o.id)+'">'+esc(o.profile||o.name)+(h.quick===o.id?' · faster':'')+'</button>').join('')+'</div><small class="eyebrow">Pay</small><div class="row hand-pay"><select id="hand-pay" aria-label="Pay with">'+HAND_PAY.map(([v,t])=>'<option value="'+v+'"'+(h.pay===v?' selected':'')+'>'+t+'</option>').join('')+'</select><input id="hand-amt" type="number" inputmode="numeric" min="0" max="100000" placeholder="How much" aria-label="How much" value="'+esc(h.amt||'')+'"></div><p class="muted">They can accept, counter or decline, like any deal.</p><div class="preview-actions">'+button('Send','handsend','',h.to?'':'disabled')+button('Back','handback','ghost')+'</div></div>'}
const handRead=()=>{if(!handSheet)return;handSheet.pay=document.getElementById('hand-pay')?.value??handSheet.pay;handSheet.amt=document.getElementById('hand-amt')?.value??handSheet.amt};
async function dealFrom(at,who,info){
 const m=(me().chat||[]).find(x=>String(x.at)===at&&x.who==='gm');if(!m||busy)return;const picked=who==='all'?state.players.filter(x=>x.id!==me().id).map(x=>x.id):who?[who]:[];handAt=null;tab='agreements';const tell=info?{information:info,gUnit:'info:'+info,gAmt:'',coin:0,quantity:0,resource:'',seat:''}:{};dealForm={about:m.text,note:'',to:picked[0]||'',tos:picked,...tell};render();scrollTo(0,0);if(state.phase!=='connect')return;
 const form=dealForm;busy=true;notify('Filling in what it can…');
 try{const {draft}=await request('/api/rooms/'+session.code+'/draft','POST',{text:('Answer the player got: '+m.text).slice(0,1000),expectedRound:v3()?undefined:state?.round});if(dealForm!==form)return;const to=draft.to||namedIn(m.text),tos=picked.length?picked:to?[to]:[];dealForm={...form,...draft,...tell,to:tos[0]||'',tos,note:'',about:m.text};render()}
 catch{}finally{busy=false}
}
const dealCheck=()=>!dealForm?.check?'':'<div class="modal-shade"></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="Send this deal"><h2>Send this to '+esc(many(dealForm)?namesOf(dealForm.tos):both(dealForm.to===me().id?dealForm.from:dealForm.to))+'?</h2>'+dealLines(many(dealForm)?{...dealForm,to:'each'}:dealForm)+manyNote(dealForm)+(dealForm.extra?'<p>'+esc(dealForm.extra)+'</p>':'')+'<p class="muted">'+(v3()?'They can accept any time before the storm is over.':'They have until the round ends to accept.')+'</p><div class="preview-actions">'+button('Send it','senddeal','')+'<button type="button" class="link" data-act="changedeal">Change it</button></div></div>';
let dealTab='open';
function agreements(){
 const p=me();
 const deals=p.proposals.slice().reverse(),mineToAnswer=d=>(d.awaiting??d.to)===p.id,open=deals.filter(d=>['pending','waiting'].includes(d.status)).sort((a,b)=>mineToAnswer(b)-mineToAnswer(a)),past=deals.filter(d=>!open.includes(d)),list=dealTab==='history'?past:open;
 const tabs=deals.length?'<div class="chart-tabs deal-tabs">'+button('To answer · '+open.length,'dealtab',dealTab==='history'?'ghost':'','data-id="open"')+button('History · '+past.length,'dealtab',dealTab==='history'?'':'ghost','data-id="history"')+'</div>':'';
 return html`<div class="stack"><section class="card row"><div><h2>Deals</h2><small>Agree out loud, then send it.</small></div>${button('New deal','newdeal','')}</section>${dealForm?dealEditor():''}${tabs}${list.length?list.map(d=>{
 const incoming=d.to===p.id,answer=(d.awaiting??d.to)===p.id;return html`<section class="card stack"><div class="row"><div><small>${d.counterOf?(d.counteredBy===p.id?'Your counter to':'Countered by'):incoming?'From':'To'}</small><h3>${esc(both(incoming?d.from:d.to))}</h3></div>${pill(DEAL[d.status]||esc(d.status),d.status==='accepted'?'good':'')}</div>
 ${dealLines(d)}${d.publicReputation?'<small>Both parties agree to count verified outcomes toward public reputation. Deal terms remain private.</small>':''}${d.fulfillment?'<small>Result: '+esc(d.fulfillment)+'</small>':''}${d.first&&d.status==='pending'?'<small>Only the first to accept gets it.</small>':''}${d.note?'<p>'+esc(d.note)+'</p>':''}
 ${d.status==='pending'&&inPlay()?'<div class="grid'+(answer?' three':'')+'">'+(answer?button('Decline','decline','ghost','data-id="'+d.id+'"')+button('Counter','counterdeal','secondary','data-id="'+d.id+'"')+button('Accept','accept','','data-id="'+d.id+'"'):button('Withdraw','decline','ghost','data-id="'+d.id+'"')+(d.counterOf?'':button('Edit','editdeal','secondary','data-id="'+d.id+'"')))+'</div>':''}</section>`
 }).join(''):'<div class="card empty">'+(!deals.length?'No agreements yet. Start with a conversation.':dealTab==='history'?'Nothing settled yet.':'Nothing waiting on an answer.')+'</div>'}</div>`;
}
function dealEditor(){
 const d=dealForm;const p=me(); const people=state.players.filter(x=>x.id!==p.id);
 return html`<form id="deal" class="card stack"><div class="row"><h3>${d.counter?'Counter: change the numbers':d.replace?'Change the deal':'New deal'}</h3>${button('Close','closedeal','ghost')}</div>
 <label>Say the deal, with their name<textarea id="deal-text" placeholder="I'll pay Otter 150 Coin for work on the ferry.">${esc(d.note||'')}</textarea></label><div class="grid duo">${button(ic('mic')+'Talk','speakdeal','ghost')}${button('Fill it in','draftdeal','ghost')}</div>
 ${d.counter?'<input type="hidden" name="to" value="'+esc(d.to)+'"><p class="muted">With '+esc(both(d.to===p.id?d.from:d.to))+'. Change what you like and send it back.</p>':d.replace?label('Who is it for?',opt('to',people.map(x=>[x.id,both(x.id)]),d.to||'')):(()=>{const on=d.tos||(d.to?[d.to]:[]);return '<fieldset class="who-for"><legend>Who is it for? Tap one or more.</legend>'+people.map(x=>'<label><input type="checkbox" name="tos" value="'+esc(x.id)+'"'+(on.includes(x.id)?' checked':'')+'><span>'+esc(both(x.id))+'</span></label>').join('')+(people.length>1?button('Everyone','dealall','ghost small'):'')+'<label data-first'+(on.length>1?'':' hidden')+'><input type="checkbox" name="first"'+(d.first?' checked':'')+'><span>Only the first to accept gets it</span></label></fieldset>'})()}
 ${!d.counter&&!d.replace&&(p.dealHints||[]).length?'<div class="hand-to"><small>Hints: who could help</small><div class="row">'+p.dealHints.map(h=>'<button type="button" class="btn ghost small" data-act="hintwho" data-id="'+esc(h.id)+'">'+esc(both(h.id).split(' (')[0])+' · '+esc(h.why)+'</button>').join('')+'</div></div>':''}
 ${d.about?'<p class="muted">From the answer you got: “'+esc(d.about)+'” Only you see this.</p>':''}
 ${(()=>{const gU=+d.coin?'coin':+d.quantity&&d.resource?d.resource:d.information?'info:'+d.information:d.seat?'seat:'+d.seat:d.gUnit??'coin',gA=+d.coin||+d.quantity||d.gAmt||'',aU=+d.requestCoin?'coin':+d.requestQuantity&&d.requestResource?d.requestResource:+d.effort&&d.undertaking?'work:'+d.undertaking:d.aUnit??'coin',aA=+d.requestCoin||+d.requestQuantity||+d.effort||d.aAmt||'';
 const none=['','Nothing'],mine=[none,['coin','Coin'],['supplies','Supplies'],['equipment','Equipment'],...p.knowledge.map(k=>['info:'+k.id,'I tell them: '+k.title]),...(me().seats||[]).filter(x=>x.hand!==false).map(x=>['seat:'+x.route,'My '+(x.pass||'place on the '+x.name)])],theirs=[none,['coin','Coin'],['supplies','Supplies'],['equipment','Equipment'],...state.routes.map(r=>['work:'+r.id,'Jobs on the '+r.name])];
 const row=(t,n,u,a,list,hint)=>'<div class="side"><strong>'+t+'</strong><div class="deal-row"><input name="'+n+'Amt" type="number" inputmode="numeric" min="0" placeholder="0" value="'+esc(a)+'" aria-label="How much">'+opt(n+'Unit',list,u)+'</div><small>'+hint+'</small></div>';
 return '<div class="stack deal-sides" data-fold="terms">'+row(d.counter&&d.from!==p.id?'They give':'Give','g',gU,gA,d.counter&&d.from!==p.id?[none,['coin','Coin'],['supplies','Supplies'],['equipment','Equipment'],...(d.information?[['info:'+d.information,'Something they know']]:[]),...(d.seat?[['seat:'+d.seat,'Their place']]:[])]:mine,'You have '+fmt(p.coin)+' Coin, '+(p.inventory?.supplies??0)+' supplies, '+(p.inventory?.equipment??0)+' equipment.')+row(d.counter&&d.from!==p.id?'You give':'Ask','a',aU,aA,theirs,'Pick Nothing on a side for a gift or a favor. For anything else, type it in the last box.')+label('Only once',opt('when',[['','Right away'],...state.routes.map(r=>['ready:'+r.id,'The '+r.name+' is ready']),...state.routes.map(r=>['standing:'+r.id,'The '+r.name+' people trust '+(d.counter&&d.from!==p.id?'them':'me')])],d.when?.kind?d.when.kind+':'+d.when.route:d.when||''))+label('When Coin is for work',opt('payOn',[['now','Pay now, up front'],['tried','Pay once they have tried'],['done','Pay only if it works']],d.payOn||'done'))+'</div>'})()}
 <label>Anything else you are promising each other<input name="extra" maxlength="160" placeholder="I back you with the pilot later" value="${esc(d.extra||'')}"></label>
 <button class="btn">Next</button></form>`;
}
// Look before you spend: what it costs this character and how likely it is, then add it or change it.
const REAL_WORD={likely:'A sound way to do it',even:'An ordinary way to do it',unlikely:'A shaky way to do it',longshot:'A long shot',remote:'Almost never works'};
function pendingModal(){
 const a=me()?.pending;if(!a)return '';
 const tile3=(t,v)=>'<div class="card flat"><small>'+t+'</small><div class="stat">'+v+'</div></div>';
 if(handSheet&&handSheet.job===a.id)return handSheetHtml(a);
 return '<div class="modal-shade"></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="Do this?"><h2>Do this?</h2><p>'+esc(a.text)+'</p>'+(a.changed?'<p class="notice">'+esc(a.changed)+'</p>':'')+'<div class="grid '+(v3()?'duo':'three')+' stats">'+(v3()?'':tile3('Energy',a.ap))+(a.seconds?tile3('Time',a.seconds>=90?Math.round(a.seconds/60)+' min':a.seconds+'s'):'')+tile3('Chance',a.odds==='sure'?pct(100):a.chance!=null?pct(a.chance):'?')+'</div>'+(a.leanValues?.length?'<div class="gm-read"><strong>Leans on '+esc(me().character.name)+'</strong><span>'+a.leanValues.map(x=>esc(x.name)+' '+x.value).join(' · ')+'</span><small>Talents and traits set the chance. Work style sets the time.</small></div>':a.leans?.length?'<small>Leans on '+esc(me().character.name)+'\'s '+a.leans.map(esc).join(', ')+'.</small>':'')+(a.why||a.real||a.took||a.ruling?.odds?'<div class="gm-read"><strong>How your way of doing it reads</strong>'+(a.why?'<span>'+esc(a.why)+'</span>':'')+'<small>'+[REAL_WORD[a.ruling?.odds??a.real??'even'],a.took==='short'?'A quick way':a.took==='long'?'A slow, careful way':''].filter(Boolean).join(' · ')+'</small></div>':'')+(a.ability?'<div class="gm-read"><strong>Ability · '+esc(a.ability.name)+' '+a.ability.level+' of 10</strong><small>Practice in this world. Adds '+a.ability.odds+' to the chance here.</small></div>':'')+(a.harder?'<p class="notice">'+esc(a.harder)+'</p>':'')+(a.resourceUse&&a.goods?'<small>Uses '+a.resourceUse.quantity+' '+esc(a.resourceUse.resource)+': '+(a.goods==='work'?'if it works, it goes that much further.':'a better chance of it working.')+'</small>':'')+(a.stageName?'<small>This is the "'+esc(a.stageName)+'" part of the '+esc(state.routes.find(r=>r.id===a.target)?.name||'way out')+'.</small>':'')+(a.style?'<div class="ws-now"><strong>'+esc(a.style)+' work</strong><span class="'+((a.stylePct??0)>=0?'up':'down')+'">'+(a.stylePct>0?a.stylePct+'% faster for you':a.stylePct<0?(-a.stylePct)+'% slower for you':'average speed for you')+'</span>'+(a.quicker?'<small>'+esc(a.quicker.name)+' does this kind of work '+(a.quicker.pct-(a.stylePct??0))+' points quicker.</small><button type="button" class="btn ghost small" data-act="handjob" data-id="'+esc(a.quicker.id)+'" data-job="'+esc(a.id)+'" data-route="'+esc(a.target||'')+'">Hand off to '+esc(a.quicker.name)+'</button>':'')+'</div>':'')+(a.ruling?.means||a.idea?'<small>If it works: '+esc(a.ruling?.means||a.idea.about)+'</small>':'')+(a.spend?'<p class="pays">'+ic('coin')+'<span><strong>You pay '+fmt(a.spend)+' Coin'+(a.paysTo?' to the '+esc(a.paysTo.toLowerCase()):'')+'</strong><small>Only if it works. You have '+fmt(me().coin-(me().heldCoin||0))+'.</small></span></p>':/\b(pay|buy|hire|bribe|tip)(ing)?\b/i.test(a.text)?'<p class="notice">No Coin will be paid: you did not say how much. Try "pay the supplier 50 Coin".</p>':'')+'<p class="muted">Once it starts it cannot be called off.</p>'+(askProblem?'<p class="notice" role="alert">'+esc(askProblem)+'</p>':'')+'<div class="preview-actions">'+button('Do it','commitpending','','data-id="'+esc(a.id)+'"')+button('Not now','droppending','ghost','data-id="'+esc(a.id)+'"')+(v3()&&a.target&&state.players.length>1?button('Hand off','handsheet','ghost','data-id="'+esc(a.id)+'" data-route="'+esc(a.target)+'" data-quick="'+esc(a.quicker?.id||'')+'"'):'')+'</div></div>';
}
// Continuous play: what the character is doing now, what just happened, and the bar at the bottom.
function busyCard(){const b=me().busy;if(!b)return '';const span=Math.max(1,b.endsAt-b.startedAt),done=Math.min(100,Math.max(0,(Date.now()-b.startedAt)/span*100));
 return '<section class="card stack busy"><div class="row"><strong>'+ic('bolt')+esc(me().character.name)+' is busy</strong><span class="clock" data-busy="'+b.endsAt+'">'+mmss(b.endsAt-Date.now())+'</span></div><p class="doing">'+esc(b.doing?b.doing[0].toUpperCase()+b.doing.slice(1)+'…':b.text)+'</p><span class="energy-bar"><i style="width:'+done+'%"></i></span><small>No calling this off. Now is the time to talk, deal and plan with the table.</small></section>'}
const justNow=()=>{const l=(me().lastActions||[]).slice(0,4);return l.length?'<section class="card stack">'+sec('check','Just happened')+l.map(a=>'<div class="line stack"><div class="row"><strong>'+esc(a.detail||'')+'</strong><small>'+(a.at?ago(a.at):'')+'</small></div><small>'+esc(a.text)+'</small>'+(a.gain?'<div class="chips">'+chip(a.on+' +'+a.gain,'new','up')+'</div>':'')+((a.told||[]).length?'<p class="muted">'+a.told.map(esc).join(' ')+'</p>':'')+'</div>').join('')+'</section>':''};
function liveBar(){const p=me(),r=state.routes.find(x=>x.id===p.plan),away=tab==='agreements'&&dealForm?' away':''; // steps aside for the deal form
 if(state.opening)return '<section class="ready-bar'+away+'"><small>'+(isHost()?'The clock has not started.':(state.hostId?'The clock starts when the host is ready.':'The clock starts on the shared screen.'))+'</small>'+(isHost()?button('Start the clock','begin','glow'):'')+'</section>';
 if(!storming())return '<section class="ready-bar'+away+'"><small>'+(p.busy?'Working. Talk freely.':'No rush. Act when it suits the table.')+'</small>'+(noSeats()?'<small>Delivery '+Math.round((state.score?.rate??0)*100)+'%</small>':r?'<small>Way out: '+esc(r.name)+'</small>':'<button type="button" class="link pick-way" data-act="pickway">Pick a way out any time</button>')+'</section>';
 if(noSeats())return '<section class="ready-bar'+away+'"><small>Launch time. Counting the delivery.</small></section>';
 return '<section class="ready-bar'+away+'">'+(p.ready?'<small>Locked in: '+esc(r?.name||'staying')+'. '+state.players.filter(x=>x.ready).length+' of '+state.players.length+' have chosen.</small>':(r?'<small>'+esc(r.name)+'</small>'+button('Lock it in','lockplan','glow'):'<button type="button" class="link pick-way" data-act="pickway">'+ic('warn')+'Pick a way out</button>'))+'</section>';
}
// The player talks to the island itself. Asking is free; doing shows its cost and odds first. The thread keeps everything.
let seenChat=Number(sessionStorage.getItem('world-chat')||0),toldNote=0;
const unreadChat=()=>Math.max(0,(me()?.chat||[]).filter(m=>m.who==='gm').length-seenChat);
// Your own moves and questions, newest first: a short line each, tap one to open all of it. Only this player's phone ever has them.
const WENT={success:['Worked','good'],strong:['Worked','good'],exceptional:['Worked','good'],partial:['Partly worked',''],failure:['Did not work','bad'],complication:['Setback','bad'],unavailable:['Not done','bad']};
function myMoves(chat){
 const out=[];for(const m of chat){const last=out.at(-1);
  if(m.who==='you')out.push({at:m.at,title:m.text,said:m.text,parts:[]});
  else if(m.kind==='result'){const e=out.findLast(x=>x.started&&!x.result);if(e){e.parts=e.parts.filter(x=>x.kind!=='started');e.parts.push(m);e.result=m.result||'success'}else out.push({at:m.at,title:m.text,parts:[m],result:m.result||'success'})}
  else if(m.kind==='note')out.push({at:m.at,title:m.text,parts:[m],note:true});
  else if(last?.said&&!last.started&&!last.result){last.parts.push(m);if(m.kind==='started')last.started=true;else{last.answer=true;if(m.kind==='refused')last.refused=true}}
  else out.push({at:m.at,title:m.text,parts:[m],answer:true});
 }
 return out.reverse();
}
let newestMove='',autoMove='',logBusy=0;
function moveLog(list){
 if(!list.length)return '';const id=e=>'move-'+e.at+(e.note?'n':''),top=id(list[0])+(list[0].result||list[0].answer||'');
 // What just came back opens by itself, and the one before it folds away again.
 if(top!==newestMove){if(newestMove||list[0].answer){folds.delete(autoMove);autoMove=id(list[0]);folds.add(autoMove)}newestMove=top}
 return '<div class="my-moves"><div class="row"><strong>Your moves</strong><small>Only you see these</small></div><div class="moves-log">'+list.map(e=>{const [word,tone]=e.note?['Only you noticed','gold']:e.result?WENT[e.result]||['Done','good']:e.refused?['Not done','bad']:e.started?['Under way','']:['Answer',''];
  return '<details class="past '+tone+'" data-fold="'+id(e)+'"'+(folds.has(id(e))?' open':'')+'><summary><span class="move-t">'+esc(e.title)+'</span><small>'+word+' · '+ago(e.at)+'</small></summary><div class="move-all">'+(e.said?.length>36?'<p><strong>'+esc(e.said)+'</strong></p>':'')+e.parts.map(m=>'<p>'+esc(m.text)+'</p>'+(m.kind==='refused'?'':answerDeals(m))).join('')+'</div></details>'}).join('')+'</div></div>';
}
for(const t of ['touchstart','touchmove','wheel','scroll'])document.addEventListener?.(t,e=>{if(e.target.closest?.('.moves-log'))logBusy=Date.now()+1200},{passive:true,capture:true});
function liveActions(){
 const p=me(),name=esc(p.character.name);seenChat=(p.chat||[]).filter(m=>m.who==='gm').length;sessionStorage.setItem('world-chat',seenChat);
 const idea=m=>p.busy?'<div class="quick">'+tile(doName(m))+'<div><strong>'+esc(m.label||m.text)+'</strong>'+reads(m)+'</div>'+when(m)+'</div>':'<button type="button" class="quick" data-act="suggest" data-text="'+esc(m.text)+'">'+tile(doName(m))+'<div><strong>'+esc(m.label||m.text)+'</strong>'+reads(m)+'</div>'+when(m)+'</button>';
 const secs=n=>n>=90?Math.round(n/60)+' min':n+'s',when=m=>'<span class="cost">'+(m.odds==='sure'?pct(100)+' · ':m.chance!=null?pct(m.chance)+' · ':'')+(m.seconds?secs(m.seconds):'')+'</span>';
 return html`<div class="stack">
 ${busyCard()}${offerCard()}${troubleCard()}${teamCard()}${tellsCard()}
 <section class="card stack gm">${sec('talk','Your move')}<small>Say what ${name} does next. You see the chance and the time before anything starts.</small><ul class="can"><li>${ic('ring')}<span><strong>Work on a way out</strong> “I help with the ferry”</span></li><li>${ic('people')}<span><strong>Deal with a local</strong> “I ask the pilot for a seat”</span></li><li>${ic('up')}<span><strong>Train ${name}</strong> “I practice Patience” raises a talent or trait for good</span></li><li>${ic('flag')}<span><strong>Try your own idea</strong> “We build a raft from the barn”</span></li></ul>
 ${me().busy?'<p class="muted">Closed while '+esc(me().character.name)+' is busy. Talk to the table, make a deal, or plan the next move.</p>':''}<form id="action" class="stack" ${me().busy?'hidden':''}><textarea name="text" id="action-text" aria-label="What your character does next" placeholder="${name} …" maxlength="1000" required>${esc(actionDraft)}</textarea>${askProblem?'<p class="notice" role="alert">'+esc(askProblem)+'</p>':''}<button class="btn" ${asking?'disabled':''}>${asking?'Thinking…':'Go'}</button><small class="muted">To speak, tap the microphone on your keyboard. A quick question is free.</small></form>
 ${moveLog(myMoves(p.chat||[]))}</section>
 <section class="card stack learn"><div class="row"><div><strong>${ic('up')}Learn while idle</strong><small>${p.learning?(p.busy?'Paused while '+name+' is busy. '+esc(p.learning)+' picks up again after.':name+' is learning '+esc(p.learning)+' whenever there is no job on.'):'Pick one talent. '+name+' slowly gets better at it between jobs.'}</small></div>${opt('learning',[['','Off'],...Object.keys(p.character.capabilities).map(t=>[t,t+' · '+fmt(p.character.capabilities[t])])],p.learning||'')}</div></section>
 ${state.hints?'':'<section class="card row stuck"><small>'+(stuckOpen?'Ideas are showing.':'No list to tap. Say what '+name+' does, in your own words.')+'</small>'+button(stuckOpen?'Hide ideas':'I’m stuck','stuck','ghost small')+'</section>'}<section class="card stack${p.busy?' dim':''}" ${state.hints||stuckOpen?'':'hidden'}>${sec('flag','Ideas for '+name)}<small>Best fit for ${name} first. A low chance means someone else at the table is the better pick.${p.busy?' Ready when '+name+' is free.':''}</small><div class="moves">${p.moves.map(idea).join('')}</div>${button('Refresh ideas','ideas','ghost')}
 <small>Talents and traits grow through use, and fade when a whole game goes by without them.</small>${state.ai?'':'<small>The AI is off right now, so name a way out, a local or a trait.</small>'}</section>${pendingModal()}</div>`;
}
function actions(){
 if(v3()&&!storming())return liveActions();
 if(v3()&&storming())return '<div class="stack"><section class="card stack"><h2>The storm is here</h2><p>Nothing more can be built. Talk it through, pick a way out on the World tab, then lock it in.</p>'+(me().plan&&!me().seats?.some(x=>x.route===me().plan)?button(me().pushing?'Step back off':'Push aboard without a place','push','ghost')+'<small>'+(me().pushing?'You are pushing aboard. The way out is being held until you step off.':'This never gets you on. Whoever runs the way out holds it until you are off, so it leaves one short. A threat to bargain with, and it costs you their trust.')+'</small>':'')+'</section>'+justNow()+'</div>';
 const p=me(),used=usedPoints(),total=v3()?p.energy:p.ap+used,out=v3()?false:v2()?p.ap<Math.min(...p.moves.map(m=>m.cost||1),18):!p.ap;
 const row=a=>'<div class="move">'+tile(doName(a))+'<div><p>'+esc(a.text)+'</p><div class="chips">'+reads(a)+(a.spend?chip('−'+a.spend+' Coin','','coin'):'')+(a.resourceUse?chip('−'+fmt(a.resourceUse.quantity)+' '+a.resourceUse.resource,'',GOODS[a.resourceUse.resource]||'box'):'')+'</div>'+(a.ruling?.means||a.idea?'<small>If it works: '+esc(a.ruling?.means||a.idea.about)+'</small>':'')+'</div>'+cost(a.ap)+'<button type="button" class="undo" data-act="cancel" data-id="'+esc(a.id)+'" aria-label="Take this back">'+ic('cross')+'</button></div>';
 return html`<div class="stack"><section class="card stack">${sec('bolt',v3()?'Your energy':'Your round','<strong>'+p.ap+' of '+total+(v3()?'':' energy left')+'</strong>')}<div class="big-dots">${dots(p.ap,total)}</div>${v3()?'<small>Refills with time. One thing at a time.</small>':p.actions.length?p.actions.map(row).join(''):'<p class="muted">Nothing yet. Pick a move or say your own.</p>'}${out?'<p class="notice good">'+(v2()?'Not enough energy for another move. Tap Ready.':'All points spent. Tap Ready.')+'</p>':''}</section>
 ${v3()?busyCard():''}${v3()&&p.busy?'<section class="card stack dim">'+sec('flag','Next, when '+esc(p.character.name)+' is free')+'<div class="moves">'+p.moves.map(m=>'<div class="quick">'+tile(doName(m))+'<div><strong>'+esc(m.label||m.text)+'</strong>'+reads(m)+'</div>'+cost(m.cost||1)+'</div>').join('')+'</div><small>Or say anything you like, once this is done.</small></section>':''}${out||v3()&&p.busy?(v3()?justNow():''):html`<section class="card stack">${sec('bulb',v3()?'What do you do?':'Your own idea')}${v3()?'<small>Say anything your character could really do, in your own words. The game sets the cost and the odds, and you see both before you commit. The quick moves below are only suggestions.</small>':''}<form id="action" class="stack"><textarea name="text" id="action-text" aria-label="What do you do?" placeholder="Anything realistic. Build a raft from the barn timber. Ask the pilot what would change her mind." maxlength="1000" required>${esc(actionDraft)}</textarea>${askProblem?'<p class="notice" role="alert">'+esc(askProblem)+'</p>':''}<div class="grid duo">${button(ic('mic')+'Talk','speakact','ghost')}<button class="btn" ${asking?'disabled':''}>${asking?'Working it out…':'Add it'}</button></div></form><div class="sizes"><span>Small ${cost(p.unit||1)}</span><span>Big ${cost(2*(p.unit||1))}</span><span>Huge ${cost(3*(p.unit||1))}</span></div>${v2()?'<small>About that much. You see the exact cost before it is added. Talking and deals with other players are free.</small>':''}${state.ai?'':'<small>The AI is off right now, so name a way out or a trait.</small>'}</section>
 <section class="card stack">${sec('flag','Quick moves for '+esc(p.character.name))}<div class="moves">${p.moves.map(m=>'<button type="button" class="quick" data-act="suggest" data-text="'+esc(m.text)+'">'+tile(doName(m))+'<div><strong>'+esc(m.label||m.text)+'</strong>'+reads(m)+'</div>'+cost(m.cost||1)+'</button>').join('')}</div></section>${v3()?justNow():''}`}${pendingModal()}</div>`;
}
// Where a score came from, line by line: the goals reached, getting out, trust, and the bonus for work that got people out.
function scoreWhy(x){const h=x.how;if(!h)return '';
 const got=h.goals.filter(g=>g.done),missed=h.goals.filter(g=>!g.done),sum=got.reduce((n,g)=>n+g.points,0)+h.out+h.trust;
 const row=(t,n,cls='')=>'<div class="row why'+cls+'"><span>'+t+'</span><strong>'+(n>0?'+':'')+n+'</strong></div>';
 return '<details class="why-box"><summary>How '+esc(x.profile)+' scored '+fmt(x.score)+'</summary>'+got.map(g=>row(esc(g.label),g.points)).join('')+(h.out?row('Got out',h.out):'')+(h.trust?row(h.trust>0?'Trusted by the others':'Let the others down',h.trust):'')
  +(h.helping?'<div class="row why"><span>Work that got people out</span><strong>×'+(1+h.helping/100).toFixed(2)+'</strong></div>':'')
  +(h.help?row('Helpful to the table'+(h.help.by==='ai'?'':' · by the record'),h.help.points)+(h.help.why?'<small>'+esc(h.help.why)+'</small>':''):'')
  +'<div class="row why total"><span>'+(h.helping?sum+' × '+(1+h.helping/100).toFixed(2)+(h.help?.points?' + '+h.help.points:''):'Total')+'</span><strong>'+fmt(x.score)+'</strong></div>'
  +(missed.length?'<small>Not reached: '+missed.map(g=>esc(g.label)+' ('+g.points+')').join(' · ')+'</small>':'')
  +'<small>XP: 5 for playing, plus your score. You always keep your score. '+h.xp.safe+' of '+h.xp.of+' got out, which adds '+Math.max(0,h.xp.kept-100)+'% for everyone. More people out means more XP for all.</small></details>';
}
// What the island's own people did, and who never got asked.
function localsCard(){const l=state.locals;if(!l?.length)return '';
 const line=x=>{const bits=[];if(x.wonOverBy.length)bits.push('Came round to '+x.wonOverBy.map(esc).join(', '));const g=Object.entries(x.gave).map(([k,v])=>v+' '+k);if(g.length)bits.push('Gave '+g.join(', '));if(x.tradedWith.length)bits.push('Made a deal with '+x.tradedWith.map(esc).join(', '));if(x.turnedDownCoin.length)bits.push('Would not take Coin from '+x.turnedDownCoin.map(esc).join(', '));if(x.tookCoin)bits.push('Took '+x.tookCoin+' Coin');
  return '<div class="line stack"><div class="row"><div class="person-line">'+localFace(x)+'<strong>'+(x.name?esc(x.name)+' <small>· '+esc(x.who)+'</small>':esc(x.who))+'</strong></div>'+pill(x.approached?'Involved':'Never met',x.approached?'good':'')+'</div><small>'+(bits.join(' · ')||'Wanted: '+esc(x.cares)+'. Nobody went to them.')+'</small></div>'};
 return '<section class="card stack"><h2>The island\'s own people</h2>'+l.map(line).join('')+'</section>';
}
// One person's part in the story, the same for everyone to read.
function deeds(x){const d=x.did;if(!d)return '';
 const work=Object.entries(d.work||{}).sort((a,b)=>b[1]-a[1]).map(([n,g])=>esc(n)+' +'+g),bits=[
  work.length?'Work: '+work.join(', '):'No work on a way out',
  d.tried?d.worked+' of '+d.tried+' actions worked':'',d.practiced?'Practiced '+d.practiced+(d.practiced===1?' time':' times'):'',
  d.opened?.length?'Opened the '+d.opened.map(esc).join(', '):'',d.deals?d.deals+(d.deals===1?' deal':' deals'):'',
  d.kept||d.broke?'Promises: '+d.kept+' kept'+(d.broke?', '+d.broke+' broken':''):'',d.told?'Told the table '+d.told+(d.told===1?' thing':' things'):'',d.shared?'Passed on what they knew '+d.shared+(d.shared===1?' time':' times'):'',
  d.goals+' of '+d.goalsOf+' personal goals',d.grew?'Grew most in '+esc(d.grew):''].filter(Boolean);
 return '<div class="line stack"><div class="row"><strong>'+esc(x.profile)+' <small>'+esc(x.name)+'</small></strong>'+pill(x.escaped?'Got out'+(d.way?' by the '+esc(d.way):''):d.way?'Waited for the '+esc(d.way):'Chose no way out',x.escaped?'good':'')+'</div><small>'+bits.join(' · ')+'</small></div>';
}
// Your character as it is now, the same card you saw before the game, with every change from this game marked.
function endCard(){const p=me(),c=p.character,up=t=>(p.grew||[]).find(g=>g.trait===t),mark=t=>up(t)?'<span class="up">'+ic('up')+'+'+fmt(up(t).to-up(t).from)+'</span> ':'';
 return '<section class="card stack"><div class="character-hero">'+portrait(c.portrait,c.name,'hero-portrait')+'<div class="title-group"><small>Your character now</small><h1>'+esc(c.name)+'</h1><small>Level '+p.level+'</small>'+skillLine(c.skill)+(p.summary?summaryButton(c.name,p.summary,'As this one is now'):'')+'</div></div>'
  +'<div class="chart-tabs">'+['capabilities','personality','motivations'].map(k=>button(TALENT[k]??k[0].toUpperCase()+k.slice(1),'chart',k===chart?'':'ghost','data-id="'+k+'"')).join('')+'</div>'+radar(c[chart])
  +Object.entries(c[chart]).sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<div class="trait"><div class="row"><strong>'+esc(k)+'</strong><strong>'+mark(k)+v+'</strong></div></div>').join('')
  +(p.workStyles?.length?'<details class="fold ws-fold"><summary><strong>'+ic('bolt')+'Work styles</strong><small>'+((p.grew||[]).some(g=>/ work$/.test(g.trait))?'changed this game':'no change this game')+'</small></summary><div class="workstyles stack">'+p.workStyles.map(w=>'<div class="ws"><div class="row"><strong>'+esc(w.style)+'</strong><small>'+mark(w.style+' work')+esc(w.band)+'</small></div><div class="ws-bar"><i style="width:'+w.rating+'%;background:hsl('+Math.round(w.rating*1.2)+' 70% 48%)"></i></div></div>').join('')+'</div></details>':'')+'</section>';
}
function results(){
 const r=state.results;return html`<div class="stack"><section class="hero"><div class="eyebrow">Experience complete</div><h1>${noSeats()?'Delivery: '+Math.round((state.score?.rate??0)*100)+'%. '+(state.score?.won?'It went out.':'The night was lost.'):r.filter(x=>x.escaped).length+' of '+r.length+' safe.'}</h1>${noSeats()?scoreCard(true):''}${state.bank&&state.bank.banked!=null?'<p class="bankline"><strong>'+(state.bank.banked?'+'+fmt(state.bank.banked)+' Coin banked.':'Nothing banked this time.')+'</strong> Your bank: '+fmt(state.bank.coin)+' Coin.</p>':''}${String(state.story||'').split(/\n+/).map(t=>'<p>'+esc(t)+'</p>').join('')}<div class="row">${pill(v3()?(r[0].teamMultiplier>1?'Team bonus: +'+Math.round((r[0].teamMultiplier-1)*100)+'% XP for everyone':'No team bonus: nobody got out'):'Everyone keeps '+Math.round(r[0].teamMultiplier*100)+'% of their XP','good')}${v3()?button('Watch the ending','endplay','ghost'):''}${button(voiceLabel(),'narrate','ghost')}</div></section>${reports()}${recordCard()}${me()&&state.last&&!v3()?'<section class="card stack"><h2>The last round</h2>'+whatHappened()+'</section>':''}${r.some(x=>x.did)?'<section class="card stack"><h2>What everyone did</h2><small>Out in the open now that it is over.</small>'+r.map(x=>deeds(x)).join('')+'</section>':''}<section class="card"><h2>Individual results</h2>${r.map((x,i)=>'<div class="line row"><div><small>#'+(i+1)+' · '+esc(x.profile)+'</small><br><strong>'+esc(x.name)+'</strong><br><small>'+(x.escaped?'Reached safety':'Did not reach safety')+(x.impact>1?' · +'+Math.round((x.impact-1)*100)+'% for helping':'')+(x.partners?.length?' · trusted by '+x.partners.map(esc).join(', '):'')+'</small></div><div style="text-align:right"><div class="stat">'+fmt(x.score)+'</div><small>+'+fmt(x.xp)+' XP</small></div></div>'+scoreWhy(x)).join('')}</section>${localsCard()}${me()?html`${endCard()}<section class="card stack"><h2>How ${esc(me().character.name)} changed</h2><div class="row"><div><small>Level</small><div class="stat">${me().level}</div></div><div><small>XP earned</small><div class="stat">+${fmt(r.find(x=>x.playerId===me().id)?.xp||0)}</div></div><div><small>${me().wealth<0?'Coin lost':'Coin saved'}</small><div class="stat">${fmt(Math.abs(me().wealth))}</div></div></div>${grewList(me().grew)}<p class="muted">Find your characters on the first screen, and pick one again in your next game.</p></section>${button('Return to lobby screen','leave','secondary')}`:''}</div>`;
}
function standingPanel(p){
 const s=p.standing;if(!s)return '';
 return '<p class="muted">Keep a promise and working together gets easier. Break one and it stops, until you make good with that person.</p>'+(s.partners.length?'<div class="row wrap"><small>Trust you</small>'+s.partners.map(n=>pill(esc(n),'good')).join('')+'</div>':'')+(s.owed.length?'<div class="row wrap"><small>You let down</small>'+s.owed.map(n=>pill(esc(n),'gold')).join('')+'</div>':'')+(!s.partners.length&&!s.owed.length?'<small>Nobody has a reason to trust or doubt you yet.</small>':'');
}
// Tap anything in the top bar to see what it is, what it is good for right now, and where more comes from.
let qrOpen=false,aboutOpen=null,howOpen=false,hidden={};try{hidden=JSON.parse(sessionStorage.getItem('world-hidden')||'{}')}catch{}
// A card you can fold away to clear the screen, and bring back with one tap.
const tuck=(id,label)=>'<button type="button" class="link tuck" data-act="hide" data-id="'+id+'">'+(hidden[id]?'Show '+label:'Hide')+'</button>';
// The latest thing the island heard, always on top. The full list is under Island News.
const newsLine=()=>{const b=(state.broadcasts||[]).at(-1);return v3()&&b?'<button type="button" class="newsline" data-act="news"><small>Island News · '+ago(b.at)+' · tap for all</small>'+newsArt(b.text)+'<p>'+esc(sentences(b.text)[0]||b.text)+'</p></button>':''};
// The six kinds of work, as the manual shows them. Kept in step with src/stages.mjs by a test.
const KINDS=[['Investigate','find out what is wrong','Discernment','Patience','Analyzing','Nothing you carry helps'],['Persuade','get the people in charge to agree','Communication','Confidence','Promoting','Supplies or equipment: better chance'],['Gather','find and bring the materials','Resourcefulness','Assertiveness','Delivering','Supplies: goes further. Equipment: better chance'],['Design','figure out how to fix it','Creativity','Adaptability','Altering','Equipment: goes further. Supplies: better chance'],['Build','do the hands-on work','Execution','Composure','Constructing','Equipment: goes further. Supplies: better chance'],['Organize','plan who leaves, when and how','Reasoning','Trust','Coordinating','Supplies: goes further. Equipment: better chance']];
const secsOf=n=>n>=90?Math.round(n/60)+' min':n+'s';
const KIND_DOES=Object.fromEntries(KINDS.map(k=>[k[0],k[1]]));
const fitWord=c=>c>=75?['Strong','good']:c>=50?['OK','']:['Weak','bad'];
const fitTable=p=>p?.fits?.length?'<div class="fits"><div class="fit head"><small>Kind of work</small><small>Chance it works</small><small>Time</small></div>'+p.fits.slice().sort((a,b)=>b.chance-a.chance).map(f=>'<div class="fit"><div><strong>'+esc(f.name)+'</strong><small>'+esc(KIND_DOES[f.name]||'')+'</small></div><div class="fit-c"><b>'+f.chance+'%</b><span class="tag '+fitWord(f.chance)[1]+'">'+fitWord(f.chance)[0]+'</span></div><small>'+secsOf(f.seconds)+'</small></div>').join('')+'</div>':'';
const manual=()=>{const p=state?.me,part=(t,body)=>'<details class="fold man"'+(t==='The point'?' open':'')+'><summary><strong>'+t+'</strong></summary><div class="stack">'+body+'</div></details>',li=a=>'<ul class="plain">'+a.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
 return part('The point','<p>A storm is coming. Get your character onto a way out that is <strong>finished</strong> and has <strong>room</strong> for them before it hits.</p><p>You decide what to do. Your character decides how well it goes.</p>')
 +part('What you can do',li(['<strong>Talk</strong> out loud at the table. Free.','<strong>Ask</strong> anything on the Act tab: what you know, what someone wants, whether an idea could work. Free.','<strong>Act</strong>: one thing at a time, and it takes time. You see the chance and the time before you start. Pick an idea or say your own.','<strong>Deal</strong> with another player on the Deals tab: Coin, supplies, equipment, a seat, or a promise. Free.']))
 +part('The six kinds of work','<p>Every way out goes through these, in order. Its row always says which one it needs now.</p>'+KINDS.map(([n,d,a,b,st,g],i)=>'<div class="kind"><strong>'+(i+1)+'. '+n+'</strong><small>'+d[0].toUpperCase()+d.slice(1)+'.</small><small>More likely to work with high <b>'+a+'</b> and <b>'+b+'</b>. Faster with a high <b>'+st+'</b> work style.</small><small>'+g+'.</small></div>').join(''))
 +part('Your chance','<p>Each kind of work uses two of your character\'s numbers. Take their average: about <b>45</b> works 1 time in 7, about <b>62</b> works half the time, about <b>80</b> works 85% of the time.</p><p>Small things move it: knowing the people there, what you have learned about that way out, bad weather, and others working on the same way out.</p>'+(p?.fits?'<p><strong>'+esc(p.character.name)+' right now:</strong></p>'+fitTable(p)+'<small>A low number means it suits someone else better. Talk about who does what.</small>':'<small>In a game, this shows your own character at each kind of work.</small>'))
 +part('Your time','<p>Time is the only cost. Each character has eight work styles. A fuller bar means that kind of work goes faster, up to about a third.</p><p>Your character is busy until the job is done. That is the time to talk.</p>')
 +part('What you carry',li(['<strong>Coin</strong>: pay a player in a deal, or offer it to a local ("and pay 30 Coin"). You only pay if it works.','<strong>Supplies</strong>: whatever gets used up. Food, fuel, rope, timber.','<strong>Equipment</strong>: whatever you work with. Tools, parts, a radio.','Say how you use them: "use equipment on the ferry", "offer the captain my supplies". Where the work needs it, the job goes a step further. Elsewhere it gives a better chance.']))
 +part('Seats',li(['A finished way out has a set number of seats.','A seat is promised to you only if a local agreed to it or another player gave you theirs. Working on a way out does not earn one.','Promised seats board first. After that, the people who run a way out take whoever they know and trust: work on their way out, having met them and keeping your word all count, and a broken promise counts against you.','Locals are leaving too, and they work on a way out once someone has persuaded them.','Everyone can see how many seats are spoken for, not whose.']))
 +part('When the storm hits',li(['The work stops. Everyone locks in one way out.','Then you see who made it and how everyone did.','What your character gained or lost stays with them for next time.','A game can be paused, never restarted.']))
 +part('Fair play','<p>Bluffing, holding back, saying no and breaking a deal are all allowed. Violence, threats and stealing are not.</p>')};
let newsOpen=false;
const sentences=t=>String(t||'').match(/[^.!?]+[.!?]+/g)?.map(x=>x.trim())||[String(t||'')];
// Island News as a timeline: newest first, one headline per report, the rest in smaller type.
// On a phone the news is one quiet line under the tabs, on every tab: the latest thing that happened. Tap it for all of it.
const ticker=()=>{const b=(state.broadcasts||[]).at(-1);return v3()&&b?'<button type="button" class="ticker" data-act="news" aria-label="Latest news. Tap for all of it.">'+ic('storm')+'<p>'+esc(sentences(b.text)[0]||b.text)+'</p><small>'+ago(b.at)+'</small></button>':''};
// Big news is announced on the phone too: a card drops in from the top, stays a few seconds and goes. Nothing stops and nobody has to answer it.
let annRoom='',annSeen=new Set(),annTimer=0;
function paintAnnounce(){
 if(!document.body)return;const off=()=>{clearTimeout(annTimer);document.querySelector('#announce')?.remove()};
 if(boardCode||!state||!v3()||!inPlay()||!me()){off();return}
 const all=state.broadcasts||[];if(annRoom!==state.code){annRoom=state.code;annSeen=new Set(all.map(b=>b.id));off();return}
 const fresh=all.filter(b=>!annSeen.has(b.id));fresh.forEach(b=>annSeen.add(b.id));const b=fresh.filter(b=>b.level!=='written').at(-1);if(!b)return;
 off();const n=document.createElement('button');n.type='button';n.id='announce';n.setAttribute('aria-live','polite');n.addEventListener('click',off);
 n.innerHTML='<small>Island News</small>'+newsArt(b.text)+'<h2>'+esc(sentences(b.text)[0]||b.text)+'</h2>';document.body.append(n);annTimer=setTimeout(off,9000);
}
const newsModal=()=>newsOpen&&state?.broadcasts?.length?'<div class="modal-shade" data-act="closenews"></div><div class="modal stack preview news-pop" role="dialog" aria-modal="true" aria-label="Island News"><div class="row"><h2>'+ic('storm')+'Island News</h2>'+button('Close','closenews','ghost small')+'</div>'+pager('news',state.broadcasts.map(b=>{const [head,...rest]=sentences(b.text);return '<article class="report"><small>'+ago(b.at)+(b.level==='broadcast'?' · round-up':'')+'</small>'+newsArt(b.text)+'<strong>'+esc(head)+'</strong>'+(rest.length?'<p>'+esc(rest.join(' '))+'</p>':'')+'</article>'}))+'</div>':'';
const howModal=()=>howOpen?'<div class="modal-shade" data-act="closehow"></div><div class="modal stack preview manual" role="dialog" aria-modal="true" aria-label="How to play"><h2>How to play</h2>'+manual()+'<div class="preview-actions">'+button('Got it','closehow','')+'</div></div>':'';
function aboutModal(){
 if(!aboutOpen||!me())return '';const p=me(),k=aboutOpen,goods=k==='supplies'||k==='equipment';
 const helps=goods?state.routes.filter(r=>r.resourceAssist===k&&r.progress<r.required):[],sellers=goods?state.npcs.filter(n=>(n.stock?.[k]||0)>0):[],left=state.island?.[k]||0,have=goods?(p.inventory[k]||0):0;
 const line=(t,d)=>'<div class="line"><small>'+t+'</small><br>'+d+'</div>';
 const body={energy:line('What it is','What your character has to spend. Everything your character does costs some.')+line('How it works',v3()?'It comes back with time, up to 100. Your character does one thing at a time. Talking and deals between players are free.':'You get it back each round. Talking and deals between players are free.')+line('Cheaper for you',esc(p.styleSummary||'See Work styles on your Character tab.')),
  coin:line('What it is','Money. You have '+fmt(p.coin)+'.')+line('What it is for','Pay another player in a deal. Or offer it to a local with a job: add "and pay 30 Coin". Some locals do not take Coin, and you only pay if the job works.')+line('Good to know','What you gain or lose here stays with your character after the game.'),
  supplies:line('What it is','Whatever gets used up: food, fuel, rope, timber, blankets. You have '+have+'.'),equipment:line('What it is','Whatever you work with: tools, spare parts, a radio, a pump. You have '+have+'.')}[k]
  +(goods?line('What it is for',v3()?(k==='supplies'?'On Gather or Organize work, each one you use moves the job a step further. On Persuade, Design or Build work, each one gives you a better chance.':'On Design or Build work, each one you use moves the job a step further. On Persuade, Gather or Organize work, each one gives you a better chance.')+' Say how you use it, like "offer the captain my supplies". Or trade it.':helps.length?'It helps the '+helps.map(r=>esc(r.name)).join(' and the ')+'. Use 1 on a job there and, if the job works, it goes one step further.':'Nothing unfinished needs it right now. You can still trade it.')
   +line('Where to get more',[left?'Search the island ('+left+' left to find).':'The island has been picked clean.',sellers.length?'Ask the '+sellers.map(n=>esc(n.role.toLowerCase())+' ('+n.stock[k]+')').join(' or the ')+'.':'',' Or trade for it with another player.'].filter(Boolean).join(' ')):'');
 const quick=goods&&inPlay()&&!storming()&&!p.busy?(have&&helps[0]?button('Use 1 on the '+esc(helps[0].name),'suggestgo','','data-text="'+esc('Help advance the '+helps[0].name+'; use 1 '+k)+'"'):left?button('Search the island for '+k,'suggestgo','','data-text="Search the island for '+k+'"'):''):'';
 return '<div class="modal-shade" data-act="closeabout"></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="About '+k+'"><h2>'+k[0].toUpperCase()+k.slice(1)+'</h2>'+body+'<div class="preview-actions">'+quick+button('Got it','closeabout','ghost')+'</div></div>';
}
function publicModal(){
 const p=state.players.find(x=>x.id===selectedPublic);if(!p)return '';return html`<div class="modal stack" role="dialog" aria-modal="true"><div class="row"><h2>${esc(p.name)}</h2>${button('Close','closepublic','ghost')}</div><div class="public-hero">${portrait(p.portrait,p.profile,'public-portrait')}<div><h2>${esc(p.profile)}</h2><small>Level ${p.level}</small>${skillLine(p.skill)}</div></div><p>${esc(p.publicHistory)}</p>${reputationPanel(p.reputation)}</div>`;
}
// Anyone at the table, one tap away: in the lobby, during the game and on the shared screen. It shows the character's starting sheet,
// which the lobby shows everyone, and their public standing. What this life has learned since, its Coin, goals and secrets stay its own.
let whoOpen=null,whoChart='capabilities',whoDrawn='';
const whoFace=(p,cls='avatar')=>portrait(p.portrait,p.profile||p.name,cls);
const whoRow=(p,small)=>p.profile?'<button type="button" class="person-line whos-tap" data-act="who" data-id="player:'+esc(p.id)+'" aria-label="See '+esc(p.profile)+'">'+whoFace(p)+'<span><strong>'+esc(p.name)+'</strong><br><small>'+small+'</small></span></button>':'<div class="person-line"><strong>'+esc(p.name)+'</strong></div>';
const localRow=(n,inner)=>'<button type="button" class="person-line whos-tap" data-act="who" data-id="local:'+esc(n.id)+'" aria-label="See '+esc(n.name||n.role)+'">'+inner+'</button>';
const castOne=(id,face,name,small)=>'<button type="button" class="whos-tap whos-one" data-act="who" data-id="'+esc(id)+'" aria-label="See '+esc(name)+'">'+face+'<strong>'+esc(name)+'</strong><small>'+esc(small)+'</small></button>';
const cast=()=>'<section class="card stack whos"><h2>'+ic('people')+'Who is playing</h2>'+(state.players.some(p=>p.profile)?'<div class="row wrap whos-do">'+(boardCode?button('Show each character','who','ghost small','data-id="player:'+esc(state.players.find(p=>p.profile).id)+'"'):'')+button('Compare a trait','rank','ghost small')+'</div>':'')+'<div class="whos-row">'+state.players.map(p=>castOne('player:'+p.id,whoFace(p,'whos-face'),p.profile||p.name,p.name+(boardCode&&p.ready?' · Ready':''))).join('')+'</div>'+(state.npcs?.length?'<div class="row"><h3>'+(boardCode?'People everyone knows':'Locals')+'</h3>'+(state.met?'<small>'+state.met.known+' of '+state.met.total+'</small>':'')+'</div><div class="whos-row">'+state.npcs.map(n=>castOne('local:'+n.id,localFace(n,'whos-face')||portrait('',n.role,'whos-face'),n.name||n.role,n.done?'Made a deal':n.wants?'Has a deal':boardCode||!n.you?(n.name?n.role:''):n.you.cameRound?'Knows you':n.you.met?'Met':'You haven’t met')).join('')+'</div>':'')+'</section>';
const whoList=()=>[...state.players.filter(p=>p.profile).map(p=>'player:'+p.id),...(state.phase==='connect'?state.npcs||[]:[]).map(n=>'local:'+n.id)];
async function openWho(id){whoOpen=id;whoDrawn='';paintWho();if(!Object.keys(details).length)try{details=await request('/api/characters');paintWho()}catch{}}
// The highest number on each of the three webs, and whether anyone else playing starts higher.
const TOPS=[['capabilities','Highest capability'],['personality','Highest personality trait'],['motivations','Highest motivation']];
function topsOf(p){
 return TOPS.map(([k,t])=>{const c=details[p.fixtureId]?.charts?.[k];if(!c)return '';const [name,n]=Object.entries(c).sort((a,b)=>b[1]-a[1])[0],best=state.players.length>1&&state.players.every(q=>q.id===p.id||(details[q.fixtureId]?.charts?.[k]?.[name]??0)<n);
  return '<div><small>'+t+'</small><strong>'+esc(name)+'</strong><b>'+fmt(n)+'</b>'+(best?'<small class="most">Highest in this game</small>':'')+'</div>'}).join('');
}
function whoPlayer(p){
 const d=details[p.fixtureId];
 // The web takes its color from the chart it shows, so the phone's own chart is put back right after.
 let web='';if(d?.charts){const own=chart;chart=whoChart;web=radar(d.charts[whoChart]);chart=own}
 const list=(t,l)=>l?.length?'<div class="line"><small>'+t+'</small><br><strong>'+esc(l.join(', '))+'</strong></div>':'';
 return '<div class="public-hero">'+whoFace(p,'public-portrait')+'<div><h2>'+esc(p.profile)+'</h2><small>'+esc(p.name)+(p.id===me()?.id?' (you)':'')+' · Level '+p.level+'</small>'+skillLine(p.skill)+'</div></div>'
  +(d?.charts?'<div class="tops">'+topsOf(p)+'</div>':'')
  +(d?(d.summary?'<p>'+esc(d.summary)+'</p>':'')+(web?'<div class="chart-tabs">'+['capabilities','personality','motivations'].map(k=>button(TALENT[k]??k[0].toUpperCase()+k.slice(1),'whochart',k===whoChart?'':'ghost','data-id="'+k+'"')).join('')+'</div>'+web+'<small class="center">How '+esc(p.profile)+' starts at level 1.'+(p.level>1?' What '+esc(p.name)+' has learned since is theirs to tell.':'')+'</small>':'')+list('Best at',d.strengths)+list('By nature',d.nature)+list('Cares most about',d.cares)+'<p class="muted">'+esc(d.background)+'</p>':'')
  +(p.id===me()?.id&&state.phase!=='ended'?button('Change your name','rename','ghost'):'')+(state.phase==='lobby'?'':reputationPanel(p.reputation));
}
// A local as they are right now: it is drawn again every time the game moves, so stock, deals and what passed between you stay current.
function whoLocal(n){
 const y=n.you||{},gave=Object.entries(y.gave||{}).map(([k,v])=>v+' '+k),you=[y.cameRound?'Met, and came round to you':y.met?'Met, but has not come round to you yet':'',gave.length?'Gave you '+gave.join(', '):'',y.deals?'Made '+(y.deals===1?'a deal':y.deals+' deals')+' with you':'',y.refusedCoin?'Would not take your Coin':''].filter(Boolean);
 const line=(t,v)=>v?'<div class="line"><small>'+t+'</small><br><strong>'+v+'</strong></div>':'';
 return '<div class="public-hero">'+(localFace(n,'public-portrait')||portrait('',n.role,'public-portrait'))+'<div><h2>'+esc(n.name||n.role)+'</h2><small>'+esc([n.kind?n.kind[0].toUpperCase()+n.kind.slice(1):'',n.name?n.role:''].filter(Boolean).join(' · '))+'</small></div></div>'+(n.manner?'<p>'+esc(n.manner[0].toUpperCase()+n.manner.slice(1))+'.</p>':'')
  +line('Cares about',esc(n.interest))+line('Deal right now',n.done?'Already made a deal':n.wants?'Wants '+esc(n.wants)+'. Offers '+esc(n.gives)+'.':'')+line('Has left',n.stock?fmt(n.stock.equipment)+' equipment, '+fmt(n.stock.supplies)+' supplies':'')
  +(boardCode?'':line('With you so far',you.length?esc(you.join('. '))+'.':'You have not met them yet'))+(boardCode?'':'<small>'+(n.knownBy<=1?'Only you know them so far.':n.knownBy>=state.players.length?'Everyone at the table knows them.':n.knownBy+' of '+state.players.length+' players know them.')+'</small>');
}
function stepWho(by){const l=whoList(),i=l.indexOf(whoOpen);whoOpen=l[(i+by+l.length)%l.length];paintWho();const m=document.querySelector('#who .modal');if(m)m.scrollTop=0}
function paintWho(){
 if(!document.body)return;let n=document.querySelector('#who');const [kind,id]=String(whoOpen||'').split(':'),x=!state||!whoOpen?null:(kind==='local'?state.npcs:state.players)?.find(q=>q.id===id);
 if(!x){whoOpen=null;whoDrawn='';n?.remove();return}
 if(!n){n=document.createElement('div');n.id='who';document.body.append(n);n.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;if(a==='whochart'){whoChart=b.dataset.id;paintWho()}else if(a==='whostep'){stepWho(Number(b.dataset.id))}else{whoOpen=null;paintWho();if(a==='rename')openName()}})}
 const many=whoList().length>1,body='<div class="modal-shade" data-act="closewho"></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="'+esc(x.profile||x.name||x.role)+'">'+(kind==='local'?whoLocal(x):whoPlayer(x))+'<div class="preview-actions">'+(many?button('Previous','whostep','ghost','data-id="-1"'):'')+button('Close','closewho','')+(many?button('Next','whostep','ghost','data-id="1"'):'')+'</div></div>';
 if(body===whoDrawn)return;whoDrawn=body;const top=n.querySelector('.modal')?.scrollTop||0,open=!!n.querySelector('details.reputation[open]');n.innerHTML=body;const m=n.querySelector('.modal');if(m)m.scrollTop=top;if(open)n.querySelector('details.reputation')?.setAttribute('open','');
}
document.addEventListener?.('keydown',e=>{if(!whoOpen)return;if(e.key==='Escape'){whoOpen=null;paintWho()}else if(e.key==='ArrowRight'||e.key==='ArrowLeft')stepWho(e.key==='ArrowRight'?1:-1)});
// Type a capability or a personality trait and see everyone playing in order. A kind of work finds the traits it uses.
// What a character cares about is not ranked. Like the character view, the numbers are how each one starts.
let rankFor='';
function ranked(typed){
 const q=typed.trim().toLowerCase(),in1=state.players.filter(p=>p.profile&&details[p.fixtureId]?.charts),charts=in1[0]&&details[in1[0].fixtureId].charts;
 if(!in1.length)return '<p class="muted">Nobody has picked a character yet.</p>';
 const all=['capabilities','personality'].flatMap(k=>Object.keys(charts[k]).map(t=>({k,t})));
 if(!q)return '<div class="row wrap rank-all">'+all.map(x=>'<button type="button" class="btn ghost small" data-trait="'+esc(x.t)+'">'+esc(x.t)+'</button>').join('')+'</div>';
 let hit=all.filter(x=>x.t.toLowerCase().startsWith(q));if(!hit.length)hit=all.filter(x=>x.t.toLowerCase().includes(q));
 if(!hit.length&&q.length>2)hit=all.filter(x=>String(GOOD_FOR[x.t]||'').toLowerCase().split(/[^a-z]+/).some(w=>w.length>3&&(w.startsWith(q)||q.startsWith(w))));
 if(!hit.length)return '<p class="muted">'+(Object.keys(charts.motivations||{}).some(t=>t.toLowerCase().startsWith(q))?'That is a motivation. Only talents and personality traits are ranked.':'No trait called that. Clear the box to see them all.')+'</p>';
 return hit.slice(0,3).map(({k,t})=>{const of=p=>details[p.fixtureId].charts[k][t]??0,list=in1.slice().sort((a,b)=>of(b)-of(a));
  return '<section class="rank"><h3>'+esc(t)+'</h3><ol>'+list.map(p=>'<li><span class="rank-n">'+(1+list.filter(o=>of(o)>of(p)).length)+'</span>'+whoFace(p)+'<div><strong>'+esc(p.profile)+'</strong><small>'+esc(p.name)+'</small></div><b>'+fmt(of(p))+'</b><i style="width:'+Math.min(100,of(p))+'%"></i></li>').join('')+'</ol></section>'}).join('');
}
function closeRank(){document.querySelector('#rank')?.remove()}
async function openRank(){
 closeRank();rankFor='';const n=document.createElement('div');n.id='rank';document.body.append(n);
 n.innerHTML='<div class="modal-shade" data-close></div><div class="modal stack preview" role="dialog" aria-modal="true" aria-label="Compare a trait"><div class="row"><h2>Compare a trait</h2><button type="button" class="btn ghost small" data-close>Close</button></div><input type="search" aria-label="Trait to look for" placeholder="Type a trait, like Patience" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="rank-out"></div></div>';
 const box=n.querySelector('input'),show=()=>{rankFor=box.value;n.querySelector('.rank-out').innerHTML=ranked(rankFor)};
 box.addEventListener('input',show);n.addEventListener('click',e=>{if(e.target.closest('[data-close]'))return closeRank();const t=e.target.closest('[data-trait]');if(t){box.value=t.dataset.trait;show()}});
 show();box.focus();if(!Object.keys(details).length)try{details=await request('/api/characters');show()}catch{notify('Could not load the characters. Try again.')}
}
document.addEventListener?.('keydown',e=>{if(e.key==='Escape')closeRank()});
// Fixing a typo in your own name. It lives outside the page, so the game moving on never wipes what is being typed.
const myName=()=>state?.players.find(p=>p.id===me()?.id)?.name||'';
function closeName(){document.querySelector('#rename')?.remove()}
function openName(){
 if(!me()||!document.body)return;closeName();const n=document.createElement('div');n.id='rename';document.body.append(n);
 n.innerHTML='<div class="modal-shade" data-close></div><form class="modal stack preview" role="dialog" aria-modal="true" aria-label="Change your name"><h2>Change your name</h2>'+label('Your name','<input name="name" required maxlength="30" autocomplete="given-name" value="'+esc(myName())+'">')+'<div class="preview-actions"><button class="btn">Save</button><button type="button" class="btn ghost" data-close>Cancel</button></div></form>';
 n.addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeName()});
 n.addEventListener('submit',async e=>{e.preventDefault();const name=e.target.elements.name.value.trim();if(!name)return notify('Type your name first.');if(name!==myName()){if(!await mutate('rename',{name}))return;if(last&&last.code===session?.code)saveSession(name)}closeName();notify('You are '+name+' now.')});
 const box=n.querySelector('input');box.focus();box.select();
}
document.addEventListener?.('keydown',e=>{if(e.key==='Escape')closeName()});
// Paused: one screen over everything, on every phone and the shared screen, until someone starts it again.
let ending=false;
function paintPause(){
 if(!document.body)return;let n=document.querySelector('#paused');const z=inPlay()&&state.paused;
 if(!z){n?.remove();ending=false;return}
 if(!n){n=document.createElement('div');n.id='paused';document.body.append(n);endMic(false);quiet();
  n.addEventListener('click',async e=>{const op=e.target.closest('[data-pause]')?.dataset.pause;if(!op||busy)return;
   if(op==='ask'||op==='back'){ending=op==='ask';return paintPause()}
   if(op==='leave'){if(await mutate('leave')){sessionStorage.removeItem('world-session');session=null;state=null;tab='board';render()}return}
   stashDeal();if(boardCode)await screenDo(op);else await mutate(op);paintPause()})}
 const runs=boardCode?!!screenKey:isHost(),may=!boardCode||!!screenKey,b=(op,t,main)=>'<button type="button" class="'+(main?'btn':'link')+'" data-pause="'+op+'">'+t+'</button>';
 const html='<div class="modal-shade"></div><div class="modal stack" role="dialog" aria-modal="true" aria-label="Paused">'+(ending
  ?'<h2>'+(runs?'End the game for everyone?':'Leave the game?')+'</h2><p class="muted">'+(runs?'No scores. Characters stay as they were before this game.':'The others play on. Your character stays in it and does nothing.')+'</p><div class="preview-actions">'+(runs?b('end','End the game',1):b('leave','Leave',1))+'<div class="row links">'+b('back','Go back')+'</div></div>'
  :'<h2>'+(z.why==='credits'?'Out of O credits':'Paused')+'</h2><p class="muted">'+(z.why==='credits'?'The game is paused. Whoever started it earns or buys more O credits, then anyone taps Keep playing. Nothing is lost. ':'')+(v3()?'':'Round '+state.round+' of '+state.rounds+', ')+clock()+(v3()?' until the storm.':' left.')+(z.by?' '+esc(z.by)+' paused it.':'')+'</p>'+(may?'<div class="preview-actions">'+b('resume','Keep playing',1)+'<div class="row links">'+b('ask',runs?'End the game':'Leave the game')+'</div></div>':'<p>Keep playing from any phone.</p>'))+'</div>';
 if(n.dataset.html!==html){n.dataset.html=html;n.innerHTML=html}
}
function paintTheme(){const t=state?.setting?.theme||(!state&&!boardCode&&(joinCode?invite:hostWorld)==='christmas'?'ice':'');if(document.body&&document.body.dataset.theme!==t)document.body.dataset.theme=t}
function paintWorld(){paintTheme();const n=document.querySelector('img.logo+small');const t=(state?.setting?.name??(document.body?.dataset.theme==='ice'?'Toys, Toys, Toys':'The Last Departure')).toUpperCase();if(n&&n.textContent!==t)n.textContent=t}
function render(){draw();paintIntro();paintEnding();paintDeal();paintPause();paintWorld();paintWho();paintAnnounce()}
function draw(){
 needsRender=false;
 const log=document.querySelector('.moves-log'),logAt=log&&{top:log.scrollTop,high:log.scrollHeight,first:log.firstElementChild?.dataset.fold};
 const modalAt=document.querySelector('.preview')?.scrollTop;if(modalAt)requestAnimationFrame(()=>{const m=document.querySelector('.preview');if(m)m.scrollTop=modalAt});
 const openReputation=!!document.querySelector('details.reputation[open]');
 const oldAction=document.querySelector('#action-text');if(oldAction&&tab==='actions')actionDraft=oldAction.value;
 document.querySelector('#top-status').textContent=state?state.code+' · '+(inPlay()?(v3()?(storming()?'The storm':'Before the storm'):'Round '+state.round):state.phase==='ended'?'Ended':state.phase):'';
 if(!state){el.innerHTML=boardCode?'<div class="card empty">Connecting to shared screen…</div>':landing();paintBlv();void drawGames();void drawCards();return;}
 myCards=null;
 if(!inPlay())endMic(false);
 if(state.phase==='finished'){el.innerHTML=results();return;}
 if(state.phase==='ended'){el.innerHTML='<section class="hero stack"><h1>Game ended.</h1><p>No scores. Every character is as it was before this game.</p><div class="row">'+button('New game','newgame','')+'</div></section>';return;}
 if(state.phase==='lobby'){el.innerHTML=boardCode?joinScreen():lobby();void drawQr();return;}
 if(boardCode){el.innerHTML=worldBoard()+newsModal()+(screenKey?'<div class="screen-bar"><strong>'+(v3()&&state.opening?'The clock has not started':v3()&&!storming()?'Storm in <span data-clock>'+clock()+'</span>':state.players.filter(p=>p.ready).length+' of '+state.players.length+(v3()?' have chosen':' ready'))+'</strong>'+(v3()&&state.opening?screenButton('Start the clock','begin','glow'):'')+button(ic('pause')+'Pause','pause','ghost')+(v3()?'':screenButton('End round','resolve',state.players.every(p=>p.ready)?'glow':'ghost',state.fast||state.players.every(p=>p.ready)?'':'disabled'))+'</div>':'');return;}
 const pending=me().proposals.filter(d=>(d.awaiting??d.to)===me().id&&d.status==='pending').length;
 const TN=state.setting?.tabs||{},tabs=[['board',TN.board||'World',state.setting?.theme==='ice'?'globe':'island'],['character',TN.character||'Character','person'],['agreements',(TN.agreements||'Deals')+(pending?' ('+pending+')':''),'swap'],['actions',(TN.actions||'Act')+(v3()&&tab!=='actions'&&unreadChat()?' ('+unreadChat()+')':''),'bolt']];
 if(v3()&&me()){const notes=(me().chat||[]).filter(m=>m.kind==='note').length;if(notes>toldNote){if(toldNote||notes)setTimeout(()=>notify('Something only you noticed. Open Act to read it.'),0);toldNote=notes}}
 tellRoom();
 el.innerHTML='<div class="stack page p-'+tab+'"><div class="gamebar"><nav class="tabbar">'+tabs.map(([k,t,icon])=>'<button class="t-'+k+(tab===k?' active':'')+'" data-act="tab" data-id="'+k+'">'+ic(icon)+t+'</button>').join('')+(inRoom?'<button class="t-talk" data-act="talk">'+ic('people')+'Talk'+(heardAll?'':'<b class="bang" aria-label="Not everyone hears you">!</b>')+'</button>':'')+'</nav><div class="status"><small>'+(v3()?(storming()?'Choose by':'Storm in'):'Round '+state.round+' of '+state.rounds)+'</small>'+button(ic('pause')+'Pause','pause','ghost small')+'<span class="clock" data-clock>'+clock()+'</span></div>'+purse()+'</div>'+ticker()+(tab==='board'?worldBoard():tab==='character'?character():tab==='agreements'?agreements():actions())+(v3()?liveBar():'<section class="ready-bar'+(tab==='agreements'&&dealForm?' away':'')+'">'+(noWayOut()?'<button type="button" class="link pick-way" data-act="pickway">'+ic('warn')+'Pick a way out</button>':'<small>'+state.players.filter(x=>x.ready).length+' of '+state.players.length+' ready</small>')+button(me().ready?'Not yet':'Ready','ready',me().ready?'ghost':me().ap?'':'glow')+(isHost()&&(state.fast||state.players.every(x=>x.ready))?button('End round','resolve','secondary'):'')+'</section>')+'</div>'+(recapModal()||npcModal()||dealCheck()||aboutModal()||howModal()||newsModal())+publicModal();
 if(openReputation)document.querySelector('details.reputation')?.setAttribute('open','');
 // The list of moves stays where the reader left it, even when a new one arrives above.
 const now=logAt?.top?document.querySelector('.moves-log'):null;if(now)now.scrollTop=logAt.top+(now.firstElementChild?.dataset.fold===logAt.first?0:Math.max(0,now.scrollHeight-logAt.high));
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
 micLayer('<div class="mic-dot still" aria-hidden="true">'+ic('mic')+'</div><h2>Talk instead of typing</h2><p>It listens only while this window is open, then turns off. We get the words, never the sound.</p><button type="button" class="btn" data-mic="yes">Accept</button><button type="button" class="link" data-mic="keyboard">Use my keyboard instead</button>').dataset.target=target;
}
function startMic(target){
 endMic(false);const r=new Listener(),m={r,target,text:''};mic=m;
 r.lang='en-US';r.interimResults=true;r.continuous=!/Android/.test(navigator.userAgent);
 micLayer('<div class="mic-dot" aria-hidden="true">'+ic('mic')+'</div><h2>Listening</h2><p class="heard" aria-live="polite">Hold the phone close and talk.</p><button type="button" class="btn" data-mic="done">Done</button><button type="button" class="link" data-mic="cancel">Cancel</button>').dataset.target=target;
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
 try{const {draft}=await request('/api/rooms/'+session.code+'/draft','POST',{text:dealForm.note,expectedRound:state?.round});dealForm={...dealForm,gAmt:'',aAmt:'',gUnit:'',aUnit:'',...draft,...(who=>({to:who[0]||'',tos:who}))([...new Set([...(dealForm.tos||[]),...namesIn(dealForm.note),draft.to||''].filter(Boolean))]),note:dealForm.note};render();if(!dealForm.to)notify('Who is it for? Tap at least one person.')}catch(e){notify(e.message)}finally{busy=false}
}
const namedIn=text=>{const hits=namesIn(text);return hits.length===1?hits[0]:''};
function namesIn(text){
 if(/\b(?:everyone|everybody|all of (?:you|them))\b/i.test(text))return state.players.filter(p=>p.id!==me().id).map(p=>p.id);
 const said=' '+text.toLowerCase().replace(/[^\p{L}\s]/gu,' ').replace(/\s+/g,' ')+' ',hits=state.players.filter(p=>p.id!==me().id&&[p.name,p.name.split(' ')[0],p.profile].some(n=>n&&n.length>1&&said.includes(' '+n.toLowerCase()+' ')));
 return hits.map(p=>p.id);
}
const firstShown=()=>{const x=document.querySelector('#deal [data-first]');if(x)x.hidden=document.querySelectorAll('#deal [name=tos]:checked').length<2};
function stashDeal(){const form=document.querySelector('#deal');if(!form)return;const f=Object.fromEntries(new FormData(form)),gU=f.gUnit??'coin',aU=f.aUnit??'coin',gA=gU?Math.max(0,Math.floor(+f.gAmt||0)):0,aA=aU?Math.max(0,Math.floor(+f.aAmt||0)):0,goods=u=>['supplies','equipment'].includes(u);
 // One thing each way: how much, and of what. The rows are turned into the terms the game checks.
 const tos=form.querySelector('[name=tos]')?new FormData(form).getAll('tos'):null;
 dealForm={...dealForm,to:tos?tos[0]||'':f.to,tos:tos??undefined,first:!!f.first,gAmt:gU?f.gAmt:'',gUnit:gU,aAmt:aU?f.aAmt:'',aUnit:aU,payOn:f.payOn,when:f.when||'',extra:f.extra||'',coin:gU==='coin'?gA:0,resource:goods(gU)&&gA?gU:'',quantity:goods(gU)?gA:0,information:gU.startsWith('info:')?gU.slice(5):'',seat:gU.startsWith('seat:')?gU.slice(5):'',requestCoin:aU==='coin'?aA:0,requestResource:goods(aU)&&aA?aU:'',requestQuantity:goods(aU)?aA:0,effort:aU.startsWith('work:')?Math.min(3,aA||1):0,undertaking:aU.startsWith('work:')?aU.slice(5):'',note:document.querySelector('#deal-text')?.value||''};}
el.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,body=Object.fromEntries(new FormData(f));
 if(f.id==='create'&&hostWhere==='screen')return startOnScreen({...body,world:hostWorld,duration:Number(body.duration),balanced:!!body.balanced,hints:!!body.hints,fast:!!body.fast,christmas:!!body.christmas,difficulty:body.difficulty});
 if(f.id==='create'&&!body.hostName.trim())return notify('Type your name first.');
 if(f.id==='create')return enter('create',{...body,world:hostWorld,duration:Number(body.duration),balanced:!!body.balanced,hints:!!body.hints,fast:!!body.fast,christmas:!!body.christmas,difficulty:body.difficulty});
 if(f.id==='join')return enter('join',body);
 if(f.id==='claim'){const ok=await mutate('claim',{text:body.text,to:body.to||undefined});if(ok)f.reset();return}
 if(f.id==='action'){
  if(busy)return;const before=me().actions.length;actionDraft=body.text;asking=true;askProblem='';const b=f.querySelector('.btn:not([type=button])');if(b){b.disabled=true;b.textContent='Working it out…'}
  const said=me()?.chat?.length||0;await mutate('act',v2()?{...body,preview:true}:body);asking=false;const added=me()&&(me().actions.length>before||!!me().pending||(me().chat?.length||0)>said);
  if(added&&me()?.chat?.at(-1)?.kind!=='refused'){actionDraft='';const box=document.querySelector('#action-text');if(box)box.value=''}
  render();if(added){scrollTo({top:0,behavior:'smooth'})}return;
 }
 if(f.id==='deal')return void checkDeal();
});
el.addEventListener('input',e=>{
 if(e.target.id==='deal-text'){const who=namesIn(e.target.value),pick=document.querySelector('#deal select[name=to]');if(pick&&who.length===1)pick.value=who[0];else for(const x of document.querySelectorAll('#deal [name=tos]'))if(who.includes(x.value))x.checked=true;firstShown()}
 if(e.target.name==='tos')firstShown();
});
// Picking Nothing on a side of a deal empties that side.
el.addEventListener('change',e=>{if(e.target.dataset?.tells!==undefined)return void mutate('tells',{on:e.target.checked});if(e.target.name==='learning')return void mutate('learn',{attribute:e.target.value});if(/^[ga]Unit$/.test(e.target.name||'')&&!e.target.value){const n=e.target.form?.elements[e.target.name[0]+'Amt'];if(n)n.value=''}});
el.addEventListener('toggle',e=>{const id=e.target.dataset?.fold;if(id)e.target.open?folds.add(id):folds.delete(id)},true);
el.addEventListener('click',async e=>{
 const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,k=b.dataset.id;
 if(busy)return;
 if(a==='talk'){try{window.parent.postMessage({type:'blv-talk'},ROOM)}catch{}return} /* the call is the room's own: its People sheet opens over the game */
 if(a==='tab'){stashDeal();askProblem='';tab=k;render();scrollTo(0,0);return}
 if(a==='changedeal'){dealForm.check=false;render();return}
 if(a==='senddeal'){const {check,from,gAmt,gUnit,aAmt,aUnit,extra,about,...send}=dealForm,to=many(send)?namesOf(send.tos):both(send.to);if(!many(send))delete send.tos;send.note=[send.note,extra].filter(Boolean).join(' · ');if(send.counter){const {counter:cid,id:_i,status:_s,...terms}=send,other=both(send.to===me().id?dealForm.from:send.to);dealForm=null;if(await mutate('counter',{...terms,id:cid}))notify('Counter sent to '+other+'.');else{dealForm=send;render()}return}dealForm=null;if(await mutate('propose',send))notify('Sent to '+to+'. Waiting for their answer.');else{dealForm=send;render()}return}
 if(a==='screen')return screenDo(b.dataset.op,k?{id:k}:{});
 if(a==='where'){hostWhere=k;for(const x of document.querySelectorAll('[data-act=where]'))x.setAttribute('aria-pressed',x.dataset.id===k);document.querySelector('[data-hostname]').hidden=k==='screen';document.querySelector('[data-go]').textContent=k==='screen'?'Show the QR code':'Create game';return}
 if(a==='characters'){document.querySelector('[data-cards]')?.scrollIntoView({behavior:'smooth'});return}
 if(a==='life'){openLife(k);return}
 if(a==='chart'){chart=k;traitOpen=null;render();return}
 if(a==='trait'){traitOpen=traitOpen===k?null:k;render();return}
 if(a==='who'){void openWho(k);return}
 if(a==='public'){selectedPublic=k;render();return}
 if(a==='closepublic'){selectedPublic=null;render();return}
 if(a==='pause'){stashDeal();return void(boardCode?screenDo('pause'):mutate('pause'))}
 if(a==='newgame'){sessionStorage.removeItem('world-session');location.href='/';return}
 if(a==='leave'){sessionStorage.removeItem('world-session');session=null;state=null;tab='board';render();return}
 if(a==='back')return comeBack();
 if(a==='blv')return signIn();
 if(a==='tv'){const c=document.querySelector('#join [name=code]').value.trim().toUpperCase();if(!/^[A-F0-9]{6}$/.test(c))return notify('Type the room code first.');openBoard(c);return}
 if(a==='invite'){const url=joinLink();if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({title:'Jive Life',text:'Join my game. Room '+state.code,url})}catch{}return}try{await navigator.clipboard.writeText(url);notify('Join link copied.')}catch{notify(url)}return}
 if(a==='shared'){window.open(location.origin+'/?board='+state.code,'_blank','noopener');return}
 if(a==='profile'){if(!details[k])try{details=await request('/api/characters')}catch{}if(details[k]){preview=k;render();return}} // no details: a tap picks, as before

 if(a==='closepreview'){preview=null;render();return}
 if(a==='unlock'){preview=null;const ok=await mutate('select',{fixtureId:k,ambition:me()?.ambition||'Balanced',unlock:true});if(ok){notify('Unlocked. Yours to keep.');askAmbition=true;render()}return}
 if(a==='choose'||a==='profile'){if(a==='profile'&&costOf(k)&&!owns(k)){preview=k;render();return}preview=null;if(state.vault.filter(v=>v.fixtureId===k).length>=2)return notify('Two lives already owned. Choose Continue or Retire and restart.');const ok=await mutate('select',{fixtureId:k,ambition:me()?.ambition||'Balanced'});if(ok){askAmbition=true;render()}return}
 if(a==='ambition'){askAmbition=true;render();return}
 if(a==='setambition'){const x=me(),mine=state.players.find(p=>p.id===x.id);askAmbition=false;if(await mutate('select',{fixtureId:mine.fixtureId,variationId:x.variationId,ambition:k,retireId:x.retireId,confirmRetire:!!x.retireId}))return;askAmbition=true;render();return}
 if(a==='remove'){const who=state.players.find(p=>p.id===k);if(who&&confirm('Remove '+who.name+' from this game?'))return mutate('remove',{id:k});return}
 if(a==='continue'||a==='retire'){const v=state.vault.find(v=>v.id===k);if(!v)return;if(a==='retire'&&!confirm('Retire this specific life when the game starts? Its history remains archived, but you cannot play it again.'))return;const ok=await mutate('select',{fixtureId:v.fixtureId,variationId:a==='continue'?v.id:null,retireId:a==='retire'?v.id:null,confirmRetire:a==='retire',ambition:me()?.ambition||'Balanced'});if(ok){askAmbition=true;render()}return}
 if(a==='start')return mutate('start');
 if(a==='resolve')return mutate('resolve');
 if(a==='push')return mutate('push');
 if(a==='post')return mutate('post',{id:k,action:b.dataset.op,route:b.dataset.route});
 if(a==='christmas')return mutate('christmas',{on:!state.christmas});
 if(a==='world'){hostWorld=k;document.querySelectorAll('.world').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.id===k)));const h=document.querySelector('#create [name=world]');if(h)h.value=k;const p=document.querySelector('[data-home]');if(p){p.className='hero invite '+k;p.querySelector('h1').innerHTML=INVITES[k][0];p.querySelector('p').textContent=HOME[k]}paintWorld();return}
 if(a==='bot')return mutate('bot');
 if(a==='pickway'||a==='ready'&&!me().ready&&noWayOut()&&warnedWay!==state.code){if(a==='ready'){warnedWay=state.code;notify('Last round. Pick a way out, or you stay behind.')}tab='board';render();document.querySelector('.ways')?.scrollIntoView({block:'start',behavior:'smooth'});return}
 if(a==='ready')return mutate('ready',{ready:!me().ready});
 if(a==='plan'){const ok=await mutate('plan',{route:k});if(ok&&v3()){const r=state.routes.find(x=>x.id===k);notify('Your way out: the '+(r?.name||'one you chose')+'. Change it any time until you lock it in.')}return}
 if(a==='begin')return mutate('begin');
 if(a==='hide'){hidden[k]=!hidden[k];sessionStorage.setItem('world-hidden',JSON.stringify(hidden));render();return}
 if(a==='cancel')return mutate('cancel',{id:k});
 if(a==='accept'||a==='decline')return mutate(a,{id:k});
 if(a==='newdeal'){dealForm={};render();return}
 if(a==='dealall'){stashDeal();const all=state.players.filter(x=>x.id!==me().id).map(x=>x.id);dealForm.tos=dealForm.tos?.length===all.length?[]:all;dealForm.to=dealForm.tos[0]||'';render();return}
 // Hand a job off: it opens as a deal asking them for the work. Add Coin, supplies or equipment, or send it as it is.
 if(a==='tvpair'||a==='tvshow'){const letters=a==='tvpair'?(document.getElementById('tv-letters')?.value||'').toUpperCase().trim():tvCode,game=a==='tvpair'?session?.code:(document.getElementById('tv-game')?.value||'').toUpperCase().trim();
  if(!/^[A-Z]{4}$/.test(letters)){notify('Type the four letters on the TV.');return}if(!/^[A-F0-9]{6}$/.test(game||'')){notify('Type the game code: six letters and numbers.');return}
  try{await tvSend(letters,game);notify('That TV is showing the game.');if(a==='tvshow'){tvCode='';history.replaceState(null,'',location.pathname);if(!session){joinCode=game}}else tvCode='';render()}catch(e){notify(e.message)}return}
 if(a==='handsheet'){const others=state.players.filter(x=>x.id!==me().id);handSheet={job:k,route:b.dataset.route,quick:b.dataset.quick||'',to:b.dataset.quick||(others.length===1?others[0].id:''),pay:'',amt:''};render();return}
 if(a==='handpick'){handRead();handSheet.to=k;render();return}
 if(a==='handback'){handSheet=null;render();return}
 if(a==='handsend'){handRead();const h=handSheet,n=Math.max(0,Math.floor(Number(h.amt)||0)),who=state.players.find(x=>x.id===h.to),job=me().pending?.id===h.job?me().pending:null;
  if(h.pay&&!n){notify('Say how much, or choose Nothing.');return}
  const send={to:h.to,kind:'commitment',effort:1,undertaking:h.route,coin:h.pay==='coin'?n:0,resource:h.pay==='coin'?'':h.pay,quantity:h.pay&&h.pay!=='coin'?n:0,note:'Hand off'+(job?.text?': '+job.text:'')};
  if(await mutate('propose',send)){handSheet=null;await mutate('cancel',{id:h.job});notify('Sent to '+(who?.profile||who?.name||'them')+'. Waiting for their answer.')}return}
 if(a==='handjob'){const route=b.dataset.route,job=b.dataset.job;if(job)await mutate('cancel',{id:job});dealForm={to:k,tos:[k],aUnit:route?'work:'+route:'',aAmt:route?1:'',effort:route?1:0,undertaking:route,gUnit:'',gAmt:'',extra:route?'':'Take this job on for me',note:''};tab='agreements';folds.add('terms');render();scrollTo(0,0);notify('Add pay if you want, then tap Next.');return}
 if(a==='stuck'){stuckOpen=!stuckOpen;render();return}
 if(a==='dealtab'){dealTab=k;render();return}
 if(a==='infomore'){infoMore=!infoMore;render();return}
 if(a==='offeryes'||a==='offerno'){await mutate('offer',{take:a==='offeryes'});return}
 if(a==='joinjob'){await mutate('team',{player:k});return}
 if(a==='askhelp'){await mutate('askhelp',{to:k});return}
 if(a==='askall'){await mutate('askhelp',{all:true});return}
 if(a==='leavejob'){await mutate('team',{leave:true});return}
 if(a==='fixtrouble'){await mutate('fix',{id:k});return}
 if(a==='hintwho'){stashDeal();const on=new Set(dealForm.tos||(dealForm.to?[dealForm.to]:[]));on.add(k);dealForm.tos=[...on];dealForm.to=dealForm.tos[0];render();return}
 if(a==='handoff'){const others=state.players.filter(x=>x.id!==me().id);const m=(me().chat||[]).find(x=>String(x.at)===k&&x.who==='gm');if(others.length===1&&!(m&&learnedIn(m)))return void dealFrom(k,others[0].id);handAt=handAt===k?null:k;render();return}
 if(a==='dealfrom')return void dealFrom(k,b.dataset.to,b.dataset.info);
 if(a==='shareto'){const to=b.dataset.to;if(to==='all'){if(tellAsk!==k){tellAsk=k;render();return}tellAsk=null;if(await mutate('disclose',{id:k})){handAt=null;notify('The whole table has it now.');render()}return}
  if(await mutate('share',{to,information:k})){handAt=null;notify('Shared with '+both(to)+'.');render()}return}
 if(a==='closedeal'){dealForm=null;render();return}
 if(a==='counterdeal'){const d=me().proposals.find(x=>x.id===k);dealForm={...d,counter:d.id,note:'',extra:d.note||''};tab='agreements';render();return}
 if(a==='editdeal'){const d=me().proposals.find(x=>x.id===k);dealForm={...d,replace:d.id};render();return}
 if(a==='deal-npc'){askProblem='';npcDeal=k;render();return}
 if(a==='commitpending'){askProblem='';const ok=await mutate('commit',{id:k});if(ok)scrollTo({top:0,behavior:'smooth'});else render();return}
 if(a==='droppending'){askProblem='';await mutate('cancel',{id:k});render();return}
 if(a==='shareinfo'){const to=b.parentElement.querySelector('select')?.value;if(to)await mutate('share',{to,information:k});return}
 if(a==='tellall'){if(tellAsk!==k){tellAsk=k;render();return}tellAsk=null;await mutate('disclose',{id:k});return}
 if(a==='toggleqr'){qrOpen=!qrOpen;render();return}
 if(a==='howto'){howOpen=true;if(state){recapAgain=false;recapSeen=recapKey();sessionStorage.setItem('world-recap',recapSeen)}render();return}
 if(a==='closehow'){howOpen=false;render();return}
 if(a==='rank')return void openRank();
 if(a==='page'){const [key,by]=k.split(':');turnPage(key,+by);return}
 if(a==='news'){newsOpen=true;delete pageAt.news;render();return}
 if(a==='closenews'){newsOpen=false;render();return}
 if(a==='rename')return openName();
 if(a==='about'){aboutOpen=k;render();return}
 if(a==='closeabout'){aboutOpen=null;render();return}
 if(a==='suggestgo'){aboutOpen=null;askProblem='';tab='actions';const ok=await mutate('act',{quick:true,text:b.dataset.text});if(!ok){render();notify(askProblem)}return}
 if(a==='lockplan'){await mutate('commitplan',{route:me().plan});return}
 if(a==='closenpc'){askProblem='';npcDeal=null;render();return}
 if(a==='npcyes'){const n=state.npcs.find(x=>x.id===npcDeal);if(!n)return;const had=me().actions.length;asking=true;render();const ok=await mutate('act',{npc:n.id,text:'Give the '+n.role.toLowerCase()+' '+n.wants});asking=false;if(ok&&me().actions.length>had){npcDeal=null;notify('Deal set. You will see it in the round results.')}render();return}
 if(a==='endplay'){startFilm();return}
 if(a==='recap'){recapAgain=true;render();return}
 if(a==='closerecap'){recapAgain=false;recapSeen=recapKey();sessionStorage.setItem('world-recap',recapSeen);render();return}
 if(a==='sharenote')return mutate('sharenote');
 if(a==='tv'){location.href='/?board='+joinCode;return}
 if(a==='ideas'){await mutate('ideas',{});return}
 if(a==='suggest'){askProblem='';const ok=await mutate('act',{quick:true,text:b.dataset.text});if(ok){void 0;scrollTo({top:0,behavior:'smooth'})}else{render();notify(askProblem)}return}
 if(a==='speakact')return speech('#action-text');
 if(a==='speakdeal')return speech('#deal-text');
 if(a==='draftdeal')return draftDeal();
 if(a==='narrate'){if(boardCode){if(blocked){blocked=false;againNews();return followStory()}autoVoice=!autoVoice;if(!autoVoice)return quiet();heard=null;paintVoice();againNews();return followStory()}if(voiceOn())return quiet();return void speak()}
});
async function poll(){
 if(busy||(!session&&!boardCode))return;const now=Date.now();if(now-lastPoll<1200)return;lastPoll=now;
 try{const before=state;const next=await request('/api/rooms/'+(boardCode||session.code)+'/'+(boardCode?'board':'state'),'GET',null,boardCode?null:session.token);
 if(busy||state!==before)return;
 const change=!state||next.phase!==state.phase||next.round!==state.round;
 const newer=JSON.stringify(state)!==JSON.stringify(next);
 // Avoid stealing focus while negotiating or dictating. A new phase always replaces stale input.
 const editing=!!document.activeElement?.closest('form')||Date.now()<logBusy;
 state=next;dealNews(before);if(!state.paused){boardNews();followStory()}void claim();needsRender=needsRender||newer;if(change){endMic(false);askProblem='';dealForm=null;selectedPublic=null;actionDraft='';const box=document.querySelector('#action-text');if(box)box.value='';render()}else if(needsRender&&!editing){stashDeal();render()}else{paintDeal();paintPause()}
 }catch(e){if(state&&session&&/player session is invalid/i.test(e.message)){sessionStorage.removeItem('world-session');localStorage.removeItem('world-last');last=null;session=null;state=null;askAmbition=false;render();notify('The host removed this player. You can join again.')}else if(!state&&session&&/not found|token|sign|auth|session/i.test(e.message)){sessionStorage.removeItem('world-session');session=null;render()}else if(!state)notify(e.message)}
}
setInterval(()=>{if(boardCode&&document.querySelector('#intro')&&!state?.paused&&Date.now()>introNext){introAt++;nextIntro()}document.querySelectorAll('[data-clock]').forEach(x=>x.textContent=clock());document.querySelectorAll('[data-busy]').forEach(x=>x.textContent=mmss(+x.dataset.busy-Date.now()));void poll()},500);
document.querySelector('#blv')?.addEventListener('click',()=>blv?notify('Signed in as '+blv.name+'. Your games are saved to your BLV ID.'):signIn());
document.addEventListener?.('click',()=>{if(!unlocked&&(boardCode||hostWhere==='screen'||document.querySelector('#join')))unlock()},true);
render();startBlv();void poll();void findInvite();
