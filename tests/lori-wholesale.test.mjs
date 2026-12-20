import fs from "node:fs";
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
import {saveProduct} from '../src/wholesale.mjs';
const id='akhalkalaki--ws_jl_lori';
test('Lori: minimum 4 kg, step 100 g, exact totals, no retail change',async()=>{
 const DB=new LocalD1();try{
  migrate(DB);await seed(DB,{once:true});
  for(const f of ["0165_cheese_javakheti.sql","0185_lori_wholesale_by_weight.sql"])DB.exec(fs.readFileSync(new URL("../migrations/"+f,import.meta.url),"utf8"));
  const get=id=>DB.sqlite.prepare('SELECT profile,price,stock FROM products WHERE id=?').get(id);
  assert.equal(JSON.parse(get('akhalkalaki--jl_lori').profile).minimum_g,2000);
  assert.equal(get(id).price,2400);
  await saveProduct(DB,{id}); // keeping the same settings can save a fractional step
  const request=grams=>handle(new Request('https://bazar.test/api/quote',{method:'POST',headers:{'content-type':'application/json','x-bazar-csrf':'1'},body:JSON.stringify({city_id:'akhalkalaki',exact_order_weight:true,fulfillment:'pickup',items:[{product_id:id,selection:{grams}}]})}),{DB});
  for(const [g,total] of [[4000,9600],[4100,9840],[4200,10080]]){
   const r=await request(g),out=await r.json();assert.equal(r.status,200,JSON.stringify(out));
   assert.deepEqual([out.quotes[0].min_g,out.quotes[0].max_g,out.items_total],[g,g,total]);
  }
  for(const [g,err] of [[3900,'WS_MIN_QTY'],[4050,'WS_STEP']]) {const r=await request(g);assert.equal(r.status,400);assert.equal((await r.json()).error,err)}
 }finally{DB.close()}
});
test('Lori: wholesale card plus and stale selection',async()=>{
 const w=await import('../public/wholesale.js'),{words}=await import('../public/i18n.js');
 const prev=globalThis.document,events={},inp={value:'4'},total={},card={querySelector:k=>({'[data-ws-qty]':inp,'.ws-total b':total,'[data-ws="dec"]':{},'[data-ws="inc"]':{}})[k]};
 globalThis.document={addEventListener:(k,f)=>events[k]=f,querySelector:()=>null};
 try {
  const product={id,price:2400,names:{ru:'Сыр Лори'},profile:{mode:'WEIGHED',ws:{min:4,step:.1,legacy_kg_count:1,unit:'kg',category_id:'cheese'}}};
  const cart=[{product_id:id,selection:{count:5}}];let sent;
  w.init({data:()=>({products:[product],ws:{categories:[{id:'cheese',names:{ru:'Сыры'}}],brands:[],manufacturers:[]}}),basket:()=>cart,search:()=>'',name:p=>p.names.ru,photo:()=>'',esc:String,money:x=>(x/100).toFixed(2),t:k=>words.ru[k],sound(){},toast(){},render() {},setGrams:(...a)=>{sent=a}});
  w.wsRoute(new URLSearchParams('opt=cheese'));
  assert.match(w.wsHTML(),/inputmode="decimal" min="4" max="5000" step="0.1"/);
  const click=ws=>events.click({target:{closest:()=>({dataset:{ws,id},closest:()=>card})}});
  for(const [qty,sum] of [[4.1,'98.40'],[4.2,'100.80'],[4.3,'103.20']]) {click('inc');assert.equal(inp.value,qty);assert.equal(total.textContent,sum)}
  click('add');assert.deepEqual(sent,[id,4300]);
  assert.equal(w.wsNormalize(cart),true);assert.deepEqual(cart[0].selection,{grams:5000});
  await new Promise(r=>setTimeout(r,0));
 }finally{globalThis.document=prev}
});

test('Retail Lori accepts 4300 g at 26 GEL/kg, keeping the 2 kg minimum and wholesale separate',async()=>{
 const DB=new LocalD1();try{
  migrate(DB);await seed(DB,{once:true});
  for(const f of ['0165_cheese_javakheti.sql','0185_lori_wholesale_by_weight.sql','0186_lori_retail_100g.sql'])DB.exec(fs.readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8'));
  const product_id='akhalkalaki--jl_lori';
  const r=await handle(new Request('https://bazar.test/api/quote',{method:'POST',headers:{'content-type':'application/json','x-bazar-csrf':'1'},body:JSON.stringify({city_id:'akhalkalaki',exact_order_weight:true,fulfillment:'pickup',items:[{product_id,selection:{grams:4300}}]})}),{DB});
  const out=await r.json(); assert.equal(r.status,200,JSON.stringify(out));
  assert.deepEqual([out.quotes[0].min_g,out.quotes[0].max_g,out.items_total],[4300,4300,11180]);
  for(const [pid,min,step,price] of [[product_id,2000,100,2600],[id,4000,100,2400]]) {
    const row=DB.sqlite.prepare('SELECT profile,price FROM products WHERE id=?').get(pid),p=JSON.parse(row.profile);
    assert.deepEqual([p.minimum_g,p.order_step_g,row.price],[min,step,price]);
  }
 }finally{DB.close()}
});
