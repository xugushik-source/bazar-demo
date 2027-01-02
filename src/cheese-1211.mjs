// Owner 11.12: six cheeses of «Джавахетские луга» (Karen's cheese factory) — each sold by the kilo in retail and in ОПТ, at the owner's
// own prices. The owner's ratios to the purchase price are kept: when Karen changes a cost in the bot, retail and ОПТ follow in the
// same proportion (rounded up to 10 tetri). The factory cheese (ქარხნული, «кархнули») goes to ОПТ by the head (≈5,5 kg): ОПТ counts
// whole units, so a head is priced as 5,5 kg. Karen sees each cheese once in the bot; the ОПТ twin follows the retail one.
import {wsProfile,wsProductId,wsSalePrice,WS_PSEUDO_CATEGORY,WS_STOCK_UNKNOWN}from './wholesale-data.mjs';
import {NO_CAP}from './tolerance.mjs';
const s=x=>"'"+String(x).replaceAll("'","''")+"'",j=o=>s(JSON.stringify(o));
export const cheeseVendor={id:'akhalkalaki-javakheti-luga',city_id:'akhalkalaki',names:{ru:'Джавахетские луга (Карен)',hy:'Ջավախքի մարգագետիններ (Կարեն)',ka:'ჯավახეთის მდელოები (კარენი)'}};
export const cheeseHours={open_minute:540,close_minute:1080};
export const HEAD_KG=5.5;
// [key, ru, hy, ka, cost ₾/kg, retail ₾/kg, retail min g, retail step g, ОПТ ₾/kg, ОПТ min, ОПТ step, by the head, art]
export const cheeses=[
 ['lori','Сыр Лори','Լոռի պանիր','ლორის ყველი',22,26,2000,500,24,5,5,false,'cheese/lori'],
 ['chechil','Чечил (косичка)','Չեչիլ (հյուսք)','ჩეჩილი (ნაწნავი)',22,26,2000,500,24,3,3,false,'cheese/chechil'],
 ['suluguni','Сулугуни','Սուլուգունի','სულგუნი',22,26,1500,500,24,3,3,false,'cheese/suluguni'],
 ['zavod_fresh','Сыр заводской (кархнули), свежий малосольный','Գործարանային պանիր, թարմ, թեթև աղած','ქარხნული ყველი, ახალი, მომლაშო',20,22,3000,500,21,1,1,true,'cheese/zavod'],
 ['zavod_brine','Сыр заводской (кархнули) в рассоле','Գործարանային պանիր աղաջրում','ქარხნული ყველი მარილწყალში',18,20,3000,2500,19,1,1,true,'cheese/zavod'],
 ['tenili','Кчучи панир (сыр в кувшине)','Կճուճի պանիր','ტენილი',25,30,1000,200,28,3,1,false,'cheese/tenili']];
const T=g=>Math.round(g*100);
export const cheeseId=k=>cheeseVendor.city_id+'--jl_'+k;
export const cheeseWsId=k=>wsProductId('jl_'+k);
const headName={ru:', головка ≈5,5 кг',hy:', գլուխ ≈5,5 կգ',ka:', თავი ≈5,5 კგ'};
// the ОПТ markup in basis points: the owner's ratio itself (24/22 → 9,09 %), nudged only if rounding would miss the owner's price
export function wsBps(cost,price){const want=Math.round((price/cost-1)*10000);for(let d=0;d<=10000;d++)for(const b of [want-d,want+d])if(b>=0&&wsSalePrice(cost,b)===price)return b;throw Error('no markup gives '+price)}
export function cheeseRows(){return cheeses.map(([key,ru,hy,ka,cost,retail,min,step,ws,wsMin,wsStep,head,art])=>{
 const wsCost=head?Math.round(T(cost)*HEAD_KG):T(cost),wsPrice=head?Math.round(T(ws)*HEAD_KG):T(ws);
 return {key,names:{ru,hy,ka},cost:T(cost),retail:T(retail),min,step,wsCost,wsPrice,wsBps:wsBps(wsCost,wsPrice),wsMin,wsStep,head,art,
  wsNames:head?{ru:ru+headName.ru,hy:hy+headName.hy,ka:ka+headName.ka}:{ru,hy,ka}}})}
export const cheeseWsCategory={id:'cheese',parent:'dairyws',names:{ru:'Сыры',hy:'Պանիրներ',ka:'ყველები'}};
export const cheeseWsGroup={id:'dairyws',names:{ru:'Молочные продукты',hy:'Կաթնամթերք',ka:'რძის პროდუქტები'},sort:4};
export function cheeseSql(){const V=cheeseVendor,rows=cheeseRows();return [
 `INSERT INTO vendors(id,city_id,names,active) SELECT ${s(V.id)},${s(V.city_id)},${j(V.names)},1 WHERE EXISTS(SELECT 1 FROM cities WHERE id=${s(V.city_id)}) ON CONFLICT(id) DO NOTHING;`,
 `UPDATE vendors SET open_minute=${cheeseHours.open_minute},close_minute=${cheeseHours.close_minute} WHERE id=${s(V.id)};`,
 `INSERT INTO ws_categories(id,names,sort) VALUES(${s(cheeseWsGroup.id)},${j(cheeseWsGroup.names)},${cheeseWsGroup.sort}) ON CONFLICT(id) DO NOTHING;`,
 `INSERT INTO ws_categories(id,names,sort,parent_id) VALUES(${s(cheeseWsCategory.id)},${j(cheeseWsCategory.names)},1,${s(cheeseWsCategory.parent)}) ON CONFLICT(id) DO NOTHING;`,
 ...rows.flatMap(r=>[
  `INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active) SELECT ${s(cheeseId(r.key))},${s(V.id)},${j(r.names)},'dairy',${s(r.art)},${j({mode:'WEIGHED',policy_version:1,minimum_g:r.min,order_step_g:r.step,tolerance_bps:1000,tolerance_cap_g:NO_CAP})},${r.retail},${r.cost},1000000,1 WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(V.id)}) ON CONFLICT(id) DO NOTHING;`,
  `INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) SELECT ${s(cheeseWsId(r.key))},${s(V.id)},${j(r.wsNames)},${s(WS_PSEUDO_CATEGORY.id)},${s(r.art)},${j(wsProfile({category_id:cheeseWsCategory.id,volume:'',min:r.wsMin,step:r.wsStep,...(r.head?{}:{unit:'kg'})}))},${r.wsPrice},${r.wsCost},${WS_STOCK_UNKNOWN} WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(V.id)}) ON CONFLICT(id) DO NOTHING;`,
  `INSERT INTO ws_products(product_id,markup_bps) SELECT ${s(cheeseWsId(r.key))},${r.wsBps} WHERE EXISTS(SELECT 1 FROM products WHERE id=${s(cheeseWsId(r.key))}) ON CONFLICT(product_id) DO NOTHING;`])]}
// --- the bot: a new cost keeps the owner's ratios ---
const byId=new Map(cheeses.map(c=>[cheeseId(c[0]),c]));
export const isCheese=id=>byId.has(id);
export const cheeseWsIds=new Set(cheeses.map(c=>cheeseWsId(c[0])));
const up10=x=>Math.ceil(x/10-1e-9)*10;
// retail on a new cost (tetri per kg): the owner's retail/purchase ratio, both up and down
export function cheeseRetail(id,costTetri){const c=byId.get(id);return up10(costTetri*c[5]/c[4])}
// the ОПТ twin follows: its cost (per kg or per head) and its price by its own markup
export function cheeseWsSyncSql(id,costTetri){const c=byId.get(id);if(!c)return [];const wsCost=c[11]?`CAST(round(${costTetri}*COALESCE(json_extract(products.profile,'$.ws.head_weight_g'),${HEAD_KG*1000})/1000.0) AS INTEGER)`:costTetri,wsId=cheeseWsId(c[0]);
 return [`UPDATE products SET cost=${wsCost},price=(SELECT CASE WHEN w.round_tetri=50 THEN ((${wsCost}*(10000+w.markup_bps)+499999)/500000)*50 ELSE ((${wsCost}*(10000+w.markup_bps)+99999)/100000)*10 END FROM ws_products w WHERE w.product_id=${s(wsId)}),version=version+1 WHERE id=${s(wsId)};`]}
