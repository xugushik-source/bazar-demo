// A supplier can explicitly confirm an exact requested weight; never turn a size
// range's estimate into an actual. Missing or already persisted lines stay untouched.
export function orderedWeightInputs(quotes,vendor,availability={},weighed=[]){
 const done=new Set(weighed.map(w=>w.line_id));
 return quotes.flatMap(l=>{
  if(l.vendor_id!==vendor||availability[l.line_id]==='MISSING'||done.has(l.line_id))return [];
  if(l.mode==='WEIGHED'&&Number.isSafeInteger(l.target_g)&&l.target_g>0)return [{line_id:l.line_id,net_g:l.target_g}];
  const exactWhole=l.product?.exact_order_weight===true?l.each_estimate_g:l.each_min_g===l.each_max_g?l.each_min_g:null;
  if(l.mode==='WHOLE_BY_WEIGHT'&&Number.isSafeInteger(exactWhole)&&exactWhole>0&&Number.isSafeInteger(l.count)&&l.count>0)
   return [{line_id:l.line_id,each_net_g:Array(l.count).fill(exactWhole)}];
  return [];
 });
}
