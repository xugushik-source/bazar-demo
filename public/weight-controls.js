// The customer-facing +/- increment is ergonomic, not a change to the
// supplier's order policy. Manual entry and actual measured grams remain exact.
export function weightControlStep(profile){
 const step=Number(profile?.order_step_g)||1;
 return step>=100?step:Math.ceil(100/step)*step;
}
export function adjustWeight(profile,current,direction,{removeBelowMin=false,max=Infinity}={}){
 const min=Number(profile.minimum_g)||1,step=Number(profile.order_step_g)||1;
 const n=Number(current);
 // Keep valid arbitrary manual entry and old baskets on their original grid.
 // If a draft input is empty or out of grid, normalize only when +/- is used.
 if(Number.isSafeInteger(n)&&n>0&&n<min)return removeBelowMin&&direction<0?null:min;
 const value=Number.isSafeInteger(n)&&n>=min?n:min;
 const delta=direction<0?-1:1,base=weightControlStep(profile);
 const candidate=value+delta*base;
 if(candidate<min)return removeBelowMin&&value===min?null:min;
 const grid=delta>0?Math.ceil((candidate-min)/step):Math.floor((candidate-min)/step);
 const next=min+Math.max(0,grid)*step;
 return next>max?value:next;
}
