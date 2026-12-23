// A world is a story told on the same rules: its own places, its own people, its own words for what is at stake.
// The rules never name a world. They know four things to get ready, the people who run them, and a deadline.
// The first world (the island) is written into the rules' own wording; every other world says what to call each thing.
import { ISLAND } from './worlds/island.mjs';
import { CHRISTMAS } from './worlds/christmas.mjs';
const edge=s=>(/^[A-Za-z]/.test(s)?'(?<![A-Za-z])':'')+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(/[A-Za-z]$/.test(s)?'(?![A-Za-z])':'');
// The worlds. Each one is its own file under worlds/. This file only lists them and holds what every world shares.
export const SETTINGS={island:ISLAND,christmas:CHRISTMAS};
// How the world being played is won. A world that has not written its own yet borrows the first world's.
export const outcomeOf=room=>settingOf(room).outcome??ISLAND.outcome;
export const settingOf=room=>SETTINGS[room?.setting]??SETTINGS.island;
// What a world is made of. A world that does not say otherwise uses the first world's shape, renamed by dress().
export const contentOf=room=>{const s=settingOf(room),base=SETTINGS.island;return {routes:Array.isArray(s.routes)?s.routes:base.routes,npcs:Array.isArray(s.npcs)?s.npcs:base.npcs,alternatives:Array.isArray(s.alternatives)?s.alternatives:base.alternatives,conditions:Array.isArray(s.conditions)?s.conditions:base.conditions,visible:s.visible??base.visible,stockFloor:s.stockFloor??base.stockFloor,ways:s.ways,leads:s.leads??base.leads,passes:s.passes??base.passes,story:s.story??base.story}};
const compiled=new Map();
export function relex(text,setting){
 if(!setting?.words||typeof text!=='string'||!text)return text;
 if(!compiled.has(setting.id)){const m=new Map(setting.words);compiled.set(setting.id,[new RegExp([...m.keys()].sort((a,b)=>b.length-a.length).map(edge).join('|'),'g'),m])}
 const [rx,m]=compiled.get(setting.id);return text.replace(rx,k=>m.get(k)??k);
}
// What the start screen shows: every world, what it costs, and whether it is free right now.
export const worldList=(now=Date.now())=>Object.values(SETTINGS).map(s=>({id:s.id,name:s.name,line:s.line,price:s.price,free:!s.price||(s.freeUntil?now<Date.parse(s.freeUntil):false)}));
// Dress a new game in its world: the names of the four things to get ready, and the people who run them.
export function dress(room){
 const s=settingOf(room);if(s.id==='island')return;
 for(const r of room.routes)Object.assign(r,s.routes[r.id]??{});
 for(const n of room.npcs)Object.assign(n,s.npcs[n.id]??{});
 for(const c of room.world?.candidates??[])Object.assign(c,s.alternatives[c.id]??{});
 for(const c of room.world?.conditions??[])c.text=s.conditions[c.source+c.delta]??c.text;
}
// Words a player might type for one of the four, in this world.
export function hinted(room,lower){const h=settingOf(room).hints;if(!h)return null;for(const [id,rx] of Object.entries(h))if(new RegExp('\\b(?:'+rx+')').test(lower))return id;return null;
}
