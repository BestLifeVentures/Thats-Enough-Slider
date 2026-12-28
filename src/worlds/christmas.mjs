// World: Christmas-001 • Toys, Toys, Toys.
// One delivery out of the North Pole on Christmas Eve. Nobody is stranded and nobody needs a seat: the whole table
// is judged on one delivery. Change this file and only this world changes.
const ROUTES=[
 {id:'letters',name:'Letters office',description:'Sort the letters and work out what each town asked for.',npc:'clerk',required:4,assist:'supplies',measure:'correct',shape:{size:2.5,win:1.5,gather:1,design:1.5,build:1,board:1.5}},
 {id:'shop',name:'Toy shop',description:'Get the benches running and the toys built.',npc:'foreman',required:5,assist:'equipment',measure:'delivered',shape:{size:1,win:1.5,gather:2,design:1,build:2,board:1}},
 {id:'bench',name:'Test bench',description:'Check every toy works before it is wrapped.',npc:'tester',required:4,assist:'equipment',measure:'working',shape:{size:1,win:1,gather:1.5,design:2,build:1.5,board:1}},
 {id:'sleigh',name:'Sleigh and route',description:'Ready the sleigh and plan a route that can be flown tonight.',npc:'stable',required:5,assist:'supplies',measure:'onTime',shape:{size:1,win:1.5,gather:1,design:1,build:1,board:2}}
];
const NPCS=[
 {id:'clerk',name:'Pip',art:'pip',kind:'penguin',manner:'tidy and exact; reads every letter twice',wont:'guess what a town wants',role:'Letters clerk',interest:'Every letter read and nothing guessed',words:'clerk|letters clerk'},
 {id:'foreman',name:'Bjorn',art:'bjorn',kind:'polar bear',manner:'big, fair and steady; cannot stand queue jumpers',wont:'move one order ahead for a favor',role:'Shop foreman',interest:'Benches running and no order jumped unfairly',words:'foreman'},
 {id:'tester',name:'Sable',art:'sable',kind:'arctic fox',manner:'sharp-eyed; lets nothing slide',wont:'pass a toy that does not work',role:'Toy tester',interest:'Nothing leaves that does not work',words:'tester'},
 {id:'stable',name:'Juniper',art:'juniper',kind:'reindeer',manner:'patient, protective of the herd',wont:'send tired reindeer out',role:'Stable master',interest:'Rested reindeer and a sound sleigh',words:'stable master'},
 {id:'weather',name:'Frost',art:'frost',kind:'snowman',manner:'stands outside all day and never hurries',wont:'promise a window that is not there',role:'Weather watcher',interest:'A clear window and an honest forecast',at:'sleigh',words:'weather watcher|forecaster'},
 {id:'supplier',name:'Tusk',art:'tusk',kind:'walrus',manner:'jovial, and drives a hard bargain',wont:'sell on credit to someone who broke a deal',role:'Supplier',interest:'A fair price and a returning customer',at:'shop',words:'supplier'}
];
const CONDITIONS=[
 {source:'letters',delta:7,text:'A sack of letters got wet; reading them is harder for now.'},
 {source:'shop',delta:8,text:'A bench motor is down; building is harder for now.'},
 {source:'bench',delta:7,text:'The test rig keeps tripping; testing is harder for now.'},
 {source:'sleigh',delta:8,text:'The wind is up; work on the sleigh is harder for now.'},
 {source:'letters',delta:-5,text:'Volunteers are sorting letters, making the list easier for now.'},
 {source:'shop',delta:-6,text:'The night shift came in early, making the benches easier for now.'},
 {source:'bench',delta:-5,text:'Spare batteries turned up, making testing easier for now.'},
 {source:'sleigh',delta:-5,text:'The wind dropped, making work on the sleigh easier for now.'}
];
// HOW THIS WORLD IS WON. Four things are measured, each as a share of the towns:
// delivered (the toy shop), on time (the sleigh and route), the correct present (the letters office), a working present (the test bench).
// A toy that never left cannot be on time, correct or working, so the other three only count for what was delivered.
// Under half, the night is lost. Everyone shares the one result.
export const FLOOR=.5;
export function scoreOf(room){
 const share=m=>{const r=room.routes.find(x=>x.measure===m);return r?Math.max(0,Math.min(1,r.progress/r.required)):0};
 const delivered=share('delivered'),onTime=share('onTime'),correct=share('correct'),working=share('working');
 const rate=delivered*(onTime+correct+working)/3;
 return {delivered,onTime,correct,working,rate,won:rate>=FLOOR};
}
function outcome(room){room.score=scoreOf(room);return new Set(room.score.won?room.players.map(p=>p.id):[])}
// The words the shared rules use for the first world's own things, and what this world says instead. Longest match wins.
const WORDS=[
 ['The storm tore up the harbor, killed the radio and buried the runway. Nobody can leave yet.','The blizzard stopped the benches, soaked the letters and grounded the sleigh. Nothing can go out yet.'],
 ['The storm tore up the harbor, killed the radio and buried the runway.','The blizzard stopped the benches, soaked the letters and grounded the sleigh.'],
 ['A storm broke the island.','A blizzard shut the North Pole down.'],
 ['The ferry won’t sail. The radio is dead. The runway is buried.','The benches are cold. The letters are soaked. The sleigh is grounded.'],
 ["The ferry won't sail. The radio is dead. The runway is buried.",'The benches are cold. The letters are soaked. The sleigh is grounded.'],
 ['Another storm is coming, and nobody can leave.','Launch is tonight, and nothing is ready.'],
 ['Get off, or get left behind. The more people who make it, the better everyone does.','One delivery, one result. The better it goes, the more everyone keeps.'],
 ['ways off. None of them work.','stations. None of them are ready.'],
 ['Fix one together. Seats are limited, so not everyone may fit.','All four feed the one delivery. A weak one drags the whole night down.'],
 ['people are stuck here.','people, one delivery.'],
 ['Say which way out this helps: the ferry, the rescue, the air transfer or the refuge.','Say which station this helps: the letters office, the toy shop, the test bench or the sleigh.'],
 ['“I help with the ferry”','“I help at the toy shop”'],['“I ask the pilot for a seat”','“I ask the supplier for parts”'],['“We build a raft from the barn”','“We borrow the snowmobiles”'],
 ['Pick a way out any time','All four stations feed the one delivery'],['Pick a way out','Get all four ready'],['It has to be finished, with room for you.','A weak station drags the whole delivery down.'],['Lock in your way out. Then see who made it.','The delivery is counted: delivered, on time, correct, working.'],
 ['A storm is coming. Get your character onto a way out that is','Launch is tonight. Get all four stations'],
 ['for them before it hits.','before launch.'],
 ['A personal goal, on top of getting off the island.','A personal goal, on top of the delivery.'],
 ['Leave by a way out you helped fix','Help at a station that finishes'],
 ['Everyone made it.','The delivery went out.'],['Nobody reached safety.','The delivery was lost.'],
 ['Did not reach safety','Delivery lost'],['Reached safety','Delivery made'],['reached safety','made the delivery'],
 ['gets people to safety','gets presents delivered'],['Paths to safety','The delivery'],
 ['safety plan','station'],['safety route','station'],['safety option','station'],
 ['Nobody can leave yet','Nothing can go out yet'],['can leave','can go out'],
 ['plan who leaves, when and how','plan what goes, when and how'],['plan who leaves and how','plan what goes and how'],
 [', and never chose a way out.','.'],['never chose a way out','was there to the end'],
 ['Storm arrives in','Launch in'],['Storm in','Launch in'],['When the storm hits','At launch time'],
 ['Before the storm','Before launch'],['before the storm','before launch'],['until the storm','until launch'],
 ['The storm is on its way.','Launch is tonight.'],['The storm is coming','Launch is coming'],['the storm is coming','launch is coming'],
 ['The storm is here. Nothing more can be built. Choose your way out.','Launch time. Nothing more can be done.'],
 ['The storm is here','Launch time is here'],['the storm is over','launch is over'],['The storm is about','Launch is about'],
 ['The storm','Launch time'],['the storm','launch time'],['A storm','A blizzard'],['a storm','a blizzard'],['storm','blizzard'],['Storm','Blizzard'],
 ['ISLAND NEWS','NORTH POLE NEWS'],['Island News','North Pole News'],
 ['On the island','At the North Pole'],['on the island','at the North Pole'],
 ['The island’s own people','The North Pole’s own people'],["The island's own people",'The North Pole’s own people'],
 ['Search the island','Search the North Pole'],['The island','The North Pole'],['the island','the North Pole'],['island','North Pole'],['Island','North Pole'],
 ['Ways out','Stations'],['ways out','stations'],['Way out','Station'],['way out','station'],
 ['More seats','More seats'],['THE LAST DEPARTURE','TOYS, TOYS, TOYS'],
 ['Seats','Places'],['seats','places'],['Seat','Place'],['seat','place'],['safety','the delivery'],['Safety','The delivery']
];
export const CHRISTMAS={
 id:'christmas',label:'World: Christmas-001',name:'Toys, Toys, Toys',line:'Christmas Eve at the North Pole. One delivery: on time, correct and working.',price:3000,freeUntil:'2027-01-02',
 theme:'ice',noPassage:true,work:.66, // nobody boards anything here: no seats, no tickets, no lock-in
 story:'A blizzard shut the North Pole down on Christmas Eve. One delivery has to go out tonight: every town, on time, the right present, and working.',
 // What the shared screen says out loud at the start, one line per scene.
 opening:(players,names)=>['A blizzard shut the North Pole down. The benches are cold. The letters are soaked. The sleigh is grounded. Launch is tonight, and nothing is ready.',
  players+' people, one delivery. '+names+'.',
  'Four stations, and none of them are ready. All four feed the one delivery. A weak one drags the whole night down.',
  'Launch is tonight. Talk out loud and make deals: that is always free. Your character does one thing at a time, and it costs energy, which comes back. Get all four stations ready before launch. One delivery, one result. The better it goes, the more everyone keeps.'],
 goal:'Get one delivery out: every town, on time, the right present, and working.',
 // Two posts. Whoever holds one names which of its stations comes first, and work there goes better for everyone.
 // Any character can hold a post; the one it was made for is a little better at it.
 posts:[{id:'shop',name:'Runs the toy shop',routes:['shop','bench'],suits:'seasonal-elf',boost:6,suited:9},{id:'delivery',name:'Runs the delivery',routes:['letters','sleigh'],suits:'seasonal-santa',boost:6,suited:9}],
 routes:ROUTES,npcs:NPCS,alternatives:[],conditions:CONDITIONS,visible:['foreman','stable'],stockFloor:{supplier:{equipment:2,supplies:2}},
 leads:['The letters clerk works faster when someone brings supplies for the sorting tables.','The shop foreman takes equipment as real help on the benches.','The toy tester will stay late for someone who brings equipment for the rig.','Supplies help the stable master get the reindeer ready.'],
 // Everyone here works for the one delivery, so who is doing what is always in the open and any job can be joined.
 open:true,
 // This world's abilities: practice at each station, kept by the character for the next game here.
 abilities:{letters:'Letter sorting',shop:'Toy making',bench:'Toy testing',sleigh:'Sleigh and reindeer'},
 // This world's own private offers and small troubles. Each offer pays one player and costs the whole table.
 offers:[
  {npc:'foreman',route:'shop',coin:70,steps:2,ask:'wants a rush order built first, for the shop crew\'s own families',news:'The toy shop crew spent a while on a private order.'},
  {npc:'stable',route:'sleigh',coin:60,steps:2,ask:'wants the reindeer taken out on a private run for a friend before tonight',news:'The reindeer came back tired from a private run.'},
  {npc:'clerk',route:'letters',coin:50,steps:1,ask:'wants one town\'s letters moved to the front, ahead of the sorting',news:'Part of the sorting at the Letters office had to be done over after a private favor.'},
  {npc:'tester',route:'bench',coin:60,steps:2,ask:'wants the test rig lent out for a private project',news:'The test rig was away on a private job for a while.'}],
 troubles:[
  {route:'letters',text:'A sack of letters split open in the snow outside the Letters office.',takes:['Execution','Patience'],style:'Delivering',fixed:'The spilled letters are back inside.',lost:'Some of the spilled letters were lost, and the sorting slipped back.'},
  {route:'shop',text:'The glue pots in the Toy shop froze solid.',takes:['Resourcefulness','Adaptability'],style:'Altering',fixed:'The glue is warm and running again.',lost:'The frozen glue cost the Toy shop a batch of toys.'},
  {route:'bench',text:'The test rig is giving two different answers for the same toy.',takes:['Reasoning','Composure'],style:'Analyzing',fixed:'The test rig reads true again.',lost:'Toys tested on the faulty rig had to be tested again.'},
  {route:'sleigh',text:'Two young reindeer will not go near the harness.',takes:['Communication','Trust'],style:'Promoting',fixed:'The young reindeer are calm and in harness.',lost:'The harnessing ran long, and the sleigh slipped back.'}],
 passes:{},ways:{}, // nothing to board, and no new stations to invent
 hints:{letters:'letters?|wish|list|mail',shop:'toy shop|shop|toys?|workshop',bench:'test|check|rig|quality',sleigh:'sleigh|reindeer|route|runners?|harness|stable'},
 words:WORDS,outcome,scoreOf,floor:FLOOR,
 // A game here pays about 70% of the XP an Island game does (measured with practice players, 2026-12-28: 74 against 107 a game), so it is scaled up to match.
 xpPace:1.4,
 // Each measure: its name once the delivery is counted, and what it really is until then: how far one station has got.
 measures:[['delivered','Delivered','Toys built','shop'],['onTime','On time','Sleigh ready','sleigh'],['correct','Correct present','Letters sorted','letters'],['working','Working present','Toys tested','bench']],
 ai:`THE SETTING HAS CHANGED. This game is "Toys, Toys, Toys", at a working North Pole on Christmas Eve, not the island. A blizzard has shut things down and one delivery has to go out tonight. Nobody is stranded and nobody needs a seat: the whole table shares one result, measured four ways: toys delivered, on time, the correct present, a working present. Keep it believable: real people, weather, machines and logistics. No magic.
Everywhere these instructions say island, storm, way out, safety, seat, leaving or escaping, mean instead: the North Pole, launch (tonight's deadline), station, the delivery, place. Never mention an island, a storm, a ferry, a harbor, a rescue or getting off.
The stations are exactly the ids in the facts: letters = the Letters office (what each town asked for; the Letters clerk); shop = the Toy shop (benches, parts, building; the Shop foreman); bench = the Test bench (does every toy work; the Toy tester); sleigh = the Sleigh and route (reindeer, runners, the route, the weather window; the Stable master). There are no new stations to invent: an idea helps one of these four or the people working on them.`
};
