// Interpret the player's execution approach separately from their intended result.
// A method changes attribute weighting, never grants skill points or an arbitrary bonus.
export const METHODS={
 practical:['Execution','Resourcefulness','Reasoning'],
 relational:['Communication','Discernment','Composure'],
 analytical:['Reasoning','Discernment','Patience'],
 organizing:['Execution','Communication','Adaptability'],
 inventive:['Creativity','Resourcefulness','Adaptability'],
 prepared:['Composure','Reasoning','Patience']
};
const allowed={
 advance:['practical','organizing','inventive','analytical','relational','prepared'],
 discover:['analytical','relational','practical','inventive','prepared'],
 contact:['relational','analytical','organizing','prepared','inventive'],
 acquire:['relational','analytical','organizing','inventive','prepared'],
 protect:['practical','analytical','organizing','prepared','inventive'],
 passage:['relational','organizing','prepared','analytical'],
 activate:['practical','relational','analytical','organizing','inventive','prepared']
};
export function permittedMethod(intent,method){return allowed[intent]?.includes(method)?method:null}
export function localMethod(text,intent){
 const t=text.toLowerCase();
 // Only infer a method when a player describes how, rather than from the objective verb alone.
 const approach=t.match(/\b(?:by|using|through|with the help of|via)\s+(.+)/)?.[1];
 if(!approach)return null;
 const method=/talk|persuad|ask|listen|conversation|negotia|relationship|convinc/.test(approach)?'relational':
 /analy|review|record|calculat|inspect|check|research|observ/.test(approach)?'analytical':
 /coordinat|assign|organize|organise|schedule|delegate|team|plan/.test(approach)?'organizing':
 /improvis|invent|repurpos|creativ|alternative|experiment/.test(approach)?'inventive':
 /practic|repair|build|equipment|tool|construct|mechanic/.test(approach)?'practical':
 /careful|prepar|rehears|slow|safety|patient/.test(approach)?'prepared':null;
 return permittedMethod(intent,method);
}
export function weightedAttributeScore(intent,method,baseAttributes,value){
 const mean=attributes=>attributes.reduce((sum,k)=>sum+value(k),0)/attributes.length;
 const base=mean(baseAttributes);
 const axes=METHODS[permittedMethod(intent,method)];
 return axes?base*.6+mean(axes)*.4:base;
}
