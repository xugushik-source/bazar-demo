import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';import {migrate} from '../tools/migrate.mjs';import {seed} from '../tools/seed.mjs';import {handle}from '../src/worker.mjs';
test('three lard varieties require availability confirmation; prices and original quantity profiles survive, direct quote fails',async()=>{
 const db=new LocalD1();try{migrate(db);await seed(db);const ids=['lard_thin','lard_thick','lard_smoked'].map(k=>'akhalkalaki--'+k);
 const before=Object.fromEntries(db.sqlite.prepare('SELECT id,price,cost,stock,profile FROM products WHERE id IN (?,?,?)').all(...ids).map(r=>[r.id,r]));
 assert.equal(Object.keys(before).length,3);
 const file=fs.readFileSync(new URL('../migrations/0197_lard_ask_availability.sql',import.meta.url),'utf8');db.exec(file);db.exec(file);
 for(const id of ids){const after=db.sqlite.prepare('SELECT id,price,cost,stock,profile FROM products WHERE id=?').get(id),profile=JSON.parse(after.profile);assert.equal(profile.mode,'REQUEST');assert.equal(profile.ask_availability,1);assert.equal(after.price,before[id].price);assert.equal(after.cost,before[id].cost);assert.equal(after.stock,before[id].stock);assert.equal(profile.restore.mode,'WEIGHED');const res=await handle(new Request('https://bazar.test/api/quote',{method:'POST',headers:{'Content-Type':'application/json','X-Bazar-CSRF':'1'},body:JSON.stringify({city_id:'akhalkalaki',items:[{product_id:id,selection:{grams:1000}}],fulfillment:'pickup'})}),{DB:db});assert.equal(res.status,409);assert.match(await res.text(),/PRODUCT_UNAVAILABLE/)}
 }finally{db.close()}
});
