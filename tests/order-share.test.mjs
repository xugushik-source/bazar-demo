import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed,createUser} from '../tools/seed.mjs';
import {createOrder,priceBasket,deliveryFee,clock,q,orderView} from '../src/commerce.mjs';
import {createOrderShare,redeemOrderShare,selectSharedPayment} from '../src/order-share.mjs';
import {sha} from '../src/security.mjs';
test('private owner link opens existing order, preserves price and recipient, enables payment',async()=>{
 const db=new LocalD1();migrate(db);await seed(db,{karo:false});db.exec('DELETE FROM day_hours; UPDATE cities SET first_order_free=0');
 try{
 const user={id:await createUser(db,{email:'shares@test.invalid',name:'Test owner',password:'test-password-123456',owner:true}),owner:true};
 const b={city_id:'akhalkalaki',items:[{product_id:'akhalkalaki--apple_loose',selection:{grams:1000}}],fulfillment:'delivery',day:clock('Asia/Tbilisi',new Date(Date.now()+86400000)).day,minute:720,method:'cash',customer:{name:'TEST',phone:'+995555000000',address:'DO NOT DELIVER',recipient_name:'Recipient',recipient_phone:'+995555000001',surprise:true},accepted_weight_rules:true,privacy_consent:true,idem:crypto.randomUUID()};
 const p=await priceBasket(db,b),fee=deliveryFee(p.city,b.fulfillment,p.estimate_minor),o=await createOrder(db,{...b,expected_total:p.estimate_minor+fee,maximum_total:p.maximum_minor+fee});
 await assert.rejects(createOrderShare(db,{owner:false},{id:o.id}),/FORBIDDEN/);await assert.rejects(createOrderShare(db,null,{id:o.id}),/FORBIDDEN/);
 const {share}=await createOrderShare(db,user,{id:o.id});assert.match(share,/^[a-f0-9]{64}$/);
 await assert.rejects(redeemOrderShare(db,{share:'0'.repeat(64)}),/NOT_FOUND/);
 const link=await redeemOrderShare(db,{share});assert.equal(link.id,o.id);assert.equal(link.key,o.key);
 const view=await orderView(db,link.id,null,link.key);assert.equal(view.role,'CUSTOMER');assert.equal(view.total,o.total);
 const old=await q(db,'SELECT customer,quotes,total,delivery_fee,status,paid FROM orders WHERE id=?',o.id).first();
 await assert.rejects(selectSharedPayment(db,{...link,channel:'card'},async()=>false),/CARD_TRANSFER_UNAVAILABLE/);
 await selectSharedPayment(db,{...link,channel:'local'},async()=>true);
 const got=await q(db,'SELECT customer,quotes,total,delivery_fee,status,paid FROM orders WHERE id=?',o.id).first();
 assert.equal(got.total,old.total);assert.equal(got.quotes,old.quotes);assert.equal(got.delivery_fee,old.delivery_fee);assert.equal(got.status,old.status);assert.equal(got.paid,0);
 assert.deepEqual({...JSON.parse(got.customer),method:'cash',prepay_first:undefined},{...JSON.parse(old.customer),prepay_first:undefined});
 assert.equal(JSON.parse(got.customer).method,'transfer');assert.equal(JSON.parse(got.customer).prepay_first,true);
 await assert.rejects(selectSharedPayment(db,{...link,channel:'russia'},async()=>true),/INVALID_TRANSITION/);
 assert.equal((await q(db,'SELECT COUNT(*) n FROM orders').first()).n,1);
 await q(db,'UPDATE app_config SET value=? WHERE key=?',JSON.stringify({id:o.id,expires:Date.now()-1}),'order-share:'+await sha(share)).run();
 await assert.rejects(redeemOrderShare(db,{share}),/NOT_FOUND/);
 }finally{db.close()}
});
