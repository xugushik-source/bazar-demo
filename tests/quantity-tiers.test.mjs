import test from 'node:test';import assert from 'node:assert/strict';
import {tierIndex,tierMin,tierStep,tierSelection,tierValid,moveTierQuantity,quantityText,tierCopy} from '../public/quantity-tiers.js';
import {quote} from '../public/weight-policy.js';
const r={id:'coffee',vendor_id:'ovik',names:{ru:'Arabica Supremo Brazil'},category:'coffee',art:'arabica',price:3500,available:null,active:true,profile:{mode:'WEIGHED',policy_version:1,minimum_g:500,order_step_g:100,tolerance_bps:1000,tolerance_cap_g:1000000,supplier_stock_untracked:true,supplier_stock_group:'brazil'}};
const w={...r,id:'ws_coffee',category:'opt',price:3200,profile:{...r.profile,minimum_g:5000,order_step_g:1000,ws:{category_id:'coffee',min:5,step:1,unit:'kg'}}};
const q=(p,s)=>quote({...p.profile,exact_order_weight:true,id:p.id,variant_id:p.id,currency:'GEL',...(p.profile.mode==='WEIGHED'?{price_per_kg_minor:p.price}:{price_per_unit_minor:p.price})},s,p.id);
test('exact matching keeps both original SKUs and all unmatched wholesale goods visible in the ordinary category',()=>{
 const different={...w,id:'ws_case',names:{ru:'Coffee Ka 5 кг'},profile:{...w.profile,mode:'EACH'}};
 const other={...w,id:'ws_other',names:{ru:'Coffee from another source'},vendor_id:'another'};
 const idx=tierIndex([r,w,different,other]);assert.equal(idx.byRetail.get(r.id),w);assert.equal(idx.byWholesale.get(w.id),r);assert.deepEqual(idx.display.map(p=>[p.id,p.category]),[['coffee','coffee'],['ws_case','coffee'],['ws_other','coffee']]);
 assert.equal(w.category,'opt');assert.equal(w.price,3200);assert.equal(w.profile.minimum_g,5000);
});
test('different package or manufacturer never becomes a quantity discount; duplicate title fails closed',()=>{
 for(const p of [{...w,art:'different'}, {...w,vendor_id:'other'}, {...w,profile:{...w.profile,mode:'EACH'}},{...w,available:0},{...w,price:3500}]){
 const idx=tierIndex([r,p]);assert.equal(idx.byRetail.size,0);assert.equal(idx.display.length,2)}
 assert.equal(tierIndex([r,w,{...w,id:'duplicate'}]).byRetail.size,0);
});
test('price applies to the entire valid wholesale quantity; actual SKU, 3 GEL per kg difference, 15 GEL total saving',()=>{
 const a=tierSelection(r,w,{grams:4900},q,()=>true);assert.equal(a.product.id,r.id);assert.equal(a.saving,0);assert.equal(a.quote.estimate_minor,17150);
 const b=tierSelection(r,w,{grams:5000},q,()=>true);assert.equal(b.product.id,w.id);assert.equal(b.quote.estimate_minor,16000);assert.equal(b.saving,1500);assert.equal(r.price-w.price,300);
 const invalid=tierSelection(r,w,{grams:5100},q,()=>true);assert.equal(invalid.product.id,r.id);
 assert.equal(tierSelection(r,w,{grams:5000},q,()=>false).product.id,r.id);
 assert.equal(tierMin(w),5000);assert.equal(tierStep(w),1000);
});
test('plus/minus crosses the existing minimum and returns to retail without changing the amount silently',()=>{
 assert.deepEqual(moveTierQuantity(r,w,{grams:4900},1,100),{grams:5000});
 assert.deepEqual(moveTierQuantity(r,w,{grams:5000},1,100),{grams:6000});
 assert.deepEqual(moveTierQuantity(r,w,{grams:5000},-1,100),{grams:4900});
 assert.deepEqual(moveTierQuantity(r,w,{grams:6000},-1,100),{grams:5000});
 assert.equal(tierValid(w,{grams:5100}),false);
});
test('unit discounts respect quantity and pack size, including amounts over the retail 100-unit cap',()=>{
 const a={...r,id:'pack',price:1200,available:500,profile:{mode:'FIXED_PACK',policy_version:1,declared_net_g:500}},b={...a,id:'bulk',price:1100,profile:{...a.profile,ws:{category_id:'coffee',min:10,step:1}}};
 assert.equal(tierIndex([a,b]).byRetail.size,1);let o=tierSelection(a,b,{count:10},q,()=>true);assert.equal(o.quote.estimate_minor,11000);assert.equal(o.saving,1000);
 o=tierSelection(a,b,{count:110},q,()=>true);assert.equal(o.product.id,'bulk');assert.equal(o.saving,11000);
 assert.equal(tierIndex([a,{...b,profile:{...b.profile,declared_net_g:1000}}]).byRetail.size,0);
});
test('human quantities, local translations',()=>{assert.equal(quantityText(r,500,'ru'),'500 г');assert.equal(quantityText(r,5000,'ru'),'5 кг');for(const l of ['ru','hy','ka'])assert.ok(tierCopy[l].cheaper&&tierCopy[l].saving)});

test('whole heads and wholesale kilograms remain distinct order selections but appear in a single card',()=>{
 const head={...r,id:'cabbage',art:'cabbage',names:{ru:'Капуста кочаном'},category:'vegetables',price:200,available:100000,profile:{mode:'WHOLE_BY_WEIGHT',ranges:[{id:'standard',min_g:1000,max_g:2000,estimate_g:1500}]}};
 const bulk={...w,id:'ws_cabbage',art:'cabbage',names:head.names,price:150,profile:{...w.profile,ws:{category_id:'karo-veg',min:5,step:1,unit:'kg'}}};
 const idx=tierIndex([bulk,head]);assert.deepEqual(idx.display.map(x=>x.id),[head.id]);assert.equal(idx.byRetail.size,0);assert.equal(idx.alternateByRetail.get(head.id),bulk);assert.equal(idx.alternateByWholesale.get(bulk.id),head);assert.equal(bulk.profile.minimum_g,5000);assert.equal(head.price,200);
});

test('verified caviar, coffee and cheese packs are one card and compare like weights',async()=>{
 const {alternateComparison}=await import('../public/quantity-tiers.js');
 const mk=(id,price,profile)=>({...r,id:'akhalkalaki--'+id,price,profile});
 const m=(id,price,profile)=>({...w,id:'akhalkalaki--'+id,price,profile});
 const c=mk('rafo_trout_caviar_100',2300,{mode:'EACH'}),c1=m('ws_rafo_trout_caviar_100',20000,{mode:'EACH',ws:{min:1,step:1,volume:'1 кг',category_id:'fish'}});
 c1.names={ru:'Икра 1 кг'};c.names={ru:'Икра 100 г'};assert.equal(tierIndex([c1,c]).display.length,1);assert.equal(alternateComparison(c,c1).difference,3000);
 const coffee=mk('ovik_coffee_ka_500g',1200,{mode:'FIXED_PACK',declared_net_g:500}),pack=m('ws_ovik_coffee_ka_5kg',11000,{mode:'FIXED_PACK',declared_net_g:5000,ws:{min:1,step:1,unit:'pack',category_id:'coffee'}});pack.names={ru:'5 кг'};assert.equal(tierIndex([coffee,pack]).display.length,1);assert.equal(alternateComparison(coffee,pack).difference,200);
 const cheese=mk('jl_zavod_brine',2000,{mode:'WEIGHED'}),head=m('ws_jl_zavod_brine',11400,{mode:'EACH',ws:{min:1,step:1,head_weight_g:6000,category_id:'cheese'}});head.names={ru:'Головка 6 кг'};assert.equal(tierIndex([cheese,head]).display.length,1);assert.equal(alternateComparison(cheese,head).difference,100);
 assert.equal(tierIndex([c,{...c1,vendor_id:'different'}]).display.length,2);
});

test('legacy wholesale search keeps the scoped wholesale match once, unpaired products and other providers',async()=>{
 const {unifiedWholesaleGroups,wholesaleCardProduct,wholesaleMinimumSelection}=await import('../public/quantity-tiers.js');
 const retail={...r,id:'akhalkalaki--ovik_coffee_ka_500g',names:{ru:'Coffee Ka 500 g'},art:'coffee-ka',price:1200,available:100,profile:{mode:'EACH',declared_net_g:500}};
 const carton={...retail,id:'akhalkalaki--ws_ovik_coffee_ka_5kg',names:{ru:'Coffee Ka 5 kg'},category:'opt',price:10500,profile:{mode:'EACH',declared_net_g:5000,ws:{min:1,step:1,category_id:'coffee'}}};
 const unpaired={...w,id:'other',vendor_id:'other',names:{ru:'Different coffee'}};
 const i=tierIndex([r,w,retail,carton,unpaired]);
 assert.deepEqual(unifiedWholesaleGroups(i,{primary:[carton,w],other:[unpaired],opposite:[r,retail]}),{primary:[retail,r],other:[unpaired],opposite:[]});
 assert.equal(wholesaleCardProduct(i,unpaired),unpaired);
 assert.deepEqual(wholesaleMinimumSelection(r,w),{grams:5000});assert.equal(tierSelection(r,w,wholesaleMinimumSelection(r,w),q,()=>true).quote.estimate_minor,16000);
 const {wholesalePackMinimum}=await import('../public/wholesale.js');
 assert.equal(wholesalePackMinimum(carton).from,'Оптом от 5 кг');assert.equal(wholesalePackMinimum(carton).min,'Минимум 5 кг (1 уп.)');assert.equal(wholesalePackMinimum(w),null);
});
