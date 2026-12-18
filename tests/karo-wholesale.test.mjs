import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
import {saveProduct,wholesaleOrders} from '../src/wholesale.mjs';
const sql=readFileSync(new URL('../migrations/0175_karo_wholesale.sql',import.meta.url),'utf8');
const city='akhalkalaki', prefix=city+'--ws_karo_';
test('Karo: wholesale copies match active retail products; server enforces quantities and keeps weighted settlement',async()=>{
 const DB=new LocalD1();
 try{
  migrate(DB);await seed(DB,{once:true});
  DB.exec("INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) SELECT 'akhalkalaki--candied_test',vendor_id,'{"+'"ru":"Цукаты тест"'+"}','dried',art,profile,500,303,stock FROM products WHERE id='akhalkalaki--raisins_dried'");
  const retail=DB.sqlite.prepare("SELECT * FROM products WHERE vendor_id='akhalkalaki-karo' AND active=1 ORDER BY id").all();
  DB.exec(sql);DB.exec(sql);
  const updated=DB.sqlite.prepare("SELECT * FROM products WHERE vendor_id='akhalkalaki-karo' AND active=1 AND category<>'opt' ORDER BY id").all();
  assert.deepEqual(updated,retail);
  const catalog=await (await handle(new Request('https://bazar.test/api/catalog?city='+city),{DB})).json();
  const ws=catalog.products.filter(p=>p.id.startsWith(prefix));
  assert.equal(ws.length,retail.length);
  for(const p of retail){
    const w=ws.find(r=>r.id===prefix+p.id.split('--')[1]);assert.ok(w,p.id);assert.equal(w.art,p.art);
    assert.deepEqual(w.names,JSON.parse(p.names));
    assert.equal(w.price,p.cost===null?0:Math.ceil(p.cost*107/1000)*10);
    assert.equal('cost' in w,false);
  }
  const cases=[['apple_loose',10,'kg',2000],['cabbage_whole_kg',10,'kg',2000],['pineapple_each',4,'each'],['blueberry_pack_125g',4,'each'],['candied_test',1,'kg',1000],['cashew_kernel',3,'kg',1000],['okra_pickled_jar',6,'each']];
  for(const [key,min,unit,tol] of cases){
   const p=ws.find(r=>r.id===prefix+key);assert.deepEqual([p.profile.ws.min,p.profile.ws.unit],[min,unit]);assert.equal(p.profile.tolerance_bps,tol);
   for(const n of [min-1,min,min+1]){
    const item={product_id:p.id,selection:unit==='kg'?{grams:n*1000||500}:{count:n}};
    const call=async(path,data)=>handle(new Request('https://bazar.test/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Bazar-CSRF':'1'},body:JSON.stringify(data)}),{DB});
    const data={city_id:city,items:[item],fulfillment:'pickup'};
    const quote=await call('quote',data),body=await quote.json();
    if(n<min){assert.equal(quote.status,400);assert.equal(body.error,'WS_MIN_QTY');continue}
    assert.equal(quote.status,200,JSON.stringify(body));assert.equal(body.total,p.price*n);
    if(unit==='kg')assert.equal(body.quotes[0].target_g,n*1000);
    else if(key==='blueberry_pack_125g')assert.equal(body.quotes[0].declared_net_g,125*n);
    if(key==='cashew_kernel'&&n===min){
     const today=new Date(Date.now()+86400000).toISOString().slice(0,10);
     const order=await call('orders',{...data,fulfillment:'delivery',idem:crypto.randomUUID(),day:today,minute:720,method:'cash',customer:{name:'Тест',phone:'+995555000000',address:'Тест, не доставлять'},expected_total:body.total+catalog.city.delivery_fee,maximum_total:body.maximum_total+catalog.city.delivery_fee,accepted_weight_rules:true,privacy_consent:true});
     assert.equal(order.status,201,await order.text());
     const report=await wholesaleOrders(DB,{vendor_id:'akhalkalaki-karo'});
     assert.equal(report.totals.cost,13500);assert.equal(report.orders[0].lines[0].count,3);
    }
   }
  }
  await saveProduct(DB,{id:prefix+'apple_loose',min:11,stock:40});
  const edited=DB.sqlite.prepare('SELECT stock,profile FROM products WHERE id=?').get(prefix+'apple_loose');
  assert.equal(edited.stock,40000);
  assert.equal(JSON.parse(edited.profile).minimum_g,11000);
 }finally{DB.close()}
});

test('Karo storefront: weights appear as kilograms and go to the cart as grams',async()=>{
 const {init,wsHTML,wsCartBlock,wsRoute}=await import('../public/wholesale.js');
 const {words}=await import('../public/i18n.js');
 const previous=globalThis.document,callbacks={};
 globalThis.document={addEventListener:(k,f)=>{callbacks[k]=f},querySelector:()=>null};
 try{
  const id=prefix+'cashew_kernel';
  const p={id,names:{ru:'Кешью'},price:4815,art:'cashew',category:'opt',available:null,profile:{mode:'WEIGHED',ws:{min:3,step:1,unit:'kg',category_id:'karo-nuts'}}};
  const data={products:[p],ws:{categories:[{id:'karo-nuts',names:{ru:'Орехи'}}],manufacturers:[],brands:[]}};
  let sent;
  init({data:()=>data,locale:()=> 'ru',esc:String,money:x=>x/100+' ₾',name:p=>p.names.ru,t:k=>words.ru[k],photo:a=>'/photos/'+a,basket:()=>[],search:()=>'',setGrams:(...a)=>{sent=a},toast(){},sound(){},render(){}});
  wsRoute(new URLSearchParams({opt:'karo-nuts'}));
  const markup=wsHTML();
  assert.match(markup,/48.15 ₾<small>за кг/);assert.match(markup,/Оптом от 3 кг/);assert.match(markup,/min="3"[^>]+value="3"/);assert.match(markup,/photos\/cashew/);
  callbacks.click({target:{closest:()=>({dataset:{ws:'add',id},closest:()=>({querySelector:()=>({value:'4'})})})}});
  assert.deepEqual(sent,[id,4000]);
  const cart=wsCartBlock({quotes:[{product_id:id,target_g:4000,estimate_minor:19260}]});
  assert.match(cart,/48.15 ₾ × 4 кг/);assert.match(cart,/Минимум 3 кг/);
  await new Promise(r=>setTimeout(r,0));
 }finally{globalThis.document=previous}
});

test('Karo minimum change: 5 kg fruit/vegetables, 2 kg nuts, no other price, stock or minimum change',async()=>{
 const db=new LocalD1();
 try{
  migrate(db);await seed(db);
  const setup=readFileSync(new URL('../migrations/0175_karo_wholesale.sql',import.meta.url),'utf8');
  const update=readFileSync(new URL('../migrations/0182_karo_wholesale_minima.sql',import.meta.url),'utf8');
  db.exec(setup);
  const rows=()=>db.sqlite.prepare('SELECT * FROM products WHERE vendor_id=? ORDER BY id').all('akhalkalaki-karo');
  const before=new Map(rows().map(p=>[p.id,p]));
  db.exec(update);const after=rows();db.exec(update);assert.deepEqual(rows(),after);
  let changed=0;
  for(const p of after){
   const prev=before.get(p.id),prof=JSON.parse(p.profile);
   const min=prof.mode==='WEIGHED'&&prof.ws?.unit==='kg'?({'karo-veg':5,'karo-fruit':5,'karo-nuts':2}[prof.ws.category_id]):null;
   if(!min){assert.deepEqual(p,prev);continue}
   changed++;
   assert.deepEqual({...p},{...prev,profile:p.profile,version:prev.version+1});
   assert.deepEqual([prof.ws.min,prof.minimum_g,prof.order_step_g],[min,min*1000,1000]);
  }
  assert.ok(changed>25);
  const quote=async(key,selection)=>{
   const r=await handle(new Request('https://bazar.test/api/quote',{method:'POST',headers:{'content-type':'application/json','x-bazar-csrf':'1'},body:JSON.stringify({city_id:'akhalkalaki',fulfillment:'pickup',items:[{product_id:'akhalkalaki--ws_karo_'+key,selection}]})}),{DB:db});
   return [r.status,await r.json()];
  };
  for(const [key,min] of [['apple_loose',5],['cabbage_whole_kg',5],['cashew_kernel',2]]){
   const [ok,amount]=await quote(key,{grams:min*1000});assert.equal(ok,200,JSON.stringify(amount));
   const [no,error]=await quote(key,{grams:(min-1)*1000});assert.equal(no,400);assert.equal(error.error,'WS_MIN_QTY');
  }
  assert.equal((await quote('pineapple_each',{count:3}))[0],400);
  assert.equal((await quote('pineapple_each',{count:4}))[0],200);
  assert.equal((await quote('okra_pickled_jar',{count:5}))[0],400);
  assert.equal((await quote('okra_pickled_jar',{count:6}))[0],200);
 }finally{db.close()}
});
