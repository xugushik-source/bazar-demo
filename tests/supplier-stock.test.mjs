import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed,createUser} from '../tools/seed.mjs';
import {q,catalog,priceBasket,createOrder,orderView,action,approve,inventoryAction,clock,deliveryFee} from '../src/commerce.mjs';
import {supplierStockUnknown,canOrderProduct,canOrderQuantity,showSupplierStockNotice} from '../public/supplier-stock.js';
import {selectionFor,parseOrderText} from '../public/order-text.js';
import {supplierCallback,morning} from '../src/supplier-check.mjs';
import {closeForToday} from '../src/missing-pick.mjs';
import {unsettled} from '../src/vendor-ledger.mjs';
import {salesReport} from '../src/sales-report.mjs';
import {uuid,now} from '../src/security.mjs';
const vendor='akhalkalaki-amul',city='akhalkalaki',ret='akhalkalaki--amul_mandarin_murcott_loose',opt='akhalkalaki--amul_ws_karo_mandarin_murcott_loose',other='akhalkalaki--apple_loose';
const names=JSON.stringify({ru:'Мандарины «Муркотт»',hy:'Մանդարին «Մուրկոտ»',ka:'მანდარინი „მურკოტი“'});
const base={mode:'WEIGHED',policy_version:1,minimum_g:500,order_step_g:100,tolerance_bps:1000,tolerance_cap_g:200,supplier_stock_untracked:true,supplier_stock_group:'amul-murcott'};
async function setup(){
 const db=new LocalD1();migrate(db);await seed(db,{karo:false});
 db.exec("INSERT INTO app_config(key,value) VALUES('manual-dispatch-v2','1') ON CONFLICT(key) DO UPDATE SET value='1'; UPDATE cities SET simple_flow=1; DELETE FROM day_hours;");
 await q(db,"INSERT INTO vendors(id,city_id,names,address,phone) VALUES(?,?,?,'','') ON CONFLICT(id) DO NOTHING",vendor,city,JSON.stringify({ru:'Амуль',hy:'Ամուլ',ka:'ამული'})).run();
 for(const [id,category,profile,price] of [[ret,'fruit',base,250],[opt,'opt',{...base,minimum_g:5000,order_step_g:1000,ws:{category_id:'karo-fruit',min:5,step:1,unit:'kg'}},200]])await q(db,"INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active) VALUES(?,?,?,?,?,?,?,180,0,1)",id,vendor,names,category,'amul-fruit-murcott',JSON.stringify(profile),price).run();
 await q(db,'INSERT INTO ws_products(product_id,stock_known,round_tetri,flat_markup_minor) VALUES(?,0,10,20)',opt).run();
 const owner={id:await createUser(db,{email:'owner@untracked.test',name:'Owner',password:'test-password-123456',owner:true}),owner:true,memberships:[]};
 const supplier={id:await createUser(db,{email:'supplier@untracked.test',name:'Supplier',password:'test-password-123456'}),name:'Supplier',owner:false,memberships:[{vendor_id:vendor,role:'SUPPLIER'}]};
 const link={id:uuid(),kind:'SUPPLIER',ref_id:vendor,city_id:city,chat_id:'-100000',lang:'ru',title:'TEST'};
 await q(db,'INSERT INTO tg_links(id,kind,ref_id,city_id,chat_id,title,lang,active,created_at) VALUES(?,?,?,?,?,?,?,1,?)',link.id,link.kind,link.ref_id,link.city_id,link.chat_id,link.title,link.lang,now()).run();
 return {db,owner,supplier,link};
}
const line=(id,grams)=>({product_id:id,selection:{grams}});
const pick=items=>({city_id:city,items,fulfillment:'pickup',exact_order_weight:true});
async function place(db,items){const b=pick(items),p=await priceBasket(db,b);return createOrder(db,{...b,day:clock('Asia/Tbilisi',new Date(Date.now()+86400000)).day,minute:720,method:'cash',customer:{name:'TEST ONLY',phone:'+995555000000',address:'DO NOT DELIVER'},accepted_weight_rules:true,privacy_consent:true,idem:uuid(),expected_total:p.estimate_minor,maximum_total:p.maximum_minor})}
const view=(db,o,owner)=>orderView(db,o.id,owner);
async function act(db,o,owner,a,extra={}){const v=await view(db,o,owner);await action(db,{id:o.id,version:v.version,command:uuid(),action:a,...extra},owner);return view(db,o,owner)}
async function accept(db,o,owner){const v=await view(db,o,owner);return approve(db,{id:o.id,key:o.key,version:v.version,proposal_id:v.proposal.id,approved:true})}
async function physicalZero(db){for(const id of [ret,opt])assert.deepEqual({...await q(db,'SELECT stock,reserved FROM products WHERE id=?',id).first()},{stock:0,reserved:0});assert.equal((await q(db,'SELECT COUNT(*) AS n FROM inventory WHERE product_id IN (?,?)',ret,opt).first()).n,0)}
test('supplier-stock-unknown is orderable in catalog and voice/search, with no physical quantity and unchanged minima/price',async()=>{const {db}=await setup();try{
 const c=await catalog(db,city),r=c.products.find(p=>p.id===ret),w=c.products.find(p=>p.id===opt),tracked=c.products.find(p=>p.id===other);
 assert.equal(r.available,null);assert.equal(w.available,null);assert.equal(supplierStockUnknown(r.profile),true);assert.equal(canOrderProduct(r),true);assert.equal(canOrderQuantity(r,937),true);
 assert.equal(canOrderProduct({...tracked,available:0}),false);assert.equal(canOrderQuantity({...tracked,available:0},500),false);
 assert.deepEqual(selectionFor(r,937,'g'),{grams:937});assert.equal(parseOrderText('937 г Мандарины «Муркотт»',[r])[0].selection.grams,937);
 await assert.rejects(priceBasket(db,pick([line(ret,499)])),{code:'INVALID_ORDER_STEP'});await assert.rejects(priceBasket(db,pick([line(opt,4000)])),{code:'WS_MIN_QTY'});
 let x=await priceBasket(db,pick([line(ret,937),line(opt,5000)]));assert.deepEqual(x.lines.map(l=>[l.target_g,l.estimate_minor]),[[937,234],[5000,1000]]);
 await q(db,'UPDATE products SET stock=0 WHERE id=?',other).run();await assert.rejects(priceBasket(db,pick([line(other,1000)])),{code:'OUT_OF_STOCK'});
 await physicalZero(db)
}finally{db.close()}});
test('supplier order lifecycle retains quantity, price, costs, ledger and reports without physical reservations; old tracked stock still guarded',async()=>{const {db,owner}=await setup();try{
 const o=await place(db,[line(ret,937)]);await physicalZero(db);
 assert.equal((await q(db,'SELECT reserved FROM order_lines WHERE order_id=?',o.id).first()).reserved,937);
 await act(db,o,owner,'owner_propose',{items:[line(ret,1037)]});await accept(db,o,owner);
 await physicalZero(db);assert.equal((await q(db,'SELECT reserved FROM order_lines WHERE order_id=?',o.id).first()).reserved,1037);
 await act(db,o,owner,'confirm');let v=await act(db,o,owner,'weigh',{actuals:[{line_id:ret,net_g:1041}]});assert.equal(v.status,'AWAITING_APPROVAL');await accept(db,o,owner);
 v=await view(db,o,owner);assert.equal(v.actuals[0].net_g,1041);assert.equal(v.total,260);assert.equal((await q(db,'SELECT reserved FROM order_lines WHERE order_id=?',o.id).first()).reserved,1041);
 await act(db,o,owner,'ready',{vendor_id:vendor});v=await act(db,o,owner,'handover');assert.equal(v.status,'COMPLETED');
 await physicalZero(db);const settlement=(await unsettled(db,vendor)).find(x=>x.order_id===o.id);assert.deepEqual([settlement.quantity,settlement.amount],[1041,187]);
 const report=await salesReport(db,city);const sold=report.products.find(p=>p.id===ret);assert.deepEqual([sold.weighed_g,sold.revenue,sold.cost],[1041,260,187]);
 const mixed=await place(db,[line(opt,5000),line(other,1000)]);const tracked=(await q(db,'SELECT stock,reserved FROM products WHERE id=?',other).first());assert.equal(tracked.reserved,1000);await physicalZero(db);
 await act(db,mixed,owner,'cancel',{reason:'TEST cancel'});await physicalZero(db);assert.equal((await q(db,'SELECT reserved FROM products WHERE id=?',other).first()).reserved,0);
 await assert.rejects(inventoryAction(db,{product_id:ret,quantity:1000,action:'receipt',command:uuid(),version:0,reason:'TEST'},owner),{code:'INVALID_ACTION'})
}finally{db.close()}});
test('existing supplier morning workflow and close/reopen act on both supplier cultivar variants; no network notifications',async()=>{const {db,owner,supplier,link}=await setup();try{
 const sent=[];const fake=async(_env,method,body)=>{sent.push({method,body});return {message_id:1}};
 await morning(db,{},fake,link);assert.ok(sent.some(x=>x.body.text.includes('Мандарины «Муркотт»')));
 const click={message:{chat:{id:link.chat_id},message_id:1},from:{id:1234}};
 await supplierCallback(db,{},fake,click,link,{action:'sc_close',pid:ret,page:0},supplier);
 let c=await catalog(db,city);assert.ok(!c.products.some(p=>[ret,opt].includes(p.id)));
 await assert.rejects(priceBasket(db,pick([line(ret,500)])),{code:'CLOSED_TODAY'});await assert.rejects(priceBasket(db,pick([line(opt,5000)])),{code:'CLOSED_TODAY'});
 await supplierCallback(db,{},fake,click,link,{action:'sc_close',pid:opt,page:0},supplier);
 c=await catalog(db,city);assert.ok(c.products.some(p=>p.id===ret));assert.ok(c.products.some(p=>p.id===opt));
 await closeForToday(db,ret,vendor);assert.equal((await q(db,'SELECT COUNT(*) n FROM day_closures WHERE product_id IN (?,?)',ret,opt).first()).n,2);
 await physicalZero(db)
}finally{db.close()}});

test('historical closing and revival retain actual supplier quantity but never add or subtract physical warehouse stock',async()=>{const {db,owner}=await setup();try{
 const o=await place(db,[line(ret,500)]);await act(db,o,owner,'cancel',{reason:'TEST'});
 await act(db,o,owner,'owner_edit',{items:[line(ret,600)]});await physicalZero(db);
 await act(db,o,owner,'confirm');await act(db,o,owner,'weigh',{actuals:[{line_id:ret,net_g:600}]});await act(db,o,owner,'ready',{vendor_id:vendor});
 // An already completed offline pickup from a prior day is a supported owner
 // reconciliation path. Only the isolated fixture's day is backdated.
 await q(db,"INSERT INTO slots(city_id,day,minute,reserved) VALUES(?,?,?,1) ON CONFLICT(city_id,day,minute) DO UPDATE SET reserved=1",city,'2026-12-01',720).run();
 await q(db,'UPDATE orders SET day=? WHERE id=?','2026-12-01',o.id).run();
 const v=await view(db,o,owner),preview=await action(db,{id:o.id,version:v.version,command:uuid(),action:'close_history_preview'},owner);
 await action(db,{id:o.id,version:v.version,command:uuid(),action:'close_history',attested:true,total:preview.total},owner);
 assert.equal((await view(db,o,owner)).status,'COMPLETED');await physicalZero(db);
 assert.equal((await q(db,'SELECT reserved FROM order_lines WHERE order_id=?',o.id).first()).reserved,600)
}finally{db.close()}});

test('coffee notice is hidden on both storefronts without changing supplier stock or other suppliers',()=>{
 const profile={supplier_stock_untracked:true};
 for(const category of ['coffee','opt']) {const p={vendor_id:'akhalkalaki-ovik-coffee',category,profile,available:null}; assert.equal(showSupplierStockNotice(p),false);assert.equal(canOrderProduct(p),true);assert.equal(canOrderQuantity(p,5000),true)}
 assert.equal(showSupplierStockNotice({vendor_id:'akhalkalaki-amul',profile}),true);
 assert.equal(showSupplierStockNotice({vendor_id:'other',profile:{}}),false);
});
