import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';import {optSalePrice} from '../public/opt-price.js';
test('Coffee Ka 500 g and 5 kg retain packaging and supplier cost; wholesale rate 21 GEL/kg',()=>{
 const d=new DatabaseSync(':memory:');try{
 d.exec('CREATE TABLE products(id TEXT PRIMARY KEY,vendor_id TEXT,profile TEXT,price INTEGER,cost INTEGER,stock INTEGER,version INTEGER);CREATE TABLE ws_products(product_id TEXT PRIMARY KEY,flat_markup_minor INTEGER)');
 const retail='akhalkalaki--ovik_coffee_ka_500g',bulk='akhalkalaki--ws_ovik_coffee_ka_5kg',add=d.prepare('INSERT INTO products VALUES(?,?,?,?,?,?,?)');add.run(retail,'akhalkalaki-ovik-coffee',JSON.stringify({mode:'FIXED_PACK',declared_net_g:500}),1200,950,100,1);add.run(bulk,'akhalkalaki-ovik-coffee',JSON.stringify({mode:'FIXED_PACK',declared_net_g:5000}),11000,9500,100,2);d.prepare('INSERT INTO ws_products VALUES(?,?)').run(bulk,1500);
 const sql=fs.readFileSync(new URL('../migrations/0198_coffee_ka_21_per_kg.sql',import.meta.url),'utf8');d.exec(sql);d.exec(sql);
 const p=d.prepare('SELECT * FROM products WHERE id=?'),r=p.get(retail),w=p.get(bulk);assert.deepEqual([r.price,r.cost,r.stock,r.version],[1200,950,100,1]);assert.deepEqual([w.price,w.cost,w.stock,w.version],[10500,9500,100,3]);assert.equal(w.price/5,2100);assert.equal(r.price*2-w.price/5,300);assert.equal(r.price*10-w.price,1500);
 assert.equal(optSalePrice(w.cost,700,d.prepare('SELECT flat_markup_minor FROM ws_products WHERE product_id=?').get(bulk).flat_markup_minor),10500);
 }finally{d.close()}
});
