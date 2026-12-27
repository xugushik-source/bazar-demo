import test from 'node:test';
import assert from 'node:assert/strict';
import {weightControlStep,adjustWeight} from '../public/weight-controls.js';
import {quote,assess} from '../src/weight-policy.mjs';
import {manualRetailProfile} from '../src/manual-dispatch.mjs';
const p=(minimum_g,order_step_g)=>({id:'p',mode:'WEIGHED',currency:'GEL',policy_version:1,minimum_g,order_step_g,tolerance_bps:1000,tolerance_cap_g:50,price_per_kg_minor:500});
test('one-gram and 50g policy increments get 100g shopper +/- without changing quote policy',()=>{
 const fresh=manualRetailProfile(p(200,100),'fruit',true);
 assert.equal(fresh.minimum_g,500);assert.equal(fresh.order_step_g,1);assert.equal(weightControlStep(fresh),100);
 for(const g of [937,1000,1051]){const up=adjustWeight(fresh,g,1);assert.equal(up,g+100);assert.equal(adjustWeight(fresh,up,-1),g);assert.equal(quote(fresh,{grams:g},'l').target_g,g)}
 const nuts=p(100,50);assert.equal(weightControlStep(nuts),100);
 for(const g of [100,150,250,1050]){assert.equal(adjustWeight(nuts,g,1),g+100);assert.equal(adjustWeight(nuts,g+100,-1),g);assert.equal(quote(nuts,{grams:g},'l').target_g,g)}
 assert.equal(assess(quote(nuts,{grams:150},'l'),{product_id:'p',variant_id:'p',net_g:153}).actual_minor,77);
});
test('existing larger steps, minimum, stock, original grid and removal are preserved',()=>{
 for(const [min,step] of [[500,100],[500,200],[1000,500],[5000,1000],[2500,2500]]){const profile=p(min,step);assert.equal(weightControlStep(profile),step);const up=adjustWeight(profile,min,1);assert.equal(up,min+step);assert.equal(adjustWeight(profile,up,-1),min);assert.doesNotThrow(()=>quote(profile,{grams:up},'l'));assert.equal(adjustWeight(profile,min,-1,{removeBelowMin:true}),null);assert.equal(adjustWeight(profile,min,-1),min)}
 const n=p(100,50);assert.equal(adjustWeight(n,150,-1,{removeBelowMin:true}),100);assert.equal(adjustWeight(n,100,-1,{removeBelowMin:true}),null);
 assert.equal(adjustWeight(n,150,1,{max:200}),150);
 assert.equal(adjustWeight(n,'',1),200);
 assert.equal(adjustWeight(n,137,1),250);
 assert.equal(adjustWeight(n,137,-1),100);
});

test('loose retail fruit minimum is 500g only; prior exact quote and other modes stay unchanged',()=>{
 const raw=p(200,100),fruit=manualRetailProfile(raw,'fruit',true);
 assert.equal(fruit.minimum_g,500);assert.throws(()=>quote(fruit,{grams:499},'l'),/INVALID_ORDER_STEP/);
 assert.equal(quote(fruit,{grams:500},'l').target_g,500);assert.equal(quote(fruit,{grams:537},'l').target_g,537);
 assert.equal(adjustWeight(fruit,200,1),500);assert.equal(adjustWeight(fruit,200,-1,{removeBelowMin:true}),null);
 assert.equal(manualRetailProfile(raw,'vegetables',true).minimum_g,1);
 assert.equal(manualRetailProfile(raw,'berries',true).minimum_g,1);
 assert.equal(manualRetailProfile(p(1000,500),'fruit',false).minimum_g,1000);
 assert.equal(manualRetailProfile({...raw,minimum_g:1,order_step_g:1},'fruit',true,{retainMinimum:true}).minimum_g,1);
 for(const mode of ['EACH','FIXED_PACK','WHOLE_BY_WEIGHT']) {const item={...raw,mode};assert.equal(manualRetailProfile(item,'fruit',true),item)}
 const ws={...raw,ws:{min:5,step:1}};assert.equal(manualRetailProfile(ws,'fruit',true),ws);
});
