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
// Each kind of work at a station is its own amount, and a job goes into the kind of work it really is. Nothing forces
// an order: any unfinished kind can be worked on. Work that arrives without a kind (a local's shift, an old saved
// game) is poured into the unfinished kinds from the top, so the total and the parts always agree.
export function sync(route){
 if(!route?.stages)return route;
 for(const s of route.stages)s.done=Math.max(0,Math.min(s.need,Number(s.done)||0));
 let diff=Math.min(route.required,Math.max(0,route.progress))-route.stages.reduce((n,s)=>n+s.done,0);
 for(const s of route.stages){if(diff<=0)break;const add=Math.min(diff,s.need-s.done);s.done+=add;diff-=add}
 for(const s of [...route.stages].reverse()){if(diff>=0)break;const cut=Math.min(-diff,s.done);s.done-=cut;diff+=cut}
 return route;
}
const shown=(route,s)=>({...STAGES[s.key],key:s.key,need:s.need,done:s.done,index:route.stages.indexOf(s),count:route.stages.length});
// The first kind of work still unfinished: what a job goes into when nobody said what kind it is.
export function stageOf(route){
 if(!route?.stages)return null;sync(route);const s=route.stages.find(x=>x.done<x.need);return s?shown(route,s):null;
}
// One named kind of work at a station, if any of it is left.
export function stageAt(route,key){if(!route?.stages||!key)return null;sync(route);const s=route.stages.find(x=>x.key===key&&x.done<x.need);return s?shown(route,s):null}
export const openKinds=route=>route?.stages?(sync(route),route.stages.filter(s=>s.done<s.need).map(s=>shown(route,s))):[];
// Put work into one kind. What does not fit there goes on into the other unfinished kinds, so no step is thrown away.
export function addKind(route,key,amount){
 sync(route);let left=Math.max(0,Math.min(amount,route.required-route.progress));const total=left;
 for(const s of [route.stages.find(x=>x.key===key),...route.stages].filter(Boolean)){if(left<=0)break;const add=Math.min(left,s.need-s.done);s.done+=add;left-=add}
 route.progress+=total-left;return total-left;
}
// Some work honestly comes after other work: building before the materials and the fix are there is harder, not forbidden.
export const NEEDS_FIRST={design:['size'],build:['gather','design'],board:['win']};
export const missingFirst=(route,key)=>route?.stages?(sync(route),(NEEDS_FIRST[key]??[]).filter(k=>route.stages.some(s=>s.key===k&&s.done<s.need))):[];
export const KIND_OF=Object.fromEntries(Object.entries(STAGES).flatMap(([k,v])=>[[k,k],[v.name.toLowerCase(),k]]));
export const stagesView=route=>route?.stages?(sync(route),route.stages.map(s=>({key:s.key,name:STAGES[s.key].name,does:STAGES[s.key].does,traits:STAGES[s.key].traits,need:s.need,done:s.done}))):undefined;
