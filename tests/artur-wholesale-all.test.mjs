import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {arturSql1124} from '../src/artur-1124.mjs';
import {bythimSql} from '../src/artur-bythim.mjs';
import {handle} from '../src/worker.mjs';

const migration=name=>readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8');
const expand=migration('0181_artur_wholesale_all_food.sql');
const city='akhalkalaki',v=city+'-artur',id=k=>city+'--'+k,ws=k=>id('ws_artur_'+k);

async function fixture() {
 const db=new LocalD1();migrate(db);await seed(db,{once:true});
 for(const s of [...arturSql1124(),...bythimSql()])db.exec(s);
 for(const name of ['0166_anchor_bulk.sql','0169_moskvichka.sql','0170_moskvichka_step100.sql','0177_sorini_wholesale_amo_min.sql','0179_artur_wholesale_poultry_deli.sql']){
  db.exec(migration(name).replace(/^ALTER TABLE ws_products ADD COLUMN .*;$/m,''));
 }
 return db;
}
const api=async(DB,path,b)=>{
 const req=new Request('https://bazar.test/api/'+path,b?{method:'POST',headers:{'Content-Type':'application/json','X-Bazar-CSRF':'1'},body:JSON.stringify(b)}:{});
 const r=await handle(req,{DB});return [r.status,await r.json()];
};
const quote=(db,product_id,selection)=>api(db,'quote',{city_id:city,fulfillment:'pickup',items:[{product_id,selection}]});

test('Artur opt copies the missing 153 priced non-alcoholic offers exactly once, grouped under the original supplier route',async()=>{
 const db=await fixture();
 try{
  const rows=(where='')=>db.sqlite.prepare('SELECT * FROM products WHERE vendor_id=? '+where+' ORDER BY id').all(v);
  const get=id=>db.sqlite.prepare('SELECT * FROM products WHERE id=?').get(id);
  const ordinary=rows("AND category<>'opt'"),prior=rows("AND category='opt'");
  assert.equal(prior.length,23);
  const closed=id('artur_kefir_1');
  db.sqlite.prepare("INSERT INTO day_closures(product_id,day,vendor_id,closed_by,at) VALUES(?,'9999-12-31',?,'test','2026-12-18T06:00:00Z')").run(closed,v);
  db.exec(expand);const once=rows();db.exec(expand);assert.deepEqual(rows(),once);
  assert.deepEqual(rows("AND category<>'opt'"),ordinary);
  for(const p of prior)assert.deepEqual(get(p.id),p,'existing SKU changed: '+p.id);
  const added=rows("AND category='opt' AND json_extract(profile,'$.ws.retail_category') IS NOT NULL");
  assert.equal(added.length,153);
  assert.equal(rows("AND category='opt' AND json_extract(profile,'$.ws.category_id')='ws-sweets'").length,64);
  for(const p of added) {
    const orig=get(p.id.replace('--ws_','--')),w=JSON.parse(p.profile).ws;
    assert.equal(p.names,orig.names);assert.equal(p.art,orig.art);assert.equal(p.cost,orig.cost);
    assert.equal(p.stock,orig.stock-orig.reserved);assert.equal(p.price,Math.ceil(orig.cost*107/1000)*10);
    assert.equal(w.step,1);assert.equal(w.retail_category,orig.category);
    if(orig.category==='alcohol')assert.equal(orig.id,id('artur_baltika_0'));
  }
  assert.equal(get(ws('soreni')),undefined);assert.equal(get(id('ws_sorini')).price,3600);
  assert.equal(JSON.parse(get(id('ws_sorini')).profile).ws.min,10);
  assert.equal(get(ws('hennessy_vs')),undefined);assert.equal(get(id('ws_artur_hh_001')),undefined);
  assert.ok(db.sqlite.prepare("SELECT 1 FROM day_closures WHERE product_id=? AND day='9999-12-31'").get(ws('kefir_1')));
  const [status,c]=await api(db,'catalog?city='+city);
  assert.equal(status,200);
  assert.equal(c.ws.categories.find(x=>x.id==='artur-food').names.ru,'Артур Фарманян');
  assert.equal(c.ws.categories.find(x=>x.id==='ws-sweets').parent_id,'artur-food');
  assert.ok(c.products.some(x=>x.id===ws('alenka')));
  assert.ok(!c.products.some(x=>x.id===ws('kefir_1')));
  assert.ok(!JSON.stringify(c).includes('"cost"'));
 }finally{db.close()}
});

test('Artur opt verifies minima and rounded prices through the public cart quote, including frozen seafood and a whole rabbit',async()=>{
 const db=await fixture();
 try{
  db.exec(expand);
  const products=db.sqlite.prepare("SELECT id,price,profile FROM products WHERE vendor_id=? AND category='opt'").all(v);
  for(const [code,min,mode] of [
   ['alenka',5,'WEIGHED'],['raffaello_150',5,'EACH'],['pasta_dami',5,'EACH'],
   ['octopus_kg',10,'WEIGHED'],['rabbit_whole',5,'WHOLE_BY_WEIGHT'],['baltika_0',5,'EACH']
  ]){
   const p=products.find(x=>x.id===ws(code));assert.ok(p,code);
   const profile=JSON.parse(p.profile);
   assert.equal(profile.mode,mode);assert.equal(profile.ws.min,min);
   const select=n=>mode==='WEIGHED'?{grams:n*1000}:mode==='WHOLE_BY_WEIGHT'?{count:n,range_id:profile.ranges[0].id}:{count:n};
   const [bad,err]=await quote(db,p.id,select(min-1));assert.equal(bad,400,code);assert.equal(err.error,'WS_MIN_QTY',code);
   const [good,q]=await quote(db,p.id,select(min));assert.equal(good,200,code+': '+JSON.stringify(q));
   const factor=min*(mode==='WHOLE_BY_WEIGHT'?profile.ranges[0].estimate_g/1000:1);
   assert.equal(q.total,Math.round(p.price*factor),code);
  }
 }finally{db.close()}
});
