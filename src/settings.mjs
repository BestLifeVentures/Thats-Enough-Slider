// A world is a story told on the same rules: its own places, its own people, its own words for what is at stake.
// The rules never name a world. They know four things to get ready, the people who run them, and a deadline.
// The first world (the island) is written into the rules' own wording; every other world says what to call each thing.
const edge=s=>(/^[A-Za-z]/.test(s)?'(?<![A-Za-z])':'')+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(/[A-Za-z]$/.test(s)?'(?![A-Za-z])':'');
const CHRISTMAS_WORDS=[
 // Whole lines first: the longest match at a place wins.
 ['A storm broke the island. Another one is coming. Get off together before it hits.','A blizzard shut the North Pole down on Christmas Eve. Every town is waiting on presents. Get them all out together before launch.'],
 ['A storm broke the island.','A blizzard shut the North Pole down.'],
 ['The ferry won’t sail. The radio is dead. The runway is buried.','The sleigh is grounded. The lines are down. The runway is buried.'],
 ["The ferry won't sail. The radio is dead. The runway is buried.",'The sleigh is grounded. The lines are down. The runway is buried.'],
 ['Another storm is coming, and nobody can leave.','Launch is tonight, and nothing can go out.'],
 ['The storm tore up the harbor, killed the radio and buried the runway. Nobody can leave yet.','The blizzard grounded the sleigh, cut the lines and buried the runway. Nothing can go out yet.'],
 ['The storm tore up the harbor, killed the radio and buried the runway.','The blizzard grounded the sleigh, cut the lines and buried the runway.'],
 ['Get off, or get left behind. The more people who make it, the better everyone does.','Get your town’s presents out, or leave them behind. The more towns that get theirs, the better everyone does.'],
 ['ways off. None of them work.','delivery runs. None of them work.'],
 ['Fix one together. Seats are limited, so not everyone may fit.','Fix one together. Spots are limited, so not every town’s load may fit.'],
 ['people are stuck here.','people, each with one town’s presents.'],
 ['Say which way out this helps: the ferry, the rescue, the air transfer or the refuge.','Say which delivery run this helps: the sleigh, the relay depots, the cargo plane or the sled teams.'],
 ['“I help with the ferry”','“I help with the sleigh”'],['“We build a raft from the barn”','“We borrow the snowmobiles”'],
 ['The ferry crew accepts equipment as practical help repairing the vessel.','The sleigh crew accepts equipment as practical help repairing the sleigh.'],
 ['The radio operator can help coordinate a rescue pickup if communications are restored.','The dispatcher can help arrange a depot hand-off once the lines are restored.'],
 ['Supplies can assist preparations for air transfer.','Supplies can assist preparations for the cargo plane.'],
 ['Supplies can assist preparations for the high-ground refuge.','Supplies can assist preparations for the sled teams.'],
 ['A storm is coming. Get your character onto a way out that is','Launch is tonight. Get your town’s presents onto a delivery run that is'],
 ['for them before it hits.','for them before launch.'],
 ['A personal goal, on top of getting off the island.','A personal goal, on top of getting your town’s presents out.'],
 ['Leave by a way out you helped fix','Send your presents on a delivery run you helped fix'],
 ['Everyone made it.','Every town got its presents.'],
 ['Nobody reached safety.','No presents went out.'],
 ['Did not reach safety','Presents did not go out'],
 ['reached safety','got their presents out'],
 ['gets people to safety','gets presents delivered'],
 ['Paths to safety','Delivery runs'],
 ['safety plan','delivery run'],['safety route','delivery run'],['safety option','delivery run'],
 ['Nobody can leave yet','Nothing can go out yet'],
 ['Room for everyone to leave','Room for every town’s load'],
 ['Room to leave','Room on the runs'],
 ['can leave','can go out'],
 ['plan who leaves, when and how','plan which loads go, when and how'],
 ['plan who leaves and how','plan which loads go and how'],
 ['left by the','sent presents on the'],
 ['was left waiting for the','had presents left waiting for the'],
 ['Promised seats board first.','Promised spots load first.'],
 // The deadline.
 ['Storm arrives in','Launch in'],['Storm in','Launch in'],
 ['When the storm hits','At launch time'],
 ['Before the storm','Before launch'],['before the storm','before launch'],['until the storm','until launch'],
 ['The storm is on its way.','Launch is tonight.'],
 ['The storm is coming','Launch is coming'],['the storm is coming','launch is coming'],
 ['The storm is here','Launch time is here'],
 ['the storm is over','launch is over'],
 ['The storm is about','Launch is about'],
 ['The storm','Launch time'],['the storm','launch time'],
 // The place and what it holds.
 ['ISLAND NEWS','NORTH POLE NEWS'],['Island News','North Pole News'],
 ['On the island','At the North Pole'],['on the island','at the North Pole'],
 ['The island’s own people','The North Pole’s own people'],["The island's own people",'The North Pole’s own people'],
 ['The island','The North Pole'],['the island','the North Pole'],
 ['Ways out','Delivery runs'],['ways out','delivery runs'],['Way out','Delivery run'],['way out','delivery run'],
 ['More seats','More seats'],['THE LAST DEPARTURE','CHRISTMAS AT THE NORTH POLE'],
 ['Seats','Spots'],['seats','spots'],['Seat','Spot'],['seat','spot']
];
// World 001. Everything that is the island and not the game: its ways out, its people, what can be found, what goes wrong.
const ISLAND_ROUTES=[
 {id:'ferry',name:'Harbor ferry',description:'Restore the vessel and obtain passage.',npc:'captain',required:5,cap:0},
 {id:'rescue',name:'Coast rescue',description:'Restore contact and coordinate a rescue pickup.',npc:'radio',required:4,cap:0},
 {id:'air',name:'Air transfer',description:'Arrange an aircraft with a usable landing window.',npc:'pilot',required:5,cap:0},
 {id:'shelter',name:'High-ground refuge',description:'Secure a protected refuge until mainland rescue arrives.',npc:'director',required:4,cap:0}
];
const ISLAND_NPCS=[
 {id:'captain',role:'Ferry captain',interest:'A working vessel and passenger safety'},
 {id:'radio',role:'Radio operator',interest:'Reliable communications'},
 {id:'pilot',role:'Pilot',interest:'A confirmed safe landing window and supply support'},
 {id:'director',role:'Harbor director',interest:'Reliable arrangements for the community'},
 {id:'merchant',role:'Merchant',interest:'A fair exchange and future business',at:'shelter'},
 {id:'mechanic',role:'Mechanic',interest:'Useful equipment and supplies',at:'ferry'}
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
const ISLAND={
 routes:ISLAND_ROUTES.map(r=>({...r,assist:['ferry','rescue'].includes(r.id)?'equipment':'supplies'})),npcs:ISLAND_NPCS,alternatives:ISLAND_ALTERNATIVES,conditions:ISLAND_CONDITIONS,
 visible:['captain','director'], // who everyone knows about from the start
 stockFloor:{mechanic:{equipment:2},director:{supplies:2}}, // someone always has a little to trade
 leads:['The ferry crew accepts equipment as practical help repairing the vessel.','The radio operator can help coordinate a rescue pickup if communications are restored.','Supplies can assist preparations for air transfer.','Supplies can assist preparations for the high-ground refuge.'],
 // Passage is not the same thing everywhere. A ticket or a plane seat is yours to hand on; a name on a list or a bed is not.
 passes:{ferry:{name:'ferry ticket',hand:true},rescue:{name:'spot on the pickup list',hand:false,why:'The radio operator keeps that list. Ask them to put another name on it.'},air:{name:'plane seat',hand:true},shelter:{name:'refuge bed',hand:false,why:'A bed is given to a person. Supplies used at the refuge make more beds.',growsWith:'supplies'}},
 story:'A storm broke the island. Another one is coming. Get off together before it hits.'
};
export const SETTINGS={
 island:{...ISLAND,id:'island',label:'World: Island-001',name:'Island Storm',line:'A storm-hit island. Get everyone off before the next one.',price:0},
 // Not playable yet. What is below is a first sketch on the island's rules (four runs); the real one is a single all-or-nothing delivery.
 christmas:{id:'christmas',label:'World: Christmas-001',name:'Toys, Toys, Toys',soon:true,line:'A blizzard on Christmas Eve. Get every town’s presents out before launch.',price:3000,freeUntil:'2027-01-02',
  story:'A blizzard shut the North Pole down on Christmas Eve. Every town is waiting on presents. Get them all out together before launch.',
  routes:{
   ferry:{name:'Main sleigh',description:'Repair the big sleigh and get loads cleared to fly.'},
   rescue:{name:'Relay depots',description:'Restore the lines and arrange hand-offs at the southern depots.'},
   air:{name:'Cargo plane',description:'Arrange a cargo flight with a clear weather window.'},
   shelter:{name:'Sled teams',description:'Line up sled teams to carry loads to the nearest towns.'}},
  npcs:{
   captain:{role:'Sleigh chief',interest:'A sound sleigh and a safe flight'},
   radio:{role:'Dispatcher',interest:'Clear lines to every depot'},
   pilot:{role:'Cargo pilot',interest:'A confirmed weather window and ground support'},
   director:{role:'Workshop director',interest:'Fair arrangements for every town'},
   merchant:{role:'Storekeeper',interest:'A fair exchange and future business'},
   mechanic:{role:'Sleigh mechanic',interest:'Useful equipment and supplies'}},
  alternatives:{
   'service-launch':{name:'Spare sleigh',description:'A spare sleigh can be readied for a small supervised run.'},
   'coastal-patrol':{name:'Ranger patrol',description:'A nearby ranger crew may carry a load if contact is established.'},
   'survey-airstrip':{name:'Ice airstrip',description:'A second landing strip on the ice may take a small flight after clearance.'},
   'community-hall':{name:'Village post office',description:'The village post office may send loads out with the morning mail.'},
   workboat:{name:'Snow tractor',description:'A working tractor crew may offer one more supervised haul.'},
   'inland-station':{name:'Rail siding',description:'A rail siding may take loads once its arrangements are secured.'}},
  conditions:{'ferry7':'Safety checks are making work on the sleigh more difficult for now.','rescue8':'The lines are cutting in and out; arranging a depot hand-off is more difficult.','air8':'Visibility is poor; arranging the cargo flight is more difficult for now.','shelter-5':'Volunteers have made the sled teams easier to line up for now.','rescue-6':'The dispatcher has a clearer line, making depot hand-offs easier.','ferry-5':'A sleigh crew has time to help, making work on the sleigh easier for now.','air-5':'A clearer weather window is making the cargo flight easier to arrange.','shelter6':'Trail checks are slowing the sled teams.'},
  hints:{ferry:'sleigh|runner|harness|reindeer',rescue:'depot|relay|dispatch|phone|lines',air:'plane|cargo|runway|flight',shelter:'sled|dog|team|trail'},
  locals:{captain:'chief',radio:'dispatcher',merchant:'storekeeper'},
  words:CHRISTMAS_WORDS,
  ai:`THE SETTING HAS CHANGED. This game is "Christmas at the North Pole", not the island. A blizzard has shut down a working North Pole on Christmas Eve. Each player's character is responsible for one town's presents and has to get them onto a delivery run that is ready and has a spot for them before launch tonight. Keep it believable: real people, weather, machines and logistics, no magic.
Everywhere these instructions say island, storm, way out, safety, seat, leaving or escaping, mean instead: the North Pole, launch (the deadline), delivery run, presents delivered, spot, a town's presents going out. Never mention an island, a storm, a ferry, a harbor or a rescue.
The ids stay exactly as listed and now mean: ferry = the Main sleigh (sleigh, runners, harness, reindeer, the Sleigh chief); rescue = the Relay depots (phone lines, dispatch, hand-offs, the Dispatcher); air = the Cargo plane (runway, fuel, weather window, the Cargo pilot); shelter = the Sled teams (dogs, trails, nearby towns, the Workshop director). Use the names given in the facts.`}
};
export const settingOf=room=>SETTINGS[room?.setting]??SETTINGS.island;
// What a world is made of. A world that does not say otherwise uses the first world's shape, renamed by dress().
export const contentOf=room=>{const s=settingOf(room),base=SETTINGS.island;return {routes:Array.isArray(s.routes)?s.routes:base.routes,npcs:Array.isArray(s.npcs)?s.npcs:base.npcs,alternatives:Array.isArray(s.alternatives)?s.alternatives:base.alternatives,conditions:Array.isArray(s.conditions)?s.conditions:base.conditions,visible:s.visible??base.visible,stockFloor:s.stockFloor??base.stockFloor,leads:s.leads??base.leads,passes:s.passes??base.passes,story:s.story??base.story}};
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
