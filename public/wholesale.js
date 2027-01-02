import {tierCopy} from './quantity-tiers.js?v=jan02-legacy';
import {supplierStockUnknown,supplierStockNotice,showSupplierStockNotice} from './supplier-stock.js?v=coffee-clean-dec31';
import {fruitPhotoCredit} from './fruit-photo-credit.js?v=amul-fruit-dec27';
import {searchProducts,orderTextWords} from './order-text.js?v=supplier-untracked-dec27';
import {roundOptPrice}from './opt-price.js';
import {WHOLE_MAX_COUNT,weightPrice} from './weight-policy.js?v=ws-whole-v1';
import {mediaVersions} from './media-versions.js?v=jan02-chechil';
import {remotePhotos,illustrativePhotos,illustrativePhotoLabel} from './photos.js?v=jan02-chechil';
// «ОПТ» (owner 05.12): the wholesale storefront and the wholesale lines of the cart. The goods are ordinary shop products that carry
// profile.ws = {min, step, category_id, brand_id, manufacturer_id, volume}; nothing about cost, markup or stock reaches this file.
// app.js gives a context (data, language, helpers, basket access) once through init(); the module draws the section and reacts to
// its own [data-ws] controls, so the retail code stays as it was. The server checks the same minimum again on every quote and order.
const MAX=5000;
let ctx=null;
const state={cat:'',brand:'',man:'',qty:{}};
export const isWs=p=>!!p?.profile?.ws;
const lc=s=>String(s??'').toLocaleLowerCase();
const weighed=p=>p?.profile?.mode==='WEIGHED';
const whole=p=>p?.profile?.mode==='WHOLE_BY_WEIGHT';
const modePackPrice=p=>!weighed(p)&&!whole(p)&&p.profile.ws.unit!=='kg'&&!headG(p);
const wholeRange=(p,s)=>p.profile.ranges?.find(r=>r.id===s?.range_id)||p.profile.ranges?.[0];
const currentRange=p=>wholeRange(p,inCart(p)?.selection);
const stockUnit=(p,s)=>weighed(p)?1000:whole(p)?Math.max(1,wholeRange(p,s)?.max_g||1):1;
const productMax=p=>whole(p)?WHOLE_MAX_COUNT:MAX;
const selected=(p,s)=>weighed(p)?(s?.grams!=null?s.grams/1000:p.profile.ws.legacy_kg_count?s?.count:undefined):s?.count;
const grams=n=>Math.round(n*1000);
const selection=(p,n,s)=>weighed(p)?{grams:grams(n)}:whole(p)?{count:n,range_id:wholeRange(p,s)?.id}:{count:n};
const setBasket=(p,n)=>{state.qty[p.id]=n;return weighed(p)?ctx.setGrams(p.id,grams(n)):whole(p)?ctx.setCount(p.id,n,currentRange(p)?.id):ctx.setCount(p.id,n)};
const available=(p,s=inCart(p)?.selection)=>p.available==null?null:(weighed(p)?p.available/1000:Math.floor(p.available/stockUnit(p,s)));
// Quantize weights in integer grams; counts remain integer pieces.
function snap(p,v) {
 const w=p.profile.ws,scale=weighed(p)?1000:1,min=Math.round(w.min*scale),step=Math.round((w.step||1)*scale);
 const raw=Number(v);
 if(!Number.isFinite(raw))return w.min;
 return (min+Math.max(0,Math.floor((Math.floor(raw*scale+1e-7)-min)/step))*step)/scale;
}
const ceiling=(p,s)=>snap(p,Math.min(productMax(p),available(p,s)??productMax(p)));
const clamp=(p,v,s)=>Math.min(ceiling(p,s),snap(p,v));
const added=(p,n,delta)=>weighed(p)?(grams(n)+delta*grams(p.profile.ws.step||1))/1000:n+delta*(p.profile.ws.step||1);
const wholeWeight=(p,n)=>n*(currentRange(p)?.estimate_g??0);
const wholeText=(key,grams)=>ctx.t(key).replace('{w}',new Intl.NumberFormat(ctx.locale?.()||'ru',{maximumFractionDigits:3}).format(grams/1000));
const cardTotal=(p,n)=>whole(p)?weightPrice(p.price,wholeWeight(p,n)):weighed(p)?weightPrice(p.price,grams(n)):p.price*n;
const comparisonSaving=(p,n,comparison)=>comparison?Math.max(0,Math.round(comparison.retailKg*(whole(p)?wholeWeight(p,n)/1000:n*comparison.kgPerCount))-cardTotal(p,n)):0;
const wsData=()=>ctx.data().ws||{categories:[],manufacturers:[],brands:[]};
const wsGoods=()=>{const bs=wsData().brands,rank=p=>{const i=bs.findIndex(b=>b.id===p.profile.ws.brand_id);return i<0?999:i};return ctx.data().products.filter(isWs).sort((a,b)=>rank(a)-rank(b)||(a.profile.ws.category_id==='cognac'&&b.profile.ws.category_id==='cognac'?a.price-b.price:0)||ctx.name(a).localeCompare(ctx.name(b),undefined,{numeric:true}))};
const brandOf=p=>wsData().brands.find(b=>b.id===p.profile.ws.brand_id)||null;
const manOf=p=>{const b=brandOf(p),id=p.profile.ws.manufacturer_id||b?.manufacturer_id||null;return wsData().manufacturers.find(m=>m.id===id)||null};
const inCart=p=>ctx.basket().find(b=>b.product_id===p.id);
const qtyOf=p=>clamp(p,state.qty[p.id]??selected(p,inCart(p)?.selection)??p.profile.ws.min);
const hay=p=>{const b=brandOf(p),m=manOf(p);return lc([...Object.values(p.names||{}),...Object.values(b?.names||{}),...Object.values(m?.names||{}),p.profile.ws.volume].join(' '))};
const wsAdultCategories=['cognac','vodka','sparkling'];// 18+ (owner 06.12)
const cats=()=>wsData().categories,kids=id=>cats().filter(c=>c.parent_id===id),inTree=(p,id)=>p.profile.ws.category_id===id||cats().find(c=>c.id===p.profile.ws.category_id)?.parent_id===id;
const inScope=p=>{const w=p.profile.ws;
 if(state.cat&&!inTree(p,state.cat))return false;
 if(state.brand&&w.brand_id!==state.brand)return false;
 if(state.man&&manOf(p)?.id!==state.man)return false;
 return true};
// Search uses the same wholesale scope and card renderer as normal browsing.
export const wsSearchInScope=p=>isWs(p)&&inScope(p);
export const wsSearchFields=p=>{
 if(!isWs(p))return {category:[],brand:[],extra:[]};
 const c=cats().find(c=>c.id===p.profile.ws.category_id),parent=cats().find(x=>x.id===c?.parent_id);
 return {category:[...Object.values(c?.names||{}),...Object.values(parent?.names||{})],brand:[...Object.values(brandOf(p)?.names||{}),...Object.values(manOf(p)?.names||{})],extra:[p.profile.ws.volume]};
};
const logo=(o,fallback)=>o?.logo?`<img src="${ctx.esc(o.logo)}" alt="" width="64" height="64" loading="lazy">`:`<i class="ws-mono" aria-hidden="true">${ctx.esc([...String(fallback||'?')][0].toUpperCase())}</i>`;
const countOf=(pred)=>wsGoods().filter(pred).length;

// Owner 06.12 (navigation): the way around is always in sight — the sections as one row of chips (the current one is highlighted, «Все разделы» leads back to the start) and, inside a section, its brands as a second row. Nothing has to be hunted for.
const chip=(attrs,label,active,n)=>`<button type="button" class="ws-chip${active?' active':''}" data-ws="go" ${attrs}${active?' aria-current="true"':''}>${ctx.esc(label)}${n!=null?` <small>${n}</small>`:''}</button>`;
function scopeBar(){const t=ctx.t,w=wsData();if(!state.cat&&!state.brand&&!state.man)return '';
 const leaves=w.categories.filter(g=>!g.parent_id).flatMap(g=>kids(g.id).length?kids(g.id):[g]);
 let out=`<div class="ws-scope" role="navigation" aria-label="${ctx.esc(t('categories'))}"><div class="ws-row1">${chip('data-cat="" data-brand="" data-man=""','← '+t('wsAllSections'),false).replace('class="ws-chip','class="ws-chip ws-back')}<div class="ws-chips">${leaves.map(c=>chip(`data-cat="${ctx.esc(c.id)}" data-brand="" data-man=""`,ctx.name(c),state.cat===c.id,countOf(p=>inTree(p,c.id)))).join('')}</div></div>`;
 const cur=w.categories.find(c=>c.id===state.cat);
 if(cur&&!kids(cur.id).length){const inCat=wsGoods().filter(p=>inTree(p,cur.id)),bs=w.brands.filter(b=>inCat.some(p=>p.profile.ws.brand_id===b.id));
  if(bs.length>1)out+=`<div class="ws-chips ws-chips-brands">${chip(`data-cat="${ctx.esc(cur.id)}" data-brand="" data-man=""`,t('wsAllBrands'),!state.brand)}${bs.map(b=>chip(`data-cat="${ctx.esc(cur.id)}" data-brand="${ctx.esc(b.id)}" data-man=""`,ctx.name(b),state.brand===b.id,inCat.filter(p=>p.profile.ws.brand_id===b.id).length)).join('')}</div>`}
 if(!ctx.search().trim())setTimeout(()=>document.querySelector('.ws-chip.active')?.scrollIntoView({inline:'center',block:'nearest'}),0);
 return out+'</div>'}
function crumbs(){const t=ctx.t,w=wsData(),parts=[`<button type="button" data-ws="go" data-cat="" data-brand="" data-man="">‹ ${ctx.esc(t('group_wholesale'))}</button>`];
 const c=w.categories.find(x=>x.id===state.cat),m=w.manufacturers.find(x=>x.id===state.man),b=w.brands.find(x=>x.id===state.brand);
 const up=c?.parent_id?w.categories.find(x=>x.id===c.parent_id):null;
 if(up)parts.push(`<button type="button" data-ws="go" data-cat="${ctx.esc(up.id)}" data-brand="" data-man="">${ctx.esc(ctx.name(up))}</button>`);
 if(c)parts.push(`<button type="button" data-ws="go" data-cat="${ctx.esc(c.id)}" data-brand="" data-man="">${ctx.esc(ctx.name(c))}</button>`);
 if(m)parts.push(`<span>${ctx.esc(ctx.name(m))}</span>`);
 if(b)parts.push(`<span>${ctx.esc(ctx.name(b))}</span>`);
 return `<nav class="ws-crumbs" aria-label="${ctx.esc(t('group_wholesale'))}">${parts.join('<i aria-hidden="true">›</i>')}</nav>`}

// Category tiles show photos of the goods, never a section placeholder or an unrelated brand image.
const coverArt={basturma:'anto-basturma',sausage:'mado-leninakan-380',frankfurters:'mado-sausages-milk-500',energy:'mado-adrenaline-025',canned:'mado-vana-khash',cheese:'cheese/chechil',chem:'ws/domex_blue',cognac:'ws/cog_akhtamar',vodka:'mado-druzhba-050',snacks:'mado-jerky-pork-030',sliced:'mado-basturma-slice-060'};
// Exact existing product assets whose catalogue art key differs from the asset filename.
const exactArtBySku={
 'akhalkalaki--ws_artur_borjomi_05':'artur-borjomi-05',
 'akhalkalaki--ws_artur_redbull_yellow_025':'artur-redbull-yellow-025',
 'akhalkalaki--ws_trout_rainbow':'trout-rainbow',
};
const knownPhoto=art=>typeof art==='string'&&art!=='ws/placeholder'&&!art.startsWith('ws/ph_')&&(!!mediaVersions[art]||!!remotePhotos[art]||art.startsWith('ws-img:'));
// Retail reused these packshots across variants. The kefir label reads 3.2%;
// Maaza's original source is 250 ml. No distinct net-weight photos were found for the other pairs.
const unverifiedVariantPhotos=new Set([
 'artur-kefir-1','artur-kefir-35','artur-juice-mango-1',
 'artur-stew-pork-338','artur-stew-pork-525',
 'artur-olives-coopoliva-pitted-425','artur-olives-coopoliva-pitted-850',
 'artur-olives-coopoliva-plain-425','artur-olives-coopoliva-plain-850',
]);
export const exactWholesaleArt=p=>knownPhoto(p.art)&&!unverifiedVariantPhotos.has(p.art)?p.art:knownPhoto(exactArtBySku[p.id])?exactArtBySku[p.id]:'';
const productPhoto=p=>{const art=exactWholesaleArt(p);return art?ctx.photo(art,p.category):''};
const noPhoto=()=>({ru:'Фото пока нет',hy:'Լուսանկար դեռ չկա',ka:'ფოტო ჯერ არ არის'}[ctx.locale?.()]||'Фото пока нет');
const photoHTML=(p,card=true)=>{const src=productPhoto(p);return src?card
 ?`<img src="${ctx.esc(src)}" alt="${ctx.esc(ctx.name(p))}" width="230" height="230" loading="lazy">`
 :`<img src="${ctx.esc(src)}" alt="">`
 :card?`<span class="hint">${ctx.esc(noPhoto())}</span>`:'<span aria-hidden="true"></span>'};
function categoryPhoto(c,products){
 const goods=products.filter(p=>inTree(p,c.id));
 const preferred=goods.find(p=>exactWholesaleArt(p)===coverArt[c.id]);
 const fallback=goods.find(p=>exactWholesaleArt(p));
 return preferred||fallback?productPhoto(preferred||fallback):'';
}
const navCard=(attrs,o,sub,count,productList)=>{const src=productList?categoryPhoto(o,productList):'';
 const visual=productList?(src?`<img class="ws-category-photo" src="${ctx.esc(src)}" alt="" width="128" height="76" decoding="async">`:''):logo(o,ctx.name(o));
 return `<button type="button" class="ws-nav-card${productList?' ws-category-card':''}" data-ws="go" ${attrs}>${visual}<b>${ctx.esc(ctx.name(o))}</b>${sub?`<small>${ctx.esc(sub)}</small>`:''}<small>${ctx.esc(ctx.t('wsGoods').replace('{n}',count))}</small></button>`};


// Two catalog items are sold by the head, not by actual weighed kilograms.
const headWeightsG={ws_jl_zavod_brine:5500,ws_jl_zavod_fresh:5500};
const headG=p=>p.profile?.ws?.category_id==='cheese'&&p.profile.ws.unit!=='kg'?(p.profile.ws.head_weight_g||headWeightsG[p.id.split('--').at(-1)]||0):0;
const weightText=(p,n)=>new Intl.NumberFormat(ctx.locale?.()||'ru',{maximumFractionDigits:3}).format(headG(p)*n/1000);
const headLabel=(p,n,key)=>ctx.t(key).replace('{w}',weightText(p,n));
const headUnitPrice=p=>ctx.money(roundOptPrice(p.price*1000/headG(p)));
const headHint=p=>ctx.esc(headLabel(p,1,'wsHeadOneWeight'))+' · '+ctx.money(p.price)+' '+ctx.esc(ctx.t('wsPerHead'));
export function wholesalePackMinimum(p,lang='ru'){
 const w=p.profile.ws,g=p.profile.declared_net_g;
 if(!modePackPrice(p)||!Number.isSafeInteger(g)||g<1000)return null;
 const weight=new Intl.NumberFormat(lang,{maximumFractionDigits:3}).format(w.min*g/1000);
 const pack=new Intl.NumberFormat(lang).format(w.min);
 const labels={ru:{from:'Оптом от '+weight+' кг',min:'Минимум '+weight+' кг ('+pack+' уп.)'},hy:{from:'Մեծածախ՝ '+weight+' կգ-ից',min:'Առնվազն '+weight+' կգ ('+pack+' փաթ.)'},ka:{from:'საბითუმოდ '+weight+' კგ-დან',min:'მინიმუმ '+weight+' კგ ('+pack+' შეფ.)'}};
 return labels[lang]||labels.ru;
}
const minCaption=(p,key)=>wholesalePackMinimum(p,ctx.locale?.())?.[key==='wsFrom'?'from':'min']||U(p,key).replace('{n}',p.profile.ws.min);
function productCard(p,{embedded=false,comparison=null,variantName=''}={}){const t=ctx.t,w=p.profile.ws,q=qtyOf(p),b=brandOf(p),m=manOf(p),line=inCart(p),out=(available(p)!=null&&available(p)<w.min)||(whole(p)&&!currentRange(p)),noPrice=!(p.price>0),
 who=b?ctx.name(b):'',head=headG(p);// the brand (EGLE, Domox …) may be written on the card (owner 06.12); the manufacturer and the supplier never are
 return (embedded?`<section class="ws-card alternate-offer" data-ws-id="${ctx.esc(p.id)}" data-retail-kg="${comparison?.retailKg??''}" data-kg-per-count="${comparison?.kgPerCount??''}"><p class="offer-label">${ctx.esc((tierCopy[ctx.locale?.()]||tierCopy.ru).bulk)}</p>${variantName?`<p class="ws-variant-label">${ctx.esc(variantName)}</p>`:''}`:`<article class="product ws-card" data-ws-id="${ctx.esc(p.id)}"><div class="art">${photoHTML(p)}${illustrativePhotos.has(exactWholesaleArt(p))?`<span class="photo-illustration">${ctx.esc(illustrativePhotoLabel(ctx.locale?.()))}</span>`:''}<span class="ws-badge">${ctx.esc(p.category!=='opt'?(tierCopy[ctx.locale?.()]||tierCopy.ru).only:t('group_wholesale'))}</span>${wsAdultCategories.includes(w.category_id)?`<span class="adult-badge">${ctx.esc(t('adultOnly'))}</span>`:''}</div>`+
 `${who?`<p class="supplier ws-who">${ctx.esc(who)}</p>`:''}<h3>${ctx.esc(ctx.name(p))}</h3>${w.volume&&!ctx.name(p).includes(w.volume)?`<p class="ws-vol">${ctx.esc(w.volume)}</p>`:''}`)+
 `<div class="product-foot"><span class="price">${noPrice?ctx.esc(t('wsNoPrice')):(head?'≈ '+headUnitPrice(p):ctx.money(p.price))+`<small>${ctx.esc(head?t('wsPerPieceKg'):whole(p)?t('wsPerPieceKg'):U(p,'wsPerPiece'))}</small>`}</span></div>${head&&!noPrice?`<p class="ws-from">${headHint(p)}</p>`:''}<p class="ws-from">${ctx.esc(minCaption(p,'wsFrom'))}</p>${embedded&&comparison&&comparison.kgPerCount!==1&&modePackPrice(p)?`<p class="pack-kg-price">${ctx.money(Math.round(comparison.bulkKg))} <small>${ctx.esc(t('wsPerPieceKg'))}</small></p>`:''}${embedded&&comparison?`<p class="tier-saving">${ctx.money(Math.round(comparison.difference))} ${ctx.esc((tierCopy[ctx.locale?.()]||tierCopy.ru).cheaper)} ${ctx.esc(t('wsPerPieceKg'))}</p>`:''}`+
 (noPrice?'':out?`<p class="ws-out">${ctx.esc(t('wsNoStock'))}</p>`:
 `<div class="ws-qty"><button type="button" data-ws="dec" data-id="${ctx.esc(p.id)}" aria-label="−" ${q<=w.min?'disabled':''}>−</button><input type="number" inputmode="${weighed(p)?'decimal':'numeric'}" min="${w.min}" max="${ceiling(p)}" step="${w.step||1}" value="${q}" data-ws-qty="${ctx.esc(p.id)}" aria-label="${ctx.esc(U(p,'wsPcs'))}"><button type="button" data-ws="inc" data-id="${ctx.esc(p.id)}" aria-label="+" ${q>=ceiling(p)?'disabled':''}>+</button></div>`+
 `<p class="ws-warn" hidden>${ctx.esc(minCaption(p,'wsMin'))}</p><p class="ws-total">${head?`<span class="ws-head-weight">${ctx.esc(headLabel(p,q,'wsHeadSelectedWeight'))}</span><br>`:''}${whole(p)?`<span class="ws-whole-weight">${ctx.esc(wholeText('wsWholeWeight',wholeWeight(p,q)))}</span><br>`:''}${ctx.esc(t(whole(p)?'estimated':'wsTotalFor'))}: <b>${ctx.money(cardTotal(p,q))}</b></p>${embedded&&comparison?`<p class="tier-saving ws-comparison-saving">${ctx.esc((tierCopy[ctx.locale?.()]||tierCopy.ru).saving)} <b>${ctx.money(comparisonSaving(p,q,comparison))}</b></p>`:''}${whole(p)?`<p class="ws-from">${ctx.esc(t('wsWholeSettlement'))}</p>`:''}`+
 `<button type="button" class="primary ws-add" data-ws="add" data-id="${ctx.esc(p.id)}">${ctx.esc(t(line?'wsUpdate':'wsAdd'))}</button>${line?`<p class="inbasket ws-in">${ctx.esc((head?t('wsHeadInCart'):U(p,'wsInCart')).replace('{n}',selected(p,line.selection)))}</p>`:''}`)+`${ctx.availabilityLink?.(p)||''}${showSupplierStockNotice(p)?`<p class="bulk-hint">${ctx.esc(supplierStockNotice(ctx.locale?.()))}</p>`:''}${embedded?'</section>':fruitPhotoCredit(p.art,ctx.locale?.())+'</article>'}`}

export const wsSearchCard=(p,options)=>productCard(p,options);

// Owner 06.12: every section and subsection has its own link: /?cat=wholesale&opt=<category>&brand=<brand>&man=<manufacturer>. The address bar follows the clicks; an unknown id falls back to the whole section.
const ID=/^[a-z0-9_-]{1,40}$/;
export function wsRoute(sp){const g=k=>{const v=sp.get(k)||'';return ID.test(v)?v:''};state.cat=g('opt');state.brand=g('brand');state.man=g('man')}
export function wsLink(){const sp=new URLSearchParams({cat:'wholesale'});if(state.cat)sp.set('opt',state.cat);if(state.brand)sp.set('brand',state.brand);if(state.man)sp.set('man',state.man);return '?'+sp}
function syncUrl(){if(ctx.syncRoute)return ctx.syncRoute();try{history.replaceState(null,'',location.pathname+wsLink())}catch{}}
function sane(){const w=wsData();if(state.cat&&!w.categories.some(c=>c.id===state.cat))state.cat='';if(state.brand&&!w.brands.some(b=>b.id===state.brand))state.brand='';if(state.man&&!w.manufacturers.some(m=>m.id===state.man))state.man=''}
export function wsHTML(){sane();const t=ctx.t,w=wsData(),all=wsGoods(),q=lc(ctx.search()).trim(),scoped=all.filter(inScope),literal=q?scoped.filter(p=>hay(p).includes(q)):scoped,goods=literal.length||!q?literal:searchProducts(scoped,q,hay),
 top=!state.cat&&!state.brand&&!state.man&&!q;
 let out=`<section class="ws-section"><div class="ws-head"><h2>${ctx.esc(t('group_wholesale'))}</h2><p class="ws-lead">${ctx.esc(t('wsLead'))}</p></div>${state.cat==='basturma'?`<div class="ws-scope"><div class="ws-chips"><a class="ws-chip" href="?cat=basturma">${ctx.esc(t('basturmaRetail'))}</a><span class="ws-chip active" aria-current="page">${ctx.esc(t('basturmaWholesale'))}</span></div></div>`:''}${scopeBar()}`;
 if(!all.length)return out+`<p class="empty">${ctx.esc(t('wsEmpty'))}</p></section>`;
 if(top){
  out+=w.categories.filter(c=>!c.parent_id).map(g=>{const ks=kids(g.id);return ks.length?`<section class="ws-group"><h3 class="ws-sub"><button type="button" data-ws="go" data-cat="${ctx.esc(g.id)}" data-brand="" data-man="">${ctx.esc(ctx.name(g))}</button></h3><div class="ws-nav">${ks.map(c=>navCard(`data-cat="${ctx.esc(c.id)}"`,c,'',all.filter(p=>inTree(p,c.id)).length,all)).join('')}</div></section>`:`<div class="ws-nav">${navCard(`data-cat="${ctx.esc(g.id)}"`,g,'',all.filter(p=>inTree(p,g.id)).length,all)}</div>`}).join('');
 }else{
  const inCat=all.filter(p=>!state.cat||inTree(p,state.cat)),sub=kids(state.cat),
   brands=w.brands.filter(b=>inCat.some(p=>p.profile.ws.brand_id===b.id)),
   mans=w.manufacturers.filter(m=>inCat.some(p=>manOf(p)?.id===m.id)),
   man=w.manufacturers.find(m=>m.id===state.man);
  if(sub.length&&!q){// a group: only its categories, the goods come one level down
   out+=`<h3 class="ws-sub">${ctx.esc(t('categories'))}</h3><div class="ws-nav">${sub.map(c=>navCard(`data-cat="${ctx.esc(c.id)}"`,c,'',all.filter(p=>inTree(p,c.id)).length,all)).join('')}</div>`;return out+`</section>`}
  if(man)out+=`<div class="ws-man-head">${logo(man,ctx.name(man))}<div><h3>${ctx.esc(ctx.name(man))}</h3>${man.country?`<small>${ctx.esc(t('wsCountry'))}: ${ctx.esc(man.country)}</small>`:''}<small>${ctx.esc(t('wsGoods').replace('{n}',countOf(p=>manOf(p)?.id===man.id)))}</small></div></div>`;
  if(mans.length&&!state.man&&!q)out+=`<h3 class="ws-sub">${ctx.esc(t('wsMans'))}</h3><div class="ws-nav">${mans.map(m=>navCard(`data-cat="${ctx.esc(state.cat)}" data-man="${ctx.esc(m.id)}" data-brand=""`,m,m.country||'',inCat.filter(p=>manOf(p)?.id===m.id).length)).join('')}</div>`;
  const shownBrands=state.man?brands.filter(b=>inCat.some(p=>p.profile.ws.brand_id===b.id&&manOf(p)?.id===state.man)):brands;
  if(state.man&&shownBrands.length)out+=`<div class="ws-chips">${shownBrands.map(b=>chip(`data-cat="${ctx.esc(state.cat)}" data-man="${ctx.esc(state.man)}" data-brand="${ctx.esc(state.brand===b.id?'':b.id)}"`,ctx.name(b),state.brand===b.id)).join('')}</div>`;
  out+=`<div class="grid ws-grid">${goods.map(p=>ctx.renderOffer?ctx.renderOffer(p):productCard(p)).join('')||`<p class="empty" role="status">${ctx.esc(q?orderTextWords(ctx.locale?.()||'ru').noResults:t('wsEmpty'))}</p>`}</div>`}
 return out+`</section>`}

// The cart: wholesale lines are one block with its own header, a badge and their own quantity control (never below the minimum).
export function wsCartBlock(q){const t=ctx.t,rows=q.quotes.filter(l=>isWs(ctx.data().products.find(p=>p.id===l.product_id)));
 if(!rows.length)return '';
 return `<div class="ws-cart"><h3 class="ws-cart-title"><span class="ws-badge">${ctx.esc(t('group_wholesale'))}</span> ${ctx.esc(t('wsCartTitle'))}</h3>${rows.map(l=>{const p=ctx.data().products.find(p=>p.id===l.product_id),w=p.profile.ws,n=weighed(p)?l.target_g/1000:l.count;
  return `<div class="row ws-row">${photoHTML(p,false)}<div class="grow"><h3>${ctx.esc(ctx.name(p))}</h3><small><span class="ws-badge">${ctx.esc(t('group_wholesale'))}</span> ${headG(p)?`≈ ${headUnitPrice(p)} ${ctx.esc(t('wsPerPieceKg'))} · ${headHint(p)}<br>${n} ${ctx.esc(U(p,'wsPcs'))} · ${ctx.esc(headLabel(p,n,'wsHeadSelectedWeight'))}`:whole(p)?`${ctx.money(p.price)} ${ctx.esc(t('wsPerPieceKg'))} · ${n} ${ctx.esc(U(p,'wsPcs'))} · ${ctx.esc((l.target_g/1000).toLocaleString()+' '+t('unitKg'))}`:`${ctx.money(p.price)} × ${n} ${ctx.esc(U(p,'wsPcs'))}`}</small></div><strong>${ctx.money(l.estimate_minor)}</strong>`+
  `<div class="ws-row-ctl"><div class="ws-qty ws-qty-cart"><button type="button" data-ws="cdec" data-id="${ctx.esc(p.id)}" aria-label="−" ${n<=w.min?'disabled':''}>−</button><input type="number" inputmode="${weighed(p)?'decimal':'numeric'}" min="${w.min}" max="${ceiling(p)}" step="${w.step||1}" value="${n}" data-ws-cqty="${ctx.esc(p.id)}" aria-label="${ctx.esc(U(p,'wsPcs'))}"><button type="button" data-ws="cinc" data-id="${ctx.esc(p.id)}" aria-label="+" ${n>=ceiling(p)?'disabled':''}>+</button></div><small>${ctx.esc(minCaption(p,'wsMin'))}</small><button type="button" data-do="remove" data-id="${ctx.esc(p.id)}">${ctx.esc(t('remove'))}</button></div></div>`}).join('')}</div>`}

// A saved basket from before the minimum (or edited by hand) is lifted to the minimum; the server refuses anything lower anyway.
export function wsNormalize(basket){if(!ctx)return false;let changed=false;for(const b of basket){const p=ctx.data().products.find(x=>x.id===b.product_id);if(isWs(p)){const q=selected(p,b.selection),n=clamp(p,q,b.selection),next=selection(p,n,b.selection);if(q!==n||weighed(p)&&b.selection?.grams!==next.grams||whole(p)&&b.selection?.range_id!==next.range_id){b.selection=next;if(whole(p))state.qty[p.id]=n;changed=true}}}return changed}

function setTotal(card,p,v){const warn=card.querySelector('.ws-warn'),n=clamp(p,v);card.querySelector('.ws-total b').textContent=ctx.money(cardTotal(p,n));const totalWeight=card.querySelector('.ws-whole-weight');if(totalWeight)totalWeight.textContent=wholeText('wsWholeWeight',wholeWeight(p,n));const weight=card.querySelector('.ws-head-weight');if(weight)weight.textContent=headLabel(p,n,'wsHeadSelectedWeight');const saved=card.querySelector('.ws-comparison-saving b');if(saved)saved.textContent=ctx.money(comparisonSaving(p,n,{retailKg:Number(card.dataset.retailKg),kgPerCount:Number(card.dataset.kgPerCount)}));if(warn)warn.hidden=!(Number(v)<p.profile.ws.min||!Number.isFinite(Number(v)));card.querySelector('[data-ws="dec"]').disabled=n<=p.profile.ws.min;const up=card.querySelector('[data-ws="inc"]');if(up)up.disabled=n>=ceiling(p)}
const kg=p=>p?.profile?.ws?.unit==='kg',headKeys={wsPerPiece:'wsPerHead',wsFrom:'wsHeadFrom',wsPcs:'wsHeadPcs',wsMin:'wsHeadMin'},U=(p,k)=>ctx.t(headG(p)?headKeys[k]||k:kg(p)?k+'Kg':k);
const prod=id=>ctx.data().products.find(p=>p.id===id);
async function click(el){const a=el.dataset.ws,p=el.dataset.id?prod(el.dataset.id):null;
 if(a==='go'){ctx.beforeRoute?.();state.cat=el.dataset.cat??'';state.brand=el.dataset.brand??'';state.man=el.dataset.man??'';syncUrl();ctx.render();return}
 if(!p)return;
 if(a==='dec'||a==='inc'){const card=el.closest('.ws-card'),inp=card.querySelector('[data-ws-qty]'),v=clamp(p,added(p,Number(inp.value)||p.profile.ws.min,a==='inc'?1:-1));state.qty[p.id]=v;inp.value=v;setTotal(card,p,v);return}
 if(a==='add'){const card=el.closest('.ws-card'),v=clamp(p,card.querySelector('[data-ws-qty]').value);state.qty[p.id]=v;setBasket(p,v);ctx.sound('add');ctx.toast(ctx.t('wsAdded'));ctx.render();return}
 if(a==='cdec'||a==='cinc'){const cur=selected(p,inCart(p)?.selection)||p.profile.ws.min,v=clamp(p,added(p,cur,a==='cinc'?1:-1));if(v===cur&&a==='cdec'){ctx.toast(U(p,'wsMin').replace('{n}',p.profile.ws.min));return}setBasket(p,v);await ctx.cart()}}
export function init(c){ctx=c;
 document.addEventListener('click',e=>{const el=e.target.closest?.('[data-ws]');if(el)click(el).catch(err=>ctx.toast(ctx.errorText(err)))});
 document.addEventListener('input',e=>{const id=e.target.dataset?.wsQty;if(!id)return;const p=prod(id),card=e.target.closest('.ws-card');if(p&&card){state.qty[id]=clamp(p,e.target.value);setTotal(card,p,e.target.value)}});
 document.addEventListener('change',async e=>{const id=e.target.dataset?.wsQty,cid=e.target.dataset?.wsCqty;
  if(id){const p=prod(id),v=clamp(p,e.target.value);e.target.value=v;state.qty[id]=v;setTotal(e.target.closest('.ws-card'),p,v)}
  if(cid){const p=prod(cid),v=clamp(p,e.target.value);setBasket(p,v);await ctx.cart()}})}
