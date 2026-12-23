import test from 'node:test';
import assert from 'node:assert/strict';
import {reserveScene} from '../src/scene.mjs';
const env={IMAGE_ENABLED:'1',OPENAI_API_KEY:'test',AI_IMAGE_MODEL:'mock',IMAGE_MAX_CALLS:'8'};
const player=(id,name,events=[])=>({name:'REAL PLAYER SECRET',character:{id,name,secret:'PRIVATE MOTIVATION'},events,knowledge:[{text:'SECRET DISCOVERY'}]});
const opening=()=>({rules:3,phase:'connect',round:1,players:[player('origin-octopus','Octopus'),player('origin-toaster','Toaster')],updates:[],routes:[{id:'ferry',name:'Harbor ferry',progress:0,required:10}],world:{conditions:[]}});
test('opening illustration contains only selected canonical characters and not private data',()=>{
 const r=opening(),job=reserveScene(r,env);
 assert.match(job.prompt,/purple octopus/);assert.match(job.prompt,/red anthropomorphic toaster/);
 assert.doesNotMatch(job.prompt,/REAL PLAYER SECRET|PRIVATE MOTIVATION|SECRET DISCOVERY|silver-gray fox/);
 assert.equal(reserveScene(r,env),null);
});
test('later illustration depicts only verified public contributors',()=>{
 const r=opening();r.round=2;r.updates=[{round:1,publicEvents:['Harbor ferry is ready.']}];r.last={routes:[{id:'ferry',from:9,to:10,required:10}]}; // a picture is only made after something big
 r.players[0].events.push({type:'contribution',round:1,target:'ferry',gain:1});
 const job=reserveScene(r,env);assert.match(job.prompt,/purple octopus/);assert.match(job.prompt,/"visibleWork":\["Harbor ferry"\]/);
 assert.doesNotMatch(job.prompt,/red anthropomorphic toaster|REAL PLAYER SECRET|PRIVATE MOTIVATION|SECRET DISCOVERY/);
});
test('round games retain the old environmental prompt',()=>{
 const r=opening();r.rules=2;const job=reserveScene(r,env);assert.match(job.prompt,/No player portraits/);assert.doesNotMatch(job.prompt,/purple octopus/);
});
