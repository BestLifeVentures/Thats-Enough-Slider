// Content approved for the first games; balance and art remain editable.
// Identity, age and heritage are never inputs to the resolution engine.
export const CAPABILITIES=['Reasoning','Creativity','Communication','Resourcefulness','Discernment','Execution'];
export const PERSONALITY=['Adaptability','Confidence','Patience','Trust','Assertiveness','Composure'];
export const MOTIVATIONS=['Freedom','Security','Connection','Discovery','Recognition','Contribution'];
const entries=[
 {id:'core-0',name:'Kai',slug:'kai',c:[80,47,45,72,68,48],p:[70,45,60,35,66,58],m:[92,48,64,74,36,53],coin:250,styles:['Analyzing','Altering'],background:'Moved between households growing up and learned to solve problems with whatever was available. Now works short contracts and travels by choice. On the island between jobs. Values freedom and finding his own way.',development:'Discovering that selectively relying on others can create more options, not fewer.'},
 {id:'core-1',name:'Maya',slug:'maya',c:[52,61,86,50,55,56],p:[58,72,43,68,65,59],m:[45,47,89,59,70,66],coin:400,styles:['Promoting','Coordinating'],background:'Grew up in a household that regularly welcomed guests and turned her talent for making newcomers feel welcome into an event-organizing career. On the island for a canceled gathering. Values connection and acknowledgment.',development:'Establishing boundaries without fearing a loss of connection.'},
 {id:'core-2',name:'Ellis',slug:'ellis',c:[42,53,48,41,50,46],p:[55,76,40,60,74,60],m:[73,81,45,38,87,49],coin:800,styles:['Setting','Promoting'],background:'Raised with the financial stability and opportunities of a successful family business. Just beginning to make independent choices as a young adult, he came to the island during a family investment trip. Values recognition, independence and security.',development:'Developing his own competence and credibility beyond financial influence.'},
 {id:'core-3',name:'Joe',slug:'joe',c:[54,76,42,83,50,81],p:[65,55,69,38,46,67],m:[53,72,46,83,42,74],coin:40,styles:['Constructing','Delivering'],background:'A neighbor taught her to repair discarded objects. She eventually opened a small independent repair business and takes pride in finding workable solutions with limited resources. On the island for a maintenance contract.',development:'Delegating and communicating what she needs.'},
 {id:'core-4',name:'Austin',slug:'austin',c:[75,45,51,50,87,59],p:[48,55,81,37,43,69],m:[44,92,57,79,43,51],coin:350,styles:['Analyzing','Sustaining'],background:'Volunteered backstage when young and spent decades as a theater stage manager. Learned to anticipate small problems and stay composed during disruptions. Retired and finally taking a long-planned trip. Values security and discovery.',development:'Acting even before every detail is known.'},
 {id:'core-5',name:'Fiona',slug:'fiona',c:[56,57,70,50,56,71],p:[81,47,57,73,57,69],m:[77,52,70,48,40,93],coin:300,styles:['Coordinating','Sustaining'],background:'Helped build a neighborhood organization where people exchanged time, tools and assistance. Became skilled at getting the right people in the right places but often postponed her own ambitions. On the island visiting a friend.',development:'Giving her own priorities equal consideration and asking for help.'},
 {id:'christmas-0',name:'Santa',slug:'santa',c:[53,61,82,54,58,52],p:[62,63,71,76,42,63],m:[46,60,93,44,59,85],coin:520,styles:['Promoting','Coordinating'],background:'Treasured the handmade gifts she received at neighborhood holiday gatherings. Eventually established a volunteer gift-drive organization and became skilled at mobilizing people and resources. On the island coordinating a seasonal delivery.',development:'Becoming comfortable receiving care, not just providing it.'},
 {id:'christmas-1',name:'Elf',slug:'elf',c:[61,80,43,79,49,74],p:[49,67,85,44,53,68],m:[64,61,50,91,78,50],coin:180,styles:['Constructing','Sustaining'],background:'Wanted to make a wooden train as a child, learned from an older craftsperson and eventually opened a beloved independent toy shop. On the island delivering an order. Values discovery, recognition and craftsmanship.',development:'Knowing when a good solution delivered now is better than a perfect one delivered too late.'}
];
// ---- The ten (continuous play). Starting points, not ceilings: every number below develops with the life that owns it. ----
// Order of numbers: capabilities, personality, motivations as in the lists above; work styles as in STYLES.
// A defining skill is never a button. It is a small, bounded lean inside rules everyone plays by:
//   odds: points added to the chance of one kind of action (all of a character's leans together never pass +10)
//   styleOdds: the same, when the work is of that style · bigJobs: on jobs of size 2 or 3 · team: when others work the same way out
//   weather: how much of a harder-right-now condition still bites (1 = all of it) · steady: how much wider "partly worked" is
//   develop: how much more a reflection or a practice teaches · learnFromFailure: how much more a failed try teaches
//   findOnPartial: a search that partly worked can still turn up an opportunity · energy.all: the cost of everything (0.92 = 8% less)
export const STYLES=['Setting','Constructing','Altering','Promoting','Delivering','Sustaining','Analyzing','Coordinating'];
// The people who live in a world: their pictures, by the short name in the world's own file.
export const localArt=art=>art?ART+'Locals/'+art+'.png':null;
const ART='https://res.cloudinary.com/dj0spw2w8/image/upload/f_auto,q_auto,w_640,c_limit/BLV%20Assets/Jive%20Life/';
const TEN=[
 {id:'origin-mushroom',name:'Mushroom',art:'Origins/mushroom-evolved.png',c:[58,82,56,62,74,43],p:[83,49,66,63,43,78],m:[84,48,67,90,42,65],w:[73,57,84,60,43,60,75,45],coin:300,
  skill:{name:'Choose Your Story',explain:'learns more from reflecting, and from what goes wrong',develop:1.5,learnFromFailure:2},
  background:'Mushroom has started over more than once: a closed workshop, a move across the country, a season of odd jobs that turned into a small living. Each time something else grew where the old plan had been. Mushroom came to the island to think, on modest savings, and has a habit of asking what a setback might be good for.',
  development:'Turning a good insight into something finished, and saying what Mushroom wants out loud.'},
 {id:'origin-toaster',name:'Toaster',art:'Origins/toaster-evolved.png',c:[60,44,46,75,61,76],p:[62,57,84,51,46,80],m:[82,89,49,55,39,64],w:[44,83,74,43,76,85,59,60],coin:250,
  skill:{name:'Manage Energy',explain:'gets everything done faster',energy:{all:.92},time:.85},
  background:'Toaster has worked long shifts on thin margins for years, and learned to get a full day out of half a tank. Nothing is wasted, nothing is rushed, and the job is still done by evening. Toaster came to the island on a short maintenance contract and brought exactly what the work needed.',
  development:'Trying an idea that is not yet proven, and asking other people to come along.'},
 {id:'origin-otter',name:'Otter',art:'Origins/otter-evolved.png',c:[59,58,88,60,73,44],p:[66,79,53,83,70,57],m:[64,81,91,54,67,61],w:[60,43,58,88,60,45,63,85],coin:500,
  skill:{name:'Negotiate',explain:'better odds when making arrangements with locals',odds:{contact:7,acquire:7,passage:7},stages:{win:7}},
  background:'Otter grew up around a market stall and has been trading favors, goods and introductions ever since. Otter does well because both sides usually leave pleased. A run of good seasons paid for this trip, which was meant to be a holiday.',
  development:'Finishing a job alone, without an arrangement to lean on.'},
 {id:'origin-cactus',name:'Cactus',art:'Origins/cactus-evolved.png',c:[60,45,84,57,63,72],p:[56,84,44,43,91,64],m:[91,58,49,55,84,57],w:[85,44,60,87,62,43,58,60],coin:350,
  skill:{name:'Speak Up',explain:'better odds when asking locals for access or a fairer arrangement',odds:{passage:9,contact:5},stages:{gather:7,win:3}},
  background:'Cactus learned early that nobody else was going to ask on Cactus\'s behalf. Years of contract work, and of walking away from bad contracts, left a steady income and a reputation for saying the uncomfortable thing first. Cactus is on the island because the last job ended on Cactus\'s terms.',
  development:'Waiting a little longer, and staying close to people through a disagreement.'},
 {id:'origin-owl',name:'Owl',art:'Origins/owl-evolved.png',c:[88,58,43,56,87,45],p:[49,63,88,42,52,84],m:[57,85,46,93,48,61],w:[76,44,58,42,59,75,91,60],coin:450,
  skill:{name:'Think Critically',explain:'better odds when investigating or checking a claim',odds:{discover:9,protect:4},stages:{size:9}},
  background:'Owl spent a career checking other people\'s figures before anything was built on them, and was right often enough to retire comfortably. Owl reads the notice board, then the small print under it. The trip was planned for two years.',
  development:'Acting before every detail is known, and changing course without a full review.'},
 {id:'origin-fox',name:'Fox',art:'Origins/fox-evolved.png',c:[73,78,60,76,77,34],p:[81,78,40,47,69,57],m:[88,45,54,94,73,46],w:[77,43,87,76,45,42,85,59],coin:400,
  skill:{name:'Spot Opportunities',explain:'finds overlooked options more often, and reads new ideas well',odds:{discover:6,invent:8},stages:{size:5,design:5},findOnPartial:true},
  background:'Fox has started six ventures and sold two. Money arrives in bursts and leaves the same way. Fox notices the unlocked side door, the unused truck, the person nobody has asked yet, and came to the island following a rumor about cheap waterfront.',
  development:'Staying with one thing until it is finished.'},
 {id:'origin-robot',name:'Robot',art:'Origins/robot-evolved.png',c:[77,43,45,59,74,88],p:[46,65,87,53,49,86],m:[48,84,52,60,57,92],w:[59,76,44,32,89,87,76,60],coin:350,
  skill:{name:'Stay Focused',explain:'better odds on big jobs, and fewer jobs that come to nothing',bigJobs:4,steady:8,stages:{build:6}},
  background:'Robot has kept the same schedule for eleven years: checks at seven, repairs by noon, log closed at five. Things Robot is responsible for work. Robot is on the island servicing the harbor pumps and has not yet missed a day.',
  development:'Trying an approach with no manual, and telling people what Robot needs from them.'},
 {id:'origin-octopus',name:'Octopus',art:'Origins/octopus-evolved.webp',c:[61,84,60,85,46,45],p:[92,76,46,59,57,65],m:[92,43,64,88,54,59],w:[44,76,91,60,59,44,61,85],coin:300,
  skill:{name:'Adapt',explain:'bad conditions bite half as hard, and odd plans go better',weather:.5,odds:{improvise:8},stages:{design:7}},
  background:'Octopus has been a cook, a deckhand, a stage rigger and a courier, sometimes in the same year. When a plan stops fitting, Octopus is already rebuilding it from what is in reach. Octopus arrived on the island with one bag and no return ticket.',
  development:'Checking before trusting, and doing the same thing well twice.'},
 {id:'seasonal-santa',name:'Santa',art:'Seasonal/santa-evolved.webp',seasonal:true,c:[59,62,87,60,48,75],p:[67,81,70,86,58,66],m:[53,65,94,46,68,95],w:[76,44,43,89,60,61,44,91],coin:600,
  skill:{name:'Mobilize',explain:'better odds when others are working the same way out, and when organizing something new',team:4,odds:{activate:8},stages:{board:8}},
  background:'Santa has run the same winter gift drive for decades and knows every volunteer, donor and delivery driver by name. Give Santa a hall and a list and a hundred people will turn up. Santa is on the island overseeing a seasonal delivery, with the drive\'s funds in hand.',
  development:'Building something alone, and choosing between two good causes.'},
 {id:'seasonal-elf',name:'Elf',art:'Seasonal/elf-evolved.webp',seasonal:true,c:[58,76,45,86,47,80],p:[63,56,84,55,48,79],m:[52,69,57,75,84,91],w:[43,92,85,32,76,76,60,44],coin:200,
  skill:{name:'Construct',explain:'better odds when building, repairing or repurposing',stages:{build:7,design:4}},
  background:'Elf learned the bench from an old toymaker and now runs a small shop where nothing leaves until it is right. Offcuts become parts; broken things become better things. Elf came to the island to deliver one order by hand.',
  development:'Explaining the work to a crowd, and handing parts of it to others.'}
];
function makeTen(d){return {id:d.id,name:d.name,portrait:d.art?ART+d.art:null,collection:d.seasonal?'Seasonal':'Origins',unapproved:false,capabilities:numbered(CAPABILITIES,d.c),personality:numbered(PERSONALITY,d.p),motivations:numbered(MOTIVATIONS,d.m),workStyles:numbered(STYLES,d.w),styles:STYLES.map((k,i)=>[k,d.w[i]]).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([k])=>k),skill:structuredClone(d.skill),...(d.skill.energy?{energy:{...d.skill.energy}}:{}),startingCoin:d.coin,background:d.background,development:d.development,contentVersion:2}}
export const tenProfiles=(seasonal=false)=>TEN.filter(d=>seasonal||!d.seasonal).map(makeTen);
const numbered=(keys,values)=>Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
function make(d){return {id:d.id,name:d.name,portrait:'/art/characters/'+d.slug+'.webp',collection:d.id.startsWith('christmas')?'Christmas':'Core',unapproved:false,capabilities:numbered(CAPABILITIES,d.c),personality:numbered(PERSONALITY,d.p),motivations:numbered(MOTIVATIONS,d.m),styles:[...d.styles],startingCoin:d.coin,background:d.background,development:d.development,contentVersion:1}}
export function template(id){
 const d=entries.find(x=>x.id===id);if(d)return make(d);
 const t=TEN.find(x=>x.id===id);if(t)return makeTen(t);
 const seat=/^seat-([0-5])$/.exec(id??'');
 if(seat){const base=makeTen(TEN[Number(seat[1])]);return {...base,id,name:'Guest '+(Number(seat[1])+1),portrait:null,collection:'Guest',unapproved:true,skill:null,energy:undefined,background:'An extra seat for bigger tables.',development:'Explore how this life develops through your own choices.'}}
 const guest=/^guest-([0-5])$/.exec(id??'');
 if(guest){const base=make(entries[Number(guest[1])]);return {...base,id,name:'Guest '+(Number(guest[1])+1),portrait:null,collection:'Guest',unapproved:true,background:'An extra seat for bigger tables.',development:'Explore how this life develops through your own choices.'}}
 return null;
}
// Games on the round rules keep the people they began with. Every new game is played with the ten.
export function availableProfiles(christmas=false,ten=false){if(ten)return [...tenProfiles(christmas),...Array.from({length:6},(_,i)=>template('seat-'+i))];return [...entries.filter(d=>christmas||d.id.startsWith('core-')).map(d=>make(d)),...Array.from({length:6},(_,i)=>template('guest-'+i))]}
// What a player may read before choosing: the story and the three charts. Shown on phones in the lobby, never on the shared screen.
const top=(o,n)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k])=>k);
// A character in a few plain sentences, written from the numbers it has NOW. A new character reads as its sheet does;
// a life that has been played and has changed reads as what it has become. Nothing here is stored.
const DOES={Reasoning:'working things out',Creativity:'coming up with ideas',Communication:'talking people round',Resourcefulness:'making do with what is at hand',Discernment:'reading people and situations',Execution:'getting a job finished'};
const IS={Adaptability:'adaptable',Confidence:'confident',Patience:'patient',Trust:'trusting',Assertiveness:'assertive',Composure:'calm under pressure'};
const WANTS={Freedom:'freedom',Security:'security',Connection:'connection with people',Discovery:'discovering things',Recognition:'being recognized',Contribution:'being useful to others'};
const WORK={Setting:'planning and directing',Constructing:'building',Altering:'repairing and adapting',Promoting:'persuading',Delivering:'finishing and delivering',Sustaining:'keeping things going',Analyzing:'investigating',Coordinating:'organizing people'};
const ranked=o=>Object.entries(o??{}).sort((a,b)=>b[1]-a[1]).map(([k])=>k);
export function summaryOf(c){
 if(!c?.capabilities)return '';
 const cap=ranked(c.capabilities),per=ranked(c.personality),mot=ranked(c.motivations),sty=c.workStyles?ranked(c.workStyles):[],n=c.name;
 return [n+' is best at '+DOES[cap[0]]+' and '+DOES[cap[1]]+', and least sure when '+DOES[cap.at(-1)]+'.',
  'By nature '+IS[per[0]]+' and '+IS[per[1]]+', less '+IS[per.at(-1)]+'.',
  'Cares most about '+WANTS[mot[0]]+' and '+WANTS[mot[1]]+'.',
  sty.length?'Quickest at '+WORK[sty[0]]+' and '+WORK[sty[1]]+'; slowest at '+WORK[sty.at(-1)]+'.':''].filter(Boolean).join(' '); // the defining skill is shown on its own line beside the name
}
export const lobbyDetails=c=>({summary:summaryOf(c),skill:c.skill?{name:c.skill.name,explain:c.skill.explain}:null,workStyles:c.workStyles??null,name:c.name,portrait:c.portrait??null,collection:c.collection,background:c.background,development:c.development,coin:c.startingCoin,styles:[...c.styles],strengths:top(c.capabilities,3),nature:top(c.personality,2),cares:top(c.motivations,2),charts:{capabilities:c.capabilities,personality:c.personality,motivations:c.motivations}});
export function publicIdentity(c){return c?{skill:c.skill?{name:c.skill.name,explain:c.skill.explain}:undefined,id:c.id,name:c.name,portrait:c.portrait??null,collection:c.collection??'Guest',unapproved:!!c.unapproved}:null}
// Replace only standard content metadata when a legacy test life is continued.
// Preserve the trained attributes, work styles, level, prior wealth and history.
export function currentIdentity(c,id){
 const next=template(id);if(!next)return structuredClone(c);
 const {id:newId,name,portrait,collection,unapproved,startingCoin,background,development,contentVersion,skill,energy}=next;
 // What a life has trained stays its own. What the character is (name, picture, story, defining skill, starting Coin) follows the current sheet.
 return {...structuredClone(c),id:newId,name,portrait,collection,unapproved,startingCoin,background,development,contentVersion,...(skill?{skill,energy}:{})};
}
