import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {arturSql1124} from '../src/artur-1124.mjs';
import {handle} from '../src/worker.mjs';
const sql=readFileSync(new URL('../migrations/0179_artur_wholesale_poultry_deli.sql',import.meta.url),'utf8');
const city='akhalkalaki',vendor=city+'-artur',id=k=>city+'--'+k,ws=k=>id('ws_artur_'+k);
const quote=async (DB,product_id,selection)=>{
 const r=await handle(new Request('https://bazar.test/api/quote',{method:'POST',headers:{'content-type':'application/json','x-bazar-csrf':'1'},body:JSON.stringify({city_id:city,items:[{product_id,selection}],fulfillment:'pickup'})}),{DB});
 return [r.status,await r.json()];
};
test('Artur wholesale: per item, per kg, and whole poultry minimums applied; trotters stay only with Artur', async()=>{
 const DB=new LocalD1();
 try{
  migrate(DB);await seed(DB,{once:true});for(const s of arturSql1124())DB.exec(s);
  const get=k=>DB.sqlite.prepare('SELECT * FROM products WHERE id=?').get(k);
  const baseline=get(id('artur_pork_trotters'));assert.equal(baseline.active,1);
  DB.exec(sql);
  const forms=[
   ['mikoyan_moskovskiy',5,'EACH'],['carbonade_mikoyan',5,'WEIGHED'],['beef_homestyle_brest',5,'WEIGHED'],
   ['chicken_wings',10,'WEIGHED'],['chicken_legs',10,'WEIGHED'],['chicken_fillet',10,'WEIGHED'],
   ['pork_trotters',5,'WEIGHED'],['chicken_whole_qualiko',5,'WHOLE_BY_WEIGHT'],
   ['chicken_whole_yellow',5,'WHOLE_BY_WEIGHT'],['chicken_super_frango',5,'EACH'],['turkey_whole_stasin',2,'WHOLE_BY_WEIGHT']
  ];
  for(const [key,min,mode] of forms){
   const p=get(ws(key)),source=get(id('artur_'+key));assert.ok(p,key);
   assert.equal(p.vendor_id,vendor);assert.equal(p.art,source.art);assert.equal(p.cost,source.cost);assert.equal(p.price,Math.ceil(source.cost*107/100));
   const profile=JSON.parse(p.profile);assert.equal(profile.ws.min,min);assert.equal(profile.mode,mode);
   const choose=n=>mode==='WEIGHED'?{grams:n*1000}:mode==='WHOLE_BY_WEIGHT'?{count:n,range_id:profile.ranges[0].id}:{count:n};
   const [status,low]=await quote(DB,p.id,choose(min-1));assert.equal(status,400,key+': '+JSON.stringify(low));assert.equal(low.error,'WS_MIN_QTY');
   const [status2,ok]=await quote(DB,p.id,choose(min));assert.equal(status2,200,key+': '+JSON.stringify(ok));
   const basis=mode==='WHOLE_BY_WEIGHT'?profile.ranges[0].estimate_g*min/1000:min;assert.equal(ok.total,Math.round(Math.ceil(p.price/10)*10*basis));
  }
  assert.deepEqual(get(id('artur_pork_trotters')),baseline);
  assert.equal(get(id('pork_trotters')).active,0);
  await seed(DB,{once:true});assert.equal(get(id('pork_trotters')).active,0,'reseeding must not reactivate the old supplier');
  assert.ok(!get(ws('octopus')),'unrelated frozen seafood is not added');
  assert.ok(!get(ws('soreni')),'already published Sorini stays on its own fixed markup');
 }finally{DB.close()}
});
