import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogURL,catalogQuery,sectionSearchCopy} from '../public/catalog-search.js';
import {isKnownRoute} from '../public/department-nav.js';
import {init,wsRoute,wsHTML} from '../public/wholesale.js';
import {words} from '../public/i18n.js';

test('catalog search URL preserves category, quote, referral and wholesale filters, removes legacy conflicting category hash',()=>{
 const base='https://bazarka.ge/?src=ig&ref=ABCDEFGHIJKLMNOP&cat=produce#fruit';
 const route=id=>['fruit','produce','rf_pizza'].includes(id);
 let href=new URL(catalogURL(base,'wholesale','Суджук · 400 г','?cat=wholesale&opt=basturma&brand=brand_a&man=maker',route),base);
 assert.deepEqual(Object.fromEntries(href.searchParams),{src:'ig',ref:'ABCDEFGHIJKLMNOP',cat:'wholesale',opt:'basturma',brand:'brand_a',man:'maker',q:'Суджук · 400 г'});
 assert.equal(href.hash,'');
 href=new URL(catalogURL(href.href,'wholesale','','?cat=wholesale&opt=basturma',route),base);
 assert.deepEqual(Object.fromEntries(href.searchParams),{src:'ig',ref:'ABCDEFGHIJKLMNOP',cat:'wholesale',opt:'basturma'});
 href=new URL(catalogURL(href.href,'rf_pizza','պիցցա','',route),base);
 assert.deepEqual(Object.fromEntries(href.searchParams),{src:'ig',ref:'ABCDEFGHIJKLMNOP',cat:'rf_pizza',q:'պիցցա'});
 href=new URL(catalogURL(href.href,'home','','',route),base);
 assert.deepEqual(Object.fromEntries(href.searchParams),{src:'ig',ref:'ABCDEFGHIJKLMNOP'});
 assert.equal(new URL(catalogURL('https://bazarka.ge/#about','produce','ვაშლი','',route),'https://bazarka.ge').hash,'#about');
 assert.equal(catalogQuery('x'.repeat(80)).length,60);
 assert.ok(isKnownRoute('rf_pizza',[['restaurant',['rf_pizza']]]));
 assert.ok(isKnownRoute('ap_filters',[['auto',['ap_filters']]]));
});
test('every catalogue sheet mounts one localized stable search and hides its home counterpart',()=>{
 const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const css=fs.readFileSync(new URL('../public/app.css',import.meta.url),'utf8');
 for(const lang of ['ru','hy','ka'])assert.ok(sectionSearchCopy(lang).search&&sectionSearchCopy(lang).clear);
 assert.equal(new Set(['ru','hy','ka'].map(l=>sectionSearchCopy(l).search)).size,3);
 assert.match(app,/id="section-search"/);
 assert.match(app,/head\.insertAdjacentHTML\('afterend',html\)/);
 assert.match(app,/drawProducts\(retailLanding\(\)\)/);
 assert.match(app,/drawProducts\(wsHTML\(\)\)/);
 assert.match(app,/compositionend/);
 assert.match(css,/body\.sheet-open #catalog \.section-head\{display:none\}/);
});
test('wholesale search remains scoped, preserves old exact query links and searches Armenian/Georgian names without duplicate control',async()=>{
 const old=globalThis.document;
 globalThis.document={addEventListener(){},querySelector(){return null}};
 try{
  const make=(id,category_id,names,brand_id)=>({id,category:'opt',names,price:1000,profile:{mode:'EACH',ws:{category_id,brand_id,min:1,step:1}},available:10});
  const p=[
   make('sujuk400','basturma',{ru:'Суджук · 400 г',hy:'Սուջուխ 400 գ',ka:'სუჯუხი 400 გ'},'a'),
   make('sujuk800','basturma',{ru:'Суджук · 800 г',hy:'Սուջուխ 800 գ',ka:'სუჯუხი 800 გ'},'b'),
   make('sujuk_distractor','meat',{ru:'Суджук · 400 г',hy:'Սուջուխ 400 գ',ka:'სუჯუხი 400 გ'},'a')
  ];
  let q='';
  init({data:()=>({products:p,ws:{categories:[{id:'basturma',names:{ru:'Бастурма'}},{id:'meat',names:{ru:'Мясо'}}],brands:[{id:'a',names:{ru:'A'}},{id:'b',names:{ru:'B'}}],manufacturers:[]}}),locale:()=> 'ru',t:k=>words.ru[k]||k,esc:String,money:String,name:o=>o?.names?.ru||'',basket:()=>[],photo:()=>'/photo.jpg',search:()=>q});
  wsRoute(new URLSearchParams({opt:'basturma',brand:'a'}));
  for(const term of ['Суджук · 400 г','Սուջուխ','სუჯუხი']){
   q=term;const html=wsHTML();
   assert.match(html,/data-ws-id="sujuk400"/);
   assert.doesNotMatch(html,/data-ws-id="sujuk800"|data-ws-id="sujuk_distractor"|data-ws-search/);
  }
  q='несуществующийтовар';assert.match(wsHTML(),/Ничего не найдено/);
  q='Суджук · 800 г';assert.doesNotMatch(wsHTML(),/data-ws-id=/);
  wsRoute(new URLSearchParams({opt:'basturma'}));assert.match(wsHTML(),/data-ws-id="sujuk800"/);
  q='';await new Promise(r=>setTimeout(r,0));
 }finally{globalThis.document=old}
});
