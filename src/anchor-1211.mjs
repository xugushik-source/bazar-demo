// Owner 11.12: Anchor butter by weight from Artur Farmanyan — cut from 5 kg blocks; cost 34 ₾/kg, sold at 40 ₾/kg (owner's own price).
import {arturVendor}from './artur.mjs';
import {NO_CAP}from './tolerance.mjs';
export const anchorBulkId='akhalkalaki--artur_butter_anchor_bulk';
export const anchorBulk={names:{ru:'Масло сливочное Anchor на развес (из брикета 5 кг)',hy:'Anchor կարագ կշռով (5 կգ բրիկետից)',ka:'კარაქი Anchor წონით (5 კგ ბრიკეტიდან)'},cost:3400,price:4000,minimum_g:1000,order_step_g:500,art:'artur-butter-anchor-bulk'};
export function anchorBulkSql(){const s=x=>"'"+String(x).replaceAll("'","''")+"'",j=x=>s(JSON.stringify(x)),A=anchorBulk;
 return [`INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active) SELECT ${s(anchorBulkId)},${s(arturVendor.id)},${j(A.names)},'dairy',${s(A.art)},${j({mode:'WEIGHED',policy_version:1,minimum_g:A.minimum_g,order_step_g:A.order_step_g,tolerance_bps:1000,tolerance_cap_g:NO_CAP})},${A.price},${A.cost},1000000,1 WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(arturVendor.id)}) ON CONFLICT(id) DO NOTHING;`]}
