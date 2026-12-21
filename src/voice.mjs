// The narrator's voice: Deepgram Aura 2 on Cloudflare Workers AI (binding AI, no key), about $0.03 per 1,000 characters.
// One recording per finished story per room, however many screens ask for it. Without the binding the device voice is used.
import { randomUUID } from 'node:crypto';
export const VOICES=['draco','athena','zeus','orion','luna'];
const MODEL='@cf/deepgram/aura-2-en';
export const voiceKey=code=>'voice:'+code;
export const cleanVoice=v=>VOICES.includes(v)?v:VOICES[0];
export const voiceEnabled=env=>typeof env?.AI?.run==='function'&&env.VOICE_ENABLED!=='0';
// Only a story that will not change any more gets a voice; until then nothing is offered.
export function storyDone(r){r.voiceId=randomUUID();r.voiceTries=0}
export const storyChanging=r=>{r.voiceId=null};
export const voiceView=(r,env)=>voiceEnabled(env)&&r.voiceId&&r.voiceTries<3?{url:'/api/rooms/'+r.code+'/voice?id='+r.voiceId}:null;
// The voice starts within a second but takes many seconds to finish, so listeners hear it while it is still being recorded.
export function startRecording(text,speaker,env){
 const chunks=[],waiting=new Set();let ended=false,failed=false;
 const wake=()=>{for(const f of waiting)f();waiting.clear()};
 const whole=(async()=>{
  try{
   const res=await env.AI.run(MODEL,{text:String(text).slice(0,900),speaker:cleanVoice(speaker),encoding:'mp3'},{returnRawResponse:true});
   if(!res.ok||!res.body)throw new Error('Voice returned '+res.status);
   let size=0;for(const reader=res.body.getReader();;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1_500_000)throw new Error('Voice ran too long');chunks.push(value);wake()}
   if(size<1000)throw new Error('Voice returned no sound');
   const all=new Uint8Array(size);let at=0;for(const c of chunks){all.set(c,at);at+=c.byteLength}return all.buffer;
  }catch(e){failed=true;throw e}finally{ended=true;wake()}
 })();
 const live=()=>{let i=0;return new ReadableStream({async pull(out){
  while(i>=chunks.length&&!ended)await new Promise(r=>waiting.add(r));
  if(i<chunks.length)out.enqueue(chunks[i++]);else if(failed)out.error(new Error('Voice stopped'));else out.close();
 }})};
 return {whole,live,started:async()=>{while(!chunks.length&&!ended)await new Promise(r=>waiting.add(r));return chunks.length>0}};
}
const HEAD={'content-type':'audio/mpeg','cache-control':'private, max-age=3600','x-content-type-options':'nosniff'};
export const liveSound=rec=>new Response(rec.live(),{headers:{...HEAD,'cache-control':'no-store'}});
// iPhones will not play a file unless the server can hand out parts of it.
export function wholeSound(bytes,range){
 const m=/^bytes=(\d+)-(\d*)$/.exec(range??''),size=bytes.byteLength,from=m?Number(m[1]):0,to=m&&m[2]?Math.min(Number(m[2]),size-1):size-1;
 if(!m)return new Response(bytes,{headers:{...HEAD,'accept-ranges':'bytes','content-length':String(size)}});
 if(from>to)return new Response(null,{status:416,headers:{'content-range':'bytes */'+size}});
 return new Response(bytes.slice(from,to+1),{status:206,headers:{...HEAD,'accept-ranges':'bytes','content-range':'bytes '+from+'-'+to+'/'+size,'content-length':String(to-from+1)}});
}
