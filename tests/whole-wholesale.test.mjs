import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quote,assess,WHOLE_MAX_COUNT} from '../src/weight-policy.mjs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';
import {overview,saveProduct,setStock,wholesaleOrders} from '../src/wholesale.mjs';

const id='akhalkalaki--ws_test_whole_chicken',range={id:'original',min_g:1000,max_g:1500,estimate_g:1200},supplier='akhalkalaki-artur',city='akhalkalaki';
const profile={mode:'WHOLE_BY_WEIGHT',policy_version:1,ranges:[range],ws:{min:5,step:1,unit:'each',category_id:'artur-poultry'}};
const item={id,...profile,currency:'GEL',price_per_kg_minor:1350};
const on=n=>({count:n,range_id:range.id});

test('Whole wholesale: native minimum, step and cap, fixed KG rate at actual settlement',()=>{
 assert.throws(()=>quote(item,on(4),id),/WS_MIN_QTY/);
 assert.throws(()=>quote({...item,ws:{...item.ws,step:2}},on(6),id),/WS_STEP/);
 assert.throws(()=>quote(item,{count:5,range_id:'stale'},id),/INVALID_SIZE_RANGE/);
 assert.throws(()=>quote({...item,price_per_kg_minor:0},on(5),id),/WS_NO_PRICE/);
 assert.throws(()=>quote(item,on(WHOLE_MAX_COUNT+1),id),/INVALID_NUMBER/);
 assert.equal(quote(item,on(WHOLE_MAX_COUNT),id).count,WHOLE_MAX_COUNT);
 const q=quote(item,on(5),id);
 assert.deepEqual([q.count,q.target_g,q.min_g,q.max_g,q.estimate_minor,q.maximum_minor],[5,6000,5000,7500,8100,10125]);
 const a={product_id:id,variant_id:id,each_net_g:[1100,1300,1250,1300,1150]};
 assert.deepEqual(assess(q,a),{decision:'WITHIN_PREAGREED_RANGE',reason:'SAME_PRODUCT_FIXED_RATE',actual_minor:8235,net_g:6100,maximum_minor:10125});
 a.each_net_g[0]=1600;
 assert.equal(assess(q,a).reason,'OUTSIDE_SIZE_RANGE');
});

test('Whole wholesale customer and owner APIs keep the piece count, exact range, gram stock and cost',async()=>{
 const DB=new LocalD1();
 try{
  migrate(DB);await seed(DB,{once:true});
  DB.sqlite.prepare('INSERT OR IGNORE INTO ws_categories(id,names) VALUES(?,?)').run('artur-poultry',JSON.stringify({ru:'Птица'}));
  DB.sqlite.prepare("INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) VALUES(?,?,?,'opt','chicken',?,1350,1200,1000000)").run(id,supplier,JSON.stringify({ru:'Тестовая целая курица'}),JSON.stringify(profile));
  DB.sqlite.prepare('INSERT INTO ws_products(product_id,markup_bps,stock_known,round_tetri) VALUES(?,700,0,1)').run(id);
  const call=(path,data)=>handle(new Request('https://bazar.test/api/'+path,{method:data?'POST':'GET',headers:data?{'content-type':'application/json','x-bazar-csrf':'1'}:{},...(data?{body:JSON.stringify(data)}:{})}),{DB});
  const payload={city_id:city,items:[{product_id:id,selection:on(5)}],fulfillment:'pickup'};
  const rejected=await call('quote',{...payload,items:[{product_id:id,selection:on(4)}]});
  assert.equal(rejected.status,400);assert.equal((await rejected.json()).error,'WS_MIN_QTY');
  const response=await call('quote',payload),q=await response.json();
  assert.equal(response.status,200,JSON.stringify(q));
  assert.equal(q.items_total,8100);assert.equal(q.quotes[0].target_g,6000);
  const date=new Date(Date.now()+86400000).toISOString().slice(0,10);
  const delivery={...payload,fulfillment:'delivery'},d=await (await call('quote',delivery)).json();
  const ordered=await call('orders',{...delivery,idem:crypto.randomUUID(),day:date,minute:720,method:'cash',customer:{name:'Тест',phone:'+995555000000',address:'Тест, не доставлять'},expected_total:d.total,maximum_total:d.maximum_total,accepted_weight_rules:true,privacy_consent:true});
  assert.equal(ordered.status,201,await ordered.text());
  const row=DB.sqlite.prepare('SELECT order_id,line_id,reserved FROM order_lines WHERE product_id=?').get(id);
  assert.equal(row.reserved,7500);
  let report=await wholesaleOrders(DB,{vendor_id:supplier});let r=report.orders.find(o=>o.order_id===row.order_id).lines[0];
  assert.deepEqual([r.count,r.revenue,r.cost],[5,8100,7200]);
  const weights=[1100,1300,1250,1300,1150];
  DB.sqlite.prepare('UPDATE orders SET actuals=? WHERE id=?').run(JSON.stringify([{line_id:row.line_id,product_id:id,variant_id:id,each_net_g:weights}]),row.order_id);
  report=await wholesaleOrders(DB,{vendor_id:supplier});r=report.orders.find(o=>o.order_id===row.order_id).lines[0];
  assert.deepEqual([r.count,r.revenue,r.cost],[5,8235,7320]);
  assert.deepEqual(await setStock(DB,{product_id:id,stock:'20,5'}),{ok:true,known:true,available:20.5});
  const p=(await overview(DB)).products.find(p=>p.id===id);
  assert.deepEqual([p.mode,p.stock_unit,p.available],['WHOLE_BY_WEIGHT','kg',20.5]);
  await assert.rejects(saveProduct(DB,{id,min:21}),/INVALID_NUMBER/);
 }finally{DB.close()}
});

test('Whole wholesale storefront: live increment, subtotal, add, cart and stale saved selection',async()=>{
 const {init,wsHTML,wsCartBlock,wsNormalize,wsRoute}=await import('../public/wholesale.js'),{words}=await import('../public/i18n.js');
 const previous=globalThis.document,events={};
 globalThis.document={addEventListener:(type,fn)=>{events[type]=fn},querySelector:()=>null};
 try{
  const p={id,names:{ru:'Курица'},price:1350,art:'chicken',category:'opt',profile,available:null};
  const data={products:[p],ws:{categories:[{id:'artur-poultry',names:{ru:'Птица'}}],manufacturers:[],brands:[]}};
  const basket=[];let sent;
  init({data:()=>data,locale:()=> 'ru',esc:String,money:x=>x/100+' ₾',name:p=>p.names.ru,t:k=>words.ru[k],photo:a=>'/photos/'+a,basket:()=>basket,search:()=>'',setCount:(...a)=>{sent=a},cart(){},toast(){},sound(){},render(){}});
  wsRoute(new URLSearchParams({opt:'artur-poultry'}));
  let markup=wsHTML();
  assert.match(markup,/13\.5 ₾<small>за кг/);
  assert.match(markup,/Оптом от 5 шт/);
  assert.match(markup,/min="5" max="20" step="1" value="5"/);
  assert.match(markup,/Примерный вес: 6 кг/);
  assert.match(markup,/<b>81 ₾<\/b>/);
  assert.match(markup,/Оплата по фактическому весу/);
  const inp={value:'5'},amount={},weight={},minus={},plus={},notice={};
  const card={querySelector:k=>({'[data-ws-qty]':inp,'.ws-total b':amount,'.ws-whole-weight':weight,'[data-ws="dec"]':minus,'[data-ws="inc"]':plus,'.ws-warn':notice})[k]??null};
  const click=action=>events.click({target:{closest:()=>({dataset:{ws:action,id},closest:()=>card})}});
  click('inc');assert.equal(inp.value,6);assert.equal(amount.textContent,'97.2 ₾');assert.equal(weight.textContent,'Примерный вес: 7,2 кг');
  click('add');assert.deepEqual(sent,[id,6,range.id]);
  basket.push({product_id:id,selection:{count:19,range_id:'retired'}});
  assert.equal(wsNormalize(basket),true);assert.deepEqual(basket[0].selection,on(19));
  click('cinc');assert.deepEqual(sent,[id,20,range.id]);
  assert.match(wsHTML(),/min="5" max="20" step="1" value="20"/,'cart changes also refresh the catalog card input');
  const q=quote(item,on(20),id),cart=wsCartBlock({quotes:[q]});
  assert.match(cart,/13\.5 ₾ за кг · 20 шт\. · Примерный вес: 24 кг/);
  assert.match(cart,/<strong>324 ₾<\/strong>/);
  assert.match(cart,/data-ws="cinc"[^>]*disabled/);
  p.available=9000;
  markup=wsHTML();assert.match(markup,/min="5" max="6"/);
  assert.equal(wsNormalize(basket),true);assert.deepEqual(basket[0].selection,on(6));
  await new Promise(r=>setTimeout(r,0));
 }finally{globalThis.document=previous}
});
