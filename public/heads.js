// Owner 12.12: a wholesale cheese head weighs 5–7 kg. The buyer picks the weight of one head in 0.1 kg steps; below the minimum the line
// is gone (n=0), above the maximum it becomes one more head at the usual weight (5.5 kg). Pure functions: the card, the cart and the tests share them.
export const STEP_G=100,MAX_HEADS=20;
export const headRange=p=>p?.profile?.ranges?.[0]||{id:'head',min_g:5000,max_g:7000,estimate_g:5500};
export const isHead=p=>!!p?.profile?.ws?.head;
export const headTotal=s=>s.n*s.each;
export function headStep(r,s,dir){let {n,each}=s;
 if(dir>0){if(n===0)return {n:1,each:r.min_g};each+=STEP_G;return each>r.max_g?{n:Math.min(MAX_HEADS,n+1),each:r.estimate_g}:{n,each}}
 if(n===0)return s;each-=STEP_G;return each<r.min_g?(n<=1?{n:0,each:r.min_g}:{n:n-1,each:r.max_g}):{n,each}}
export function headFromTotal(r,total){const T=Math.round(Number(total)/STEP_G)*STEP_G;if(!(T>=r.min_g))return {n:0,each:r.min_g};
 const n=Math.min(MAX_HEADS,Math.ceil(T/r.max_g));let each=Math.round(T/n/STEP_G)*STEP_G;if(each<r.min_g)each=r.estimate_g;return {n,each:Math.min(each,r.max_g)}}
export const headSelection=(r,s)=>({count:s.n,range_id:r.id,each_g:s.each});
export const headEstimate=(price,s)=>Math.round(price*headTotal(s)/1000);
