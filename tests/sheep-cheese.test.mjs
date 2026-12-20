import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
const city='akhalkalaki', retail=city+'--sheep_cheese', wholesale=city+'--ws_sheep_cheese';
test('Sheep cheese: retail by weight from 1 kg; wholesale whole heads 14–16 kg',async()=>{
 const DB=new LocalD1();try{
  migrate(DB);await seed(DB,{once:true});
  for(const f of ['0165_cheese_javakheti.sql','0187_sheep_cheese.sql'])DB.exec(fs.readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8'));
  const cat=await (await handle(new Request('https://bazar.test/api/catalog?city='+city),{DB})).json();
  const r=cat.products.find(p=>p.id===retail),w=cat.products.find(p=>p.id===wholesale);
  assert.equal(r.price,6000);assert.equal(w.price,5000);
  assert.equal(r.profile.minimum_g,1000);assert.equal(r.profile.order_step_g,100);assert.equal(w.profile.ws.min,1);
  assert.deepEqual(w.profile.ranges,[{id:'head-14-16kg',min_g:14000,estimate_g:15000,max_g:16000}]);
  assert.equal(w.art,r.art);assert.equal(cat.vendors.find(v=>v.id===r.vendor_id).names.ru,'Базар');
  assert.deepEqual(DB.sqlite.prepare('SELECT cost FROM products WHERE id IN (?,?)').all(retail,wholesale).map(x=>x.cost),[null,null]);
  async function q(product_id,selection){
   return handle(new Request('https://bazar.test/api/quote',{method:'POST',headers:{'content-type':'application/json','x-bazar-csrf':'1'},body:JSON.stringify({city_id:city,exact_order_weight:true,fulfillment:'pickup',items:[{product_id,selection}]})}),{DB});
  }
  assert.equal((await q(retail,{grams:900})).status,400);
  for(const [sku,selection,total] of [[retail,{grams:1000},6000],[retail,{grams:1200},7200],[wholesale,{count:1,range_id:'head-14-16kg'},75000],[wholesale,{count:2,range_id:'head-14-16kg'},150000]]) {
   const response=await q(sku,selection),out=await response.json();
   assert.equal(response.status,200,JSON.stringify(out));assert.equal(out.items_total,total);
  }
 }finally{DB.close()}
});
