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
const eligiblePair=(r,w)=>good(r)&&good(w)&&(Number(r.available)>0||r.profile.supplier_stock_untracked===true)&&(w.available==null||Number(w.available)>0)&&w.price<r.price&&['EACH','FIXED_PACK','WEIGHED','WHOLE_BY_WEIGHT'].includes(mode(r))&&mode(r)===mode(w)&&r.art===w.art&&
 equal(r.profile.declared_net_g,w.profile.declared_net_g)&&equal(r.profile.ranges,w.profile.ranges)&&
 equal(r.profile.supplier_stock_group,w.profile.supplier_stock_group)&&!r.profile.bulk&&
 Number.isSafeInteger(tierMin(w))&&tierMin(w)>0&&Number.isSafeInteger(tierStep(w))&&tierStep(w)>0&&
 // The retail quantity at the wholesale boundary must be valid as retail too.
 (!weight(r)||(tierMin(w)>=r.profile.minimum_g&&(tierMin(w)-r.profile.minimum_g)%r.profile.order_step_g===0));
const cached=new WeakMap();
export function tierIndex(products){
 if(cached.has(products))return cached.get(products);
 const retail=new Map(),wholesale=new Map(),byRetail=new Map(),byWholesale=new Map(),displayCat=new Map();
 for(const p of products){const m=ws(p)?wholesale:retail,k=key(p);if(!m.has(k))m.set(k,[]);m.get(k).push(p)}
 for(const p of products.filter(ws)){
  const a=retail.get(key(p))||[],b=wholesale.get(key(p))||[];
  const r=a.length===1?a[0]:null;
  displayCat.set(p.id,r?.category||childCats[p.profile.ws.category_id]||'opt');
  if(r&&b.length===1&&eligiblePair(r,p)){byRetail.set(r.id,p);byWholesale.set(p.id,r)}
 }
 const display=products.filter(p=>!byWholesale.has(p.id)).map(p=>ws(p)?{...p,category:displayCat.get(p.id)}:p);
 const result={byRetail,byWholesale,displayCat,display};cached.set(products,result);return result;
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
