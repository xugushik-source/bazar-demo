// Owner 07.12: «Парфюмерия» — originals from the price list. Sale price: purchase over 300 ₾ → +10 %, 300 ₾ and under → +20 %, rounded up to 10 tetri.
// Purchase prices stay in `products.cost`. The shop shows no supplier name. Goods without a photo keep the neutral bottle silhouette (ws/placeholder).
import {perfumeRows,perfumePhotos}from './perfume-data.mjs';
export const perfumeCategory={id:'perfume',names:{ru:'Парфюмерия',hy:'Օծանելիք',ka:'სუნამო'},sort:120};
export const perfumeVendor={id:'akhalkalaki-perfume',city_id:'akhalkalaki',names:{ru:'Парфюмерия Базара',hy:'Բազարի օծանելիք',ka:'ბაზრის სუნამო'}};
export const perfumePrice=cost=>Math.ceil(cost*(cost>30000?110:120)/1000-1e-9)*10;
const kind={W:{ru:'женский',hy:'կանացի',ka:'ქალის'},M:{ru:'мужской',hy:'տղամարդու',ka:'კაცის'},U:{ru:'унисекс',hy:'յունիսեքս',ka:'უნისექსი'}};
const unit={ru:'мл',hy:'մլ',ka:'მლ'};
const slug=s=>s.toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
export function perfumeProducts(){return perfumeRows.map(([name,ml,sex,cost,hide])=>{const key='pf_'+slug(name)+'_'+ml,k=kind[sex];
 return {id:perfumeVendor.city_id+'--'+key,key,cost,price:perfumePrice(cost),hidden:!!hide,art:perfumePhotos.includes(key)?'perfume/'+key.slice(3):'ws/placeholder',
  names:{ru:`${name} — ${k.ru}, ${ml} ${unit.ru}`,hy:`${name} — ${k.hy}, ${ml} ${unit.hy}`,ka:`${name} — ${k.ka}, ${ml} ${unit.ka}`,search:`духи парфюм парфюмерия одеколон туалетная вода оригинал ${name} օծանելիք օդեկոլոն სუნამო პარფიუმი ${name}`},
  profile:{mode:'EACH',policy_version:1}}})}
export function perfumeSql(){const V=perfumeVendor,C=perfumeCategory,s=x=>"'"+String(x).replaceAll("'","''")+"'",j=o=>s(JSON.stringify(o));
 return [`INSERT INTO categories(id,names,sort) VALUES(${s(C.id)},${j(C.names)},${C.sort}) ON CONFLICT(id) DO NOTHING;`,
  `INSERT INTO vendors(id,city_id,names,active) SELECT ${s(V.id)},${s(V.city_id)},${j(V.names)},1 WHERE EXISTS(SELECT 1 FROM cities WHERE id=${s(V.city_id)}) ON CONFLICT(id) DO NOTHING;`,
  ...perfumeProducts().map(p=>`INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active) SELECT ${s(p.id)},${s(V.id)},${j(p.names)},${s(C.id)},${s(p.art)},${j(p.profile)},${p.price},${p.cost},1000,${p.hidden?0:1} WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(V.id)}) ON CONFLICT(id) DO NOTHING;`)]}
