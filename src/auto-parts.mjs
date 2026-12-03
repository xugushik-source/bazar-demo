// Owner 03.12: «Автотовары» — 605 goods of David (Avtandil's son), Akhalkalaki, 09:00–18:00. The file gives the purchase price; the sale price:
// up to 2 ₾ +50 %, up to 12 ₾ +40 %, under 50 ₾ +30 %, from 50 ₾ +20 %; rounded up to 10 tetri below 5 ₾, to 50 tetri above. Purchase prices stay here.
// Names: tidied for the buyer, the shop's own wording kept for the bot; car makes are hidden search words. No photo → a neutral picture.
import {autoSections,autoVendorId}from '../public/auto-parts.js';import {autoRows}from './auto-parts-data.mjs';import {autoShort}from './auto-parts-short.mjs';
export const autoVendor={id:autoVendorId,city_id:'akhalkalaki',names:{ru:'Давид (Автандил) — автозапчасти',hy:'Դավիթ (Ավթանդիլ) — ավտոպահեստամասեր',ka:'დავითი (ავთანდილი) — ავტონაწილები'}};
export const autoHours={open_minute:540,close_minute:1080};
const tier=c=>{const pct=c<=200?150:c<=1200?140:c<5000?130:120,raw=c*pct/100,step=raw<500?10:50;return Math.ceil(raw/step-1e-9)*step};
// no dearer purchase sells cheaper: just above a tier boundary the price holds at the top of the tier below (12.00 → 17 ₾, so 12.01 is 17 ₾ too, not 16)
export function autoPrice(costTetri){let p=tier(costTetri);for(const b of [200,1200,4999])if(costTetri>b)p=Math.max(p,tier(b));return p}
// short=false: the names migration 0135 was made with; the short card names come in 0136
export function autoProducts({short=true}={}){return autoRows.map(([key,section,ru,hy,ka,cost,price,art,search,shop,source,hidden,ask])=>{const s=short&&autoShort[key];return {id:autoVendor.city_id+'--'+key,key,section,
 names:s?{ru:s[0],hy:s[1],ka:s[2],search:[search,ru].filter(Boolean).join(' '),...(s[3]?{fit:s[3]}:{}),shop}:{ru,hy,ka,...(search?{search}:{}),shop},cost,price:ask?0:price,from_price:price,art:art||'auto/'+key.replace('auto_',''),hasPhoto:!!art,source,hidden:!!hidden,ask:!!ask,
 profile:ask?{mode:'REQUEST',policy_version:1}:{mode:'EACH',policy_version:1}}})}
export function autoSql(){const V=autoVendor,s=x=>"'"+String(x).replaceAll("'","''")+"'",j=o=>s(JSON.stringify(o));
 return [...autoSections.map(([id,names,sort])=>`INSERT INTO categories(id,names,sort) VALUES(${s(id)},${j(names)},${sort}) ON CONFLICT(id) DO NOTHING;`),
  `INSERT INTO vendors(id,city_id,names,active) SELECT ${s(V.id)},${s(V.city_id)},${j(V.names)},1 WHERE EXISTS(SELECT 1 FROM cities WHERE id=${s(V.city_id)}) ON CONFLICT(id) DO NOTHING;`,
  `UPDATE vendors SET open_minute=${autoHours.open_minute},close_minute=${autoHours.close_minute} WHERE id=${s(V.id)};`,
  ...autoProducts({short:false}).map(p=>`INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active) SELECT ${s(p.id)},${s(V.id)},${j(p.names)},${s(p.section)},${s(p.art)},${j(p.profile)},${p.price},${p.cost},1000,${p.hidden?0:1} WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(V.id)}) ON CONFLICT(id) DO NOTHING;`)]}
export const autoShortSql=()=>{const s=x=>"'"+String(x).replaceAll("'","''")+"'";return autoProducts().filter(p=>autoShort[p.key]).map(p=>`UPDATE products SET names=${s(JSON.stringify(p.names))} WHERE id=${s(p.id)};`)};
