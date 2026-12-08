// Owner 08.12: what is cooked gets a time. Pizza, lamajo, khachapuri, the bakery «Выпечка с любовью» — 25 minutes; shashlik and the restaurant
// dishes — 40. The courier sees when the food is ready (from the moment the order was confirmed) and that he has to be there 5 minutes
// earlier. The town is small: in the meantime he can serve another place.
import {q,parse,clock}from './commerce.mjs';
export const PREP_BAKERY=25,PREP_RESTAURANT=40,ARRIVE_EARLY=5;
export const prepTimesSql=()=>[
 `UPDATE products SET profile=json_set(profile,'$.prep_minutes',${PREP_BAKERY}),version=version+1 WHERE vendor_id='akhalkalaki-vypechka' AND category='rf_pizza' AND json_extract(profile,'$.prep_minutes') IS NOT ${PREP_BAKERY};`,
 `UPDATE products SET profile=json_set(profile,'$.prep_minutes',${PREP_RESTAURANT}),version=version+1 WHERE vendor_id='akhalkalaki-forel' AND json_extract(profile,'$.prep_minutes')=30;`];
const hm=ms=>{const m=clock('Asia/Tbilisi',new Date(ms)).minute;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
export const etaWords={
 ru:{line:'🍳 {v}: готовится {m} мин, будет готово ≈ {ready}. Быть там к {arrive} (за {e} мин до готовности)'},
 hy:{line:'🍳 {v}. պատրաստվում է {m} րոպե, պատրաստ կլինի ≈ {ready}։ Այնտեղ լինել մինչև {arrive} (պատրաստ լինելուց {e} րոպե առաջ)'},
 ka:{line:'🍳 {v}: მზადდება {m} წთ, მზად იქნება ≈ {ready}. იქ ყოფნა {arrive}-მდე ({e} წთ მზადყოფნამდე)'}};
// Lines for the courier card: one per vendor that has a dish with prep_minutes in this order.
export async function prepEtaLines(db,o,lang='ru'){
 if(!o.confirmed||['READY','PICKED_UP','OUT_FOR_DELIVERY','COMPLETED','CANCELLED'].includes(o.status))return [];
 const ids=(o.quotes||[]).map(x=>x.product_id).filter(Boolean);if(!ids.length)return [];
 const rows=(await q(db,`SELECT id,vendor_id,profile FROM products WHERE id IN (${ids.map(()=>'?').join(',')})`,...ids).all()).results,byVendor=new Map();
 for(const p of rows){const m=Number(parse(p.profile,{}).prep_minutes)||0;if(m>0)byVendor.set(p.vendor_id,Math.max(byVendor.get(p.vendor_id)||0,m))}
 if(!byVendor.size)return [];
 const ev=await q(db,"SELECT at FROM events WHERE order_id=? AND event IN('CONFIRM','CONFIRM_PHONE') ORDER BY rowid LIMIT 1",o.id).first(),start=Date.parse(ev?.at||o.created_at||'');if(!start)return [];
 const w=etaWords[lang]||etaWords.ru,out=[];
 for(const [vendor,m] of byVendor){const v=await q(db,'SELECT names FROM vendors WHERE id=?',vendor).first(),n=parse(v?.names,{}),ready=start+m*60000;
  out.push(w.line.replace('{v}',n[lang]||n.ru||vendor).replace('{m}',m).replace('{ready}',hm(ready)).replace('{arrive}',hm(ready-ARRIVE_EARLY*60000)).replace('{e}',ARRIVE_EARLY))}
 return out}
