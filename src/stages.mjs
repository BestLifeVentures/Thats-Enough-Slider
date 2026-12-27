// A way out is not one long repair. It is a run of different kinds of work, and each kind leans on a different pair of
// strengths: one capability and one trait of temperament. All twelve are used exactly once, so no kind of person is the
// only kind that counts. Anyone may try any stage; how well it goes depends on who is doing it.
// Stages are stretches of a way out's work, in order. They are read from its progress, so nothing else has to change.
export const STAGES={
 size:  {doing:'investigating',name:'Investigate',        does:'find out what is wrong',          traits:['Discernment','Patience'],        style:'Analyzing',   verb:'sizes up'},
 win:   {doing:'talking round the people who run',name:'Persuade',     does:'get the people in charge to agree',    traits:['Communication','Confidence'],    style:'Promoting',   verb:'wins people over at'},
 gather:{doing:'gathering materials for',name:'Gather', does:'find and bring the materials',        traits:['Resourcefulness','Assertiveness'],style:'Delivering', verb:'brings what is needed to'},
 design:{doing:'working out a fix for',name:'Design',      does:'figure out how to fix it',       traits:['Creativity','Adaptability'],     style:'Altering',    verb:'works out how to fix'},
 build: {doing:'building on',name:'Build',          does:'do the hands-on work',                         traits:['Execution','Composure'],         style:'Constructing',verb:'builds on'},
 board: {doing:'organizing the leaving at',name:'Organize',does:'plan who leaves, when and how',        traits:['Reasoning','Trust'],             style:'Coordinating',verb:'organizes the leaving at'}
};
// What supplies and equipment can do depends on the kind of work, not on which way out it is.
//   'work' : it does part of the job. If the job works, each unit takes it one step further.
//   'odds' : it helps the job go right (something to offer, something to try it with). Each unit raises the chance.
// Supplies are things that get used up: food, fuel, rope, timber, blankets. Equipment is things you work with: tools, parts, a radio.
export const GOODS_ODDS=8;
const GOODS={size:{},win:{supplies:'odds',equipment:'odds'},gather:{supplies:'work',equipment:'odds'},design:{supplies:'odds',equipment:'work'},build:{supplies:'odds',equipment:'work'},board:{supplies:'work',equipment:'odds'}};
export const goodsAt=key=>GOODS[key]??{};
// Each of the six kinds of work has its own work style, which sets how fast it goes. The other two styles are used
// for things outside the six: Setting for plans and ideas of your own, Sustaining for protecting what is finished.
export const STYLE_WORK=Object.fromEntries(Object.entries(STAGES).map(([k,s])=>[s.style,s.name]));
export const ORDER=['size','win','gather','design','build','board'];
// How the work divides. Every way out needs every kind, in different measure, so different tables suit different ones.
const SHAPE={
 ferry:  {size:1,win:1,gather:1,design:1.5,build:2,board:1.5},
 rescue: {size:2,win:1.5,gather:1,design:1.5,build:1,board:1},
 air:    {size:1,win:2,gather:1.5,design:1.5,build:1,board:1.5},
 shelter:{size:1.5,win:1,gather:2,design:1,build:1.5,board:1.5},
 // Something of the table's own: nobody owns it, so nobody has to be won over, but it has to be thought through first.
 own:    {size:1,win:0,gather:1.5,design:2.5,build:2,board:1}
};
export function withStages(route){
 const shape=route.shape??SHAPE[route.invented?'own':route.source??route.id]??SHAPE.ferry,keys=ORDER.filter(k=>shape[k]>0),total=keys.reduce((s,k)=>s+shape[k],0);
 let left=route.required;route.stages=keys.map((k,i)=>{const need=i===keys.length-1?left:Math.max(1,Math.round(route.required*shape[k]/total));left-=need;return {key:k,need:Math.max(1,need)}});
 const sum=route.stages.reduce((s,x)=>s+x.need,0);if(sum!==route.required)route.stages.at(-1).need=Math.max(1,route.stages.at(-1).need+route.required-sum);
 return route;
}
// Where a way out stands: the stage being worked on now, and how far through it.
export function stageOf(route){
 if(!route?.stages)return null;let before=0;
 for(const s of route.stages){if(route.progress<before+s.need)return {...STAGES[s.key],key:s.key,need:s.need,done:route.progress-before,index:route.stages.indexOf(s),count:route.stages.length};before+=s.need}
 return null;
}
export const stagesView=route=>route?.stages?(()=>{let before=0;return route.stages.map(s=>{const done=Math.max(0,Math.min(s.need,route.progress-before));before+=s.need;return {key:s.key,name:STAGES[s.key].name,does:STAGES[s.key].does,traits:STAGES[s.key].traits,need:s.need,done}})})():undefined;
