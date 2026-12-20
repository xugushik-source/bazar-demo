import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
import {photoPath} from '../public/photos.js';
test('Second Apple Store sheet: exact eSIM and Wi-Fi options, color-specific sale prices and private cost',async()=>{
 const DB=new LocalD1();
 try {
  migrate(DB);await seed(DB,{once:true});
  DB.exec(fs.readFileSync(new URL('../migrations/0188_apple_store_phones.sql',import.meta.url),'utf8'));
  const sql=fs.readFileSync(new URL('../migrations/0189_apple_honor_realme_catalog.sql',import.meta.url),'utf8');DB.exec(sql);DB.exec(sql);
  const path='https://bazar.test/api/';
  const out=await (await handle(new Request(path+'catalog?city=akhalkalaki'),{DB})).json();
  const second=out.products.filter(p=>p.vendor_id==='akhalkalaki-apple-store'&&['Apple','HONOR','realme','Sigma mobile'].includes(p.profile?.phone?.brand));
  assert.equal(second.length,53);
  assert.equal(out.products.filter(p=>p.vendor_id==='akhalkalaki-apple-store').length,183);
  assert.equal(out.categories.find(c=>c.id==='tablets').names.ru,'Планшеты');
  assert.equal(out.categories.find(c=>c.id==='keypad').names.ru,'Кнопочные телефоны');
  const lookup=prefix=>out.products.find(p=>p.id.endsWith('--phone-'+prefix));
  for(const [id,price] of [
    ['iphone-18-pro-max-1024-esim-glacier',676725],['iphone-air-256-esim-lightgold',286000],
    ['iphone-duo-256-esim-starwhite',742245],['ipad-11-inch-a16-2025-128-wifi-blue',154200],
    ['ipad-11-inch-a16-2025-256-wifi-blue',188600],['honor-600-pro-12-512-orange',228000],
    ['realme-c100x-4-128-darkblue',63200],['sigma-mobile-comfort-50-cf115-easy-black',19000],
    ['redmi-a7-pro-4-64-black',40700]
  ])assert.equal(lookup(id).price,price,id);
  for(const p of second){
    const file=photoPath(p.art,p.category).split('?')[0];
    assert.ok(file.startsWith('./media/phones/'),p.art);assert.ok(fs.existsSync(new URL('../public/'+file,import.meta.url)),p.art);
    assert.equal('cost' in p,false);assert.equal(p.available,1);
  }
  assert.equal(lookup('iphone-duo-256-esim-starwhite').profile.phone.sim,'esim');
  assert.equal(lookup('ipad-11-inch-a16-2025-128-wifi-blue').profile.phone.sim,'wifi');
  assert.equal(lookup('sigma-mobile-comfort-50-cf115-easy-black').profile.phone.only_2g,true);
  const p=lookup('iphone-18-pro-max-256-esim-burgundy');
  const quote=await handle(new Request(path+'quote',{method:'POST',headers:{'content-type':'application/json','x-bazar-csrf':'1'},body:JSON.stringify({city_id:'akhalkalaki',fulfillment:'pickup',items:[{product_id:p.id,selection:{count:1}}]})}),{DB});
  const value=await quote.json();assert.equal(quote.status,200,JSON.stringify(value));assert.equal(value.items_total,455490);
 } finally {DB.close()}
});
