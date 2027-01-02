import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {LocalD1}from '../tools/sqlite.mjs';import {migrate}from '../tools/migrate.mjs';import {seed,createUser}from '../tools/seed.mjs';import {handle}from '../src/worker.mjs';import {q}from '../src/commerce.mjs';import {sha,token}from '../src/security.mjs';
import {WS_MIN,WS_TROUT,wholesaleCatalogueSql,wholesaleMadoOnSql,wholesaleMadoSql,wsMadoGoods,wholesaleCognacArt3Sql,wsCognacArt3,wholesaleCeilPriceSql,wholesaleCognacArt2Sql,wholesaleCognacSql,wholesalePhotos2Sql,wholesalePhotosSql,wholesaleRemoveSql,wholesaleRenameSql,wholesaleSeedSql,wholesaleSinkaCostSql,wholesaleTreeSql,wholesaleTroutSql,wsCatalogueKeys,wsCognacArt,wsCognacArt2,wsCognacs,wsEgleKeys,wsGroups,wsPhoto2Keys,wsPhotoKeys,wsProductId,wsProducts,wsSalePrice,wholesaleCognacVendorSql}from '../src/wholesale-data.mjs';import {gelToTetri}from '../src/wholesale.mjs';

// Owner 05.12: the wholesale section «ОПТ» — 18 goods of «Бытовая химия», minimum 12 pieces, step 1, +20 % rounded to 10 tetri, purchase prices never public.
const cid='akhalkalaki';const by_=(c,k)=>c.products.find(p=>p.id===wsProductId(k));
// The owner's table, in lari: [purchase, sale] per good, in the same order as the code (typed again here on purpose, so the test does not trust the code's own copy).
const OWNER_TABLE=[[4.96,6.00],[4.56,5.50],[4.56,5.50],[5.76,6.90],[1.88,2.30],[1.88,2.30],[3.20,3.80],[1.96,2.40],[1.96,2.40],[2.56,3.10],[4.24,5.10],[1.20,1.40],[1.32,1.60],[1.56,1.90],[3.48,4.20],[3.40,4.10],[3.40,4.10],[1.84,2.20]];
const env=async()=>{const DB=new LocalD1();migrate(DB);await seed(DB,{karo:false});DB.exec('UPDATE cities SET first_order_free=0');DB.exec('DELETE FROM day_hours');for(const s of wholesaleSeedSql())DB.exec(s);
 const owner={id:await createUser(DB,{email:'owner@test.invalid',name:'Владелец',password:'test-password-123456',owner:true}),owner:true,memberships:[]};
 const staff={id:await createUser(DB,{email:'staff@test.invalid',name:'Сотрудник',password:'test-password-123456',vendor_id:'akhalkalaki-garden',role:'STAFF'}),owner:false,memberships:[{vendor_id:'akhalkalaki-garden',role:'STAFF'}]};
 return {DB,owner,staff}};
async function call(e,path,b,user=null){const headers=b?{'Content-Type':'application/json','X-Bazar-CSRF':'1'}:{};if(user){const session=token();await q(e.DB,'INSERT INTO sessions(hash,user_id,expires) VALUES(?,?,?)',await sha(session),user.id,Date.now()+100000).run();headers.cookie='bazar_session='+session}const r=await handle(new Request('https://bazar.test/api/'+path,{method:b?'POST':'GET',headers,...(b?{body:JSON.stringify(b)}:{})}),e);const ct=r.headers.get('content-type')||'';return ct.includes('json')?{...await r.json(),http:r.status}:{http:r.status,type:ct}}
const day=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
async function order(e,items,d=day(1)){const base={city_id:cid,items,fulfillment:'delivery'},quote=await call(e,'quote',base);if(quote.http!==200)return quote;
 return call(e,'orders',{...base,idem:crypto.randomUUID(),day:d,minute:720,method:'cash',customer:{name:'Тест',phone:'+995555000000',address:'Тестовый адрес, не доставлять'},expected_total:quote.total,maximum_total:quote.maximum_total,accepted_weight_rules:true,privacy_consent:true})}
const item=(key,count)=>({product_id:wsProductId(key),selection:{count}});

test('ОПТ: the seed migration equals the generator; 18 goods; the formula gives exactly the owner\'s sale prices (integers, 10 tetri)',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0141_wholesale_seed.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleSeedSql().join('\n'));
 assert.equal(wsProducts.length,18);assert.equal(OWNER_TABLE.length,18);
 for(let i=0;i<18;i++){const [buy,sell]=OWNER_TABLE[i],tetri=Math.round(buy*100),sellT=Math.round(sell*100);
  assert.equal(wsProducts[i][6],tetri,'purchase kept exactly: '+wsProducts[i][0]);assert.equal(wsSalePrice(tetri),Math.floor((tetri*12+99)/100)*10,'formula (rounded up): '+wsProducts[i][0]);assert.equal(wsProducts[i][7],sellT,'the first seed keeps the owner\'s original price: '+wsProducts[i][0]);
  assert.equal(Math.round(buy*1.20*10)/10,sell,'the owner\'s own float formula agrees: '+buy);
  const row=await q(e.DB,'SELECT price,cost,stock FROM products WHERE id=?',wsProductId(wsProducts[i][0])).first();assert.deepEqual([row.price,row.cost],[sellT,tetri])}
 assert.equal((await q(e.DB,"SELECT COUNT(*) n FROM products WHERE id LIKE 'akhalkalaki--ws_%'").first()).n,18);
 for(const s of wholesaleSeedSql())e.DB.exec(s);assert.equal((await q(e.DB,"SELECT COUNT(*) n FROM products WHERE id LIKE 'akhalkalaki--ws_%'").first()).n,18,'a second run changes nothing')}finally{e.DB.close()}});

test('ОПТ: a purchase price is read exactly (two decimals), a third decimal is refused, not rounded',()=>{
 assert.equal(gelToTetri('4.96'),496);assert.equal(gelToTetri('4,96'),496);assert.equal(gelToTetri(4.96),496);assert.equal(gelToTetri('12'),1200);assert.equal(gelToTetri('0.5'),50);
 for(const bad of ['4.956','-1','abc','',4.956,NaN])assert.throws(()=>gelToTetri(bad),x=>x.code==='INVALID_PRICE');
 assert.equal(wsSalePrice(425),510,'5,10');assert.equal(wsSalePrice(496,0),500,'no markup still rounds to 10 tetri');assert.equal(wsSalePrice(496,3000),650,'rounded UP');assert.equal(wsSalePrice(120),150,'1,20 + 20% = 1,44 -> 1,50');assert.equal(wsSalePrice(100),120,'exact stays exact')});

test('ОПТ: the public catalogue carries the tree and the goods but never a purchase price, a markup or a stock number; brands without a confirmed manufacturer stay empty',async()=>{const e=await env();try{
 const c=await call(e,'catalog?city='+cid),ws=c.products.filter(p=>p.profile?.ws);assert.equal(ws.length,18);
 assert.deepEqual(c.ws.categories.filter(x=>!x.id.startsWith('karo-')&&!x.id.startsWith('amo-')&&!x.id.startsWith('artur-')&&x.id!=='ws-sweets').map(x=>x.id).sort(),['chem','cognac','fish','household','strong','vodka','fresh','meatprod','sausage','frankfurters','snacks','sliced','softdrinks','energy','grocery','canned','dairyws','cheese','basturma','sparkling','flour'].sort());assert.equal(c.ws.categories.find(x=>x.id==='chem').names.ru,'Бытовая химия');assert.equal(c.ws.brands.length,21);
 assert.ok(c.ws.brands.every(b=>b.manufacturer_id===null),'no manufacturer is guessed from a name');assert.ok(c.ws.manufacturers.length===0);
 const mastika=c.products.find(p=>p.id===wsProductId('mastika_cream'));assert.equal(mastika.profile.ws.brand_id,null,'no brand is invented for the cream mastic');
 for(const p of ws){assert.equal(p.profile.ws.min,12);assert.equal(p.profile.ws.step,1);assert.equal(p.profile.mode,'EACH');assert.ok(!('cost' in p));assert.equal(p.available,null,'the technical stock is not published')}
 const text=JSON.stringify({products:ws,ws:c.ws});for(const bad of ['"cost"','markup','1000000','stock_known'])assert.ok(!text.includes(bad),'public data has no '+bad);
 const sample=ws.find(p=>p.id===wsProductId('eagle_gel_spray'));assert.equal(sample.price,600);assert.deepEqual(sample.names.ru,'Eagle — чистящий гель с распылителем, 500 мл');
 for(const p of ws)assert.ok(p.names.ru&&p.names.hy&&p.names.ka,'three languages: '+p.id);
 for(const b of c.ws.brands)assert.ok(b.names.ru&&b.names.hy&&b.names.ka)}finally{e.DB.close()}});

test('ОПТ: minimum 12, step 1 — any quantity from 12 up is fine, below 12 is refused by the server for a quote and for an order; no multiples of 12, no boxes',async()=>{const e=await env();try{
 for(const n of [12,13,14,15,17,25,100,101,1000,5000]){const r=await call(e,'quote',{city_id:cid,items:[item('eagle_gel_spray',n)],fulfillment:'pickup'});assert.equal(r.http,200,n+' '+JSON.stringify(r));assert.equal(r.total,n*600,'automatic total for '+n)}
 for(const n of [1,2,11,0,-12,12.5,5001,'12']){const r=await call(e,'quote',{city_id:cid,items:[item('eagle_gel_spray',n)],fulfillment:'pickup'});assert.notEqual(r.http,200,'refused: '+JSON.stringify(n))}
 const low=await call(e,'quote',{city_id:cid,items:[item('domex_white',11)],fulfillment:'pickup'});assert.equal(low.http,400);assert.match(JSON.stringify(low),/WS_MIN_QTY/);
 const o11=await order(e,[item('domex_white',11)]);assert.equal(o11.http,400);assert.match(JSON.stringify(o11),/WS_MIN_QTY/,'an order below the minimum is refused');
 const o13=await order(e,[item('domex_white',13)]);assert.equal(o13.http,201,JSON.stringify(o13));
 const lines=await q(e.DB,'SELECT cost,reserved FROM order_lines WHERE order_id=?',o13.id).first();assert.deepEqual([lines.cost,lines.reserved],[196,13],'the cost is saved on the line, 13 pieces reserved')}finally{e.DB.close()}});

test('ОПТ: a known stock limits an order, an unknown one does not; the wholesale goods are mixed into one cart with retail goods; delivery rules are unchanged',async()=>{const e=await env();try{
 await call(e,'manage/wholesale/stock',{product_id:wsProductId('luga_degreaser'),stock:20},e.owner);
 assert.equal((await order(e,[item('luga_degreaser',21)])).http,409,'more than the stock');assert.equal((await order(e,[item('luga_degreaser',20)])).http,201);
 assert.equal((await order(e,[item('luga_degreaser',12)])).http,409,'only 0 left now');
 const c=await call(e,'catalog?city='+cid);assert.equal(c.products.find(p=>p.id===wsProductId('luga_degreaser')).available,0,'a known stock is shown');
 const apple=c.products.find(p=>p.category==='fruit'||p.profile.mode==='WEIGHED');const mixed=await call(e,'quote',{city_id:cid,items:[item('belizna',12),{product_id:apple.id,selection:apple.profile.mode==='WEIGHED'?{grams:apple.profile.minimum_g||1000}:{count:1}}],fulfillment:'delivery'});assert.equal(mixed.http,200,JSON.stringify(mixed));
 assert.equal(mixed.quotes.length,2)}finally{e.DB.close()}});

test('ОПТ: the admin API is for the owner only; the owner sees purchase prices and markups; customers never do',async()=>{const e=await env();try{
 assert.equal((await call(e,'manage/wholesale/overview',{})).http,401);assert.equal((await call(e,'manage/wholesale/overview',{},e.staff)).http,403);
 const ov=await call(e,'manage/wholesale/overview',{},e.owner);assert.equal(ov.http,200);assert.equal(ov.products.length,18);assert.equal(ov.settings.markup_bps,700,'owner 09.12: all wholesale +7 %');
 const p=ov.products.find(x=>x.id===wsProductId('eagle_gel_spray'));assert.deepEqual([p.cost,p.price,p.min,p.step,p.stock_known],[496,600,12,1,0]);assert.equal(p.available,null);
 assert.equal((await call(e,'ws/image?id=none')).http,404)}finally{e.DB.close()}});

test('ОПТ: the owner builds the tree — category, manufacturer, brand (a manufacturer may own several brands), a product with its own purchase price; the price is always computed',async()=>{const e=await env(),as=(p,b)=>call(e,'manage/wholesale/'+p,b,e.owner);try{
 const cat=await as('category',{names:{ru:'Одноразовая посуда',hy:'Մեկանգամյա սպասք',ka:'ერთჯერადი ჭურჭელი'},sort:2});assert.equal(cat.http,200);
 const man=await as('manufacturer',{names:{ru:'Тестовый завод'},country:'Турция'});const b1=await as('brand',{names:{ru:'Бренд А'},manufacturer_id:man.id}),b2=await as('brand',{names:{ru:'Бренд Б'},manufacturer_id:man.id}),b3=await as('brand',{names:{ru:'Бренд без завода'}});
 assert.ok(man.id&&b1.id&&b2.id&&b3.id);assert.equal((await as('brand',{names:{ru:'Плохой'},manufacturer_id:'nope'})).http,404);
 const pr=await as('product',{names:{ru:'Стаканы 200 мл, 50 шт.',hy:'Բաժակներ',ka:'ჭიქები'},category_id:cat.id,brand_id:b1.id,volume:'50 шт.',cost_gel:'3.45',vendor_id:'akhalkalaki-opt',min:20,step:5});assert.equal(pr.http,200,JSON.stringify(pr));assert.equal(pr.price,370,'owner 09.12: 3,45 × 1,07 = 3,69 → 3,70 (rounded up)');
 assert.equal((await as('product',{names:{ru:'Без цены'},category_id:cat.id,vendor_id:'akhalkalaki-opt'})).http,409,'a new product needs a purchase price');
 assert.equal((await as('product',{names:{ru:'x'},category_id:'nope',cost_gel:'1',vendor_id:'akhalkalaki-opt'})).http,404);
 let c=await call(e,'catalog?city='+cid);const pub=c.products.find(p=>p.id===pr.id);assert.deepEqual([pub.profile.ws.min,pub.profile.ws.step,pub.profile.ws.brand_id,pub.price],[20,5,b1.id,pr.price]);
 {const bad=await call(e,'quote',{city_id:cid,items:[{product_id:pr.id,selection:{count:22}}],fulfillment:'pickup'});assert.equal(bad.http,400,'step 5 from 20: 22 is refused');assert.match(JSON.stringify(bad),/WS_STEP/)}
 assert.equal((await call(e,'quote',{city_id:cid,items:[{product_id:pr.id,selection:{count:25}}],fulfillment:'pickup'})).http,200);
 // own markup, then hide
 const own=await as('product',{id:pr.id,markup_bps:5000});assert.equal(own.price,wsSalePrice(345,5000));assert.equal((await as('product',{id:pr.id,active:0})).http,200);
 c=await call(e,'catalog?city='+cid);assert.ok(!c.products.some(p=>p.id===pr.id),'hidden goods are not offered');
 assert.ok(c.ws.manufacturers.some(m=>m.id===man.id&&m.country==='Турция'));assert.equal(c.ws.brands.filter(b=>b.manufacturer_id===man.id).length,2)}finally{e.DB.close()}});

test('ОПТ: mass recalculation — a new general markup reprices the scope; an own markup survives unless reset; purchase prices are never touched',async()=>{const e=await env(),as=(p,b)=>call(e,'manage/wholesale/'+p,b,e.owner);try{
 await as('product',{id:wsProductId('belizna'),markup_bps:5000});
 const r=await as('reprice',{markup_bps:3000,scope:{brand_id:'eagle'}});assert.equal(r.http,200);assert.equal(r.markup_bps,3000);
 const price=async k=>(await q(e.DB,'SELECT price,cost FROM products WHERE id=?',wsProductId(k)).first());
 assert.equal((await price('eagle_gel_spray')).price,wsSalePrice(496,3000));assert.equal((await price('wc_gel_white')).price,230,'outside the scope: untouched');
 assert.equal((await price('belizna')).price,wsSalePrice(156,5000),'own markup is kept');assert.equal((await price('eagle_gel_spray')).cost,496,'the purchase price is exact');
 const all=await as('reprice',{scope:{all:true},reset_individual:true});assert.equal(all.products,18);assert.equal((await price('belizna')).price,wsSalePrice(156,3000));
 const back=await as('reprice',{markup_bps:2000,scope:{all:true}});assert.equal((await price('eagle_gel_spray')).price,600);assert.equal((await price('belizna')).price,190);assert.equal(back.http,200);
 assert.equal((await as('reprice',{markup_bps:99999})).http,400,'a markup above 100 % is refused')}finally{e.DB.close()}});

test('ОПТ: wholesale orders for the owner — cost, revenue and gross profit by manufacturer, brand, supplier and period; cancelled orders are left out',async()=>{const e=await env(),as=(p,b)=>call(e,'manage/wholesale/'+p,b,e.owner);try{
 const man=await as('manufacturer',{names:{ru:'Завод Ё'}});await as('brand',{id:'eagle',names:{ru:'Eagle'},manufacturer_id:man.id});
 const a=await order(e,[item('eagle_gel_spray',12),item('wc_gel_white',24)]);assert.equal(a.http,201,JSON.stringify(a));const b=await order(e,[item('domex_white',12)]);assert.equal(b.http,201);
 const all=await as('orders',{});assert.equal(all.totals.orders,2);
 const rev=12*600+24*230+12*240,cost=12*496+24*188+12*196;assert.deepEqual([all.totals.revenue,all.totals.cost,all.totals.gross],[rev,cost,rev-cost]);
 const eagle=await as('orders',{brand_id:'eagle'});assert.equal(eagle.totals.orders,1);assert.equal(eagle.totals.revenue,12*600);assert.equal(eagle.orders[0].lines.length,1,'only the Eagle line of the order');
 const byMan=await as('orders',{manufacturer_id:man.id});assert.equal(byMan.totals.revenue,12*600,'the manufacturer is reached through the brand');
 assert.equal((await as('orders',{vendor_id:'akhalkalaki-karo'})).totals.orders,0);assert.equal((await as('orders',{from:'2999-01-01'})).totals.orders,0);
 await q(e.DB,"UPDATE orders SET status='CANCELLED' WHERE id=?",b.id).run();assert.equal((await as('orders',{})).totals.orders,1)}finally{e.DB.close()}});

test('ОПТ: images — an uploaded logo or photo is stored and served; anything that is not a small image is refused',async()=>{const e=await env(),as=(p,b)=>call(e,'manage/wholesale/'+p,b,e.owner);try{
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
 const up=await as('image',{image:png});assert.equal(up.http,200);assert.equal((await as('image',{image:'data:text/html;base64,PGI+'})).http,409);assert.equal((await as('image',{image:'nonsense'})).http,409);
 const man=await as('manufacturer',{names:{ru:'С логотипом'},logo:up.id});assert.equal(man.http,200);const c=await call(e,'catalog?city='+cid);assert.equal(c.ws.manufacturers.find(m=>m.id===man.id).logo,'/api/ws/image?id='+up.id);
 const r=await handle(new Request('https://bazar.test/api/ws/image?id='+up.id),e);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');assert.equal(r.headers.get('x-content-type-options'),'nosniff');
 assert.equal((await as('manufacturer',{names:{ru:'Плохой логотип'},logo:'nope'})).http,409)}finally{e.DB.close()}});

test('wholesale texts exist in ru, hy and ka (storefront, cabinet), and the unified catalogue keeps legacy wholesale links',async()=>{
 const {words}=await import('../public/i18n.js'),{wsAdminWords}=await import('../public/wholesale-admin.js'),fs=await import('node:fs');
 const keys=Object.keys(words.ru).filter(k=>k.startsWith('ws')||k==='group_wholesale'||k==='wholesale');assert.ok(keys.length>=20);
 for(const l of ['hy','ka'])for(const k of keys){assert.ok(words[l][k]&&words[l][k]!==words.ru[k]||k==='ws',l+' '+k)}
 const a=Object.keys(wsAdminWords.ru).sort();for(const l of ['hy','ka'])assert.deepEqual(Object.keys(wsAdminWords[l]).sort(),a,l);
 for(const k of ['wsMin','wsFrom'])for(const l of ['ru','hy','ka'])assert.ok(words[l][k].includes('{n}'),l+k);
 const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.ok(app.includes('browseProducts()')&&app.includes("if(filter==='wholesale'){drawProducts(wsHTML())"),'unified shelves retain legacy wholesale routes');
 assert.ok(app.includes("WS_MIN_QTY:'wsMinErr'"));
});

test('owner 05.12: «Eagle» is not put before every product; the mastics are not Eagle; migration equals the generator; prices are untouched',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0142_wholesale_names.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleRenameSql().join('\n'));
 const before=await call(e,'catalog?city='+cid);const price=Object.fromEntries(before.products.filter(p=>p.profile.ws).map(p=>[p.id,p.price]));
 for(const sql of wholesaleRenameSql())e.DB.exec(sql);for(const sql of wholesaleRenameSql())e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid),ws=c.products.filter(p=>p.profile.ws);assert.equal(ws.length,18);
 for(const p of ws)assert.equal(p.price,price[p.id],'price unchanged');
 assert.ok(!ws.some(p=>/^Eagle\s*—/.test(p.names.ru)),'no «Eagle —» prefix');
 for(const k of ['eagle_mastika','eagle_mastika_laminate'])assert.equal(ws.find(p=>p.id===wsProductId(k)).profile.ws.brand_id,null);
 assert.equal(ws.find(p=>p.id===wsProductId('eagle_shower')).profile.ws.brand_id,'eagle');assert.ok(ws.find(p=>p.id===wsProductId('eagle_pump_platinum')).names.ru.startsWith('Eagle Pump Platinum'));
}finally{e.DB.close()}});

test('owner 05.12: Luga degreaser is taken off sale (hidden, kept in the database); the other 17 goods stay; migration equals the generator',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0143_wholesale_remove_luga_degreaser.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleRemoveSql().join('\n'));
 for(const sql of wholesaleRemoveSql())e.DB.exec(sql);for(const sql of wholesaleRemoveSql())e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid),ws=c.products.filter(p=>p.profile.ws);assert.equal(ws.length,17);assert.ok(!ws.some(p=>p.id===wsProductId('luga_degreaser')));
 assert.ok(await q(e.DB,'SELECT id FROM products WHERE id=?',wsProductId('luga_degreaser')).first(),'not deleted from the database');
 const r=await order(e,[item('luga_degreaser',12)]);assert.notEqual(r.http,200,'cannot be ordered any more');
}finally{e.DB.close()}});

test('owner 05.12: photos for six goods, the Krot powder has a card but no price (cannot be ordered), «Luys»; migration equals the generator',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0144_wholesale_photos.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesalePhotosSql().join('\n'));
 for(const sql of wholesalePhotosSql())e.DB.exec(sql);for(const sql of wholesalePhotosSql())e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid),ws=c.products.filter(p=>p.profile.ws);assert.equal(ws.length,19,'18 + the powder');
 for(const k of wsPhotoKeys){const p=ws.find(p=>p.id===wsProductId(k));assert.equal(p.art,'ws/'+k);assert.ok(fs.existsSync(new URL('../public/media/ws/'+k+'.jpg',import.meta.url)),k)}
 const powder=ws.find(p=>p.id===wsProductId('krot_powder'));assert.equal(powder.price,0);assert.equal(powder.profile.ws.brand_id,'krot');assert.ok(!JSON.stringify(c).includes('"cost"'));
 const r=await order(e,[item('krot_powder',12)]);assert.notEqual(r.http,200,'no price — no order');assert.equal(r.error,'WS_NO_PRICE');
 assert.equal(ws.find(p=>p.id===wsProductId('luis_glass')).names.ru.startsWith('Luys'),true);assert.equal(c.ws.brands.find(b=>b.id==='luis').names.ru,'Luys');
 // the owner can later set its price from the cabinet: price is computed from the purchase price
 const set=await call(e,'manage/wholesale/product',{id:wsProductId('krot_powder'),cost_gel:'1,00'},e.owner);assert.equal(set.http,200,JSON.stringify(set));assert.equal(set.price,110,'owner 09.12: 1,00 × 1,07 → 1,10');
 const ok=await order(e,[item('krot_powder',12)]);assert.equal(ok.http,201);
}finally{e.DB.close()}});

test('owner 05.12 (later): the Luga bottle is the starch, the yellow Eagle bottle is the laminate mastic, the 400 ml Синька is a card without a price; all three mastics stay; migration equals the generator',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0145_wholesale_photos2.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesalePhotos2Sql().join('\n'));
 for(const sql of [...wholesalePhotosSql(),...wholesalePhotos2Sql(),...wholesalePhotos2Sql()])e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid),ws=c.products.filter(p=>p.profile.ws),by=k=>ws.find(p=>p.id===wsProductId(k));
 assert.equal(ws.length,20,'18 + powder + синька');for(const k of wsPhoto2Keys){assert.equal(by(k).art,'ws/'+k);assert.ok(fs.existsSync(new URL('../public/media/ws/'+k+'.jpg',import.meta.url)),k)}
 for(const k of ['eagle_mastika','eagle_mastika_laminate','mastika_cream'])assert.ok(by(k),k+' stays');
 assert.equal(by('sinka').price,0);assert.equal(by('sinka').profile.ws.brand_id,null);const r=await order(e,[item('sinka',12)]);assert.equal(r.error,'WS_NO_PRICE');
}finally{e.DB.close()}});

test('owner 05.12 (later): Синька 400 мл — purchase 1,20 GEL gives the price 1,50 (rounded up) and can be ordered; migration equals the generator',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0146_wholesale_sinka_cost.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleSinkaCostSql().join('\n'));
 for(const sql of [...wholesalePhotos2Sql(),...wholesaleSinkaCostSql()])e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid),p=c.products.find(p=>p.id===wsProductId('sinka'));assert.equal(p.price,150);assert.ok(!JSON.stringify(c).includes('"cost"'));
 const r=await order(e,[item('sinka',12)]);assert.equal(r.http,201);assert.equal(r.quotes[0].estimate_minor,1800);
}finally{e.DB.close()}});

test('owner 05.12 (later): prices are rounded UP; a migration re-prices the old goods (own markup kept); migration equals the generator',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0147_wholesale_ceil_price.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleCeilPriceSql().join('\n'));
 // the prices it set were later replaced by «+7 % on everything» (owner 09.12, migration 0164) — that rule is tested below
}finally{e.DB.close()}});

test('owner 06.12: catalogue photos for eleven goods, EGLE / Domox spelling, anti-grease gel; prices and purchase untouched; migration equals the generator',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0148_wholesale_catalogue.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleCatalogueSql().join('\n'));
 const before=await call(e,'catalog?city='+cid);
 e.DB.exec(`INSERT OR IGNORE INTO vendors(id,city_id,names) VALUES('akhalkalaki-garri','akhalkalaki','${JSON.stringify({ru:'Гарри Виликович'})}')`);for(const sql of [...wholesaleRenameSql(),...wholesaleCatalogueSql(),...wholesaleCatalogueSql()])e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid),by=k=>c.products.find(p=>p.id===wsProductId(k)),was=k=>before.products.find(p=>p.id===wsProductId(k));
 for(const k of wsCatalogueKeys){assert.equal(by(k).art,'ws/'+k);assert.ok(fs.existsSync(new URL('../public/media/ws/'+k+'.jpg',import.meta.url)),k);assert.equal(by(k).price,was(k).price,'price untouched: '+k)}
 assert.ok(!JSON.stringify(c.products.filter(p=>p.profile.ws).map(p=>p.names)).match(/Eagle|Domex/),'no Eagle / Domex left in the names');
 assert.equal(c.ws.brands.find(b=>b.id==='eagle').names.ru,'EGLE');assert.equal(c.ws.brands.find(b=>b.id==='domex').names.ru,'Domox');
 assert.ok(by('domex_white').names.ru.startsWith('Domox'));assert.ok(by('eagle_pump_platinum').names.ru.startsWith('EGLE'));assert.match(by('eagle_gel_spray').names.ru,/антижир/);
 for(const k of wsEgleKeys)assert.equal(by(k).profile.ws.brand_id,'eagle','grouped under EGLE: '+k);assert.ok(!c.ws.brands.some(b=>b.id==='wc'),'the empty brand WC is gone');assert.ok(c.products.filter(p=>p.profile.ws).every(p=>p.vendor_id==='akhalkalaki-garri'),'all wholesale goods are Гарри Виликович\'s');assert.equal(c.vendors.find(v=>v.id==='akhalkalaki-garri').names.ru,'Гарри Виликович');const o=await order(e,[item('belizna',12)]);assert.equal(o.http,201,JSON.stringify(o).slice(0,300));assert.equal(o.groups[0].vendor_id,'akhalkalaki-garri','the order goes to the supplier');
 assert.ok(!JSON.stringify(c).includes('"cost"'));
}finally{e.DB.close()}});

test('owner 06.12: delivery of wholesale goods is always paid — no free threshold, no free first order, in the town and in a village; one wholesale line makes the whole basket paid',async()=>{const e=await env();try{
 e.DB.exec("UPDATE cities SET free_delivery_from=1,first_order_free=1,delivery_fee=500");
 const c=await call(e,'catalog?city='+cid),retail=c.products.find(p=>!p.profile.ws&&p.price>0&&['EACH','PIECE'].includes(p.profile.mode)&&!['REQUEST','SOON'].includes(p.profile.mode)&&p.available!==0);
 const ws=await call(e,'quote',{city_id:cid,items:[item('belizna',100)],fulfillment:'delivery'});assert.equal(ws.http,200);assert.equal(ws.delivery_fee,500,'the town tariff, though the goods are far above the free threshold');
 const village=await call(e,'quote',{city_id:cid,items:[item('belizna',100)],fulfillment:'delivery',zone:'gorodok'});assert.equal(village.delivery_fee,700,'the village tariff (free from 150 ₾ for retail)');
 assert.equal((await call(e,'quote',{city_id:cid,items:[item('belizna',100)],fulfillment:'pickup'})).delivery_fee,0,'pickup stays free');
 if(retail){const r={product_id:retail.id,selection:{count:1}},plain=await call(e,'quote',{city_id:cid,items:[r],fulfillment:'delivery'});if(plain.http===200){assert.equal(plain.delivery_fee,500,'owner 07.12: retail has no free threshold either');
  const mixed=await call(e,'quote',{city_id:cid,items:[r,item('belizna',12)],fulfillment:'delivery'});assert.equal(mixed.delivery_fee,500,'one wholesale line: the whole basket pays')}}
 const o=await order(e,[item('belizna',100)]);assert.equal(o.http,201);assert.equal(o.delivery_fee,500,'the first order is not free either');
}finally{e.DB.close()}});

test('owner 06.12: the cognacs of Гарри — 43 goods in their own category, +7 % rounded UP to 50 tetri (owner 09.12: never below 7 %); 18+; a re-price and a cabinet save keep the rule; migration equals the generator',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0149_wholesale_cognac.sql',import.meta.url),'utf8').split('\n').slice(2).filter(Boolean).join('\n');assert.equal(file,wholesaleCognacSql().join('\n'));
 e.DB.exec(`INSERT OR IGNORE INTO vendors(id,city_id,names) VALUES('akhalkalaki-garri','akhalkalaki','{"ru":"Гарри Виликович"}')`);
 for(const sql of [...wholesaleCognacSql(),...wholesaleCognacSql()])e.DB.exec(sql);
 {const {wsSevenSql}=await import('../src/wholesale-data.mjs');for(const sql of wsSevenSql())e.DB.exec(sql)}// as on the live base: the cognacs existed before 0164 re-priced them
 const c=await call(e,'catalog?city='+cid),cg=c.products.filter(p=>p.profile.ws?.category_id==='cognac');assert.equal(cg.length,43,'28 Арарат + 15 Ной');assert.deepEqual(c.ws.brands.filter(b=>['ararat','noy'].includes(b.id)).map(b=>b.id),['ararat','noy']);assert.ok(cg.every(p=>p.profile.ws.min===6&&p.profile.ws.step===1),'the smallest order is a box of 6');assert.ok(c.ws.categories.some(x=>x.id==='cognac'));assert.ok(cg.every(p=>p.vendor_id==='akhalkalaki-garri'&&p.price%50===0));
 for(const p of cg){const cost=(await e.DB.prepare('SELECT cost FROM products WHERE id=?').bind(p.id).first()).cost;assert.equal(p.price,wsSalePrice(cost,700,50),p.id);assert.ok(p.price>=cost*107/100-1e-6,'never below 7 %: '+p.id)}
 assert.equal(wsSalePrice(2700,700,50),2900,'28,89 -> 29,00');assert.equal(wsSalePrice(6750,700,50),7250,'72,225 -> 72,50 (up)');assert.equal(wsSalePrice(5850,700,50),6300,'62,595 -> 63,00 (up)');assert.equal(wsSalePrice(1700,700,50),1850,'18,19 -> 18,50, not 18,00 (5,9 %)');
 assert.equal(wsSalePrice(2700,700),2890,'without the rule: up to 10 tetri');
 assert.ok(!JSON.stringify(c).includes('"cost"'));assert.match(c.products.find(p=>p.id===wsProductId('noy_gift_3')).names.ru,/3 года/);for(const [k,art] of Object.entries(wsCognacArt)){assert.equal(by_(c,k).art,'ws/cog_'+art);assert.ok(fs.existsSync(new URL('../public/media/ws/cog_'+art+'.jpg',import.meta.url)),art)}assert.equal(by_(c,'noy_gift_3').art,'ws/placeholder','no photo found: the placeholder stays');assert.equal(by_(c,'erebuni_30').profile.ws.volume,'0,7 л');assert.match(by_(c,'aznavour').names.ru,/0,7 л/);
 assert.equal((await order(e,[item('ararat_5_050',5)])).error,'WS_MIN_QTY','5 bottles are less than a box');const box=await order(e,[item('ararat_5_050',6)]);assert.equal(box.http,201,JSON.stringify(box).slice(0,200));assert.equal(box.quotes[0].estimate_minor,6*wsSalePrice(4500,700,50),'6 x 48,50');
 const id=wsProductId('noy_classic_15');await call(e,'manage/wholesale/product',{id,cost_gel:'110,00'},e.owner);assert.equal((await call(e,'catalog?city='+cid)).products.find(p=>p.id===id).price,11770,'a cost edit uses the new ten-tetri rule; exact 117,70 stays exact');
}finally{e.DB.close()}});

test('owner 06.12: nine more cognac photos; migration equals the generator; photos exist; no cost leaks',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0150_wholesale_cognac_photos.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleCognacArt2Sql().join('\n'));
 e.DB.exec(`INSERT OR IGNORE INTO vendors(id,city_id,names) VALUES('akhalkalaki-garri','akhalkalaki','{"ru":"Гарри Виликович"}')`);for(const sql of wholesaleCognacSql())e.DB.exec(sql);
 for(const sql of [...wholesaleCognacArt2Sql(),...wholesaleCognacArt2Sql()])e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid);
 for(const [k,a] of Object.entries(wsCognacArt2)){const p=by_(c,k);assert.equal(p.art,'ws/cog_'+a);assert.ok(fs.existsSync(new URL('../public/media/ws/cog_'+a+'.jpg',import.meta.url)),a)}
 assert.ok(!JSON.stringify(c).includes('"cost"'));
}finally{e.DB.close()}});

test('owner 06.12: the 28 Ararat cognacs belong to the vendor Amo, the 15 Noy and the chemistry stay with Garri; migration equals the generator',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0151_wholesale_cognac_vendor.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleCognacVendorSql().join('\n'));
 e.DB.exec(`INSERT OR IGNORE INTO vendors(id,city_id,names) VALUES('akhalkalaki-garri','akhalkalaki','{"ru":"Гарри Виликович"}')`);e.DB.exec(`INSERT OR IGNORE INTO vendors(id,city_id,names) VALUES('akhalkalaki-amo','akhalkalaki','{"ru":"Амо"}')`);
 for(const sql of wholesaleCognacSql())e.DB.exec(sql);for(const sql of [...wholesaleCognacVendorSql(),...wholesaleCognacVendorSql()])e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid);
 for(const [k,,,,,b] of wsCognacs)assert.equal(by_(c,k).vendor_id,b==='ararat'?'akhalkalaki-amo':'akhalkalaki-garri',k);
 assert.equal(c.products.filter(p=>p.profile.ws?.brand_id==='ararat').length,28);assert.equal(c.products.filter(p=>p.profile.ws?.brand_id==='noy'&&p.vendor_id==='akhalkalaki-garri').length,15);
}finally{e.DB.close()}});

test('owner 06.12: every ОПТ section has its own link (?cat=wholesale&opt=&brand=&man=); bad ids are dropped',async()=>{
 const {wsRoute,wsLink}=await import('../public/wholesale.js');
 wsRoute(new URLSearchParams('cat=wholesale&opt=chem&brand=eagle'));assert.equal(wsLink(),'?cat=wholesale&opt=chem&brand=eagle');
 wsRoute(new URLSearchParams('cat=wholesale&opt=cognac&brand=ararat&man=x'));assert.equal(wsLink(),'?cat=wholesale&opt=cognac&brand=ararat&man=x');
 wsRoute(new URLSearchParams('cat=wholesale&opt=<script>&brand=A B'));assert.equal(wsLink(),'?cat=wholesale');
 wsRoute(new URLSearchParams('cat=wholesale'));assert.equal(wsLink(),'?cat=wholesale');
});

test('owner 06.12: rainbow trout in wholesale — 17 ₾/kg, from 10 kg, 1 kg step; bought at 16; cost never public; the server enforces the minimum; migration equals the generator',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0152_wholesale_trout.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleTroutSql().join('\n'));
 e.DB.exec(`INSERT OR IGNORE INTO vendors(id,city_id,names) VALUES('akhalkalaki-rafo-vovi','akhalkalaki','{"ru":"Рафо Вови"}')`);
 for(const sql of [...wholesaleTroutSql(),...wholesaleTroutSql()])e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid),p=by_(c,'trout_rainbow');
 assert.equal(p.price,1700);assert.deepEqual([p.profile.ws.min,p.profile.ws.step,p.profile.ws.unit,p.profile.ws.category_id],[10,1,'kg','fish']);
 assert.ok(c.ws.categories.some(x=>x.id==='fish'));assert.ok(!JSON.stringify(c).includes('"cost"'));
 assert.equal(c.products.filter(x=>x.id===p.id).length,1,'inserted once');
}finally{e.DB.close()}});

test('owner 06.12: wholesale trout — delivery is added by the tariff, town or village, however big the order; pickup is free',async()=>{const e=await env();try{
 e.DB.exec("UPDATE cities SET free_delivery_from=1,first_order_free=1,delivery_fee=500");
 e.DB.exec(`INSERT OR IGNORE INTO vendors(id,city_id,names) VALUES('akhalkalaki-rafo-vovi','akhalkalaki','{"ru":"Рафо Вови"}')`);for(const sql of wholesaleTroutSql())e.DB.exec(sql);
 const town=await call(e,'quote',{city_id:cid,items:[item('trout_rainbow',100)],fulfillment:'delivery'});assert.equal(town.http,200);assert.equal(town.delivery_fee,500,'100 kg = 1700 ₾, still the town tariff');
 const village=await call(e,'quote',{city_id:cid,items:[item('trout_rainbow',10)],fulfillment:'delivery',zone:'gorodok'});assert.equal(village.delivery_fee,700,'the village tariff, no free threshold');
 assert.equal((await call(e,'quote',{city_id:cid,items:[item('trout_rainbow',10)],fulfillment:'pickup'})).delivery_fee,0);
 assert.equal((await call(e,'quote',{city_id:cid,items:[item('trout_rainbow',9)],fulfillment:'delivery'})).http,400,'below 10 kg the server refuses');
}finally{e.DB.close()}});

test('owner 06.12: three levels — group → category → brand; the goods keep chem / cognac / fish; migration equals the generator; cost never public',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0153_wholesale_tree.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleTreeSql().join('\n'));
 const c=await call(e,'catalog?city='+cid),cat=id=>c.ws.categories.find(x=>x.id===id);
 assert.deepEqual(c.ws.categories.filter(x=>!x.parent_id&&!x.id.startsWith('karo-')&&!x.id.startsWith('amo-')&&!x.id.startsWith('artur-')&&x.id!=='ws-sweets').map(x=>x.id),['household','strong','fresh','dairyws','meatprod','softdrinks','grocery','sparkling']);
 assert.equal(cat('chem').parent_id,'household');assert.equal(cat('cognac').parent_id,'strong');assert.equal(cat('fish').parent_id,'fresh');assert.equal(cat('basturma').parent_id,'meatprod');
 assert.equal(cat('strong').names.ru,'Крепкие алкогольные напитки');assert.equal(cat('household').names.ru,'Хозтовары');assert.equal(cat('fresh').names.ru,'Рыба');
 assert.ok(c.products.filter(p=>p.profile.ws).every(p=>cat(p.profile.ws.category_id).parent_id),'no good sits in a group itself');
 assert.ok(!JSON.stringify(c).includes('"cost"'));
}finally{e.DB.close()}});

test('owner 06.12: three cognac photos from the owner; migration equals the generator; photos exist',async()=>{const e=await env();try{
 const file=fs.readFileSync(new URL('../migrations/0154_wholesale_cognac_photos3.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleCognacArt3Sql().join('\n'));
 e.DB.exec(`INSERT OR IGNORE INTO vendors(id,city_id,names) VALUES('akhalkalaki-garri','akhalkalaki','{"ru":"Гарри Виликович"}')`);for(const sql of wholesaleCognacSql())e.DB.exec(sql);
 for(const sql of [...wholesaleCognacArt3Sql(),...wholesaleCognacArt3Sql()])e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid);
 for(const [k,a] of Object.entries(wsCognacArt3)){assert.equal(by_(c,k).art,'ws/cog_'+a);assert.ok(fs.existsSync(new URL('../public/media/ws/cog_'+a+'.jpg',import.meta.url)),a)}
}finally{e.DB.close()}});

test('owner 06.12: ALL 40 goods of Мадо in ОПТ — brandy joins Коньяки as brands, vodka is its own category, sausages and snacks have their own group; +7 % rounded to 50 tetri, a box of 6; names and photos from retail; retail untouched; cost never public; migration equals the generator',async()=>{const DB=new LocalD1();migrate(DB);await seed(DB);const e={DB};try{
 const file=fs.readFileSync(new URL('../migrations/0155_wholesale_mado.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleMadoSql().join('\n'));
 const before=await call(e,'catalog?city='+cid);const retail=before.products.filter(p=>p.vendor_id==='akhalkalaki-mado'&&p.category==='alcohol');
 assert.equal(retail.length,11,'11 retail alcohol goods');const allRetail=before.products.filter(p=>p.vendor_id==='akhalkalaki-mado');assert.equal(allRetail.length,40);
 for(const sql of [...wholesaleMadoSql(),...wholesaleMadoSql()])e.DB.exec(sql);
 const c=await call(e,'catalog?city='+cid),mine=c.products.filter(p=>p.profile.ws&&p.vendor_id==='akhalkalaki-mado');
 assert.equal(mine.length,40,'every good of Мадо');assert.equal(mine.filter(p=>p.profile.ws.category_id==='cognac').length,4);assert.equal(mine.filter(p=>p.profile.ws.category_id==='vodka').length,7);
 assert.ok(mine.every(p=>p.profile.ws.min===6&&p.profile.ws.step===1));assert.deepEqual([...new Set(mine.map(p=>p.profile.ws.category_id))].sort(),['canned','cognac','energy','frankfurters','sausage','sliced','snacks','vodka']);assert.equal(c.ws.categories.find(x=>x.id==='sausage').parent_id,'meatprod');
 assert.equal(c.ws.categories.find(x=>x.id==='vodka').parent_id,'strong');
 assert.deepEqual([...new Set(mine.filter(p=>p.profile.ws.category_id==='cognac').map(p=>p.profile.ws.brand_id))].sort(),['artashat','khosrov']);
 const price=k=>by_(c,k).price,old=k=>retail.find(p=>p.id==='akhalkalaki--'+k);
 assert.equal(price('mado_artashat10_050'),8050,'75 ₾ +7 % = 80.25 → 80.50');assert.equal(price('mado_gubernator_050'),1750,'16.20 +7 % = 17.33 → 17.50');assert.equal(price('mado_druzhba_050'),1550,'14.40 +7 % = 15.41 → 15.50');
 const oldp=k=>allRetail.find(p=>p.id==='akhalkalaki--'+k);for(const [k] of wsMadoGoods){assert.equal(by_(c,k).art,oldp(k).art,'photo from retail');assert.deepEqual(by_(c,k).names,oldp(k).names,'names from retail');assert.equal(c.products.find(p=>p.id===oldp(k).id).price,oldp(k).price,'retail price untouched');assert.ok(by_(c,k).price>=oldp(k).price*0.7)}

 assert.ok(!JSON.stringify(c).includes('"cost"'));
}finally{e.DB.close()}});

test('owner 06.12: Мадо was switched off (0137); it is on again with its retail hidden — only the 40 wholesale goods show; other suppliers untouched; migration equals the generator',async()=>{const DB=new LocalD1();migrate(DB);await seed(DB);const e={DB};try{
 const file=fs.readFileSync(new URL('../migrations/0156_wholesale_mado_on.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,wholesaleMadoOnSql().join('\n'));
 for(const sql of wholesaleMadoSql())DB.exec(sql);
 DB.exec("UPDATE vendors SET active=0 WHERE id='akhalkalaki-mado'");// the state of the live site since 04.12
 const off=await call(e,'catalog?city='+cid);assert.equal(off.products.filter(p=>p.vendor_id==='akhalkalaki-mado').length,0,'switched off: nothing of Мадо shows');
 const others=off.products.length;
 for(const sql of [...wholesaleMadoOnSql(),...wholesaleMadoOnSql()])DB.exec(sql);
 const on=await call(e,'catalog?city='+cid),mado=on.products.filter(p=>p.vendor_id==='akhalkalaki-mado');
 assert.equal(mado.length,40);assert.ok(mado.every(p=>p.profile.ws),'only wholesale goods of Мадо show, no retail');
 assert.equal(on.products.length,others+40,'nothing else changed');assert.ok(!JSON.stringify(on).includes('"cost"'));
 assert.equal((await DB.prepare("SELECT count(*) c FROM products WHERE vendor_id='akhalkalaki-mado' AND category<>'opt' AND active=1").first()).c,0);
 assert.equal((await DB.prepare("SELECT count(*) c FROM products WHERE vendor_id='akhalkalaki-mado' AND category<>'opt'").first()).c,40,'the retail cards are kept, only hidden');
}finally{DB.close()}});

// Owner 06.12: with any ОПТ line the whole order pays full delivery — no "free from X" anywhere on the client.
test('ОПТ in the basket hides every free-delivery promise on the client', () => {
 const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(app,/const wsBasket=\(\)=>basket\.some/);
 assert.match(app,/free_delivery_from!=null&&!wsBasket\(\)\?'termsLine'/);
 assert.match(app,/first_order_free===1&&data\.city\.delivery_fee>0&&!wsBasket\(\)/);
 assert.equal((app.match(/z\.free_from!=null&&!wsBasket\(\)/g)||[]).length,3,'banner list, option label, zone hint');
 assert.match(app,/t\(wsBasket\(\)\?'zoneHintPaid':'zoneHint'\)/);
 });

// Owner 07.12: «Парфюмерия» — +10 % over 300 ₾ of purchase, +20 % up to and including 300 ₾, rounded up to 10 tetri; costs stay private.
test('perfumery: price rule, migration equals the generator, two names held back, no cost or supplier name in the catalogue',async()=>{
 const {perfumeSql,perfumeProducts,perfumePrice,perfumeVendor}=await import('../src/perfume.mjs');
 assert.deepEqual([30000,30001,10000,89000,47500,7000].map(perfumePrice),[36000,33010,12000,97900,52250,8400]);
 const file=fs.readFileSync(new URL('../migrations/0158_perfume.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,perfumeSql().join('\n'));
 const DB=new LocalD1();migrate(DB);await seed(DB);try{
  for(const sql of [...perfumeSql(),...perfumeSql()])DB.exec(sql);
  const c=await call({DB},'catalog?city='+cid),mine=c.products.filter(p=>p.vendor_id===perfumeVendor.id),all=perfumeProducts();
  assert.equal(all.length,81);assert.equal(mine.length,79,'two goods wait for the owner to confirm the name');assert.ok(c.categories.some(x=>x.id==='perfume'&&x.names.ru&&x.names.hy&&x.names.ka));
  for(const p of mine){assert.equal(p.category,'perfume');assert.equal(p.profile.mode,'EACH');assert.ok(p.price>0)}
  assert.equal(mine.find(p=>/Lost Cherry/.test(p.names.ru)).price,97900);assert.equal(mine.find(p=>/Dior Sauvage/.test(p.names.ru)).price,51700);assert.equal(mine.find(p=>/Calvin Klein Free/.test(p.names.ru)).price,13200);
  assert.ok(!mine.some(p=>/Armani Swt|Nina Ricci — женский, 50/.test(p.names.ru)));assert.ok(!JSON.stringify(c).includes('"cost"'));assert.ok(!JSON.stringify(c.vendors).includes('Альбер'));
 }finally{DB.close()}
});

// A `//` comment inside one-line code once swallowed the rest of public/app.js (07.12) and no test noticed: every browser script must at least parse.
test('every script in public/ parses',async()=>{const {spawnSync}=await import('node:child_process');
 for(const f of fs.readdirSync(new URL('../public/',import.meta.url)).filter(n=>n.endsWith('.js'))){const r=spawnSync(process.execPath,['--check',new URL('../public/'+f,import.meta.url).pathname]);assert.equal(r.status,0,f+': '+r.stderr)}});

// Owner 07.12: weight wording only where something is weighed; a cancelled order can be dismissed from the customer's list.
test('piece goods show no weight wording; a cancelled order can be removed by the buyer',()=>{
 const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),i18n=fs.readFileSync(new URL('../public/i18n.js',import.meta.url),'utf8');
 const cart=app.slice(app.indexOf('async function cart()'),app.indexOf('const anyWeighed='));
 const totals=app.slice(app.indexOf('function totals(q)'),app.indexOf('async function checkout()'));
 assert.match(cart,/anyWeighed\(q\)\?[^\n]*exactWeightNotice\(\)/);assert.match(cart,/weighted\(l\.mode\)\?orderedWeight\(l\):bounds\(l\)/);
 assert.doesNotMatch(cart,/maximum_minor/);assert.doesNotMatch(totals,/maximum_total|estimated/);
 assert.match(app,/anyWeighed\(quoteCache\)\?exactWeightNotice\(\):t\('acceptPlain'\)/);
 assert.match(app,/a==='forget-order'/);assert.match(app,/data-do=\\"forget-order\\"|data-do="forget-order"/);assert.match(app,/o\.status==='CANCELLED'\?button\('forget-order'/);
 for(const k of ['acceptPlain','forgetOrder'])assert.equal((i18n.match(new RegExp(k+":'",'g'))||[]).length,3,k);
});

// Owner 07.12: delivery is a line of its own wherever the order is shown (the buyer's order page and the bot cards).
test('delivery is shown as its own line on the order page and in the bot cards',()=>{
 const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),tg=fs.readFileSync(new URL('../src/telegram.mjs',import.meta.url),'utf8');
 assert.match(app,/o\.delivery_fee!=null&&\(o\.delivery_fee>0\|\|o\.fulfillment==='delivery'\)/);assert.match(tg,/o\.delivery_fee>0\)lines\.push\(w\.deliveryLine/);
});

test('placeholders are real photos and коньяк became бренди (migration 0160)',async()=>{
 const {placeholderSql}=await import('../src/placeholders.mjs');
 const file=fs.readFileSync(new URL('../migrations/0160_placeholders_brandy.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,placeholderSql().join('\n'));
 for(const k of ['perfume','brandy','chem','fish'])assert.ok(fs.statSync(new URL('../public/media/ws/ph_'+k+'.jpg',import.meta.url)).size>10000);
 assert.match(file,/Азнавур/);assert.doesNotMatch(file,/Hennessy|Rémy|Meukow/);
});

test('perf indexes (migration 0161) match the generator and the hot cron queries use them',async()=>{
 const {perfIndexSql}=await import('../src/perf-indexes.mjs');
 const file=fs.readFileSync(new URL('../migrations/0161_perf_indexes.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,perfIndexSql().join('\n'));
 const DB=new LocalD1();migrate(DB);await seed(DB);const plan=sql=>DB.sqlite.prepare('EXPLAIN QUERY PLAN '+sql).all().map(r=>r.detail).join(' | ');
 assert.match(plan("SELECT * FROM orders WHERE status NOT IN('COMPLETED','CANCELLED') AND day>=? AND updated_at<=?".replace(/\?/g,"'x'")),/orders_open/);
 assert.match(plan("SELECT id FROM orders WHERE day='x' AND status IN('NEW')"),/orders_day|orders_open/);
 assert.match(plan("SELECT v.id FROM vendors v WHERE NOT EXISTS(SELECT 1 FROM price_journal j WHERE j.kind='DAY' AND j.day='x' AND j.vendor_id=v.id)"),/price_journal_vendor_day/);
});

test('orderViews returns exactly what orderView returns, in a handful of queries; fingerprints change with the order',async()=>{
 const e=await env(),ids=[];for(let i=0;i<4;i++)ids.push((await order(e,[{product_id:'akhalkalaki--apple_loose',selection:{grams:1000}}])).id);
 const {orderViews}=await import('../src/order-batch.mjs'),{orderView}=await import('../src/commerce.mjs'),{ordersFingerprint,orderFingerprint}=await import('../src/fingerprint.mjs');
 try{const own={owner:true,id:'x',memberships:[]};const want=[];for(const id of ids)want.push(await orderView(e.DB,id,own));
  let n=0;const real=e.DB.prepare.bind(e.DB);e.DB.prepare=(sql,p)=>{n++;return real(sql,p)};const got=await orderViews(e.DB,ids,own);e.DB.prepare=real;
  assert.deepEqual(JSON.parse(JSON.stringify(got)),JSON.parse(JSON.stringify(want)));assert.ok(n<=14,'queries '+n);
  const f1=await ordersFingerprint(e.DB,cid),o1=await orderFingerprint(e.DB,ids[0],own);assert.equal(f1,await ordersFingerprint(e.DB,cid));
  await e.DB.prepare("UPDATE orders SET updated_at='2099-01-01T00:00:00.000Z' WHERE id=?").bind(ids[0]).run();assert.notEqual(await ordersFingerprint(e.DB,cid),f1);
  await e.DB.prepare("INSERT INTO events(id,order_id,at,actor,event,data) VALUES('ev-fp',?,?,'SYSTEM','NOTE','{}')").bind(ids[1],new Date().toISOString()).run();assert.notEqual(await orderFingerprint(e.DB,ids[1],own),await orderFingerprint(e.DB,ids[0],own));
 }finally{e.DB.close()}});

test('the public catalogue is cached per isolate and refreshed the moment a catalogue table is written',async()=>{
 const {default:cf}=await import('../src/cloudflare.mjs'),{guardDb,flushCatalogRev,forgetCatalog,writes}=await import('../src/db-guard.mjs');forgetCatalog();
 const DB=new LocalD1();migrate(DB);await seed(DB,{karo:false});const ctx={waitUntil:p=>p},env={DB,ASSETS:{fetch:()=>new Response('x')}};
 let heavy=0;const real=DB.prepare.bind(DB);DB.prepare=(sql,p)=>{if(/FROM products p JOIN vendors v/.test(sql))heavy++;return real(sql,p)};
 const get=async()=>(await cf.fetch(new Request('https://x/api/catalog?city=akhalkalaki'),env,ctx)).json();
 try{const a=await get(),h1=heavy,b=await get();assert.ok(h1>=1);assert.equal(heavy,h1,'second call is served from the cache');assert.equal(JSON.stringify(a),JSON.stringify(b));
  const id=a.products[0].id,price=a.products[0].price;const g=guardDb(DB),n=writes(g);await g.prepare('UPDATE products SET price=price+100 WHERE id=?').bind(id).run();assert.equal(writes(g),n+1);assert.equal(await flushCatalogRev(g,n),true);
  const c=await get();assert.ok(heavy>h1,'rebuilt after the write');assert.equal(c.products.find(p=>p.id===id).price,price+100);
  await g.prepare('SELECT 1 FROM products').all();assert.equal(writes(g),n+1,'reads do not count');
 }finally{forgetCatalog();DB.close()}});

test('cached catalogue always equals the fresh one after real mutations (order, stock, closure, promotion) and staff lists see new orders at once',async()=>{
 const {default:cf}=await import('../src/cloudflare.mjs'),{guardDb,flushCatalogRev,forgetCatalog,writes}=await import('../src/db-guard.mjs'),{catalog}=await import('../src/commerce.mjs'),{ordersFingerprint,orderFingerprint}=await import('../src/fingerprint.mjs');forgetCatalog();
 const e=await env(),ctx={waitUntil:p=>p},ce={DB:e.DB,ASSETS:{fetch:()=>new Response('x')}};
 const cfcall=async(path,b,user=null)=>{const headers=b?{'Content-Type':'application/json','X-Bazar-CSRF':'1'}:{};if(user){const session=token();await q(e.DB,'INSERT INTO sessions(hash,user_id,expires) VALUES(?,?,?)',await sha(session),user.id,Date.now()+100000).run();headers.cookie='bazar_session='+session}const r=await cf.fetch(new Request('https://bazar.test/api/'+path,{method:b?'POST':'GET',headers,...(b?{body:JSON.stringify(b)}:{})}),ce,ctx);return {http:r.status,...(await r.json())}};
 const fresh=async()=>JSON.parse(JSON.stringify(await catalog(e.DB,cid))),cached=async()=>{const c=await cfcall('catalog?city='+cid);delete c.http;return c},same=async(msg)=>assert.deepEqual(await cached(),await fresh(),msg);
 try{await same('start');await same('start (from cache)');
  const id='akhalkalaki--apple_loose',own={owner:true,id:'x',memberships:[]},base={city_id:cid,items:[{product_id:id,selection:{grams:1000}}],fulfillment:'delivery'};
  const f0=await ordersFingerprint(e.DB,cid);
  const quote=await cfcall('quote',base);assert.equal(quote.http,200);const o=await cfcall('orders',{...base,idem:crypto.randomUUID(),day:day(1),minute:720,method:'cash',customer:{name:'Тест',phone:'+995555000333',address:'НЕ ДОСТАВЛЯТЬ'},expected_total:quote.total,maximum_total:quote.maximum_total,accepted_weight_rules:true,privacy_consent:true});assert.equal(o.http,201,JSON.stringify(o));
  await same('after an order (stock reserved)');
  assert.notEqual(await ordersFingerprint(e.DB,cid),f0,'the staff order list notices a new order');
  const list=await cfcall('manage/orders?city='+cid+'&fp='+encodeURIComponent(f0),null,e.owner);assert.ok(!list.unchanged&&list.orders.some(x=>x.id===o.id),'a stale fingerprint gets the full list including the new order');
  const f1=await ordersFingerprint(e.DB,cid);assert.equal((await cfcall('manage/orders?city='+cid+'&fp='+encodeURIComponent(f1),null,e.owner)).unchanged,true);
  const v0=await cfcall('order/view',{id:o.id,key:o.key}),v1=await cfcall('order/view',{id:o.id,key:o.key,fp:v0.fp});assert.equal(v1.unchanged,true);
  const ov=await cfcall('manage/orders?city='+cid,null,e.owner),ord=ov.orders.find(x=>x.id===o.id);
  const act=await cfcall('manage/action',{id:o.id,version:ord.version,command:crypto.randomUUID(),action:'confirm'},e.owner);
  const v2=await cfcall('order/view',{id:o.id,key:o.key,fp:v0.fp});assert.ok(!v2.unchanged,'a status change reaches the customer poll ('+JSON.stringify(act).slice(0,120)+')');assert.notEqual(v2.fp,v0.fp);
  assert.notEqual(await ordersFingerprint(e.DB,cid),f1,'and the staff list');
  const prod=(await fresh()).products.find(p=>p.id===id);
  await cfcall('manage/inventory',{product_id:id,version:(await q(e.DB,'SELECT version FROM products WHERE id=?',id).first()).version,command:crypto.randomUUID(),action:'receipt',quantity:5,reason:'test'},e.owner);await same('after a stock receipt');
  const g=guardDb(e.DB),n=writes(g);await g.prepare("INSERT INTO day_closures(day,product_id,vendor_id,closed_by,at) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING").bind(clockDay(),id,prod.vendor_id,e.owner.id,new Date().toISOString()).run();await flushCatalogRev(g,n);await same('after a day closure');assert.ok(!(await cached()).products.some(p=>p.id===id),'the closed product disappears from the cached catalogue at once');
  await g.prepare('UPDATE products SET price=price+50,version=version+1 WHERE id=?').bind(id).run();await flushCatalogRev(g,n);await same('after a price change');
 }finally{forgetCatalog();e.DB.close()}});
const clockDay=()=>new Date(Date.now()+4*3600000).toISOString().slice(0,10);

test('owner 09.12: «на все должно быть 7 % в опте» — every wholesale good is purchase +7 % rounded up, never below; new goods default to 7 %; migration equals the generator',async()=>{const e=await env();try{
 const {wsSevenSql}=await import('../src/wholesale-data.mjs');assert.ok(fs.readFileSync(new URL('../migrations/0164_opt_seven_percent.sql',import.meta.url),'utf8').endsWith(wsSevenSql().join('\n')+'\n'));
 for(const sql of wsSevenSql())e.DB.exec(sql);const rows=(await e.DB.prepare('SELECT p.id,p.cost,p.price,w.round_tetri,w.markup_bps FROM products p JOIN ws_products w ON w.product_id=p.id WHERE p.cost>0').all()).results;assert.ok(rows.length>10);
 for(const r of rows){assert.equal(r.markup_bps,700,r.id);assert.equal(r.price,wsSalePrice(r.cost,700,r.round_tetri),r.id);assert.ok(r.price>=r.cost*1.07-1e-9,'never below 7 %: '+r.id);assert.ok(r.price<r.cost*1.07+(r.round_tetri===50?50:10),'not more than one rounding step above: '+r.id)}
 assert.equal((await call(e,'manage/wholesale/overview',{},e.owner)).settings.markup_bps,700)}finally{e.DB.close()}});

test('wholesale ten-tetri migration and current prices match on catalog, quote, and saved order without touching retail',async()=>{
 const e=await env();try{
  const A=wsProductId('eagle_gel_spray'),B=wsProductId('eagle_shower'),C=wsProductId('eagle_bathroom'),retail='akhalkalaki--apple_loose';
  const sql=fs.readFileSync(new URL('../migrations/0180_opt_round_tenths.sql',import.meta.url),'utf8');
  const row=id=>e.DB.sqlite.prepare('SELECT id,price,cost,art,version,profile FROM products WHERE id=?').get(id);
  for(const [id,price] of [[A,243],[B,245],[C,240],[retail,243]])e.DB.sqlite.prepare('UPDATE products SET price=? WHERE id=?').run(price,id);
  const old=[A,B,C,retail].map(row);
  const ordered=await order(e,[item('eagle_gel_spray',12)]);assert.equal(ordered.http,201);
  const snap=e.DB.sqlite.prepare('SELECT quotes,total FROM orders WHERE id=?').get(ordered.id);
  e.DB.exec(sql);
  const now=[A,B,C,retail].map(row);
  assert.deepEqual(now.map(p=>p.price),[250,250,240,243]);
  assert.deepEqual(now.map(p=>p.version),[old[0].version+1,old[1].version+1,old[2].version,old[3].version]);
  assert.deepEqual(now.map(p=>[p.cost,p.art,p.profile]),old.map(p=>[p.cost,p.art,p.profile]));
  e.DB.exec(sql);assert.deepEqual([A,B,C,retail].map(row),now);
  assert.deepEqual(e.DB.sqlite.prepare('SELECT quotes,total FROM orders WHERE id=?').get(ordered.id),snap);
  const cat=await call(e,'catalog?city='+cid);
  assert.deepEqual([A,B,C,retail].map(id=>cat.products.find(p=>p.id===id)?.price),[250,250,240,243]);
  assert.equal((await call(e,'quote',{city_id:cid,items:[item('eagle_gel_spray',12)],fulfillment:'pickup'})).total,3000);
  assert.equal((await call(e,'manage/wholesale/product',{id:A,cost_gel:'2,43',markup_bps:0},e.owner)).price,250);
 }finally{e.DB.close()}
});
