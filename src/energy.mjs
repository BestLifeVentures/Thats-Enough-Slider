// Energy: one resource for everything a character does in a round. Every number that sets a cost lives in this file,
// and every one is provisional. The AI never sees or sets a cost: it names the kind of action, the engine prices it.
// Rules 1 = the old action points (2 to 4 a round by table size). A game keeps the rules it started with.
export const RULES=3;
export const defaultRules=()=>[1,2,3].includes(Number(globalThis.process?.env?.JIVE_RULES))?Number(globalThis.process.env.JIVE_RULES):RULES;
// Rules 3 = continuous play, how every new game is played: no rounds. Energy refills with time, one action runs at a
// time, each resolves when it is done. A game that began on rounds (1 or 2) finishes on them.
export const continuous=room=>(room?.rules??1)>=3;
export const energetic=room=>(room?.rules??1)>=2;
export const ENERGY=100;
// One job's worth of work on a way out. A bigger job is two or three of these, never cheaper per piece and never dearer,
// so splitting one job into small ones or bundling small ones into a big one changes nothing.
export const UNIT=21;
export const COST={advance:UNIT,protect:UNIT,discover:18,contact:23,passage:23,acquire:20,activate:23,develop:20,trade:18,invent:2*UNIT,improvise:UNIT};
const SCALES=['advance','improvise'];
// The same action costs the same at every table. This is only used to size how much work a way out needs.
// 4.75 keeps a game about as hard as it was before energy (measured: 4 is much easier, 5.5 nearly unwinnable).
export const JOBS=4.75;
// A simulation may try another size without touching the game:  JIVE_JOBS=5 node scripts/simulate.mjs
export const jobs=()=>Number(globalThis.process?.env?.JIVE_JOBS)||JOBS;
import { STYLES } from './characters.mjs';
export { STYLES };
// A work style is how a job is done. Each character has a rating from 0 to 100 for all eight. A higher rating means the
// job costs less energy; it never decides whether they may do it. 50 costs the listed price.
export const STYLE_SWING=.15; // rating 100 costs 15% less, rating 0 costs 15% more
export const STYLE_DOES={Setting:'Planning, directing, defining',Constructing:'Building, assembling, creating',Altering:'Repairing, modifying, improving',Promoting:'Persuading, attracting support',Delivering:'Completing, transporting, distributing',Sustaining:'Maintaining, preserving, replenishing',Analyzing:'Investigating, evaluating, comparing',Coordinating:'Organizing people and resources'};
export const styleBand=r=>r>=80?'Very efficient':r>=62?'Efficient':r>=40?'Average':r>=25?'Less efficient':'Low efficiency';
// Characters written before ratings existed name their two natural styles: those read as efficient, the rest as average.
export function styleRatings(character){
 const given=character?.workStyles??{};
 return Object.fromEntries(STYLES.map(k=>[k,Number.isFinite(given[k])?Math.min(100,Math.max(0,given[k])):character?.styles?.includes(k)?75:50]));
}
export function styleSummary(character){
 const r=Object.entries(styleRatings(character)).sort((a,b)=>b[1]-a[1]),low=s=>STYLE_DOES[s].split(',')[0].toLowerCase();
 const top=r.filter(([,v])=>v>=62).slice(0,2),bottom=r.filter(([,v])=>v<40).slice(-2);
 return (top.length?'You are quickest at '+top.map(([k])=>low(k)).join(' and ')+'.':'No kind of work goes faster for you yet.')+(bottom.length?' '+bottom.map(([k])=>low(k)).join(' and ').replace(/^./,c=>c.toUpperCase())+' take you longer.':'');
}
const BY_METHOD={practical:'Constructing',relational:'Promoting',analytical:'Analyzing',organizing:'Coordinating',inventive:'Altering',prepared:'Sustaining'};
const BY_INTENT={advance:'Constructing',protect:'Sustaining',discover:'Analyzing',contact:'Promoting',passage:'Promoting',acquire:'Delivering',activate:'Coordinating',invent:'Setting',improvise:'Altering',trade:'Delivering'};
// The styles that can honestly describe each kind of action. A style outside this list is ignored, whoever named it.
const FITS={advance:['Constructing','Altering','Delivering','Coordinating','Sustaining','Setting'],protect:['Sustaining','Constructing','Analyzing','Coordinating'],discover:['Analyzing','Promoting','Altering','Setting'],contact:['Promoting','Coordinating','Analyzing'],passage:['Promoting','Coordinating','Analyzing'],acquire:['Delivering','Promoting','Coordinating'],activate:['Coordinating','Setting','Promoting','Constructing'],invent:['Setting','Altering','Constructing'],improvise:STYLES,trade:['Delivering','Promoting']};
const WORDS=[['Delivering',/\b(?:haul|carry|deliver|bring|fetch|ferry (?:it|them)|move the)\b/],['Setting',/\b(?:set (?:a|the) (?:plan|goal|course|order)|decide|prioriti[sz]e|lay out)\b/],['Sustaining',/\b(?:maintain|keep (?:it|them|the)|look after|tend|guard|watch over)\b/],['Altering',/\b(?:modify|adapt|repurpose|convert|rework|rig)\b/]];
// The style of an action: what the game master named if it fits, else how the player said they would do it, else the usual way.
export function styleOf(intent,method,named,text=''){
 if(intent==='develop'||!BY_INTENT[intent])return null;
 const ok=s=>STYLES.includes(s)&&FITS[intent].includes(s);
 if(ok(named))return named;
 if(ok(BY_METHOD[method]))return BY_METHOD[method];
 const said=WORDS.find(([s,re])=>ok(s)&&re.test(String(text).toLowerCase()))?.[0];
 return said??BY_INTENT[intent];
}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
// How a character's own savings combine. Each part is bounded, the parts are ADDED (never multiplied together), and the
// sum is capped, so a defining skill on top of a strong work style can never run away.
//   work style: up to 15% either way, from the rating for the kind of work this is
//   defining skill, one style: points added to that rating (character.energy[Style]); the rating still stops at 100
//   defining skill, everything: up to 10% either way (character.energy.all, 0.9 = 10% cheaper)
//   together: never more than 22% cheaper or 22% dearer than the listed price
export const SKILL_ALL_SWING=.10,SAVING_CAP=.22;
export function characterSaving(character,style){
 const rating=style?clamp(styleRatings(character)[style]+(Number(character?.energy?.[style])||0),0,100):50;
 const fromStyle=STYLE_SWING*(rating-50)/50;
 const fromSkill=clamp(1-(Number(character?.energy?.all)||1),-SKILL_ALL_SWING,SKILL_ALL_SWING);
 return {rating,fromStyle,fromSkill,saving:clamp(fromStyle+fromSkill,-SAVING_CAP,SAVING_CAP)};
}
// What an action costs this character right now. Inputs are all bounded: the kind of action, its size (1 to 3), the work
// style, the round's conditions on that way out (-1 easier, 0, +1 harder), and the character's own savings above.
export function energyCost({intent,scope=1,style=null,character=null,condition=0,units=null}){
 const size=units??(SCALES.includes(intent)?clamp(Math.round(scope)||1,1,3):1);
 const base=(COST[intent]??UNIT)*size;
 const own=characterSaving(character,style);
 const world=1+.1*clamp(Math.sign(condition),-1,1);
 return {cost:clamp(Math.round(base*(1-own.saving)*world),5,ENERGY),style,rating:own.rating,band:style?styleBand(own.rating):null,size,saving:own.saving,world};
}

// ---- Continuous play (rules 3). All provisional. ----
// Energy is stored up to ENERGY and refills with time. The reference is about 30 actions for an average character in a
// 45-minute session: 100 to start plus 12 a minute is about 600, and an average action costs about 20.
// The refill is the same in a 30, 45 or 60 minute session: a longer session simply holds more.
export const REFILL_A_MINUTE=12;
// How long each kind of action keeps a character busy, in seconds. A bigger job takes proportionally longer.
// Long enough that the natural thing to do while a character works is talk to the table.
// Time is the one cost, so an action has to be worth choosing: about two minutes in a 30-minute game.
// Every action takes a quarter less time than it first did (Miles 2026-12-26, after the first real table). The work a
// goal needs went up by the same share (LIVE_WORK), so a table finishes about as often as before but does more things.
export const SECONDS={advance:90,protect:90,discover:68,contact:79,passage:79,acquire:68,activate:101,develop:101,trade:53,invent:135,improvise:90};
// A long shot is slower as well as less likely: fumbling through work that does not suit you takes longer.
// At 60% or better nothing is added; a 30% job takes half as long again, and the worst nearly twice as long.
export const slowFor=chance=>chance==null||chance>=60?1:1+(60-chance)/60;
export const secondsFor=(intent,scope=1)=>(SECONDS[intent]??50)*(SCALES.includes(intent)?clamp(Math.round(scope)||1,1,3):1);
// The protected time at the end to talk and choose a way out, once nothing more can be built.
export const COMMIT_SECONDS=180;
// Difficulty is chosen by the table and has nothing to do with how long the session is.
export const DIFFICULTY={easy:.85,standard:1,hard:1.15};
// How much work a way out needs is sized for this many chapters of play at the reference length.
export const REFERENCE_CHAPTERS=6,REFERENCE_MINUTES=45;
// A shorter session needs less work and a longer one more, but less than in proportion: a longer session keeps some of
// its extra time as a real advantage. 1 would cancel the advantage of a long session entirely; 0 is the same work at any length.
export const LENGTH_WEIGHT=.75;
const energyIn=minutes=>ENERGY+REFILL_A_MINUTE*Math.max(0,minutes-3);
export const lengthFactor=(minutes,weight=Number(globalThis.process?.env?.JIVE_LENGTH_WEIGHT)||LENGTH_WEIGHT)=>(energyIn(minutes)/energyIn(REFERENCE_MINUTES))**weight;

// Continuous play has no energy: time is the one cost, so this is where a character's work styles and Toaster's skill
// live. A rating of 100 does that kind of work 50% faster, a rating of 0 takes 50% longer; a defining skill that speeds
// everything up (character.skill.time, 0.85 = 15% faster) stacks with it, and the total never passes 55% either way.
export const TIME_SWING=.50,TIME_CAP=.55; // widened from .30/.40 (Miles 2026-12-26: work style has to matter and be seen)
export function timeSaving(character,style){
 const rating=style?clamp(Number(character?.workStyles?.[style])||50,0,100):50;
 return clamp(TIME_SWING*(rating-50)/50+clamp(1-(Number(character?.skill?.time)||1),-.2,.2),-TIME_CAP,TIME_CAP);
}

// Continuous play: actions are longer (time is the one cost), so a table gets fewer of them. The work a way out needs
// is sized down to match. Measured at .68: silent tables rarely all get out in 30 minutes, tables that share the work usually do.
export const LIVE_WORK=.93;
