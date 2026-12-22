import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed,createUser} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
import {sha,token} from '../src/security.mjs';

const city='akhalkalaki',storeKey='manual-receiving-cards:'+city;
const ownerPath='/api/manage/receiving-cards?city='+city,cardPath='/api/order/receiving-cards';
const secret='isolated-test-key-which-is-not-a-production-key';
const one='4242424242424242',two='4000000000000002'; // public synthetic test values
const add=(number=one)=>({city_id:city,op:'add',bank:'Учебный банк',holder:'TEST USER',number});

async function fixture(){
 const DB=new LocalD1();migrate(DB);await seed(DB,{once:true});
 const owner=await createUser(DB,{email:'owner@test.invalid',name:'Owner',password:'test-owner-only-password',owner:true});
 const other=await createUser(DB,{email:'worker@test.invalid',name:'Tester',password:'test-worker-only-password',vendor_id:'akhalkalaki-amo',role:'STAFF'});
 const sessions={};
 for(const [role,id] of [['owner',owner],['other',other]]){
  const t=token();await DB.prepare('INSERT INTO sessions(hash,user_id,expires) VALUES(?,?,?)').bind(await sha(t),id,Date.now()+3600000).run();
  sessions[role]='bazar_session='+t;
 }
 async function call(path,b,{role,env={},csrf=true,origin}={}){
  const r=await handle(new Request('https://bazar.test'+path,{method:b?'POST':'GET',
   headers:{...(b?{'Content-Type':'application/json',...(csrf?{'X-Bazar-CSRF':'1'}:{})}:{}),...(role?{Cookie:sessions[role]}:{}),...(origin?{Origin:origin}:{})},
   ...(b?{body:JSON.stringify(b)}:{})}),{DB,BAZAR_RECEIVING_CARD_KEY:secret,...env});
  return {status:r.status,body:await r.json(),cache:r.headers.get('Cache-Control')};
 }
 const row=()=>DB.sqlite.prepare('SELECT value FROM app_config WHERE key=?').get(storeKey)?.value;
 async function checkout(item,channel='card',method='transfer'){
  const base={city_id:city,fulfillment:'pickup',items:[item]};
  const {body:q}=await call('/api/quote',base);
  const tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10);
  return {...base,method,idem:crypto.randomUUID(),day:tomorrow,minute:720,expected_total:q.total,maximum_total:q.maximum_total,
    customer:{name:'Тест',phone:'+995555000000',...(channel===false?{}:{payment_channel:channel})},accepted_weight_rules:true,privacy_consent:true};
 }
 const fixed={product_id:'akhalkalaki--charcoal_4kg',selection:{count:1}};
 return {DB,call,checkout,fixed,row};
}

test('Receiving cards: owner-only, CSRF, masked list, authenticated encryption with no plaintext, stable retry and safe concurrent admin changes',async()=>{
 const e=await fixture();
 try{
  const {call,row}=e;
  assert.equal((await call(ownerPath)).status,401);
  assert.equal((await call(ownerPath,undefined,{role:'other'})).status,403);
  assert.equal((await call(ownerPath,add(),{role:'other'})).status,403);
  assert.equal((await call(ownerPath,add(),{role:'owner',csrf:false})).status,403);
  assert.equal((await call(ownerPath,add(),{role:'owner',origin:'https://example.invalid'})).status,403);
  assert.deepEqual((await call(ownerPath,undefined,{role:'owner'})).body,{cards:[],available:true});
  assert.deepEqual((await call('/api/bootstrap')).body.manual_card_transfer_cities,[]);
  assert.equal((await call(ownerPath,add('4242 4242 4242 4241'),{role:'owner'})).body.error,'INVALID_RECEIVING_CARD');
  const [a,b]=await Promise.all([call(ownerPath,add('4242-4242-4242-4242'),{role:'owner'}),call(ownerPath,add(two),{role:'owner'})]);
  assert.equal(a.status,200);assert.equal(b.status,200);
  const view=await call(ownerPath,undefined,{role:'owner'}),cards=view.body.cards;
  assert.equal(cards.length,2);assert.equal(view.cache,'no-store');
  assert.ok(cards.every(c=>Object.keys(c).sort().join()==='bank,holder,id,last4,network'));
  assert.deepEqual(cards.map(c=>c.last4).sort(),['0002','4242']);
  const ciphertext=row();
  for(const s of [one,two,'TEST USER','Учебный банк'])assert.ok(!ciphertext.includes(s));
  const shape=JSON.parse(ciphertext);
  assert.deepEqual(Object.keys(shape).sort(),['data','iv','v']);assert.equal(atob(shape.iv).length,12);
  assert.equal((await call(ownerPath,add(),{role:'owner'})).status,200);
  assert.equal(row(),ciphertext,'same add retry leaves storage unchanged');
  assert.equal((await call(ownerPath,{...add(),holder:'OTHER'},{role:'owner'})).body.error,'RECEIVING_CARD_EXISTS');
  const boot=await call('/api/bootstrap');assert.deepEqual(boot.body.manual_card_transfer_cities,[city]);
  for(const s of [one,two,'TEST USER','Учебный банк'])assert.ok(!JSON.stringify(boot.body).includes(s));
  for(const id of cards.map(c=>c.id))assert.equal((await call(ownerPath,{city_id:city,op:'remove',id},{role:'owner'})).status,200);
  assert.equal((await call(ownerPath,{city_id:city,op:'remove',id:cards[0].id},{role:'owner'})).status,200);
  assert.deepEqual((await call('/api/bootstrap')).body.manual_card_transfer_cities,[]);
 }finally{e.DB.close()}
});

test('Receiving cards: no insufficient or incorrect key access; owner password fallback is isolated',async()=>{
 const e=await fixture();
 try{
  const {call}=e;
  const missing={BAZAR_RECEIVING_CARD_KEY:'x',BAZAR_OWNER_PASSWORD:'stable-local-owner-secret'};
  assert.deepEqual((await call(ownerPath,undefined,{role:'owner',env:missing})).body,{available:false,cards:[]});
  assert.equal((await call(ownerPath,add(),{role:'owner',env:missing})).body.error,'CARD_TRANSFER_UNAVAILABLE');
  const env={BAZAR_RECEIVING_CARD_KEY:undefined,BAZAR_OWNER_PASSWORD:'stable-local-owner-secret'};
  assert.equal((await call(ownerPath,add(),{role:'owner',env})).status,200);
  assert.deepEqual((await call('/api/bootstrap',undefined,{env})).body.manual_card_transfer_cities,[city]);
  assert.deepEqual((await call('/api/bootstrap')).body.manual_card_transfer_cities,[],'different secret fails closed');
  assert.deepEqual((await call(ownerPath,undefined,{role:'owner'})).body,{available:false,cards:[]});
 }finally{e.DB.close()}
});

test('Receiving cards: exact order capability, configured checkout, remaining amount only, no generic views, duplicate order retry, no cancelled/paid disclosures',async()=>{
 const e=await fixture();
 try{
  const {DB,call,checkout,fixed}=e,cart=await checkout(fixed);
  assert.equal((await call('/api/orders',cart)).body.error,'CARD_TRANSFER_UNAVAILABLE');
  const wrong={...cart,customer:{...cart.customer,payment_channel:'arbitrary'}};
  assert.equal((await call('/api/orders',wrong)).body.error,'INVALID_PAYMENT_CHANNEL');
  assert.equal((await call('/api/orders',{...cart,method:'cash'})).body.error,'INVALID_PAYMENT_CHANNEL');
  await call(ownerPath,add(),{role:'owner'});
  const created=await call('/api/orders',cart);
  assert.equal(created.status,201,JSON.stringify(created.body));
  const {id,key,total}=created.body,b={id,key};
  assert.equal(created.body.customer.payment_channel,'card');
  const persisted=DB.sqlite.prepare('SELECT customer FROM orders WHERE id=?').get(id).customer;
  for(const value of [one,'TEST USER','Учебный банк'])assert.ok(!persisted.includes(value));
  assert.equal((await call(cardPath,{id})).status,404);
  assert.equal((await call(cardPath,{id,key:'0'.repeat(64)},{role:'owner'})).status,404);
  assert.equal((await call(cardPath,undefined)).status,405);
  const result=await call(cardPath,b);
  assert.equal(result.status,200);assert.equal(result.cache,'no-store');
  assert.deepEqual(result.body.cards.map(({bank,holder,number,last4})=>({bank,holder,number,last4})),[{bank:'Учебный банк',holder:'TEST USER',number:one,last4:'4242'}]);
  assert.equal(result.body.remaining_minor,total);
  const pub=await call('/api/order/view',b);
  assert.ok(!JSON.stringify(pub.body).includes(one));
  for(const method of ['transfer','cash']){
   const standard=await call('/api/orders',await checkout(fixed,false,method));
   assert.equal(standard.status,201,JSON.stringify(standard.body));
   assert.equal(standard.body.customer.payment_channel,undefined);
   assert.equal((await call(cardPath,{id:standard.body.id,key:standard.body.key})).status,403);
  }
  DB.sqlite.prepare("UPDATE orders SET paid=100,payment='PARTIAL' WHERE id=?").run(id);
  assert.equal((await call(cardPath,b)).body.remaining_minor,total-100);
  DB.sqlite.prepare("UPDATE orders SET paid=total,payment='PAID' WHERE id=?").run(id);
  assert.equal((await call(cardPath,b)).body.error,'CARD_TRANSFER_CLOSED');
  DB.sqlite.prepare("UPDATE orders SET status='CANCELLED',paid=0,payment='UNPAID' WHERE id=?").run(id);
  assert.equal((await call(cardPath,b)).body.error,'CARD_TRANSFER_CLOSED');
  const list=await call(ownerPath,undefined,{role:'owner'});
  await call(ownerPath,{city_id:city,op:'remove',id:list.body.cards[0].id},{role:'owner'});
  const repeat=await call('/api/orders',cart);
  assert.equal(repeat.body.id,id,'same order remains retrievable if card config was later removed');
  assert.equal(repeat.body.key,key);
 }finally{e.DB.close()}
});

test('Receiving cards: weighed, whole-by-weight and preweighed orders remain hidden until final actuals and no proposal',async()=>{
 const e=await fixture();
 try{
  const {DB,call,checkout}=e;
  const modes=[
    [{mode:'WEIGHED',policy_version:1,minimum_g:1000,order_step_g:1000,tolerance_bps:1000,tolerance_cap_g:200},{grams:1000},{net_g:1050}],
    [{mode:'WHOLE_BY_WEIGHT',policy_version:1,ranges:[{id:'only',min_g:1000,max_g:1200,estimate_g:1100}]},{count:1,range_id:'only'},{each_net_g:[1050]}],
    [{mode:'PREWEIGHED',policy_version:1,exact_net_g:1050},{count:1},{count:1,net_g:1050}]
  ];
  await call(ownerPath,add(),{role:'owner'});
  for(const [p,selection,actual] of modes){
   const id='akhalkalaki--cardtest_'+p.mode;
   DB.sqlite.prepare("INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) VALUES(?,'akhalkalaki-amo',?,'meat','test',?,3000,2200,20000)").run(id,JSON.stringify({ru:'Тестовый товар'}),JSON.stringify(p));
   const result=await call('/api/orders',await checkout({product_id:id,selection}));
   assert.equal(result.status,201,JSON.stringify(result.body));
   const b={id:result.body.id,key:result.body.key};
   assert.equal((await call(cardPath,b)).body.error,'CARD_AMOUNT_PENDING',p.mode);
   const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1ioAAAAASUVORK5CYII=';
   const receipt={...b,image,command:crypto.randomUUID()};
   assert.equal((await call('/api/order/receipt',receipt)).body.error,'CARD_AMOUNT_PENDING');
   const line_id=result.body.quotes[0].line_id;
   const actuals=JSON.stringify([{line_id,...actual}]);
   DB.sqlite.prepare("UPDATE orders SET actuals=?,status='AWAITING_APPROVAL',proposal='{}' WHERE id=?").run(actuals,b.id);
   assert.equal((await call(cardPath,b)).body.error,'CARD_AMOUNT_PENDING');
   DB.sqlite.prepare("UPDATE orders SET total=3150,status='ASSEMBLING',proposal=NULL WHERE id=?").run(b.id);
   const ready=await call(cardPath,b);
   assert.equal(ready.status,200,JSON.stringify(ready.body));assert.equal(ready.body.remaining_minor,3150);
   const uploaded=await call('/api/order/receipt',receipt);
   assert.equal(uploaded.status,200,JSON.stringify(uploaded.body));
   assert.equal(DB.sqlite.prepare('SELECT payment FROM orders WHERE id=?').get(b.id).payment,'UNPAID');
   assert.equal(DB.sqlite.prepare("SELECT count(*) AS n FROM order_photos WHERE order_id=? AND kind='RECEIPT'").get(b.id).n,1);
  }
 }finally{e.DB.close()}
});

test('Receiving cards label the network without exposing full numbers in the list',async()=>{
 const {cardNetwork}=await import('../src/receiving-cards.mjs');
 assert.equal(cardNetwork('4242'),'Visa');
 assert.equal(cardNetwork('5555'),'Mastercard');
 assert.equal(cardNetwork('2221'),'Mastercard');
 assert.equal(cardNetwork('2720'),'Mastercard');
 assert.equal(cardNetwork('2721'),null);
 assert.equal(cardNetwork('3782'),'American Express');
});

test('Russia checkout keeps a manual transfer unpaid and never discloses receiving cards',async()=>{
 const e=await fixture();
 try{
  const {call,checkout,fixed}=e;
  const accepted=await call('/api/orders',await checkout(fixed,'russia'));
  assert.ok([200,201].includes(accepted.status));
  assert.equal(accepted.body.customer.payment_channel,'russia');
  assert.notEqual(accepted.body.payment,'PAID');
  assert.equal((await call('/api/orders',await checkout(fixed,'russia','cash'))).body.error,'INVALID_PAYMENT_CHANNEL');
  await call(ownerPath,add(),{role:'owner'});
  const response=await call(cardPath,{id:accepted.body.id,key:accepted.body.key});
  assert.equal(response.status,403);
  const attached=await call('/api/order/receipt',{id:accepted.body.id,key:accepted.body.key,image:'data:image/png;base64,YQ==',command:crypto.randomUUID()});
  assert.equal(attached.status,200);
  assert.equal(attached.body.ok,true);
 }finally{e.DB.close();}
});

test('advance: draft stays out of staff feed until proof, check alone is not money, final weight reconciles difference',async()=>{
 const e=await fixture();
 try{
  const {DB,call,checkout}=e;
  await call(ownerPath,add(),{role:'owner'});
  const product_id='akhalkalaki--test-advance-weight';
  DB.sqlite.prepare("INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) VALUES(?,'akhalkalaki-amo',?,'meat','test',?,3000,2200,20000)").run(product_id,JSON.stringify({ru:'Тестовый товар'}),JSON.stringify({mode:'WEIGHED',policy_version:1,minimum_g:1000,order_step_g:1000,tolerance_bps:1000,tolerance_cap_g:200}));
  for(const net_g of [950,1050]){
   const x=await call('/api/orders',{...await checkout({product_id,selection:{grams:1000}}),prepay_first:true});
   assert.equal(x.status,201,JSON.stringify(x.body));
   const {id,key,version,total}=x.body;
   const act=(action,version,data={})=>call('/api/manage/action',{id,version,command:crypto.randomUUID(),action,...data},{role:'owner'});
   const listed=async()=>JSON.stringify((await call('/api/manage/orders?city=akhalkalaki',undefined,{role:'owner'})).body).includes(id);
   assert.equal(await listed(),true,'owner 21.12: the owner always sees a new order, even before the proof');
   // owner 22.12: he may record money he sees in his bank at any time, so no «403» before the proof
   assert.equal((await call(cardPath,{id,key})).body.remaining_minor,total);
   const receipt=await call('/api/order/receipt',{id,key,image:'data:image/png;base64,YQ==',command:crypto.randomUUID()});
   assert.equal(receipt.status,200,JSON.stringify(receipt.body));
   assert.equal(await listed(),true);
   assert.equal((await call('/api/order/view',{id,key})).body.paid,0);
   const paid=await act('payment',version,{amount:total,reason:'test received in bank'});
   assert.equal(paid.status,200,JSON.stringify(paid.body));
   const confirmed=await act('confirm',paid.body.version);
   assert.equal(confirmed.status,200,JSON.stringify(confirmed.body));
   const line_id=x.body.quotes[0].line_id;
   const weigh=await act('weigh',confirmed.body.version,{actuals:[{line_id,net_g}]});
   assert.equal(weigh.status,200,JSON.stringify(weigh.body));
   const o=(await call('/api/order/view',{id,key})).body;
   if(net_g<1000){assert.equal(o.payment,'REFUND_REVIEW');assert.equal(o.paid-o.total,150);}
   else{assert.equal(o.payment,'PARTIAL');assert.equal((await call(cardPath,{id,key})).body.remaining_minor,150);}
  }
 }finally{e.DB.close();}
});

test('advance: an unpaid order is never auto-cancelled; the owner is reminded once after an hour',async()=>{
 const e=await fixture();
 try{
  const {DB,call,checkout,fixed}=e;
  const enroll=async()=>call('/api/orders',{...await checkout(fixed,false),prepay_first:true});
  const a=await enroll(),b=await enroll();
  assert.equal(a.status,201); assert.equal(b.status,201);
  const receipt=await call('/api/order/receipt',{id:b.body.id,key:b.body.key,image:'data:image/png;base64,YQ==',command:crypto.randomUUID()});
  assert.equal(receipt.status,200,JSON.stringify(receipt.body));
  const past=new Date(Date.now()-7200000).toISOString();
  DB.sqlite.prepare('UPDATE orders SET created_at=? WHERE id IN (?,?)').run(past,a.body.id,b.body.id);
  const {remindPrepayHolds}=await import('../src/order-prepay.mjs');
  DB.sqlite.prepare("INSERT INTO tg_links(id,kind,ref_id,city_id,chat_id,lang,title,active,created_at) VALUES('own-rem','OWNER','own-rem','akhalkalaki','777','ru','test',1,'2026-01-01')").run();
  const sent=[],send=async(own,o)=>{sent.push(o.id)};
  await remindPrepayHolds(DB,async()=>{throw Error('offline')});
  await remindPrepayHolds(DB,send);
  await remindPrepayHolds(DB,send);
  assert.deepEqual(sent,[a.body.id],'one reminder, retried after a failed send, none for the order with a receipt');
  assert.equal(DB.sqlite.prepare('SELECT status FROM orders WHERE id=?').get(a.body.id).status,'NEW');
  const late=await call('/api/order/receipt',{id:a.body.id,key:a.body.key,image:'data:image/png;base64,YQ==',command:crypto.randomUUID()});
  assert.equal(late.status,200,'a late receipt is accepted');
 }finally{e.DB.close();}
});

test('owner 22.12: the owner changes a new order, revives a cancelled one under the same number, confirms it unpaid; the buyer still pays in advance',async()=>{
 const e=await fixture();
 try{
  const {DB,call,checkout,fixed}=e;
  await call(ownerPath,add(),{role:'owner'});
  const x=await call('/api/orders',{...await checkout(fixed),prepay_first:true});
  assert.equal(x.status,201,JSON.stringify(x.body));
  const {id,key}=x.body,product_id=x.body.quotes[0].product_id;
  const view=async()=>(await call('/api/order/view',{id,key})).body;
  const act=async(action,data={})=>call('/api/manage/action',{id,version:(await view()).version,command:crypto.randomUUID(),action,...data},{role:'owner'});
  const reserved=()=>DB.sqlite.prepare('SELECT reserved FROM products WHERE id=?').get(product_id).reserved;
  const one=reserved(),price=x.body.quotes[0].estimate_minor;
  assert.equal((await act('cancel',{reason:'test'})).status,200);
  assert.equal(reserved(),one-1);
  const back=await act('owner_edit',{items:[{product_id,selection:{count:2}}]});
  assert.equal(back.status,200,JSON.stringify(back.body));
  let o=await view();
  assert.equal(o.id,id);assert.equal(o.status,'NEW');assert.equal(o.quotes[0].estimate_minor,price*2);assert.equal(reserved(),one+1);
  const confirmed=await act('confirm');
  assert.equal(confirmed.status,200,JSON.stringify(confirmed.body));
  o=await view();assert.equal(o.status,'WEIGHING');
  const card=await call(cardPath,{id,key});
  assert.equal(card.body.remaining_minor,o.total,JSON.stringify(card.body));
  const receipt=await call('/api/order/receipt',{id,key,image:'data:image/png;base64,YQ==',command:crypto.randomUUID()});
  assert.equal(receipt.status,200,JSON.stringify(receipt.body));
  const paid=await act('payment',{amount:o.total,reason:'received'});
  assert.equal(paid.status,200,JSON.stringify(paid.body));
  const less=await act('owner_edit',{items:[{product_id,selection:{count:1}}]});
  assert.equal(less.status,200,JSON.stringify(less.body));
  assert.equal((await view()).payment,'REFUND_REVIEW');assert.equal(reserved(),one);
 }finally{e.DB.close();}
});
