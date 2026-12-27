// The narrator's voice: Deepgram Aura 2 on Cloudflare Workers AI (binding AI, no key), about $0.03 per 1,000 characters.
// One recording per finished story per room, however many screens ask for it. Without the binding the device voice is used.
import { settingOf,relex } from './settings.mjs';
import { spokenEnding } from './engine.mjs';
import { randomUUID } from 'node:crypto';
export const VOICES=['draco','athena','zeus','orion','luna'];
const MODEL='@cf/deepgram/aura-2-en';
export const voiceKey=code=>'voice:'+code;
export const cleanVoice=v=>VOICES.includes(v)?v:VOICES[0];
export const voiceEnabled=env=>typeof env?.AI?.run==='function'&&env.VOICE_ENABLED!=='0';
// Only a story that will not change any more gets a voice; until then nothing is offered.
export function storyDone(r){r.voiceId=randomUUID();r.voiceTries=0}
export const storyChanging=r=>{r.voiceId=null};
// A story is recorded a few sentences at a time, all at once: the first piece is ready in a moment and the rest while it plays.
export const MAX_PIECES=6;
export function pieces(text){
 const all=String(text??'').slice(0,900),said=all.match(/[^.!?]+[.!?]+["”’')]*\s*|[^.!?]+$/g)??[],size=Math.max(110,Math.ceil(all.length/(MAX_PIECES-1))),out=[];
 for(const s of said){if(out.length&&(out.at(-1).length<size||out.length===MAX_PIECES))out[out.length-1]+=s;else out.push(s)}
 return out.map(x=>x.trim()).filter(Boolean);
}
const NUMBERS=['No','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve'];
const list=n=>n.length<2?n.join(''):n.slice(0,-1).join(', ')+' and '+n.at(-1);
// The opening, one recording per scene on the shared screen. Written here, never sent by a phone.
const islandLines=r=>["A storm broke the island. The ferry won't sail. The radio is dead. The runway is buried. Another storm is coming, and nobody can leave.",
 ...(r.phase==='lobby'?[]:[(NUMBERS[r.players.length]??r.players.length)+' people are stuck here. '+list(r.players.map(p=>p.character?.name??p.name))+'.',
 (NUMBERS[r.routes.length]??r.routes.length)+' ways off, and none of them work. Fix one together. Seats are limited, so not everyone may fit.',
 (r.rules??1)>=3?'The storm is on its way. Talk out loud and make deals: that is always free. Your character does one thing at a time, and it costs energy, which comes back. Pick a way out. When the storm hits, lock it in. The more people who make it, the better everyone does.':(NUMBERS[r.rounds]??r.rounds)+' rounds until the storm. Talk out loud and make deals. Spend your energy on what your character does. Pick a way out, then tap ready. The more people who make it, the better everyone does.'])];
export function introLines(r){
 const own=settingOf(r).opening;if(!own)return islandLines(r);
 const all=own(NUMBERS[r.players.length]??r.players.length,list(r.players.map(p=>p.character?.name??p.name)));
 return r.phase==='lobby'?all.slice(0,1):all;
}
// A piece of news between chapters is one short recording. Only the last few are kept, and only news everyone may hear has one.
const NEWS_KEPT=12;
export const newsId=b=>'news-'+b.id;
export const voiceKeys=code=>[voiceKey(code),...Array.from({length:MAX_PIECES},(_,i)=>voiceKey(code)+':'+i),...[0,1,2,3].map(i=>voiceKey(code)+':intro:'+i),...Array.from({length:NEWS_KEPT},(_,i)=>voiceKey(code)+':news:'+i+':0')];
// What a voice id stands for: its lines, where they are kept and how often recording may still be tried.
export function voiceJob(r,id){
 if(!id)return null;
 if(id===r.voiceId){const ended=r.phase==='finished'&&(r.rules??1)>=3,lines=pieces(relex(ended?r.spoken??spokenEnding(r):r.story.at(-1),settingOf(r))); /* the ending is spoken short; the whole story is on the screen */return {lines,key:voiceKey(r.code)+':',tries:'voiceTries',cap:lines.length*2+1}}
 if(id===r.introId)return {lines:introLines(r),key:voiceKey(r.code)+':intro:',tries:'introTries',cap:9};
 const n=/^news-(\d+)$/.exec(id)?.[1],all=n?(r.broadcasts??[]).filter(b=>b.level==='bulletin'):[],b=all.slice(-NEWS_KEPT).find(b=>b.id===Number(n));
 if(b)return {lines:[relex(String(b.text),settingOf(r)).slice(0,400)],key:voiceKey(r.code)+':news:'+b.id%NEWS_KEPT+':',tries:'newsTries',cap:Math.min(120,all.length*2+4)};
 return null;
}
const urls=(r,id,n)=>Array.from({length:n},(_,i)=>'/api/rooms/'+r.code+'/voice?id='+id+'&part='+i);
export function voiceView(r,env){const j=voiceEnabled(env)?voiceJob(r,r.voiceId):null;if(!j||(r.voiceTries??0)>=j.cap)return null;const all=urls(r,r.voiceId,j.lines.length);return {url:all[0],urls:all}}
export const introView=(r,env)=>voiceEnabled(env)&&r.introId&&(r.phase==='lobby'||r.phase==='connect'&&r.round===1)?urls(r,r.introId,introLines(r).length):null;
export async function record(text,speaker,env){
 const res=await env.AI.run(MODEL,{text,speaker:cleanVoice(speaker),encoding:'mp3'},{returnRawResponse:true});
 if(!res.ok||!res.body)throw new Error('Voice returned '+res.status);
 const all=await res.arrayBuffer();if(all.byteLength<1000)throw new Error('Voice returned no sound');if(all.byteLength>1_500_000)throw new Error('Voice ran too long');return all;
}
const HEAD={'content-type':'audio/mpeg','cache-control':'private, max-age=3600','x-content-type-options':'nosniff'};
// iPhones will not play a file unless the server can hand out parts of it.
export function wholeSound(bytes,range){
 const m=/^bytes=(\d+)-(\d*)$/.exec(range??''),size=bytes.byteLength,from=m?Number(m[1]):0,to=m&&m[2]?Math.min(Number(m[2]),size-1):size-1;
 if(!m)return new Response(bytes,{headers:{...HEAD,'accept-ranges':'bytes','content-length':String(size)}});
 if(from>to)return new Response(null,{status:416,headers:{'content-range':'bytes */'+size}});
 return new Response(bytes.slice(from,to+1),{status:206,headers:{...HEAD,'accept-ranges':'bytes','content-range':'bytes '+from+'-'+to+'/'+size,'content-length':String(to-from+1)}});
}
