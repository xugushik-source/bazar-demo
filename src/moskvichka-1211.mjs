// Owner 11.12: «Москвичка» caramel by weight from Artur Farmanyan — cost 18 ₾/kg, sold at 23 ₾/kg, from 500 g, step 200 g (owner's photo).
import {arturVendor}from './artur.mjs';
import {NO_CAP}from './tolerance.mjs';
export const moskvichkaId='akhalkalaki--artur_candy_moskvichka';
export const moskvichka={names:{ru:'Конфеты «Москвичка», карамель',hy:'«Մոսկվիչկա» կոնֆետ, կարամել',ka:'კანფეტი «მოსკვიჩკა», კარამელი'},cost:1800,price:2300,minimum_g:500,order_step_g:200,art:'artur-candy-moskvichka'};
export function moskvichkaSql(){const s=x=>"'"+String(x).replaceAll("'","''")+"'",j=x=>s(JSON.stringify(x)),M=moskvichka;
 return [`INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active) SELECT ${s(moskvichkaId)},${s(arturVendor.id)},${j(M.names)},'sweets',${s(M.art)},${j({mode:'WEIGHED',policy_version:1,minimum_g:M.minimum_g,order_step_g:M.order_step_g,tolerance_bps:1000,tolerance_cap_g:NO_CAP})},${M.price},${M.cost},1000000,1 WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(arturVendor.id)}) ON CONFLICT(id) DO NOTHING;`]}
