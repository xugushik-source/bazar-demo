// A unified storefront is a presentation of existing offers, never a new
// merchant price or stock record. The cart keeps the actual SKU of the tier.
const key=p=>JSON.stringify([p.vendor_id,String(p.names?.ru||'').normalize('NFKC').trim().toLocaleLowerCase()]);
const ws=p=>!!p?.profile?.ws;
const equal=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const mode=p=>p.profile.mode;
const weight=p=>mode(p)==='WEIGHED';
const qty=(p,s)=>weight(p)?s.grams:s.count;
const selection=(p,s,n)=>weight(p)?{grams:n}:{...s,count:n};
const good=p=>p&&p.active!==false&&Number.isSafeInteger(p.price)&&p.price>0;
const childCats={
 'amo-meat':'meat','artur-belarus':'belarus','artur-dairy':'dairy','artur-deli':'deli','artur-drinks':'drinks',
 'artur-pantry':'pantry','artur-poultry':'frozen','artur-preserves':'preserves','artur-seafood':'frozen',
 basturma:'basturma',cheese:'dairy',chem:'household',coffee:'coffee',cognac:'alcohol',energy:'drinks',
 fish:'trout',flour:'grains','karo-dried':'dried','karo-fruit':'fruit','karo-grains':'grains','karo-jars':'preserves',
 'karo-nuts':'nuts','karo-other':'market','karo-veg':'vegetables',snacks:'deli',sparkling:'alcohol',vodka:'alcohol','ws-sweets':'sweets'
};
export const tierMin=p=>weight(p)?p.profile.minimum_g:p.profile.ws.min;
export const tierStep=p=>weight(p)?p.profile.order_step_g:p.profile.ws.step||1;
const eligiblePair=(r,w,confirmedIdentity=false)=>good(r)&&good(w)&&(Number(r.available)>0||r.profile.supplier_stock_untracked===true)&&(w.available==null||Number(w.available)>0)&&w.price<r.price&&['EACH','FIXED_PACK','WEIGHED','WHOLE_BY_WEIGHT'].includes(mode(r))&&mode(r)===mode(w)&&(r.art===w.art||confirmedIdentity)&&
 equal(r.profile.declared_net_g,w.profile.declared_net_g)&&equal(r.profile.ranges,w.profile.ranges)&&
 equal(r.profile.supplier_stock_group,w.profile.supplier_stock_group)&&!r.profile.bulk&&
 Number.isSafeInteger(tierMin(w))&&tierMin(w)>0&&Number.isSafeInteger(tierStep(w))&&tierStep(w)>0&&
 // The retail quantity at the wholesale boundary must be valid as retail too.
 (!weight(r)||(tierMin(w)>=r.profile.minimum_g&&(tierMin(w)-r.profile.minimum_g)%r.profile.order_step_g===0));
// Explicit audited aliases: retail and wholesale source records have different wording or pack sizes.
const alternateAliases={'ws_amo_cutlet_beef_pork_each_kg':'cutlet_beef_pork_each',
 'ws_amo_lyulya_beef_pork_each_kg':'lyulya_beef_pork_each',
 'ws_amo_lyulya_chicken_each_kg':'lyulya_chicken_each',
 'ws_jl_zavod_brine':'jl_zavod_brine',
 'ws_jl_zavod_fresh':'jl_zavod_fresh',
 'ws_ovik_coffee_ka_5kg':'ovik_coffee_ka_500g',
 'ws_rafo_trout_caviar_100':'rafo_trout_caviar_100',
 'ws_sheep_cheese':'sheep_cheese'};
const sameUnitAliases={'ws_ararat_3_050':'ararat3_050',
 'ws_ararat_3_070':'ararat3_070',
 'ws_ararat_5_005':'ararat5_005',
 'ws_ararat_5_020':'ararat5_020',
 'ws_ararat_5_050':'ararat5_050',
 'ws_ararat_5_070':'ararat5_070',
 'ws_ararat_5_100':'ararat5_100',
 'ws_akhtamar_005':'akhtamar_005',
 'ws_akhtamar_020':'akhtamar_020',
 'ws_akhtamar_050':'akhtamar_050',
 'ws_akhtamar_070':'akhtamar_070',
 'ws_ani_005':'ani_005',
 'ws_ani_050':'ani_050',
 'ws_vaspurakan_050':'vaspurakan_050',
 'ws_vaspurakan_070':'vaspurakan_070',
 'ws_nairi_050':'nairi_050',
 'ws_nairi_070':'nairi_070',
 'ws_ararat_5_070_g3':'ararat5_070_gift',
 'ws_ani_070_g2':'ani_070_gift',
 'ws_akhtamar_070_g2':'akhtamar_070_gift',
 'ws_nairi_070_g2':'nairi_070_gift',
 'ws_otbornyi_070':'otborny_070',
 'ws_erebuni_30':'erebuni30',
 'ws_dvin_070':'dvin_070',
 'ws_armenia_070':'armenia_070',
 'ws_ararat_apricot':'ararat_apricot',
 'ws_ararat_coffee':'ararat_coffee',
 'ws_aznavour':'aznavour'};
const aliasKey=p=>String(p.id).split('--').at(-1);
const aliasRetailId=(p,k)=>p.id.split('--')[0]+'--'+k;
const verifiedAlias=(r,w,aliases)=>r&&w&&r.vendor_id===w.vendor_id&&r.id===aliasRetailId(w,aliases[aliasKey(w)]);
const cached=new WeakMap();
export function tierIndex(products){
 if(cached.has(products))return cached.get(products);
 const retail=new Map(),wholesale=new Map(),byRetail=new Map(),byWholesale=new Map(),alternateByRetail=new Map(),alternateByWholesale=new Map(),displayCat=new Map();
 for(const p of products){const m=ws(p)?wholesale:retail,k=key(p);if(!m.has(k))m.set(k,[]);m.get(k).push(p)}
 for(const p of products.filter(ws)){
  const a=retail.get(key(p))||[],b=wholesale.get(key(p))||[];
  const named=a.length===1?a[0]:null,alias=alternateAliases[aliasKey(p)]||sameUnitAliases[aliasKey(p)],candidate=alias?products.find(x=>!ws(x)&&x.id===aliasRetailId(p,alias)&&x.vendor_id===p.vendor_id):null,r=named||candidate;
  displayCat.set(p.id,r?.category||childCats[p.profile.ws.category_id]||'opt');
  if(r&&b.length===1&&eligiblePair(r,p,verifiedAlias(r,p,sameUnitAliases))){byRetail.set(r.id,p);byWholesale.set(p.id,r)}
  // The same food can be sold by whole item at retail and by kilograms at wholesale.
  // Keep both original selections and prices inside one card, without converting units.
  else if(r&&b.length===1&&good(r)&&good(p)&&(verifiedAlias(r,p,alternateAliases)||verifiedAlias(r,p,sameUnitAliases)||(p.profile.ws.unit==='kg'&&mode(r)!==mode(p)&&(mode(p)!=='EACH'||p.profile.minimum_g==null)&&['WEIGHED','WHOLE_BY_WEIGHT'].includes(mode(r))&&['WEIGHED','EACH'].includes(mode(p))&&(r.art===p.art||(r.id==='akhalkalaki--trout_rainbow'&&p.id==='akhalkalaki--ws_trout_rainbow'))))){
   alternateByRetail.set(r.id,p);alternateByWholesale.set(p.id,r);
  }
 }
 const display=products.filter(p=>!byWholesale.has(p.id)&&!alternateByWholesale.has(p.id)).map(p=>ws(p)?{...p,category:displayCat.get(p.id)}:p);
 const result={byRetail,byWholesale,alternateByRetail,alternateByWholesale,displayCat,display};cached.set(products,result);return result;
}
// Legacy wholesale URLs keep their original scope and ranking but share the canonical product card.
export function wholesaleCardProduct(index,p){return index.byWholesale.get(p.id)||index.alternateByWholesale.get(p.id)||p}
export function unifiedWholesaleGroups(index,groups){
 const seen=new Set(),result={};
 for(const group of ['primary','other','opposite'])result[group]=groups[group].map(p=>wholesaleCardProduct(index,p)).filter(p=>{if(seen.has(p.id))return false;seen.add(p.id);return true});
 return result;
}
export function wholesaleMinimumSelection(r,w){
 if(!w)return null;
 const n=tierMin(w);
 return mode(r)==='WEIGHED'?{grams:n}:mode(r)==='WHOLE_BY_WEIGHT'?{count:n,range_id:r.profile.ranges[0].id}:{count:n};
}
export function tierValid(p,s){
 const n=qty(p,s),min=tierMin(p),step=tierStep(p);
 return Number.isSafeInteger(n)&&n>=min&&(n-min)%step===0;
}
export function nextTierQuantity(p,s){const n=qty(p,s),min=tierMin(p),step=tierStep(p);return min+Math.max(0,Math.ceil((n-min)/step))*step}
export function tierSelection(r,w,s,quote,available){
 if(w&&tierValid(w,s))try{
  const b=quote(w,s);
  let a;try{a=quote(r,s)}catch{const n=qty(r,s);if(mode(r)!=='EACH'&&mode(r)!=='FIXED_PACK')throw Error('INVALID_QUANTITY');a={estimate_minor:r.price*n}};
  if(b.estimate_minor<a.estimate_minor&&available(w,b))return {product:w,quote:b,retail:a,saving:a.estimate_minor-b.estimate_minor};
 }catch{}
 return {product:r,quote:quote(r,s),saving:0};
}
// Once the customer reaches a volume break, use the actual wholesale step;
// on the way down from the minimum, restore the retail increment.
export function moveTierQuantity(r,w,s,delta,retailStep){
 if(!w)return null;
 const n=qty(r,s),min=tierMin(w),step=tierStep(w);
 if(!Number.isSafeInteger(n))return null;
 if(delta>0){
  if(n>=min)return selection(r,s,min+Math.max(0,Math.floor((n-min)/step)+1)*step);
  return selection(r,s,Math.min(min,n+retailStep));
 }
 if(n>min)return selection(r,s,min+Math.max(0,Math.ceil((n-min)/step)-1)*step);
 return selection(r,s,n-retailStep);
}
export const tierCopy={
 ru:{retail:'Розница',bulk:'Опт',only:'Только оптом',cheaper:'дешевле',from:'от',step:'шаг',saving:'Экономия',next:'До опта ещё',applied:'Оптовая цена',total:'За выбранное количество',all:'Результаты поиска',other:'В других отделах',multiple:'Оптовая цена действует при количестве, кратном шагу',units:'шт.',g:'г',kg:'кг'},
 hy:{retail:'Մանրածախ',bulk:'Մեծածախ',only:'Միայն մեծածախ',cheaper:'ավելի էժան',from:'սկսած',step:'քայլ',saving:'Խնայողություն',next:'Մեծածախի համար ևս',applied:'Մեծածախ գին',total:'Ընտրված քանակի համար',all:'Որոնման արդյունքներ',other:'Այլ բաժիններում',multiple:'Մեծածախ գինը գործում է նշված քայլով քանակի դեպքում',units:'հատ',g:'գ',kg:'կգ'},
 ka:{retail:'საცალო',bulk:'საბითუმო',only:'მხოლოდ საბითუმო',cheaper:'იაფია',from:'დან',step:'ბიჯი',saving:'დანაზოგი',next:'საბითუმომდე კიდევ',applied:'საბითუმო ფასი',total:'არჩეული რაოდენობისთვის',all:'ძიების შედეგები',other:'სხვა განყოფილებებში',multiple:'საბითუმო ფასი მოქმედებს მითითებული ბიჯის ჯერად რაოდენობაზე',units:'ც.',g:'გ',kg:'კგ'}
};
export function quantityText(p,n,lang='ru'){
 const t=tierCopy[lang]||tierCopy.ru,nf=new Intl.NumberFormat(lang,{maximumFractionDigits:3});
 return weight(p)?n>=1000?nf.format(n/1000)+' '+t.kg:nf.format(n)+' '+t.g:nf.format(n)+' '+t.units;
}

// A per-kilogram comparison uses verified weights from the offer, never its displayed total.
export function alternateComparison(r,w){
 const rid=aliasKey(r),wid=aliasKey(w);let retailKg,bulkKg,kgPerCount;
 if(['WEIGHED','WHOLE_BY_WEIGHT'].includes(mode(r)))retailKg=r.price;
 else if(r.profile.declared_net_g>0)retailKg=r.price*1000/r.profile.declared_net_g;
 else if(rid==='rafo_trout_caviar_100')retailKg=r.price*10;
 else if(['cutlet_beef_pork_each','lyulya_beef_pork_each','lyulya_chicken_each'].includes(rid))retailKg=r.price*4;
 if(weight(w)||mode(w)==='WHOLE_BY_WEIGHT'||w.profile.ws.unit==='kg'){bulkKg=w.price;kgPerCount=mode(w)==='WHOLE_BY_WEIGHT'?null:1}
 else if(w.profile.declared_net_g>0)kgPerCount=w.profile.declared_net_g/1000;
 else if(w.profile.ws.head_weight_g>0)kgPerCount=w.profile.ws.head_weight_g/1000;
 else if(wid==='ws_rafo_trout_caviar_100')kgPerCount=1;
 if(bulkKg==null&&kgPerCount>0)bulkKg=w.price/kgPerCount;
 const difference=retailKg-bulkKg;
 if(!Number.isFinite(difference)||difference<=0)return null;
 return {retailKg,bulkKg,difference,kgPerCount};
}
