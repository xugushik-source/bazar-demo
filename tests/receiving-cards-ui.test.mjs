import {test} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cardOption,cardCheckoutPayment,usesCardTransfer,usesRussiaTransfer,paymentRouteWord,cardReceiptDetails,receivingCardsAdminHTML,mountCardReceipt} from '../public/receiving-cards.js';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const sample={id:'example',bank:'Bank <script>',holder:'TEST EXAMPLE',number:'4111111111111111',last4:'1111',network:'Visa'};
const second={id:'second',bank:'Another bank',network:'Mastercard',holder:'SECOND TEST',number:'5555555555554444',last4:'4444'};
const res={cards:[sample,second],currency:'GEL',remaining_minor:12500};
test('Card transfer appears only in configured cities; orders still use the existing manual transfer method',()=>{
 assert.equal(cardOption({},'akhalkalaki'),false);
 assert.equal(cardOption({manual_card_transfer_cities:['tbilisi']},'akhalkalaki'),false);
 assert.equal(cardOption({manual_card_transfer_cities:['akhalkalaki']},'akhalkalaki'),true);
 assert.deepEqual(cardCheckoutPayment('card_transfer'),{method:'transfer',channel:'card'});
 assert.deepEqual(cardCheckoutPayment('transfer'),{method:'transfer',channel:null});
 assert.deepEqual(cardCheckoutPayment('cash'),{method:'cash',channel:null});
 assert.equal(usesCardTransfer({customer:{method:'transfer',payment_channel:'card'}}),true);
 assert.equal(usesCardTransfer({customer:{method:'transfer'}}),false);
 const js=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(js, /<option value="card_transfer"/);
 assert.match(js, /location.hash==='#cards'/);
 assert.match(js, /if\(details\)void mountCardReceipt\(details,\{api,lang,esc,money,toast\},oid,saved.key\)/);
});
test('Receipt and owner list are masked; buyer can copy number and holder separately',async()=>{
 const money=(amount,ccy)=>amount/100+' '+ccy;
 const html=cardReceiptDetails(res,{lang:'ru',esc,money});
 assert.match(html,/К переводу: <b>125 GEL/);
 assert.match(html,/Visa/);assert.match(html,/Mastercard/);assert.match(html,/data-receive-choice/);assert.match(html,/Скопировать номер карты/);assert.match(html,/Скопировать имя и фамилию/);
 assert.match(html,/Bank &lt;script&gt;/);assert.doesNotMatch(html,/4111111111111111/);
 const admin=receivingCardsAdminHTML({available:true,cards:[sample]},{lang:'ru',esc});assert.match(admin,/Убрать карту/);assert.match(admin,/Добавить карту/);assert.doesNotMatch(admin,/4111111111111111/);
 const doc=globalThis.document,nav=Object.getOwnPropertyDescriptor(globalThis,'navigator'),calls=[],copies=[];
 try{
  globalThis.document={createElement:()=>({})};
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{clipboard:{async writeText(v){copies.push(v)}}}});
  const choice={value:'0'},holder={textContent:''};
  const root={isConnected:true,replaceChildren(){},append(){},innerHTML:'',querySelector:s=>s==='[data-receive-choice]'?choice:s==='[data-receive-holder]'?holder:null};
  await mountCardReceipt(root,{api:async(route,body)=>{calls.push([route,body]);return res},lang:'ru',esc,money,toast(){}},'order-1','key-1');
  assert.deepEqual(calls,[['order/receiving-cards',{id:'order-1',key:'key-1'}]]);
  assert.doesNotMatch(root.innerHTML,/4111111111111111/);
  for(const field of ['number','holder'])await root.onclick({target:{closest:()=>({dataset:{receiveCopy:field}})}});
  choice.value='1';choice.onchange();assert.equal(holder.textContent,second.holder);
  for(const field of ['number','holder'])await root.onclick({target:{closest:()=>({dataset:{receiveCopy:field}})}});
  assert.deepEqual(copies,[sample.number,sample.holder,second.number,second.holder]);
 }finally{globalThis.document=doc;if(nav)Object.defineProperty(globalThis,'navigator',nav);else delete globalThis.navigator}
});

test('local bank links, foreign card details and Russia contact are different routes',()=>{
 assert.deepEqual(cardCheckoutPayment('russia_transfer'),{method:'transfer',channel:'russia'});
 assert.equal(usesCardTransfer({customer:{method:'transfer',payment_channel:'russia'}}),false);
 assert.equal(usesRussiaTransfer({customer:{method:'transfer',payment_channel:'russia'}}),true);
 assert.equal(usesRussiaTransfer({customer:{method:'transfer'}}),false);
 for(const lang of ['ru','hy','ka'])assert.equal(new Set(['local','foreign','russia'].map(k=>paymentRouteWord(lang,k))).size,3);
 const js=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(js, /<option value="russia_transfer"/);
 assert.match(js, /links=!card&&!russia/);
 assert.match(js, /russia\?russiaContact\(o\):''/);
});
