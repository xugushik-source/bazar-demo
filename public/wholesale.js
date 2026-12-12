// «ОПТ» (owner 05.12): the wholesale storefront and the wholesale lines of the cart. The goods are ordinary shop products that carry
// profile.ws = {min, step, category_id, brand_id, manufacturer_id, volume}; nothing about cost, markup or stock reaches this file.
// app.js gives a context (data, language, helpers, basket access) once through init(); the module draws the section and reacts to
// its own [data-ws] controls, so the retail code stays as it was. The server checks the same minimum again on every quote and order.
import {isHead,headRange,headStart,headStep,headFromTotal,headSelection,headEstimate,headTotal}from './heads.js';
const MAX=5000;
let ctx=null;
const state={cat:'',brand:'',man:'',qty:{},head:{}};
export const isWs=p=>!!p?.profile?.ws;
const lc=s=>String(s??'').toLocaleLowerCase();
const clamp=(p,v)=>{const w=p.profile.ws,mn=w.min||12,hi=Math.max(mn,Math.min(MAX,p.available==null?MAX:Math.floor(p.available)));v=Math.floor(Number(v));return Number.isFinite(v)?Math.min(hi,Math.max(mn,v)):mn};
const wsData=()=>ctx.data().ws||{categories:[],manufacturers:[],brands:[]};
const wsGoods=()=>{const bs=wsData().brands,rank=p=>{const i=bs.findIndex(b=>b.id===p.profile.ws.brand_id);return i<0?999:i};return ctx.data().products.filter(isWs).sort((a,b)=>rank(a)-rank(b)||(a.profile.ws.category_id==='cognac'&&b.profile.ws.category_id==='cognac'?a.price-b.price:0)||ctx.name(a).localeCompare(ctx.name(b),undefined,{numeric:true}))};
const brandOf=p=>wsData().brands.find(b=>b.id===p.profile.ws.brand_id)||null;
const manOf=p=>{const b=brandOf(p),id=p.profile.ws.manufacturer_id||b?.manufacturer_id||null;return wsData().manufacturers.find(m=>m.id===id)||null};
const inCart=p=>ctx.basket().find(b=>b.product_id===p.id);
const kgText=g=>(g/1000).toFixed(1).replace('.',',');
const headState=p=>{const r=headRange(p),c=inCart(p)?.selection;return state.head[p.id]??(c?.each_g?{n:c.count,each:c.each_g}:headStart(r))};
const headInfo=(p,h)=>h.n?ctx.t('wsHeadInfo').replace('{n}',h.n).replace('{kg}',kgText(h.each)):ctx.t('wsHeadZero');
const headControl=(p,h,cart)=>`<div class="ws-qty${cart?' ws-qty-cart':''}"><button type="button" data-ws="${cart?'hcdec':'hdec'}" data-id="${ctx.esc(p.id)}" aria-label="−" ${!cart&&!h.n?'disabled':''}>−</button><input type="number" inputmode="decimal" min="0" max="140" step="0.1" value="${(headTotal(h)/1000).toFixed(1)}" data-ws-head${cart?'c':''}="${ctx.esc(p.id)}" aria-label="${ctx.esc(ctx.t('wsKg'))}"><button type="button" data-ws="${cart?'hcinc':'hinc'}" data-id="${ctx.esc(p.id)}" aria-label="+">+</button></div><p class="ws-head-info" data-ws-info>${ctx.esc(headInfo(p,h))}</p>`;

const qtyOf=p=>clamp(p,state.qty[p.id]??inCart(p)?.selection?.count??p.profile.ws.min);
const hay=p=>{const b=brandOf(p),m=manOf(p);return lc([...Object.values(p.names||{}),...Object.values(b?.names||{}),...Object.values(m?.names||{}),p.profile.ws.volume].join(' '))};
const wsAdultCategories=['cognac','vodka'];// 18+ (owner 06.12)
const cats=()=>wsData().categories,kids=id=>cats().filter(c=>c.parent_id===id),inTree=(p,id)=>p.profile.ws.category_id===id||cats().find(c=>c.id===p.profile.ws.category_id)?.parent_id===id;
const matches=p=>{const w=p.profile.ws,q=lc(ctx.search()).trim();
 if(state.cat&&!inTree(p,state.cat))return false;
 if(state.brand&&w.brand_id!==state.brand)return false;
 if(state.man&&manOf(p)?.id!==state.man)return false;
 return !q||hay(p).includes(q)};
const logo=(o,fallback)=>o?.logo?`<img src="${ctx.esc(o.logo)}" alt="" width="64" height="64" loading="lazy">`:`<i class="ws-mono" aria-hidden="true">${ctx.esc([...String(fallback||'?')][0].toUpperCase())}</i>`;
const countOf=(pred)=>wsGoods().filter(pred).length;

// Owner 06.12 (navigation): the way around is always in sight — the sections as one row of chips (the current one is highlighted, «Все разделы» leads back to the start) and, inside a section, its brands as a second row. Nothing has to be hunted for.
const chip=(attrs,label,active,n)=>`<button type="button" class="ws-chip${active?' active':''}" data-ws="go" ${attrs}${active?' aria-current="true"':''}>${ctx.esc(label)}${n!=null?` <small>${n}</small>`:''}</button>`;
function scopeBar(){const t=ctx.t,w=wsData();if(!state.cat&&!state.brand&&!state.man)return '';
 const leaves=w.categories.filter(g=>!g.parent_id).flatMap(g=>kids(g.id));
 let out=`<div class="ws-scope" role="navigation" aria-label="${ctx.esc(t('categories'))}"><div class="ws-row1">${chip('data-cat="" data-brand="" data-man=""','← '+t('wsAllSections'),false).replace('class="ws-chip','class="ws-chip ws-back')}<div class="ws-chips">${leaves.map(c=>chip(`data-cat="${ctx.esc(c.id)}" data-brand="" data-man=""`,ctx.name(c),state.cat===c.id,countOf(p=>inTree(p,c.id)))).join('')}</div></div>`;
 const cur=w.categories.find(c=>c.id===state.cat);
 if(cur&&!kids(cur.id).length){const inCat=wsGoods().filter(p=>inTree(p,cur.id)),bs=w.brands.filter(b=>inCat.some(p=>p.profile.ws.brand_id===b.id));
  if(bs.length>1)out+=`<div class="ws-chips ws-chips-brands">${chip(`data-cat="${ctx.esc(cur.id)}" data-brand="" data-man=""`,t('wsAllBrands'),!state.brand)}${bs.map(b=>chip(`data-cat="${ctx.esc(cur.id)}" data-brand="${ctx.esc(b.id)}" data-man=""`,ctx.name(b),state.brand===b.id,inCat.filter(p=>p.profile.ws.brand_id===b.id).length)).join('')}</div>`}
 setTimeout(()=>document.querySelector('.ws-chip.active')?.scrollIntoView({inline:'center',block:'nearest'}),0);
 return out+'</div>'}
function crumbs(){const t=ctx.t,w=wsData(),parts=[`<button type="button" data-ws="go" data-cat="" data-brand="" data-man="">‹ ${ctx.esc(t('group_wholesale'))}</button>`];
 const c=w.categories.find(x=>x.id===state.cat),m=w.manufacturers.find(x=>x.id===state.man),b=w.brands.find(x=>x.id===state.brand);
 const up=c?.parent_id?w.categories.find(x=>x.id===c.parent_id):null;
 if(up)parts.push(`<button type="button" data-ws="go" data-cat="${ctx.esc(up.id)}" data-brand="" data-man="">${ctx.esc(ctx.name(up))}</button>`);
 if(c)parts.push(`<button type="button" data-ws="go" data-cat="${ctx.esc(c.id)}" data-brand="" data-man="">${ctx.esc(ctx.name(c))}</button>`);
 if(m)parts.push(`<span>${ctx.esc(ctx.name(m))}</span>`);
 if(b)parts.push(`<span>${ctx.esc(ctx.name(b))}</span>`);
 return `<nav class="ws-crumbs" aria-label="${ctx.esc(t('group_wholesale'))}">${parts.join('<i aria-hidden="true">›</i>')}</nav>`}

const navCard=(attrs,o,sub,count)=>`<button type="button" class="ws-nav-card" data-ws="go" ${attrs}>${logo(o,ctx.name(o))}<b>${ctx.esc(ctx.name(o))}</b>${sub?`<small>${ctx.esc(sub)}</small>`:''}<small>${ctx.esc(ctx.t('wsGoods').replace('{n}',count))}</small></button>`;

function headCard(p,line){const h=headState(p),t=ctx.t;return `<p class="ws-from">${ctx.esc(t('wsHeadNote'))}</p>`+headControl(p,h,false)+`<p class="ws-total">${ctx.esc(t('wsTotalFor'))}: <b>≈ ${ctx.money(headEstimate(p.price,h))}</b></p><button type="button" class="primary ws-add" data-ws="add" data-id="${ctx.esc(p.id)}" ${h.n?'':'disabled'}>${ctx.esc(t(line?'wsUpdate':'wsAdd'))}</button>${line?`<p class="inbasket ws-in">${ctx.esc(t('wsInCartHead').replace('{n}',headInfo(p,{n:line.selection.count,each:line.selection.each_g||headRange(p).estimate_g})))}</p>`:''}`}
function productCard(p){const t=ctx.t,w=p.profile.ws,q=qtyOf(p),b=brandOf(p),m=manOf(p),line=inCart(p),out=p.available!=null&&p.available<w.min,noPrice=!(p.price>0),
 who=b?ctx.name(b):'';// the brand (EGLE, Domox …) may be written on the card (owner 06.12); the manufacturer and the supplier never are
 return `<article class="product ws-card" data-ws-id="${ctx.esc(p.id)}"><div class="art"><img src="${ctx.esc(ctx.photo(p.art,p.category))}" alt="${ctx.esc(ctx.name(p))}" width="230" height="230" loading="lazy"><span class="ws-badge">${ctx.esc(t('group_wholesale'))}</span>${wsAdultCategories.includes(w.category_id)?`<span class="adult-badge">${ctx.esc(t('adultOnly'))}</span>`:''}</div>`+
 `${who?`<p class="supplier ws-who">${ctx.esc(who)}</p>`:''}<h3>${ctx.esc(ctx.name(p))}</h3>${w.volume&&!ctx.name(p).includes(w.volume)?`<p class="ws-vol">${ctx.esc(w.volume)}</p>`:''}`+
 `<div class="product-foot"><span class="price">${noPrice?ctx.esc(t('wsNoPrice')):ctx.money(p.price)+`<small>${ctx.esc(U(p,'wsPerPiece'))}</small>`}</span></div>${isHead(p)?'':`<p class="ws-from">${ctx.esc(U(p,'wsFrom').replace('{n}',w.min))}</p>`}`+
 (noPrice?'':out?`<p class="ws-out">${ctx.esc(t('wsNoStock'))}</p>`:isHead(p)?headCard(p,line):
 `<div class="ws-qty"><button type="button" data-ws="dec" data-id="${ctx.esc(p.id)}" aria-label="−" ${q<=w.min?'disabled':''}>−</button><input type="number" inputmode="numeric" min="${w.min}" max="${MAX}" step="${w.step||1}" value="${q}" data-ws-qty="${ctx.esc(p.id)}" aria-label="${ctx.esc(U(p,'wsPcs'))}"><button type="button" data-ws="inc" data-id="${ctx.esc(p.id)}" aria-label="+">+</button></div>`+
 `<p class="ws-warn" hidden>${ctx.esc(U(p,'wsMin').replace('{n}',w.min))}</p><p class="ws-total">${ctx.esc(t('wsTotalFor'))}: <b>${ctx.money(p.price*q)}</b></p>`+
 `<button type="button" class="primary ws-add" data-ws="add" data-id="${ctx.esc(p.id)}">${ctx.esc(t(line?'wsUpdate':'wsAdd'))}</button>${line?`<p class="inbasket ws-in">${ctx.esc(t('wsInCart').replace('{n}',line.selection.count))}</p>`:''}`)+`</article>`}

// Owner 06.12: every section and subsection has its own link: /?cat=wholesale&opt=<category>&brand=<brand>&man=<manufacturer>. The address bar follows the clicks; an unknown id falls back to the whole section.
const ID=/^[a-z0-9_-]{1,40}$/;
export function wsRoute(sp){const g=k=>{const v=sp.get(k)||'';return ID.test(v)?v:''};state.cat=g('opt');state.brand=g('brand');state.man=g('man')}
export function wsLink(){const sp=new URLSearchParams({cat:'wholesale'});if(state.cat)sp.set('opt',state.cat);if(state.brand)sp.set('brand',state.brand);if(state.man)sp.set('man',state.man);return '?'+sp}
function syncUrl(){try{history.replaceState(null,'',location.pathname+wsLink())}catch{}}
function sane(){const w=wsData();if(state.cat&&!w.categories.some(c=>c.id===state.cat))state.cat='';if(state.brand&&!w.brands.some(b=>b.id===state.brand))state.brand='';if(state.man&&!w.manufacturers.some(m=>m.id===state.man))state.man=''}
export function wsHTML(){sane();const t=ctx.t,w=wsData(),all=wsGoods(),q=lc(ctx.search()).trim(),goods=all.filter(matches),
 top=!state.cat&&!state.brand&&!state.man&&!q;
 let out=`<section class="ws-section"><div class="ws-head"><h2>${ctx.esc(t('group_wholesale'))}</h2><p class="ws-lead">${ctx.esc(t('wsLead'))}</p><input type="search" class="ws-search" data-ws-search placeholder="${ctx.esc(t('search'))}" value="${ctx.esc(ctx.search())}" aria-label="${ctx.esc(t('search'))}"></div>${scopeBar()}`;
 if(!all.length)return out+`<p class="empty">${ctx.esc(t('wsEmpty'))}</p></section>`;
 if(top){
  out+=w.categories.filter(c=>!c.parent_id).map(g=>{const ks=kids(g.id);return ks.length?`<section class="ws-group"><h3 class="ws-sub"><button type="button" data-ws="go" data-cat="${ctx.esc(g.id)}" data-brand="" data-man="">${ctx.esc(ctx.name(g))}</button></h3><div class="ws-nav">${ks.map(c=>navCard(`data-cat="${ctx.esc(c.id)}"`,c,'',countOf(p=>inTree(p,c.id)))).join('')}</div></section>`:`<div class="ws-nav">${navCard(`data-cat="${ctx.esc(g.id)}"`,g,'',countOf(p=>inTree(p,g.id)))}</div>`}).join('');
 }else{
  const inCat=all.filter(p=>!state.cat||inTree(p,state.cat)),sub=kids(state.cat),
   brands=w.brands.filter(b=>inCat.some(p=>p.profile.ws.brand_id===b.id)),
   mans=w.manufacturers.filter(m=>inCat.some(p=>manOf(p)?.id===m.id)),
   man=w.manufacturers.find(m=>m.id===state.man);
  if(sub.length&&!q){// a group: only its categories, the goods come one level down
   out+=`<h3 class="ws-sub">${ctx.esc(t('categories'))}</h3><div class="ws-nav">${sub.map(c=>navCard(`data-cat="${ctx.esc(c.id)}"`,c,'',countOf(p=>inTree(p,c.id)))).join('')}</div>`;return out+`</section>`}
  if(man)out+=`<div class="ws-man-head">${logo(man,ctx.name(man))}<div><h3>${ctx.esc(ctx.name(man))}</h3>${man.country?`<small>${ctx.esc(t('wsCountry'))}: ${ctx.esc(man.country)}</small>`:''}<small>${ctx.esc(t('wsGoods').replace('{n}',countOf(p=>manOf(p)?.id===man.id)))}</small></div></div>`;
  if(mans.length&&!state.man)out+=`<h3 class="ws-sub">${ctx.esc(t('wsMans'))}</h3><div class="ws-nav">${mans.map(m=>navCard(`data-cat="${ctx.esc(state.cat)}" data-man="${ctx.esc(m.id)}" data-brand=""`,m,m.country||'',inCat.filter(p=>manOf(p)?.id===m.id).length)).join('')}</div>`;
  const shownBrands=state.man?brands.filter(b=>inCat.some(p=>p.profile.ws.brand_id===b.id&&manOf(p)?.id===state.man)):brands;
  if(state.man&&shownBrands.length)out+=`<div class="ws-chips">${shownBrands.map(b=>chip(`data-cat="${ctx.esc(state.cat)}" data-man="${ctx.esc(state.man)}" data-brand="${ctx.esc(state.brand===b.id?'':b.id)}"`,ctx.name(b),state.brand===b.id)).join('')}</div>`;
  out+=`<div class="grid ws-grid">${goods.map(productCard).join('')||`<p class="empty">${ctx.esc(t('wsEmpty'))}</p>`}</div>`}
 return out+`</section>`}

// The cart: wholesale lines are one block with its own header, a badge and their own quantity control (never below the minimum).
export function wsCartBlock(q){const t=ctx.t,rows=q.quotes.filter(l=>isWs(ctx.data().products.find(p=>p.id===l.product_id)));
 if(!rows.length)return '';
 return `<div class="ws-cart"><h3 class="ws-cart-title"><span class="ws-badge">${ctx.esc(t('group_wholesale'))}</span> ${ctx.esc(t('wsCartTitle'))}</h3>${rows.map(l=>{const p=ctx.data().products.find(p=>p.id===l.product_id),w=p.profile.ws,n=l.count;
  if(isHead(p)){const h={n,each:l.each_estimate_g};return `<div class="row ws-row"><img src="${ctx.esc(ctx.photo(p.art,p.category))}" alt=""><div class="grow"><h3>${ctx.esc(ctx.name(p))}</h3><small><span class="ws-badge">${ctx.esc(t('group_wholesale'))}</span> ${ctx.money(p.price)}${ctx.esc(t('wsPerKgShort'))} · ${ctx.esc(headInfo(p,h))}</small></div><strong>≈ ${ctx.money(l.estimate_minor)}</strong><div class="ws-row-ctl">${headControl(p,h,true)}<button type="button" data-do="remove" data-id="${ctx.esc(p.id)}">${ctx.esc(t('remove'))}</button></div></div>`}
  return `<div class="row ws-row"><img src="${ctx.esc(ctx.photo(p.art,p.category))}" alt=""><div class="grow"><h3>${ctx.esc(ctx.name(p))}</h3><small><span class="ws-badge">${ctx.esc(t('group_wholesale'))}</span> ${ctx.money(p.price)} × ${n} ${ctx.esc(U(p,'wsPcs'))}</small></div><strong>${ctx.money(l.estimate_minor)}</strong>`+
  `<div class="ws-row-ctl"><div class="ws-qty ws-qty-cart"><button type="button" data-ws="cdec" data-id="${ctx.esc(p.id)}" aria-label="−" ${n<=w.min?'disabled':''}>−</button><input type="number" inputmode="numeric" min="${w.min}" max="${MAX}" step="${w.step||1}" value="${n}" data-ws-cqty="${ctx.esc(p.id)}" aria-label="${ctx.esc(U(p,'wsPcs'))}"><button type="button" data-ws="cinc" data-id="${ctx.esc(p.id)}" aria-label="+">+</button></div><small>${ctx.esc(U(p,'wsMin').replace('{n}',w.min))}</small><button type="button" data-do="remove" data-id="${ctx.esc(p.id)}">${ctx.esc(t('remove'))}</button></div></div>`}).join('')}</div>`}

// A saved basket from before the minimum (or edited by hand) is lifted to the minimum; the server refuses anything lower anyway.
export function wsNormalize(basket){if(!ctx)return false;let changed=false;for(const b of basket){const p=ctx.data().products.find(x=>x.id===b.product_id);if(isHead(p)){const r=headRange(p),c=b.selection||{};if(!(Number.isInteger(c.count)&&c.count>=1&&c.count<=20&&Number.isInteger(c.each_g)&&c.each_g>=r.min_g&&c.each_g<=(r.pick_max_g??r.max_g)&&(c.count===1||c.each_g>=r.estimate_g)&&c.range_id===r.id)){b.selection=headSelection(r,headStart(r));changed=true}}else if(isWs(p)){const n=clamp(p,b.selection?.count);if(b.selection?.count!==n){b.selection={count:n};changed=true}}}return changed}

function setTotal(card,p,v){const warn=card.querySelector('.ws-warn'),n=clamp(p,v);card.querySelector('.ws-total b').textContent=ctx.money(p.price*n);if(warn)warn.hidden=!(Number(v)<p.profile.ws.min||!Number.isFinite(Number(v)));card.querySelector('[data-ws="dec"]').disabled=n<=p.profile.ws.min}
const kg=p=>p?.profile?.ws?.unit==='kg'||isHead(p),U=(p,k)=>ctx.t(kg(p)?k+'Kg':k);
const prod=id=>ctx.data().products.find(p=>p.id===id);
function paintHead(card,p,h){card.querySelector('[data-ws-head]').value=(headTotal(h)/1000).toFixed(1);card.querySelector('[data-ws-info]').textContent=headInfo(p,h);card.querySelector('.ws-total b').textContent='≈ '+ctx.money(headEstimate(p.price,h));card.querySelector('[data-ws="hdec"]').disabled=!h.n;card.querySelector('[data-ws="add"]').disabled=!h.n}
async function click(el){const a=el.dataset.ws,p=el.dataset.id?prod(el.dataset.id):null;
 if(a==='go'){state.cat=el.dataset.cat??'';state.brand=el.dataset.brand??'';state.man=el.dataset.man??'';syncUrl();ctx.render();return}
 if(!p)return;

 if(a==='hdec'||a==='hinc'){const card=el.closest('.ws-card'),r=headRange(p),h=headStep(r,headState(p),a==='hinc'?1:-1);state.head[p.id]=h;paintHead(card,p,h);return}
 if(a==='hcdec'||a==='hcinc'){const r=headRange(p),h=headStep(r,headState(p),a==='hcinc'?1:-1);state.head[p.id]=h;ctx.setSelection(p.id,h.n?headSelection(r,h):null);await ctx.cart();return}
 if(a==='add'&&isHead(p)){const h=headState(p);if(!h.n)return;ctx.setSelection(p.id,headSelection(headRange(p),h));ctx.sound('add');ctx.toast(ctx.t('wsAdded'));ctx.render();return}
 if(a==='dec'||a==='inc'){const card=el.closest('.ws-card'),inp=card.querySelector('[data-ws-qty]'),v=clamp(p,(Number(inp.value)||p.profile.ws.min)+(a==='inc'?1:-1));state.qty[p.id]=v;inp.value=v;setTotal(card,p,v);return}
 if(a==='add'){const card=el.closest('.ws-card'),v=clamp(p,card.querySelector('[data-ws-qty]').value);state.qty[p.id]=v;ctx.setCount(p.id,v);ctx.sound('add');ctx.toast(ctx.t('wsAdded'));ctx.render();return}
 if(a==='cdec'||a==='cinc'){const cur=inCart(p)?.selection?.count||p.profile.ws.min,v=clamp(p,cur+(a==='cinc'?1:-1));if(v===cur&&a==='cdec'){ctx.toast(U(p,'wsMin').replace('{n}',p.profile.ws.min));return}ctx.setCount(p.id,v);await ctx.cart()}}
export function init(c){ctx=c;
 document.addEventListener('click',e=>{const el=e.target.closest?.('[data-ws]');if(el)click(el).catch(err=>ctx.toast(ctx.errorText(err)))});
 document.addEventListener('input',e=>{if(e.target.dataset?.wsSearch!==undefined){const el=e.target,pos=el.selectionStart;ctx.setSearch(el.value);ctx.render();const n=document.querySelector('[data-ws-search]');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch{}}return}const id=e.target.dataset?.wsQty;if(!id)return;const p=prod(id),card=e.target.closest('.ws-card');if(p&&card){state.qty[id]=clamp(p,e.target.value);setTotal(card,p,e.target.value)}});
 document.addEventListener('change',async e=>{const id=e.target.dataset?.wsQty,cid=e.target.dataset?.wsCqty;
  const hid=e.target.dataset?.wsHead,hcid=e.target.dataset?.wsHeadc;
  if(hid){const p=prod(hid),h=headFromTotal(headRange(p),Number(String(e.target.value).replace(',','.'))*1000);state.head[hid]=h;paintHead(e.target.closest('.ws-card'),p,h)}
  if(hcid){const p=prod(hcid),r=headRange(p),h=headFromTotal(r,Number(String(e.target.value).replace(',','.'))*1000);state.head[hcid]=h;ctx.setSelection(hcid,h.n?headSelection(r,h):null);await ctx.cart()}
  if(id){const p=prod(id),v=clamp(p,e.target.value);e.target.value=v;state.qty[id]=v;setTotal(e.target.closest('.ws-card'),p,v)}
  if(cid){const p=prod(cid),v=clamp(p,e.target.value);ctx.setCount(cid,v);await ctx.cart()}})}
