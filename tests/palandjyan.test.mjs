import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
test('Palandjyan: retail and wholesale prices, six-bottle minimum, own vendor and three exact images',async()=>{
 const DB=new LocalD1();
 try{
  migrate(DB);await seed(DB,{once:true});
  const sql=fs.readFileSync(new URL('../migrations/0193_palandjyan.sql',import.meta.url),'utf8');
  DB.exec(sql);DB.exec(sql);
  const row=DB.sqlite.prepare('SELECT * FROM products WHERE id=?');
  const data=[['wolf_1',2900,3400,3000,'vodka'],['wolf_05',1600,2100,1700,'vodka'],['bel_ami',1700,2300,1900,'sparkling']];
  for(const [key,cost,retail,opt,category] of data){
   const r=row.get('akhalkalaki--palandjyan_'+key),w=row.get('akhalkalaki--ws_palandjyan_'+key);
   assert.equal(r.vendor_id,'akhalkalaki-palandjyan');assert.equal(w.vendor_id,r.vendor_id);
   assert.equal(r.price,retail);assert.equal(w.price,opt);assert.equal(r.cost,cost);assert.equal(w.cost,cost);assert.equal(r.category,'alcohol');assert.equal(r.art,w.art);
   const profile=JSON.parse(w.profile);assert.equal(profile.ws.min,6);assert.equal(profile.ws.category_id,category);
   const image=await handle(new Request('https://bazar.test/api/ws/image?id='+r.art.slice(7)),{DB});assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/jpeg');
   const quote=count=>handle(new Request('https://bazar.test/api/quote',{method:'POST',headers:{'content-type':'application/json','x-bazar-csrf':'1'},body:JSON.stringify({city_id:'akhalkalaki',fulfillment:'pickup',items:[{product_id:w.id,selection:{count}}]})}),{DB});
   const q=await quote(6);assert.equal(q.status,200);assert.equal((await q.json()).items_total,opt*6);assert.equal((await quote(5)).status,400);
  }
 }finally{DB.close()}
});
