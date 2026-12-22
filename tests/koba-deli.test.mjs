import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
const city='akhalkalaki', id=k=>city+'--'+k;
test('Koba: retail and wholesale prices/minima, original product codes, supplier scope',async()=>{
 const DB=new LocalD1();
 try {
  migrate(DB);await seed(DB,{once:true});
  const sql=fs.readFileSync(new URL('../migrations/0191_koba_deli.sql',import.meta.url),'utf8');DB.exec(sql);DB.exec(sql);
  // Live-only supplier cards are absent in the seed. Model their exact ID/category shape in this isolated database.
  const fixture=DB.sqlite.prepare('INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) SELECT ?,vendor_id,names,?,art,?,price,cost,stock FROM products WHERE id=? ON CONFLICT(id) DO NOTHING');
  for(const k of ['bayazet_033','bayazet_034'])fixture.run(id(k),'deli','{"mode":"EACH","policy_version":1}',id('anto_sujuk'));
  for(const k of ['ws_bayazet_033','ws_bayazet_034','ws_mado_6611','ws_mado_4112'])fixture.run(id(k),'opt','{"mode":"EACH","policy_version":1,"ws":{"category_id":"sliced","min":3,"step":1,"unit":"each"}}',id('anto_sujuk'));
  fixture.run(id('forel_basturma_sujuk'),'rf_rs_cold','{"mode":"EACH","policy_version":1}',id('anto_sujuk'));
  const department=fs.readFileSync(new URL('../migrations/0192_basturma_department.sql',import.meta.url),'utf8');DB.exec(department);DB.exec(department);
  const p=DB.sqlite.prepare('SELECT id,vendor_id,price,cost FROM products WHERE id=?');
  for(const k of ['anto_basturma','koba_beef_sliced','koba_pork_sliced','anto_sujuk']){
   const sujuk=k==='anto_sujuk',r=p.get(id(k)),w=p.get(id('ws_'+k));
   assert.equal(r.vendor_id,'akhalkalaki-koba');assert.equal(w.vendor_id,r.vendor_id);
   assert.equal(r.price,sujuk?4000:6500);assert.equal(w.price,sujuk?3000:5500);assert.equal(r.cost,sujuk?2000:5000);
   assert.equal(w.cost,r.cost);
  }
  assert.equal(p.get(id('anto_pastila')).vendor_id,'akhalkalaki-koba');
  assert.equal(p.get(id('anto_jonjoli')).vendor_id,'akhalkalaki-artur');
  const q=(k,selection)=>handle(new Request('https://bazar.test/api/quote',{method:'POST',headers:{'content-type':'application/json','x-bazar-csrf':'1'},body:JSON.stringify({city_id:city,exact_order_weight:true,fulfillment:'pickup',items:[{product_id:id(k),selection}]})}),{DB});
  for(const [k,selection,total] of [['ws_anto_sujuk',{count:3},9000],['ws_koba_beef_sliced',{grams:3000},16500],['ws_koba_pork_sliced',{grams:6000},33000],['anto_sujuk',{count:1},4000],['anto_basturma',{grams:1000},6500]]){
   const res=await q(k,selection),out=await res.json();assert.equal(res.status,200,JSON.stringify(out));assert.equal(out.items_total,total);
  }
  assert.equal((await q('ws_anto_sujuk',{count:2})).status,400);
  assert.equal((await q('ws_koba_beef_sliced',{grams:2000})).status,400);
  assert.equal((await q('anto_basturma',{grams:500})).status,400);
  const grouped=DB.sqlite.prepare("SELECT id,category,json_extract(profile,'$.ws.category_id') AS ws FROM products").all();
  const retail=grouped.filter(x=>x.category==='basturma').map(x=>x.id).sort();
  const wholesale=grouped.filter(x=>x.ws==='basturma').map(x=>x.id).sort();
  assert.deepEqual(retail,['anto_basturma','anto_sujuk','koba_beef_sliced','koba_pork_sliced','bayazet_033','bayazet_034','mado_6611','mado_4112'].map(id).sort());
  assert.deepEqual(wholesale,['ws_anto_basturma','ws_anto_sujuk','ws_koba_beef_sliced','ws_koba_pork_sliced','ws_bayazet_033','ws_bayazet_034','ws_mado_6611','ws_mado_4112'].map(id).sort());
  assert.equal(grouped.find(x=>x.id===id('forel_basturma_sujuk')).category,'rf_rs_cold');
  const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
  assert.match(app,/\['basturma',\['basturma'\]\]/);
  assert.match(app,/\?cat=wholesale&amp;opt=basturma/);
 }finally{DB.close()}
})
