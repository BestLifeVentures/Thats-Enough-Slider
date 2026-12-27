process.env.JIVE_RULES??='2'; // these check screens of a game on rounds; games that began on rounds still finish on them
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createRoom,addPlayer,renamePlayer,selectProfile,startRoom,view} from '../src/engine.mjs';
import {introLines} from '../src/voice.mjs';

// Template checks in a browser-like JS sandbox. Not a real visual browser test.
function harness(search=''){
 const app={innerHTML:'',addEventListener(){}},status={textContent:''};
 const store={getItem(){return null}};
 const ctx=vm.createContext({document:{querySelector(id){return id==='#app'?app:id==='#top-status'?status:null},querySelectorAll(){return []}},sessionStorage:store,localStorage:store,location:{search},URLSearchParams,setInterval(){},setTimeout(){},console});
 vm.runInContext(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),ctx);
 const update=(value,tab='board')=>{ctx.nextState=value;ctx.nextTab=tab;vm.runInContext('state=nextState;tab=nextTab;render()',ctx);return app.innerHTML};
 return {ctx,update};
}
test('lobby template displays named portraits and seasonal choices, selected story only',()=>{
 const r=createRoom({hostName:'A',code:'UITEST',christmas:true});
 const {update}=harness(),a=r.players[0];
 const html=update({...view(r,a),vault:[]});
 for(const name of ['kai','maya','ellis','joe','austin','fiona','santa','elf'])assert.ok(html.includes('/art/characters/'+name+'.webp'));
 assert.match(html,/Choose a character/);assert.doesNotMatch(html,/test profile/i);
 selectProfile(r,a,'core-3','Balanced');
 const chosen=update({...view(r,a),vault:[]});
 assert.match(chosen,/40 Coin to start/);assert.match(chosen,/repair business/);assert.doesNotMatch(chosen,/successful family business/);
});
test('private template uses real charts and images; public dialog omits private stats',()=>{
 const r=createRoom({hostName:'A',code:'UITES2',christmas:true});
 addPlayer(r,'B');addPlayer(r,'C');r.players.forEach((p,i)=>selectProfile(r,p,['core-3','christmas-0','core-2'][i],'Balanced'));startRoom(r);
 const {ctx,update}=harness(),[a,b]=r.players;
 const html=update({...view(r,a),vault:[]},'character');
 assert.match(html,/art\/characters\/joe.webp/);assert.match(html,/Coin<\/small><div class="stat">40/);assert.match(html,/Reasoning/);assert.match(html,/repair business/);
 ctx.publicPlayer=b.id;
 const modal=vm.runInContext('selectedPublic=publicPlayer;publicModal()',ctx);
 assert.match(modal,/art\/characters\/santa.webp/);assert.match(modal,/Reputation/);assert.doesNotMatch(modal,/520|gift-drive|Communication|Connection|Development opportunity/);
});

test('the World shows its own painting, moved to the place in the news, and never a generated picture',()=>{
 const r=createRoom({hostName:'A',code:'ABCDEF'});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);
 const {update}=harness(),state={...view(r,r.players[0]),vault:[]},made={status:'ready',round:1,url:'/api/rooms/ABCDEF/scene?round=1'};
 const pic=h=>h.match(/<figure class="round-scene">.*?<\/figure>/s)?.[0];
 assert.match(pic(update({...state,sceneImage:made})),/\/art\/island\.webp/);assert.doesNotMatch(update({...state,sceneImage:made}),/\/scene\?round|Illustrating/);
 const ice=pic(update({...state,setting:{...state.setting,theme:'ice'}}));assert.match(ice,/\/art\/christmas\.webp/);assert.doesNotMatch(ice,/island\.webp/);
 assert.match(pic(update({...state,story:'The Harbor ferry is ready.'})),/<figcaption>Harbor ferry/);
 assert.doesNotMatch(update(state,'character'),/round-scene/);
});
test('the live game has paid pictures switched off',()=>{assert.match(readFileSync(new URL('../wrangler.toml',import.meta.url),'utf8'),/^IMAGE_ENABLED = "0"$/m)});

test('players can plan directly from the World board while shared screens remain read-only',()=>{
 const r=createRoom({hostName:'A',code:'ABCDEF'});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);
 const {update}=harness();
 const html=update(view(r,r.players[0]));
 assert.match(html,/data-act="plan" data-id="?ferry/);
 assert.match(html,/Choose this route/);
 r.players[0].plan='ferry';assert.match(update(view(r,r.players[0])),/>Your plan</);
 assert.doesNotMatch(harness('?board=ABCDEF').update(view(r)),/data-act="plan"/);
});
test('incoming state received during editing appears once focus leaves even without further changes',async()=>{
 const r=createRoom({hostName:'A',code:'ABCDEF'});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);
 const {ctx,update}=harness();
 const a=r.players[0];const b=r.players[1];const before=view(r,a);
 update(before);ctx.nextState={...before,story:'An updated scene arrives.'};
 ctx.document.activeElement={closest:()=>true};
 vm.runInContext("session={code:'ABCDEF',token:'test'};request=async()=>nextState;lastPoll=0",ctx);
 await vm.runInContext('poll()',ctx);
 assert.equal(vm.runInContext('needsRender',ctx),true);
 assert.doesNotMatch(ctx.document.querySelector('#app').innerHTML,/An updated scene arrives/);
 ctx.document.activeElement=null;
 await vm.runInContext('lastPoll=0;poll()',ctx);
 assert.match(ctx.document.querySelector('#app').innerHTML,/An updated scene arrives/);
 assert.equal(vm.runInContext('needsRender',ctx),false);
});

test('a join link shows only the join form, and the lobby carries the QR space',()=>{
 const {ctx}=harness('?join=a1b2c3');const page=ctx.document.querySelector('#app').innerHTML;
 assert.match(page,/Join game A1B2C3/);assert.match(page,/name="code" value="A1B2C3"/);assert.doesNotMatch(page,/Host code/);
 const bad=harness('?join=%22%3E%3Cscript%3E').ctx.document.querySelector('#app').innerHTML;assert.match(bad,/Host code/);assert.doesNotMatch(bad,/<script/);
});

test('the microphone turns off when they finish, when the round ends and when the game ends, and keeps the words',()=>{
 const r=createRoom({hostName:'A',code:'ABCDEF'});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);
 const {ctx,update}=harness(),box={value:''},made=[];
 const layer={dataset:{},innerHTML:'',addEventListener(){}},find=ctx.document.querySelector;
 ctx.document.querySelector=q=>q==='#action-text'?box:q==='#mic'?layer:find(q);
 ctx.navigator={userAgent:'iPhone'};ctx.clearTimeout=()=>{};
 ctx.Fake=class{constructor(){this.on=false;made.push(this)}start(){this.on=true}abort(){this.on=false}};
 const state=view(r,r.players[0]);update(state,'actions');
 // Listener is chosen when the page loads, so build a second page with the browser feature present.
 const src=readFileSync(new URL('../public/app.js',import.meta.url),'utf8').replace('const Listener=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;','const Listener=Fake;');
 const c2=vm.createContext({...ctx,localStorage:{getItem(){return null},setItem(){},removeItem(){}}});vm.runInContext(src,c2);c2.nextState=state;vm.runInContext("state=nextState;tab='actions';render()",c2);
 vm.runInContext("speech('#action-text')",c2);assert.equal(made.length,0);assert.match(layer.innerHTML,/never the sound/); // asks first
 const say=t=>made.at(-1).onresult({results:[[{transcript:t}]]});
 vm.runInContext("startMic('#action-text')",c2);assert.equal(made[0].on,true);say('Fix the ferry');vm.runInContext('endMic()',c2);
 assert.equal(made[0].on,false);assert.equal(box.value,'Fix the ferry');assert.equal(layer.innerHTML,'');
 vm.runInContext("startMic('#action-text')",c2);assert.equal(made[1].on,true);
 c2.nextState={...state,phase:'finished',results:r.players.map(p=>({playerId:p.id,name:p.name,profile:'x',score:0,xp:0,teamMultiplier:0,impact:1}))};
 vm.runInContext('state=nextState;render()',c2);assert.equal(made[1].on,false);assert.equal(layer.innerHTML,'');
});
test('anyone can tap a character or a local to see them, on a phone and on the shared screen, and nothing private shows',()=>{
 const r=createRoom({hostName:'A',code:'UITEWHO'.slice(0,6)});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);
 const [a,b]=r.players,seen=r.npcs.find(n=>n.visible);
 r.ledger.push({type:'resource-acquired',npc:seen.id,by:b.id,resource:'supplies',quantity:2});b.coinRefused=[seen.id];
 const {ctx,update}=harness(),phone=update({...view(r,a),vault:[]});
 for(const p of r.players)assert.ok(phone.includes('data-act="who" data-id="player:'+p.id+'"'));
 assert.ok(phone.includes('data-act="who" data-id="local:'+seen.id+'"'));
 const card=id=>{ctx.id=id;return vm.runInContext("whoPlayer(state.players.find(p=>p.id===id))",ctx)},local=()=>{ctx.id=seen.id;return vm.runInContext("whoLocal(state.npcs.find(n=>n.id===id))",ctx)};
 assert.match(card(b.id),/Reputation/);assert.doesNotMatch(card(b.id),new RegExp('>'+b.coin+' Coin'));
 assert.match(local(),/With you so far/);assert.doesNotMatch(local(),/Gave you|Would not take/); // what passed with B is B's to tell
 update({...view(r,b),vault:[]});assert.match(local(),/Gave you 2 supplies/);assert.match(local(),/Would not take your Coin/);
 const board=harness('?board=UITEWH');const html=board.update(view(r));
 assert.ok(html.includes('data-act="who" data-id="player:'+b.id+'"'));board.ctx.id=seen.id;
 assert.doesNotMatch(vm.runInContext("whoLocal(state.npcs.find(n=>n.id===id))",board.ctx),/With you|Gave you/);
});
test('a player can put their own name right, before and during a game, and only to a real name',()=>{
 const r=createRoom({hostName:'Mlies',code:'UITNAM'});addPlayer(r,'B');
 const {update}=harness(),a=r.players[0];
 assert.match(update({...view(r,a),vault:[]}),/data-act="rename"/);
 renamePlayer(r,a,'  Miles ');assert.equal(a.name,'Miles');
 assert.throws(()=>renamePlayer(r,a,'   '),/Type your name/);assert.equal(a.name,'Miles');
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);
 renamePlayer(r,a,'x'.repeat(50));assert.equal(a.name.length,30);
 r.phase='ended';assert.throws(()=>renamePlayer(r,a,'Late'),/over/);
});
test('the invitation and the spoken opening belong to the world being played',()=>{
 const {ctx}=harness('?join=ABC123'),page=w=>{ctx.w=w;return vm.runInContext('invite=w;landing()',ctx)};
 assert.match(page('christmas'),/hero invite christmas/);assert.match(page('christmas'),/Toys/);assert.doesNotMatch(page('christmas'),/island|Departure/i);
 assert.match(page('island'),/Departure/);assert.doesNotMatch(page(null),/island|Toys/i);
 for(const [world,not] of [['christmas',/island|storm|ferry|way out/i],['island',/North Pole|sleigh/i]]){
  const r=createRoom({hostName:'A',code:'UITWLD',world,christmas:world==='christmas'});assert.equal(introLines(r).length,1);assert.doesNotMatch(introLines(r).join(' '),not);
  addPlayer(r,'B');r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);assert.equal(introLines(r).length,4);assert.doesNotMatch(introLines(r).join(' '),not);
 }
});
test('the home page opens on the Christmas world while it is free, then on the island, and shows the picked world',()=>{
 const {ctx}=harness(),run=c=>vm.runInContext(c,ctx);
 assert.equal(run('xmasNow(new Date(2027,0,1,23,59).getTime())'),true);assert.equal(run('xmasNow(new Date(2027,0,2).getTime())'),false);
 const page=w=>run("hostWorld='"+w+"';landing()"),hero=h=>h.slice(0,h.indexOf('</section>'));
 assert.match(hero(page('christmas')),/hero invite christmas/);assert.doesNotMatch(hero(page('christmas')),/island|Departure/i);
 assert.match(hero(page('island')),/hero invite island[\s\S]*Departure/);
});
