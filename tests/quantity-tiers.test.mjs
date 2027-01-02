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
