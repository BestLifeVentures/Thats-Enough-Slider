import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createRoom,addPlayer,selectProfile,startRoom,view} from '../src/engine.mjs';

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
 assert.match(chosen,/40 base Coin/);assert.match(chosen,/repair business/);assert.doesNotMatch(chosen,/successful family business/);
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

test('round illustration appears on public world only when current image is ready',()=>{
 const r=createRoom({hostName:'A',code:'ABCDEF'});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);
 const {update}=harness(),state={...view(r,r.players[0]),vault:[]};
 assert.doesNotMatch(update({...state,sceneImage:{status:'pending',round:1}}),/class="round-scene"/);
 const current={status:'ready',round:1,url:'/api/rooms/ABCDEF/scene?round=1'};
 assert.match(update({...state,sceneImage:current}),/class="round-scene"/);
 assert.doesNotMatch(update({...state,sceneImage:current},'character'),/class="round-scene"/);
});

test('players can plan directly from the World board while shared screens remain read-only',()=>{
 const r=createRoom({hostName:'A',code:'ABCDEF'});addPlayer(r,'B');addPlayer(r,'C');
 r.players.forEach((p,i)=>selectProfile(r,p,'core-'+i,'Balanced'));startRoom(r);
 const {update}=harness();
 const html=update(view(r,r.players[0]));
 assert.match(html,/data-act="plan" data-id="?ferry/);
 assert.match(html,/Choose this route/);
 r.players[0].plan='ferry';assert.match(update(view(r,r.players[0])),/Your plan ✓/);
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
