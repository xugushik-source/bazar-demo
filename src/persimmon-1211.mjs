// Owner 11.12: dried persimmon — cost 12 ₾/kg, sold at 15 ₾/kg, from 1 kg, step 500 g (owner's own price and photo).
import {NO_CAP}from './tolerance.mjs';
export const persimmonVendor='akhalkalaki-karo';
export const persimmonId='akhalkalaki--persimmon_dried';
export const persimmon={names:{ru:'Хурма сушёная',hy:'Չորացրած խուրմա',ka:'ხმელი ხურმა'},cost:1200,price:1500,minimum_g:1000,order_step_g:500,art:'persimmon-dried'};
export function persimmonSql(){const s=x=>"'"+String(x).replaceAll("'","''")+"'",j=x=>s(JSON.stringify(x)),P=persimmon;
 return [`INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active) SELECT ${s(persimmonId)},${s(persimmonVendor)},${j(P.names)},'dried',${s(P.art)},${j({mode:'WEIGHED',policy_version:1,minimum_g:P.minimum_g,order_step_g:P.order_step_g,tolerance_bps:1000,tolerance_cap_g:NO_CAP})},${P.price},${P.cost},1000000,1 WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(persimmonVendor)}) ON CONFLICT(id) DO NOTHING;`]}
