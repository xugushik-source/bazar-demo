import test from 'node:test';
import assert from 'node:assert/strict';
import {init, wsHTML, wsRoute} from '../public/wholesale.js';
import {photoPath} from '../public/photos.js';

test('wholesale category cards use actual catalog product photos, not initials or generic placeholders',async()=>{
 const oldDocument=globalThis.document;
 globalThis.document={addEventListener(){},querySelector(){return null}};
 try{
  const c=(id,name,parent_id='')=>({id,names:{ru:name},parent_id});
  const p=(id,category_id,art)=>({id,names:{ru:id},art,price:100,category:'meat',profile:{ws:{category_id,min:2}}});
  const data={ws:{categories:[c('meatprod','Мясо'),c('sausage','Колбасы','meatprod'),c('frankfurters','Сосиски','meatprod'),c('unknown','Без фото','meatprod'),c('fresh','Свежее'),c('fish','Рыба','fresh')],manufacturers:[],brands:[]},
   products:[p('sausage-wrong','sausage','missing-art'),p('sausage-real','sausage','mado-leninakan-380'),p('frankfurters-real','frankfurters','mado-sausages-milk-500'),p('no-photo','unknown','missing-art'),p('akhalkalaki--ws_trout_rainbow','fish','ws/ph_fish')]};
  init({data:()=>data,name:o=>o?.names?.ru??'',photo:photoPath,basket:()=>[],search:()=>'',t:k=>k,esc:String});
  wsRoute(new URLSearchParams());
  const html=wsHTML();
  for(const src of ['mado-leninakan-380','mado-sausages-milk-500','trout-rainbow'])assert.ok(html.includes(src));
  assert.doesNotMatch(html,/ws-mono|missing-art|ws\/ph_fish/);
  assert.match(html,/data-cat="unknown"><b>Без фото/);
  wsRoute(new URLSearchParams({opt:'meatprod'}));
  const group=wsHTML();
  assert.match(group,/mado-sausages-milk-500/);
  assert.doesNotMatch(group,/trout-rainbow/);
  await new Promise(resolve=>setTimeout(resolve,0));
 }finally{globalThis.document=oldDocument}
});

test('wholesale uses exact existing retail assets, not mislabeled fallback images',async()=>{
 const {exactWholesaleArt,wsCartBlock}=await import('../public/wholesale.js');
 const oldDocument=globalThis.document;
 globalThis.document={addEventListener(){},querySelector(){return null}};
 try{
  const pr=art=>({ws:{category_id:'artur-test',min:1},mode:'EACH'});
  const missing={id:'akhalkalaki--ws_artur_jelly_iris_strawberry',names:{ru:'Желе'},category:'opt',art:'artur-jelly-iris-strawberry',price:500,profile:pr()};
  const borjomi={...missing,id:'akhalkalaki--ws_artur_borjomi_05',names:{ru:'Боржоми'},art:'artur-borjomi'};
  const redbull={...missing,id:'akhalkalaki--ws_artur_redbull_yellow_025',names:{ru:'Red Bull Yellow'},art:'artur-redbull-yellow'};
  const correct={...missing,id:'akhalkalaki--ws_artur_alenka',names:{ru:'Алёнка'},art:'artur-alenka'};
  assert.equal(exactWholesaleArt(missing),'');
  assert.equal(exactWholesaleArt(borjomi),'artur-borjomi-05');
  assert.equal(exactWholesaleArt(redbull),'artur-redbull-yellow-025');
  assert.equal(exactWholesaleArt(correct),correct.art);
  assert.equal(exactWholesaleArt({...missing,art:'ws/placeholder'}),'');
  const data={products:[missing,borjomi,redbull,correct],ws:{categories:[{id:'artur-test',names:{ru:'Артур'}}],brands:[],manufacturers:[]}};
  init({data:()=>data,name:o=>o?.names?.ru??'',photo:photoPath,basket:()=>[],search:()=>'',t:k=>k,esc:String,money:String,locale:()=> 'ru'});
  wsRoute(new URLSearchParams({opt:'artur-test'}));
  const html=wsHTML();
  assert.match(html,/artur-borjomi-05\.jpg/);
  assert.match(html,/artur-redbull-yellow-025\.jpg/);
  assert.match(html,/artur-alenka\.jpg/);
  assert.match(html,/Фото пока нет/);
  assert.doesNotMatch(html,/src=""|ws\/placeholder|artur-jelly-iris-strawberry\.jpg/);
  const cart=wsCartBlock({quotes:[{product_id:missing.id,count:1,estimate_minor:500},{product_id:borjomi.id,count:1,estimate_minor:500}]});
  assert.doesNotMatch(cart,/src=""|ws\/placeholder|artur-jelly-iris-strawberry\.jpg/);
  assert.match(cart,/artur-borjomi-05\.jpg/);
  await new Promise(resolve=>setTimeout(resolve,0));
 }finally{globalThis.document=oldDocument}
});
