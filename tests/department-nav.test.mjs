import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mainDepartments,groceryDepartments,categoriesIn,departmentChildren,departmentArt,isKnownRoute,sectionTitle,navCopy} from '../public/department-nav.js';
import {categories} from '../src/categories.mjs';

test('seven distinct top departments, ten grocery aisles, no loss of existing catalog categories',()=>{
 assert.equal(mainDepartments.length,7);
 assert.ok(groceryDepartments.length<=10);
 const mainProducts=categoriesIn('products');
 assert.equal(new Set(mainProducts).size,mainProducts.length);
 const groupCats=[...mainProducts,...categoriesIn('homemarket'),...categoriesIn('electronics')];
 assert.equal(new Set(groupCats).size,groupCats.length);
 for(const c of categories)assert.ok(groupCats.includes(c.id),c.id);
 for(const c of ['coffee','basturma','belarus','eggs','frozen','preserves','pantry','drinks','alcohol','sweets','cakes'])assert.ok(mainProducts.includes(c),c);
 assert.deepEqual(categoriesIn('produce'),['fruit','vegetables','herbs','berries']);
 assert.deepEqual(categoriesIn('electronics'),['phones','tablets','keypad']);
 assert.ok(!mainProducts.includes('household')&&!mainProducts.includes('phones'));
});
test('department captions RU HY KA and every representative real image exists',()=>{
 for(const l of ['ru','hy','ka']){
  for(const c of [...mainDepartments,...groceryDepartments])assert.equal(typeof sectionTitle(c,l),'string',c+l);
  for(const k of ['allProducts','allSection','choose','help','services','allCatalog'])assert.equal(typeof navCopy[l][k],'string');
 }
 for(const [k,v] of Object.entries(departmentArt)){
  const dir=v.startsWith('phones/')?'media':'media-tiles';
  assert.ok(fs.existsSync(new URL('../public/'+dir+'/'+v+'.jpg',import.meta.url)),k);
 }
});
test('new and old department direct links remain supported; all and child links explicit',()=>{
 for(const k of ['products','coffee','produce','fruit','vegetables','vypechka','basturma','trout','phones','tablets','keypad','wholesale','restaurant','all','herbs','dried','eggs','preserves','pantry'])
  assert.ok(isKnownRoute(k,[['basturma',['basturma']],['restaurant',['rf_pizza']]]),k);
 assert.equal(isKnownRoute('invalid-category'),false);assert.ok(!mainDepartments.includes('vypechka'));assert.match(sectionTitle('vypechka','ru'),/Пицца, хачапури, ламаджо/);
 assert.ok(departmentChildren.charcuterie.includes('basturma'));
 assert.ok(departmentChildren.products.includes('produce'));
});
