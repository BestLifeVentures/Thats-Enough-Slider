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
const numbered=(keys,values)=>Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
function make(d){return {id:d.id,name:d.name,portrait:'/art/characters/'+d.slug+'.webp',collection:d.id.startsWith('christmas')?'Christmas':'Core',unapproved:false,capabilities:numbered(CAPABILITIES,d.c),personality:numbered(PERSONALITY,d.p),motivations:numbered(MOTIVATIONS,d.m),styles:[...d.styles],startingCoin:d.coin,background:d.background,development:d.development,contentVersion:1}}
export function template(id){
 const d=entries.find(x=>x.id===id);if(d)return make(d);
 const guest=/^guest-([0-5])$/.exec(id??'');
 if(guest){const base=make(entries[Number(guest[1])]);return {...base,id,name:'Guest '+(Number(guest[1])+1),portrait:null,collection:'Guest',unapproved:true,background:'An extra seat for bigger tables.',development:'Explore how this life develops through your own choices.'}}
 return null;
}
export function availableProfiles(christmas=false){return [...entries.filter(d=>christmas||d.id.startsWith('core-')).map(d=>make(d)),...Array.from({length:6},(_,i)=>template('guest-'+i))]}
// What a player may read before choosing: the story and the three charts. Shown on phones in the lobby, never on the shared screen.
const top=(o,n)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k])=>k);
export const lobbyDetails=c=>({name:c.name,portrait:c.portrait??null,collection:c.collection,background:c.background,development:c.development,coin:c.startingCoin,styles:[...c.styles],strengths:top(c.capabilities,3),nature:top(c.personality,2),cares:top(c.motivations,2),charts:{capabilities:c.capabilities,personality:c.personality,motivations:c.motivations}});
export function publicIdentity(c){return c?{id:c.id,name:c.name,portrait:c.portrait??null,collection:c.collection??'Guest',unapproved:!!c.unapproved}:null}
// Replace only standard content metadata when a legacy test life is continued.
// Preserve the trained attributes, work styles, level, prior wealth and history.
export function currentIdentity(c,id){
 const next=template(id);if(!next)return structuredClone(c);
 const {id:newId,name,portrait,collection,unapproved,startingCoin,background,development,contentVersion}=next;
 return {...structuredClone(c),id:newId,name,portrait,collection,unapproved,startingCoin,background,development,contentVersion};
}
