import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
import {overview,reprice,saveProduct} from '../src/wholesale.mjs';

const sql0176=readFileSync(new URL('../migrations/0176_amo_wholesale_meat.sql',import.meta.url),'utf8');
const sql0177=readFileSync(new URL('../migrations/0177_sorini_wholesale_amo_min.sql',import.meta.url),'utf8');
const city='akhalkalaki',retail='akhalkalaki--artur_soreni',ws='akhalkalaki--ws_sorini',amo='akhalkalaki--ws_amo_';
async function quote(DB,product_id,selection){
 const res=await handle(new Request('https://bazar.test/api/quote',{method:'POST',headers:{'content-type':'application/json','x-bazar-csrf':'1'},body:JSON.stringify({city_id:city,items:[{product_id,selection}],fulfillment:'pickup'})}),{DB});
 return {status:res.status,...await res.json()};
}
test('Sorini wholesale costs 36 GEL/kg from 10 kg; Amo sells cuts and semi-finished products only, priced by kilogram', async()=>{
 const DB=new LocalD1();
 try{
  migrate(DB);await seed(DB,{once:true});
  const row=id=>DB.sqlite.prepare('SELECT * FROM products WHERE id=?').get(id);
  const initial=row(retail);assert.ok(initial);
  DB.exec(sql0176);DB.exec(sql0177.replace(/ALTER TABLE ws_products ADD COLUMN flat_markup_minor[^;]+;/,''));
  assert.deepEqual(row(retail),initial);
  const p=row(ws);assert.equal(p.art,initial.art);assert.deepEqual([p.cost,p.price],[3300,3600]);
  const below=await quote(DB,ws,{grams:9000});assert.equal(below.error,'WS_MIN_QTY');
  const ok=await quote(DB,ws,{grams:10000});assert.equal(ok.status,200);assert.equal(ok.total,36000);
  assert.equal(ok.quotes[0].target_g,10000);assert.ok(!('cost' in ok.quotes[0]));
  for(const key of ['beef_boneless','beef_bone_in','pork_loin']){
   assert.equal((await quote(DB,amo+key,{grams:9000})).error,'WS_MIN_QTY');
   assert.equal((await quote(DB,amo+key,{grams:10000})).status,200);
  }
  for(const key of ['cutlet_beef_pork_each','lyulya_beef_pork_each','lyulya_chicken_each']){
   const old=DB.sqlite.prepare('SELECT cost,art,active FROM products WHERE id=?').get(amo+key);
   assert.equal(old.active,0);
   const newId=amo+key+'_kg',newRow=row(newId),profile=JSON.parse(newRow.profile);
   assert.equal(newRow.art,old.art);assert.equal(newRow.cost,4*old.cost);
   assert.equal(newRow.price,Math.ceil(old.cost*4*107/100));
   assert.deepEqual([profile.minimum_g,profile.order_step_g,profile.ws.unit],[3000,1000,'kg']);
   assert.equal((await quote(DB,newId,{grams:2000})).error,'WS_MIN_QTY');
   assert.equal((await quote(DB,newId,{grams:3250})).error,'WS_STEP');
   assert.equal((await quote(DB,newId,{grams:3000})).total,3*Math.ceil(newRow.price/10)*10);
  }
  assert.equal(DB.sqlite.prepare("SELECT count(*) n FROM products WHERE active=1 AND json_extract(profile,'$.ws.category_id')='amo-meat'").get().n,14);
  for(const key of ['tongue_each','beef_heart','pork_head','dog_bones','lard_thin']){
   assert.equal((await quote(DB,amo+key,{grams:10000})).error,'PRODUCT_UNAVAILABLE');
   assert.equal(row(city+'--'+key).active,1);
  }
  assert.equal((await overview(DB)).products.find(p=>p.id===ws).flat_markup_minor,300);
  await reprice(DB,{scope:{category_id:'ws-sweets'},markup_bps:700});
  assert.equal(row(ws).price,3600,'the general 7% rule must not change Sorini');
  await saveProduct(DB,{id:ws,cost_gel:'34'});
  assert.equal(row(ws).price,3700,'preserve the 3 GEL addition if the purchase cost changes');
 }finally{DB.close()}
});
