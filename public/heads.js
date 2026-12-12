// Owner 12.12: a wholesale cheese head. The buyer starts at 5.0 kg and adds 0.1 kg at a time up to 6.5 kg (pick_max_g); at 6.6 kg it becomes
// two heads of 5.5 kg (11.0 kg), each of which again goes up by 0.1 kg to 6.5, then three heads of 5.5, and so on. Below 5.0 kg the line is gone (n=0).
// The supplier weighs the real head (5–7 kg) and the bill follows the real weight. Pure functions: the card, the cart and the tests share them.
export const STEP_G=100,MAX_HEADS=20;
export const headRange=p=>p?.profile?.ranges?.[0]||{id:'head',min_g:5000,max_g:7000,estimate_g:5500,pick_max_g:6500};
export const isHead=p=>!!p?.profile?.ws?.head;
const top=r=>r.pick_max_g??r.max_g;
export const headTotal=s=>s.n*s.each;
export const headStart=r=>({n:1,each:r.min_g});
export function headStep(r,s,dir){let {n,each}=s;
 if(dir>0){if(n===0)return headStart(r);each+=STEP_G;return each>top(r)?{n:Math.min(MAX_HEADS,n+1),each:r.estimate_g}:{n,each}}
 if(n===0)return s;each-=STEP_G;
 if(n===1)return each<r.min_g?{n:0,each:r.min_g}:{n,each};
 return each<r.estimate_g?{n:n-1,each:top(r)}:{n,each}}
export function headFromTotal(r,total){const T=Math.round(Number(total)/STEP_G)*STEP_G;if(!(T>=r.min_g))return {n:0,each:r.min_g};
 if(T<=top(r))return {n:1,each:T};
 const n=Math.min(MAX_HEADS,Math.ceil(T/top(r))),each=Math.floor(T/n);return {n,each:Math.min(top(r),Math.max(r.estimate_g,each))}}
export const headSelection=(r,s)=>({count:s.n,range_id:r.id,each_g:s.each});
export const headEstimate=(price,s)=>Math.round(price*headTotal(s)/1000);
