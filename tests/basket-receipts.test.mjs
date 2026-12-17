import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {basketReceiptHTML,canAttachBasketReceipt,submitBasketReceipt} from '../public/basket-receipts.js';
import {words} from '../public/i18n.js';

const id='BZ-TEST',key='stored private order capability',saved={id,key};
const base={id,customer:{method:'transfer',payment_channel:'card'},status:'NEW',payment:'UNPAID',total:1000,paid:0,quotes:[{mode:'EACH',line_id:'L1'}]};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
test('basket: only the matching submitted card-transfer order gets an upload control; no private details are rendered',()=>{
 for(const lang of ['ru','hy','ka']){
  const t=k=>words[lang][k];
  const html=basketReceiptHTML(base,saved,{esc,t,sent:false});
  assert.match(html,/data-do="basket-receipt-pick"/);
  assert.match(html,/accept="image\/\*" data-receipt-order="BZ-TEST" data-basket-receipt hidden/);
  assert.ok(html.includes(t('receiptAdd')));
  assert.ok(!html.includes(key));
  const waiting=basketReceiptHTML(base,saved,{esc,t,sent:true});
  assert.ok(waiting.includes(t('receiptWaiting'))&&waiting.includes(t('receiptAgain')));
  assert.equal(basketReceiptHTML(base,{id:'other',key},{esc,t,sent:false}),'');
 }
 for(const order of [
  {...base,status:'CANCELLED'},{...base,status:'AWAITING_APPROVAL'},{...base,proposal:{}},{...base,payment:'PAID'},
  {...base,payment:'REFUND_REVIEW'},{...base,paid:1000},{...base,total:null},{...base,quotes:[]},
  {...base,customer:{method:'transfer'}},{...base,customer:{method:'cash',payment_channel:'card'}}
 ])assert.equal(canAttachBasketReceipt(order,saved),false);
 assert.equal(canAttachBasketReceipt({...base,paid:100},saved),true);
 assert.equal(canAttachBasketReceipt(base,null),false);
});
test('basket: all three weight modes require finalized actuals, including mixed order lines',()=>{
 for(const mode of ['WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED']){
  const o={...base,quotes:[...base.quotes,{mode,line_id:'L2'}]};
  assert.equal(canAttachBasketReceipt(o,saved),false);
  assert.equal(canAttachBasketReceipt({...o,actuals:[{line_id:'L1'}]},saved),false);
  assert.equal(canAttachBasketReceipt({...o,actuals:[{line_id:'L1'},{line_id:'L2'}]},saved),true);
 }
});
test('basket: before posting screenshot, recheck order capability and newest status; do not upload if newly closed',async()=>{
 const events=[],image='data:image/jpeg;base64,example',command='fake-test';
 let latest={...base,status:'AWAITING_APPROVAL'};
 const api=async(path,b)=>{events.push([path,b]);return path==='order/view'?latest:{ok:true}};
 await assert.rejects(submitBasketReceipt({api,saved,id,image,command}),/BASKET_RECEIPT_CLOSED/);
 assert.deepEqual(events,[['order/view',{id,key}]]);
 latest=base;events.length=0;
 assert.deepEqual(await submitBasketReceipt({api,saved,id,image,command}),{ok:true});
 assert.deepEqual(events,[['order/view',{id,key}],['order/receipt',{id,key,image,command}]]);
 events.length=0;
 await assert.rejects(submitBasketReceipt({api,saved:{id:'other',key},id,image,command}),/BASKET_RECEIPT_CLOSED/);
 assert.deepEqual(events,[]);
});
test('basket: live order renderer inserts receipt and the change handler stays in basket after upload',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(app,/liveHTML\(true\)/);
 assert.match(app,/inCart\?basketReceiptHTML\(o,saved\.get\(o\.id\)/);
 assert.match(app,/a==='basket-receipt-pick'.*querySelector\('input\[data-basket-receipt\]'\)\?\.click\(\)/);
 assert.match(app,/if\(fromBasket\)await submitBasketReceipt\(/);
 assert.match(app,/if\(!fromBasket\)await track\(id\)/);
 assert.match(app,/if\(view==='cart'\)\{renderCartLive\(\);void refreshLive/);
 assert.match(app,/function receiptHTML\(o\)/,'order page keeps its upload control');
});

test('Russia can upload proof only for its own existing payable order',()=>{
 const order={...base,customer:{method:'transfer',payment_channel:'russia'}};
 assert.equal(canAttachBasketReceipt(order,saved),true);
 assert.equal(canAttachBasketReceipt({...order,payment:'PAID'},saved),false);
 assert.equal(canAttachBasketReceipt(order,{...saved,id:'other'}),false);
});
