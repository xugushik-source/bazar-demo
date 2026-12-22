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
  for(const [k,selection,total] of [['ws_anto_sujuk',{count:4},12000],['ws_koba_beef_sliced',{grams:5000},27500],['ws_koba_pork_sliced',{grams:6000},33000],['anto_sujuk',{count:1},4000],['anto_basturma',{grams:500},3250]]){
   const res=await q(k,selection),out=await res.json();assert.equal(res.status,200,JSON.stringify(out));assert.equal(out.items_total,total);
  }
  assert.equal((await q('ws_anto_sujuk',{count:3})).status,400);
  assert.equal((await q('ws_koba_beef_sliced',{grams:4000})).status,400);
 }finally{DB.close()}
})
