import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {wholesaleMadoSql,wholesaleMadoOnSql} from '../src/wholesale-data.mjs';
import {handle} from '../src/worker.mjs';
import {reprice} from '../src/wholesale.mjs';
const sql=readFileSync(new URL('../migrations/0178_mado_wholesale_five.sql',import.meta.url),'utf8');
const row=(db,id)=>db.sqlite.prepare('SELECT * FROM products WHERE id=?').get(id);
const getMado=db=>db.sqlite.prepare("SELECT * FROM products WHERE vendor_id='akhalkalaki-mado' ORDER BY id").all();
const quote=async (DB,id,count)=>{
 const r=await handle(new Request('https://bazar.test/api/quote',{method:'POST',headers:{'Content-Type':'application/json','X-Bazar-CSRF':'1'},body:JSON.stringify({city_id:'akhalkalaki',items:[{product_id:id,selection:{count}}],fulfillment:'pickup'})}),{DB});
 return [r.status,await r.json()];
};
test('Mado: every non-alcohol package gets +7% and minimum 5; no bottle or retail changes',async()=>{
 const DB=new LocalD1();
 try{
  migrate(DB);await seed(DB,{once:true});for(const s of [...wholesaleMadoSql(),...wholesaleMadoOnSql()])DB.exec(s);
  const all=getMado(DB),other=DB.sqlite.prepare("SELECT * FROM products WHERE vendor_id<>'akhalkalaki-mado' ORDER BY id").all();
  const changed=all.filter(p=>p.active&&p.category==='opt'&&!['cognac','vodka'].includes(JSON.parse(p.profile).ws.category_id));
  assert.equal(changed.length,29);
  DB.exec(sql);
  for(const p of all){
   const after=row(DB,p.id);
   if(!changed.includes(p)){assert.deepEqual(after,p);continue}
   const w=JSON.parse(after.profile).ws;
   assert.equal(w.min,5);assert.equal(w.step,1);
   assert.equal(after.price,Math.ceil(p.cost*1.07-1e-9));assert.equal(after.cost,p.cost);
   assert.equal(after.art,p.art);assert.equal(after.names,p.names);
   const policy=DB.sqlite.prepare('SELECT markup_bps,round_tetri FROM ws_products WHERE product_id=?').get(p.id);
   assert.deepEqual([policy.markup_bps,policy.round_tetri],[700,1]);
  }
  assert.deepEqual(DB.sqlite.prepare("SELECT * FROM products WHERE vendor_id<>'akhalkalaki-mado' ORDER BY id").all(),other);
  const byCat=k=>changed.find(p=>JSON.parse(p.profile).ws.category_id===k)?.id;
  for(const category of ['sausage','frankfurters','energy','canned']){
   const id=byCat(category),p=row(DB,id);
   const [s4,b4]=await quote(DB,id,4);assert.equal(s4,400);assert.equal(b4.error,'WS_MIN_QTY');
   const [s5,b5]=await quote(DB,id,5);assert.equal(s5,200);assert.equal(b5.total,5*Math.ceil(p.price/10)*10);
   assert.equal((await quote(DB,id,6))[1].total,6*Math.ceil(p.price/10)*10);
  }
  const p=row(DB,byCat('sausage'));
  await reprice(DB,{scope:{category_id:'sausage'}});assert.equal(row(DB,p.id).price,Math.ceil(p.price/10)*10);
 }finally{DB.close()}
});
