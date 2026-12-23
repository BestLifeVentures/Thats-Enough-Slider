import { imageEnabled, generateImage } from './image.mjs';
import { worldCondition } from './world.mjs';
import { randomUUID } from 'node:crypto';
import { Buffer } from 'node:buffer';

// The image is illustrative, never authoritative game state. Limit paid calls
// per room and keep large media outside its frequently polled JSON record.
export const MAX_IMAGE_B64=6_000_000;
export const CHUNK_SIZE=500_000;
const timeoutMs=75_000;
export const imageLimit=(env=process.env)=>Math.max(0,Math.min(8,Math.floor(Number.isFinite(Number(env.IMAGE_MAX_CALLS??6))?Number(env.IMAGE_MAX_CALLS??6):6)));
export function reserveScene(room,env=process.env){
 if(room.phase==='connect'&&room.sceneImage?.round===room.round)return null;
 // Continuous play: Island News is mostly words. A picture is made for the opening and when something big changed
 // (a way out became ready, or a new one appeared); otherwise the last picture stays up.
 if((room.rules??1)>=3&&room.phase==='connect'&&room.round>1&&!(room.last?.routes??[]).some(r=>r.fresh||r.to>=r.required&&r.from<r.required))return null;
 if(room.phase!=='connect'||!imageEnabled(env)||(room.imageCalls??0)>=imageLimit(env)){room.sceneImage=null;return null}
 const id=randomUUID();room.imageCalls=(room.imageCalls??0)+1;
 room.sceneImage={id,round:room.round,status:'pending',startedAt:Date.now(),chunks:0};
 const routes=room.routes.map(r=>({name:r.name,readiness:r.progress,required:r.required,ready:r.progress>=r.required}));
 const publicFacts={round:room.round,condition:worldCondition(room)?.text??'',events:room.updates.at(-1)?.publicEvents??[],routes};
 // Only authoritative public facts; omit raw player text, names, motivations,
 // equipment holdings, unpublished discoveries, deals, balances and secrets.
 return {id,round:room.round,prompt:'Landscape 3:2 cinematic environmental illustration for The Last Departure, a realistic fictional inhabited island after a severe storm. Show the current public harbor/coast situation and the visible consequences of verified events. Use the same believable island architecture and coastal palette, human-scale, family-friendly, no graphic injuries, no fantasy. Do not add a new usable escape route, new resources, NPC identity, rescue arrival or a guaranteed outcome. No player portraits, text, numbers, labels or UI. The artwork is illustrative only. Public scene facts: '+JSON.stringify(publicFacts)};
}
export const sameScene=(room,job)=>room.phase==='connect'&&room.round===job.round&&room.sceneImage?.id===job.id&&room.sceneImage.status==='pending';
export function decodeImage(b64){
 if(typeof b64!=='string'||!b64.length||b64.length>MAX_IMAGE_B64||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))throw Error('Invalid or oversized scene image.');
 const bytes=Buffer.from(b64,'base64');
 const type=bytes.length<24?'':bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':'';
 if(!type)throw Error('Scene image was not a PNG or JPEG.');
 return {bytes,type};
}
export async function renderScene(job,env=process.env){
 const b64=await generateImage(job.prompt,env,{size:'1536x1024'});
 decodeImage(b64);return b64;
}
export const keysFor=(code,count=0)=>Array.from({length:Math.max(0,Math.min(12,count))},(_,i)=>'scene:'+code+':'+i);
export function sceneChunks(code,b64){
 if(b64.length>MAX_IMAGE_B64)throw Error('Scene image too large.');
 const count=Math.ceil(b64.length/CHUNK_SIZE);
 return Object.fromEntries(keysFor(code,count).map((key,i)=>[key,b64.slice(i*CHUNK_SIZE,(i+1)*CHUNK_SIZE)]));
}
export function sceneView(room,now=Date.now()){
 const s=room.sceneImage;if(!s||s.round!==room.round||room.phase!=='connect')return null;
 const status=s.status==='pending'&&now-s.startedAt>timeoutMs?'unavailable':s.status;
 return {status,round:s.round,...(status==='ready'?{url:'/api/rooms/'+room.code+'/scene?round='+s.round}: {})};
}
