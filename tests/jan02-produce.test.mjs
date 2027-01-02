import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {earlyProduceBasket,slots,createOrder,priceBasket,deliveryFee} from '../src/commerce.mjs';
import {shopDayOff} from '../src/order-hours.mjs';

test('Jan 3 allows only fresh Amul produce, including wholesale, not other Amul food',async t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date('2027-01-02T02:00:00Z')});
 const db=new LocalD1();try{
 migrate(db);await seed(db);
 db.exec("INSERT INTO vendors(id,city_id,names,open_minute,close_minute) VALUES('akhalkalaki-amul','akhalkalaki','{}',480,1080) ON CONFLICT(id) DO UPDATE SET open_minute=480,close_minute=1080");
 const apple='akhalkalaki--apple_loose',pear='akhalkalaki--pear_loose',pizza='akhalkalaki--rf_pizza_01';
 db.exec("UPDATE products SET vendor_id='akhalkalaki-amul',active=1,stock=1000000 WHERE id IN ('"+apple+"','"+pear+"')");
 db.exec("UPDATE products SET category='opt',profile=json_set(profile,'$.ws',json('{\"category_id\":\"karo-fruit\",\"min\":5,\"step\":1,\"unit\":\"kg\"}')) WHERE id='"+pear+"'");
 db.exec("INSERT INTO day_hours(city_id,day,close_minute) VALUES('akhalkalaki','2027-01-02',0),('akhalkalaki','2027-01-03',0) ON CONFLICT(city_id,day) DO UPDATE SET close_minute=0");
 assert.equal(earlyProduceBasket([{vendor_id:'akhalkalaki-amul',category:'nuts'}]),false);
 assert.equal(earlyProduceBasket([{vendor_id:'akhalkalaki-amul',category:'opt',product:{ws:{category_id:'karo-dried'}}}]),false);
 assert.equal(earlyProduceBasket([{vendor_id:'akhalkalaki-karo',category:'fruit'}]),false);
 const get=(day,ids='')=>slots(db,'akhalkalaki',day,ids);
 assert.equal((await get('2027-01-02',apple)).slots.length,0);
 assert.ok((await get('2027-01-03',apple)).slots.some(s=>s.minute===600));
 assert.ok((await get('2027-01-03',pear)).slots.length>0);
 for(const ids of ['',pizza,apple+','+pizza,apple+',not-a-product'])assert.equal((await get('2027-01-03',ids)).slots.length,0);
 assert.ok((await get('2027-01-04',pizza)).slots.length>0);
 assert.equal(await shopDayOff(db,new Date('2027-01-03T08:00:00Z')),true);
 const place=async(day,items)=>{
  const b={city_id:'akhalkalaki',items,fulfillment:'delivery',day,minute:600,method:'cash',customer:{name:'TEST',phone:'+995555000000',address:'DO NOT DELIVER'},privacy_consent:true,accepted_weight_rules:true,idem:crypto.randomUUID()};
  const p=await priceBasket(db,b),fee=deliveryFee(p.city,b.fulfillment,p.estimate_minor);return createOrder(db,{...b,expected_total:p.estimate_minor+fee,maximum_total:p.maximum_minor+fee});
 };
 const fresh=[{product_id:apple,selection:{grams:1000}}],baked=[{product_id:pizza,selection:{count:1}}];
 await assert.rejects(place('2027-01-03',baked),/VENDOR_CLOSED/);
 await assert.rejects(place('2027-01-03',[...fresh,...baked]),/VENDOR_CLOSED/);
 assert.ok((await place('2027-01-03',fresh)).id);
 assert.ok((await place('2027-01-04',baked)).id);
 }finally{db.close();t.mock.timers.reset()}
});
