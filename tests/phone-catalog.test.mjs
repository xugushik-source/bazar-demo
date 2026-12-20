import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
import {phonePhotos} from '../public/phone-photos.js';
test('Apple Store smartphones: exact orderable colors, memory, price tiers, and private cost',async()=>{
 const DB=new LocalD1();
 try {
  migrate(DB);await seed(DB,{once:true});
  const sql=fs.readFileSync(new URL('../migrations/0188_apple_store_phones.sql',import.meta.url),'utf8');
  DB.exec(sql);DB.exec(sql);
  const env={DB},url='https://bazar.test/api/';
  const cat=await (await handle(new Request(url+'catalog?city=akhalkalaki'),env)).json();
  const products=cat.products.filter(p=>p.category==='phones');
  const stock=DB.sqlite.prepare("SELECT id,cost,price FROM products WHERE category='phones'").all();
  assert.equal(products.length,stock.length);assert.ok(products.length>10);
  assert.equal(cat.categories.find(c=>c.id==='phones').names.ru,'Смартфоны');
  assert.equal(cat.vendors.find(v=>v.id==='akhalkalaki-apple-store').names.ru,'Эплстор Ахалкалаки');
  assert.ok(stock.some(p=>p.price<168000));assert.ok(stock.some(p=>p.price>168000));
  for(const p of stock){assert.equal(p.cost,null);assert.ok(p.price>0);}
  for(const p of products){
   assert.equal(p.profile.phone.warranty_months,24);
   assert.equal(p.profile.mode,'EACH');assert.equal(p.vendor_id,'akhalkalaki-apple-store');
   assert.ok(phonePhotos[p.art]?.startsWith('https://'));assert.equal(p.available,1);
   assert.equal('cost' in p,false);
   for(const lang of ['ru','hy','ka'])assert.ok(p.names[lang]&&p.profile.phone.color[lang]&&p.profile.phone.title[lang]);
  }
  assert.equal(new Set(products.map(x=>x.id)).size,products.length);
  assert.equal(new Set(products.map(x=>x.profile.phone.group+'|'+x.profile.phone.color.ru)).size,products.length);
  const byId=id=>products.find(p=>p.id.endsWith('--phone-'+id));
  assert.equal(byId('redmi-a7-pro-4-64-black').price,40700);
  assert.equal(byId('redmi-a7-pro-4-64-blue').price,40900);
  assert.equal(byId('samsung-galaxy-s26-fe-8-256-graphite').price,174300);
  const p=byId('samsung-galaxy-s26-12-256-black');
  assert.equal(p.price,224280);
  const quote=await handle(new Request(url+'quote',{method:'POST',headers:{'content-type':'application/json','x-bazar-csrf':'1'},body:JSON.stringify({city_id:'akhalkalaki',fulfillment:'pickup',items:[{product_id:p.id,selection:{count:1}}]})}),env);
  const json=await quote.json();assert.equal(quote.status,200,JSON.stringify(json));assert.equal(json.items_total,p.price);
  const tb=await (await handle(new Request(url+'catalog?city=tbilisi'),env)).json();
  assert.ok(tb.products.every(p=>p.category!=='phones'));
 } finally {DB.close()}
});
