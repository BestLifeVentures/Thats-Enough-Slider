// World: Island-001 • Island Storm.
// Everything that is this world and not the game: its places, its people, what can be found, what goes wrong,
// what passage is, and how the game here is won. Change this file and only this world changes.
const ISLAND_ROUTES=[
 {id:'ferry',name:'Harbor ferry',description:'Restore the vessel and obtain passage.',npc:'captain',required:5,cap:0},
 {id:'rescue',name:'Coast rescue',description:'Restore contact and coordinate a rescue pickup.',npc:'radio',required:4,cap:0},
 {id:'air',name:'Air transfer',description:'Arrange an aircraft with a usable landing window.',npc:'pilot',required:5,cap:0},
 {id:'shelter',name:'High-ground refuge',description:'Secure a protected refuge until mainland rescue arrives.',npc:'director',required:4,cap:0}
];
const ISLAND_NPCS=[
 {id:'captain',name:'Pell',art:'pell',kind:'pelican',manner:'blunt and proud of the boat; hates being rushed',wont:'leave with anyone aboard who should not be',role:'Ferry captain',interest:'A working vessel and passenger safety'},
 {id:'radio',name:'Echo',art:'echo',kind:'parrot',manner:'precise; repeats things back until they are right',wont:'put a name on the list for Coin alone',role:'Radio operator',interest:'Reliable communications'},
 {id:'pilot',name:'Gale',art:'gale',kind:'albatross',manner:'calm, reads the sky before anything else',wont:'fly outside a safe window',role:'Pilot',interest:'A confirmed safe landing window and supply support'},
 {id:'director',name:'Mara',art:'mara',kind:'tortoise',manner:'slow, fair and by the book',wont:'play favorites',role:'Harbor director',interest:'Reliable arrangements for the community'},
 {id:'merchant',name:'Tam',art:'tam',kind:'monkey',manner:'quick and friendly; loves a bargain',wont:'give anything away for nothing',role:'Merchant',interest:'A fair exchange and future business',at:'shelter'},
 {id:'mechanic',name:'Clamp',art:'clamp',kind:'crab',manner:'gruff, better with tools than with talk',wont:'sign off on a repair that is not sound',role:'Mechanic',interest:'Useful equipment and supplies',at:'ferry'}
];
const ISLAND_ALTERNATIVES=[
 {id:'service-launch',name:'Service launch',source:'ferry',npc:'mechanic',description:'A maintenance launch can be prepared for a small supervised departure.',resource:'equipment',work:4},
 {id:'coastal-patrol',name:'Coastal patrol',source:'rescue',npc:'radio',description:'A nearby patrol crew may arrange a coordinated pickup if contact is established.',resource:'equipment',work:4},
 {id:'survey-airstrip',name:'Survey airstrip',source:'air',npc:'pilot',description:'A secondary survey landing site may support a small transfer after local clearance.',resource:'supplies',work:5},
 {id:'community-hall',name:'Community hall',source:'shelter',npc:'director',description:'A reinforced inland community hall may be made available as a protected refuge.',resource:'supplies',work:4},
 {id:'workboat',name:'Harbor workboat',source:'ferry',npc:'captain',description:'A working harbor crew may make an additional supervised transport option available.',resource:'equipment',work:5},
 {id:'inland-station',name:'Inland station',source:'shelter',npc:'director',description:'An inland station may offer protected space when its contingency arrangements are secured.',resource:'supplies',work:5}
];
const ISLAND_CONDITIONS=[
 {source:'ferry',delta:7,text:'Harbor inspections are making vessel-related work more difficult this round.'},
 {source:'rescue',delta:8,text:'The radio connection is intermittent; coordinating a coastal pickup is more difficult.'},
 {source:'air',delta:8,text:'Visibility is reduced; arranging air transfer is more difficult this round.'},
 {source:'shelter',delta:-5,text:'Local volunteers have made inland refuge preparations easier this round.'},
 {source:'rescue',delta:-6,text:'The radio operator has a clearer connection, making rescue coordination easier.'},
 {source:'ferry',delta:-5,text:'A harbor crew has time to help, making vessel preparations easier this round.'},
 {source:'air',delta:-5,text:'A clearer weather window is making air arrangements easier.'},
 {source:'shelter',delta:6,text:'Local refuge inspections are slowing inland safety arrangements.'}
];
const CONTENT={
 routes:ISLAND_ROUTES.map(r=>({...r,assist:['ferry','rescue'].includes(r.id)?'equipment':'supplies'})),npcs:ISLAND_NPCS,alternatives:ISLAND_ALTERNATIVES,conditions:ISLAND_CONDITIONS,
 visible:['captain','director'], // who everyone knows about from the start
 stockFloor:{mechanic:{equipment:2},director:{supplies:2}}, // someone always has a little to trade
 leads:['The ferry crew accepts equipment as practical help repairing the vessel.','The radio operator can help coordinate a rescue pickup if communications are restored.','Supplies can assist preparations for air transfer.','Supplies can assist preparations for the high-ground refuge.'],
 // Passage is not the same thing everywhere. A ticket or a plane seat is yours to hand on; a name on a list or a bed is not.
 passes:{ferry:{name:'ferry ticket',hand:true},rescue:{name:'spot on the pickup list',hand:false,why:'The radio operator keeps that list. Ask them to put another name on it.'},air:{name:'plane seat',hand:true},shelter:{name:'refuge bed',hand:false,why:'A bed is given to a person. Supplies used at the refuge make more beds.',growsWith:'supplies'}},
 // The words the shared rules use for this world's own things. Every other world has to replace each of them.
 vocabulary:['storm','island','way out','ways out','seat','seats','safety'],
 // Words a player might type that mean one of the ways out.
 hints:{rescue:'radio|signal|rescu|mainland',air:'aircraft|plane|runway|airstrip|air',ferry:'boat|ship|vessel|engine|dock|harbor|ferry',shelter:'refuge|high ground|shelter'},
 story:'A storm broke the island. Another one is coming. Get off together before it hits.'
};
// HOW THIS WORLD IS WON: everyone has to be on a way out that is finished and has room for them when the storm arrives.
// How the people who run a way out see someone: work on their way out, having met them, and a kept word all count.
// A broken promise counts against. This is what decides who boards when there are more people than seats.
export const standingWith=(route,p)=>(route.contributors?.[p.id]??0)+(p.contacts?.includes(route.npc)?2:0)+p.events.filter(e=>e.type==='fulfilled').length-2*p.events.filter(e=>e.type==='broken').length;
export function seatOrder(room,route,roll){
 const claim=room.players.filter(p=>p.plan===route.id),byRight=(route.reserved??[]).map(x=>claim.find(p=>p.id===x.player)).filter(Boolean),rest=claim.filter(p=>!byRight.includes(p));
 for(let i=rest.length-1;i>0;i--){const j=Math.min(i,Math.floor(roll()/100*(i+1)));[rest[i],rest[j]]=[rest[j],rest[i]]}
 if((room.rules??1)>=3)rest.sort((a,b)=>standingWith(route,b)-standingWith(route,a)); // the shuffle above settles ties
 return [...byRight,...rest];
}
// Who made it. Pushing aboard without a place never works by force: the way out is held until that person is off, and leaves one short.
function outcome(room,roll,{holdsSeat,record}){
 const made=new Set(),live=(room.rules??1)>=3;
   for(const r of room.routes){if(r.progress<r.required)continue;
     const pushers=live?room.players.filter(p=>p.plan===r.id&&p.pushing===r.id&&!holdsSeat(r,p)):[];
     for(const p of pushers){record(p,{type:'broken',round:room.round});record(p,{type:'pushed',round:room.round,target:r.id})}
     if(pushers.length)r.held=pushers.map(p=>p.character?.name??p.name);
     seatOrder(room,r,roll).filter(p=>!pushers.includes(p)).slice(0,Math.max(0,r.capacity-(pushers.length?1:0))).forEach(p=>made.add(p.id));}
 return made;
}
export const ISLAND={...CONTENT,id:'island',id:'island',label:'World: Island-001',name:'Island Storm',line:'A storm-hit island. Get everyone off before the next one.',price:0,goal:'Get everyone onto a way out that is finished and has room for them.',outcome,seatOrder,standingWith};
