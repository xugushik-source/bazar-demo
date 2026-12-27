import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
import {q} from '../src/commerce.mjs';
import {words} from '../public/i18n.js';
import {photoPath} from '../public/photos.js';
const city='akhalkalaki',v='akhalkalaki-bythim',id=n=>'akhalkalaki--artur_hh_'+String(n).padStart(3,'0');
const call=async(DB,path,body)=>{const r=await handle(new Request('https://bazar.test/api/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-Bazar-CSRF':'1'}:{},...(body?{body:JSON.stringify(body)}:{})}),{DB});return {status:r.status,...await r.json()}};
test('unpriced household inquiry visible but checkout refuses it and priced goods unchanged',async()=>{
 const DB=new LocalD1();try{
 migrate(DB); await seed(DB);
 // Production-shaped vendor and two Head & Shoulders rows; fixture seed may still use original vendor ID.
 const before=await q(DB,'SELECT * FROM products WHERE id=?',id(291)).first();
 assert.ok(before);
 DB.exec("UPDATE products SET active=1,price=1200,cost=1000,profile=json_object('mode','EACH','policy_version',1) WHERE id='akhalkalaki--artur_hh_077'");
 DB.exec("UPDATE products SET active=1,price=0,cost=NULL,profile=json_object('mode','REQUEST','policy_version',1,'ask_availability',1) WHERE id IN ('akhalkalaki--artur_hh_291','akhalkalaki--artur_hh_360')");
 const c=await call(DB,'catalog?city='+city);
 for(const n of [291,360]){
   const p=c.products.find(p=>p.id===id(n));assert.ok(p);assert.equal(p.price,0);assert.equal(p.profile.mode,'REQUEST');assert.equal(p.profile.ask_availability,1);
   const quote=await call(DB,'quote',{city_id:city,items:[{product_id:id(n),selection:{count:1}}],fulfillment:'pickup'});
   assert.equal(quote.status,409);assert.match(JSON.stringify(quote),/PRODUCT_UNAVAILABLE/);
 }
 const priced=c.products.find(p=>p.id===id(77));assert.ok(priced.price>0);assert.equal(priced.profile.mode,'EACH');
 const after=await q(DB,'SELECT stock,reserved FROM products WHERE id=?',id(291)).first();
 assert.equal(after.stock,before.stock);assert.equal(after.reserved,before.reserved);
 }finally{DB.close()}
});
test('household unpriced copy in all languages and missing art has a neutral image',()=>{
 assert.equal(words.ru.householdInquiry,'Уточнить цену и наличие');
 for(const lang of ['ru','hy','ka'])assert.ok(words[lang].householdInquiryNote&&words[lang].householdInquiry);
 assert.equal(photoPath('artur-hh-360','household'),'./household-no-photo.svg');
 assert.match(photoPath('artur-hh-291','household'),/artur-hh-291\.jpg/);
});
