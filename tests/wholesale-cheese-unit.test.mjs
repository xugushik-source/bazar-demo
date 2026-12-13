import test from 'node:test';
import assert from 'node:assert/strict';
import {init, wsHTML, wsCartBlock, wsRoute} from '../public/wholesale.js';
import {words} from '../public/i18n.js';
test('cheese shows comparison price per kg and keeps order totals by whole heads',async()=>{
 const callbacks={};
 const old=globalThis.document;
 globalThis.document={addEventListener(k,f){callbacks[k]=f},querySelector(){return null}};
 try{
  const p=(id,price,ws={})=>({id:'akhalkalaki--'+id,names:{ru:id},price,category:'opt',profile:{ws:{category_id:'cheese',min:1,...ws}}});
  const [brine,fresh,lori]=[p('ws_jl_zavod_brine',10450),p('ws_jl_zavod_fresh',11550),p('ws_jl_lori',2400,{min:5,unit:'kg'})];
  const data={products:[brine,fresh,lori],ws:{categories:[{id:'cheese',names:{ru:'Сыры'}}],brands:[],manufacturers:[]}};
  let chosen;
  init({data:()=>data,t:k=>words.ru[k],locale:()=> 'ru',esc:String,money:v=>String(v/100).replace('.',',')+' ₾',name:p=>p.names.ru,photo:()=>'',basket:()=>[],search:()=>'',setCount:(...x)=>{chosen=x},sound(){},toast(){},render(){}});
  wsRoute(new URLSearchParams({opt:'cheese'}));
  const initial=wsHTML();
  assert.match(initial,/≈ 19 ₾<small>за кг<\/small>/);
  assert.match(initial,/≈ 21 ₾<small>за кг<\/small>/);
  assert.match(initial,/1 головка ≈ 5,5 кг · 104,5 ₾ за головку/);
  assert.match(initial,/24 ₾<small>за кг<\/small>/);
  assert.match(initial,/Оптом от 5 кг/);
  const total={},weight={},minus={},warn={},input={value:1};
  const map={'.ws-warn':warn,'.ws-total b':total,'.ws-head-weight':weight,'[data-ws="dec"]':minus,'[data-ws-qty]':input};
  const card={querySelector:s=>map[s]};
  const click=(ws)=>callbacks.click({target:{closest:()=>({dataset:{ws,id:brine.id},closest:()=>card})}});
  click('inc');
  assert.equal(input.value,2);assert.equal(total.textContent,'209 ₾');assert.equal(weight.textContent,'Выбранный вес ≈ 11 кг');
  click('add');assert.deepEqual(chosen,[brine.id,2]);
  const cart=wsCartBlock({quotes:[{product_id:brine.id,count:2,estimate_minor:20900}]});
  assert.match(cart,/≈ 19 ₾ за кг/);assert.match(cart,/Выбранный вес ≈ 11 кг/);assert.match(cart,/<strong>209 ₾<\/strong>/);
  click('dec');click('dec');assert.equal(input.value,1);assert.equal(total.textContent,'104,5 ₾');
  await new Promise(resolve=>setTimeout(resolve,0));
 }finally{globalThis.document=old}
});
