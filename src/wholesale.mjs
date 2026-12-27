import {supplierStockUnknown} from '../public/supplier-stock.js';
import {optSalePrice,roundOptPrice}from '../public/opt-price.js';
// «ОПТ» (owner 05.12): the owner's side of the wholesale section — categories, manufacturers, brands, goods, prices, stock, images, orders and profit.
// Everything here is owner-only (the worker checks it before calling). The storefront gets its part from wholesale-public.mjs: no purchase price,
// no markup, no stock flag. A manufacturer, a brand and a supplier (`vendors`) are separate: a brand may have no manufacturer until the owner says.
import {weightPrice,WHOLE_MAX_COUNT}from './weight-policy.mjs';import {q,parse}from './commerce.mjs';import {fail,text,integer,uuid,now}from './security.mjs';
import {WS_MIN,WS_STEP,WS_MARKUP_BPS,WS_STOCK_UNKNOWN,wsProfile}from './wholesale-data.mjs';
const gramStock=mode=>['WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED'].includes(mode);
const FREE_ID=/^[a-z0-9_-]{2,40}$/;
const names=n=>{const ru=text(n?.ru,120,true);return {ru,hy:text(n?.hy||'',120),ka:text(n?.ka||'',120)}};
// Purchase prices come in lari with at most two decimals and are kept as integer tetri, exactly as received; a third decimal is refused, not rounded.
export function gelToTetri(v){
 if(typeof v==='number'){if(!Number.isFinite(v)||v<0||v>1e6||Math.abs(v*100-Math.round(v*100))>1e-6)fail('INVALID_PRICE',409);return Math.round(v*100)}
 const m=/^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(String(v??'').trim());if(!m)fail('INVALID_PRICE',409);return Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')||0)}
const newId=(prefix,wanted)=>{if(wanted!==undefined&&wanted!==null&&wanted!==''){if(!FREE_ID.test(String(wanted)))fail('INVALID_INPUT');return String(wanted)}return prefix+uuid().slice(0,8)};
const globalMarkup=async db=>{const r=await q(db,"SELECT value FROM app_config WHERE key='ws-markup-bps'").first();const n=Number(r?.value);return Number.isInteger(n)&&n>=0&&n<=10000?n:WS_MARKUP_BPS};
const active=v=>v===undefined?undefined:(v===0||v===false||v==='0'?0:1);
async function mustExist(db,table,id,code='NOT_FOUND',status=404){if(!(await q(db,`SELECT id FROM ${table} WHERE id=?`,id).first()))fail(code,status)}
async function imageId(db,v){if(v===undefined||v===null||v==='')return null;const id=String(v);await mustExist(db,'ws_images',id,'INVALID_IMAGE',409);return id}

export async function overview(db){
 const markup=await globalMarkup(db),[cats,mans,brands,vendors,prods]=await Promise.all([
  db.prepare('SELECT * FROM ws_categories ORDER BY sort,id').all(),db.prepare('SELECT * FROM ws_manufacturers ORDER BY sort,id').all(),db.prepare('SELECT * FROM ws_brands ORDER BY sort,id').all(),
  db.prepare("SELECT id,names,active FROM vendors ORDER BY id").all(),
  db.prepare('SELECT p.id,p.vendor_id,p.names,p.art,p.profile,p.price,p.cost,p.stock,p.reserved,p.active,w.markup_bps,w.stock_known,w.round_tetri,w.flat_markup_minor FROM products p JOIN ws_products w ON w.product_id=p.id ORDER BY p.id').all()]);
 return {settings:{markup_bps:markup,min:WS_MIN,step:WS_STEP},
  categories:cats.results.map(r=>({...r,names:parse(r.names,{})})),manufacturers:mans.results.map(r=>({...r,names:parse(r.names,{})})),brands:brands.results.map(r=>({...r,names:parse(r.names,{})})),
  vendors:vendors.results.map(r=>({...r,names:parse(r.names,{})})),
  products:prods.results.map(r=>{const pr=parse(r.profile,{}),ws=pr.ws||{};return {id:r.id,vendor_id:r.vendor_id,names:parse(r.names,{}),art:r.art,category_id:ws.category_id||null,brand_id:ws.brand_id||null,manufacturer_id:ws.manufacturer_id||null,volume:ws.volume||'',
   min:ws.min,step:ws.step,mode:pr.mode,stock_unit:gramStock(pr.mode)?'kg':'each',cost:r.cost,markup_bps:r.markup_bps,flat_markup_minor:r.flat_markup_minor??null,round_tetri:r.round_tetri??null,effective_markup_bps:r.markup_bps??markup,price:r.price,stock_known:r.stock_known,available:r.stock_known?((r.stock-r.reserved)/(gramStock(pr.mode)?1000:1)):null,active:r.active}})};
}
export async function saveCategory(db,b){
 const id=newId('c_',b.id),existing=await q(db,'SELECT * FROM ws_categories WHERE id=?',id).first(),n=names(b.names),sort=integer(b.sort??0,0,10000),act=active(b.active)??1,image=b.image===undefined&&existing?existing.image:await imageId(db,b.image);
 if(existing)await q(db,'UPDATE ws_categories SET names=?,sort=?,active=?,image=?,version=version+1 WHERE id=?',JSON.stringify(n),sort,act,image,id).run();
 else await q(db,'INSERT INTO ws_categories(id,names,sort,active,image) VALUES(?,?,?,?,?)',id,JSON.stringify(n),sort,act,image).run();
 return {ok:true,id}}
export async function saveManufacturer(db,b){
 const id=newId('m_',b.id),existing=await q(db,'SELECT * FROM ws_manufacturers WHERE id=?',id).first(),n=names(b.names),country=text(b.country||'',60)||null,logo=b.logo===undefined&&existing?existing.logo:await imageId(db,b.logo),sort=integer(b.sort??0,0,10000),act=active(b.active)??1;
 if(existing)await q(db,'UPDATE ws_manufacturers SET names=?,country=?,logo=?,sort=?,active=?,version=version+1 WHERE id=?',JSON.stringify(n),country,logo,sort,act,id).run();
 else await q(db,'INSERT INTO ws_manufacturers(id,names,country,logo,sort,active) VALUES(?,?,?,?,?,?)',id,JSON.stringify(n),country,logo,sort,act).run();
 return {ok:true,id}}
export async function saveBrand(db,b){
 const id=newId('b_',b.id),existing=await q(db,'SELECT * FROM ws_brands WHERE id=?',id).first(),n=names(b.names),logo=b.logo===undefined&&existing?existing.logo:await imageId(db,b.logo),sort=integer(b.sort??0,0,10000),act=active(b.active)??1;
 const man=b.manufacturer_id?String(b.manufacturer_id):null;if(man)await mustExist(db,'ws_manufacturers',man);   // empty until the manufacturer is confirmed
 if(existing)await q(db,'UPDATE ws_brands SET manufacturer_id=?,names=?,logo=?,sort=?,active=?,version=version+1 WHERE id=?',man,JSON.stringify(n),logo,sort,act,id).run();
 else await q(db,'INSERT INTO ws_brands(id,manufacturer_id,names,logo,sort,active) VALUES(?,?,?,?,?,?)',id,man,JSON.stringify(n),logo,sort,act).run();
 return {ok:true,id}}
export async function saveImage(db,b){
 const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image||''));if(!m||m[2].length>1500000)fail('INVALID_IMAGE',409);
 const id=uuid();await q(db,'INSERT INTO ws_images(id,mime,data,at) VALUES(?,?,?,?)',id,m[1],m[2],now()).run();return {ok:true,id}}

// A wholesale product. The sale price is always computed from the purchase price and the markup (the product's own or the general one) — it is never typed in.
export async function saveProduct(db,b){
 const id=b.id?String(b.id):null,old=id?await q(db,'SELECT p.*,w.markup_bps,w.stock_known,w.round_tetri,w.flat_markup_minor FROM products p JOIN ws_products w ON w.product_id=p.id WHERE p.id=?',id).first():null;if(id&&!old)fail('NOT_FOUND',404);
 const oldProfile=old?parse(old.profile,{}):{},oldWs=oldProfile.ws||{},n=names(b.names===undefined&&old?parse(old.names,{}):b.names),cat=String(b.category_id??oldWs.category_id??'');await mustExist(db,'ws_categories',cat);
 const brand=b.brand_id===undefined?(oldWs.brand_id||null):(b.brand_id?String(b.brand_id):null);if(brand)await mustExist(db,'ws_brands',brand);
 const man=b.manufacturer_id===undefined?(oldWs.manufacturer_id||null):(b.manufacturer_id?String(b.manufacturer_id):null);if(man)await mustExist(db,'ws_manufacturers',man);
 const vendorId=String(b.vendor_id??old?.vendor_id??'');const vendor=await q(db,'SELECT id,city_id FROM vendors WHERE id=?',vendorId).first();if(!vendor)fail('NOT_FOUND',404);
 const cap=oldProfile.mode==='WHOLE_BY_WEIGHT'?WHOLE_MAX_COUNT:1000;
 const byWeight=oldProfile.mode==='WEIGHED',qty=v=>byWeight?integer(Number((Number(v)*1000).toFixed(8)),1,cap*1000)/1000:integer(v,1,cap);
 const min=qty(b.min??oldWs.min??WS_MIN),step=qty(b.step??oldWs.step??WS_STEP),volume=text(b.volume??oldWs.volume??'',40);
 const cost=b.cost_gel!==undefined?(b.cost_gel===''||b.cost_gel===null?null:gelToTetri(b.cost_gel)):(old?old.cost:fail('INVALID_PRICE',409));   // empty = no price yet: the card is shown, the good cannot be ordered
 const markup=b.markup_bps===undefined?(old?old.markup_bps:null):(b.markup_bps===null||b.markup_bps===''?null:integer(b.markup_bps,0,10000));
 const price=cost===null?0:old&&old.cost===cost&&old.markup_bps===markup?roundOptPrice(old.price):optSalePrice(cost,markup??await globalMarkup(db),old?.flat_markup_minor??null),act=active(b.active)??old?.active??1;
 let art=old?.art||'ws/placeholder';if(b.image!==undefined&&b.image!==null&&b.image!==''){art='ws-img:'+await imageId(db,b.image)}
 const standard=wsProfile({category_id:cat,brand_id:brand,manufacturer_id:man,volume,min,step,unit:oldWs.unit});
 const profile=JSON.stringify({...standard,...oldProfile,...(oldProfile.mode==='WEIGHED'?{minimum_g:Math.round(min*1000),order_step_g:Math.round(step*1000)}:{}),ws:{...oldWs,...standard.ws}});
 let pid=id;
 if(!old){pid=vendor.city_id+'--ws_'+uuid().slice(0,8);await q(db,"INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active) VALUES(?,?,?,'opt',?,?,?,?,?,?)",pid,vendor.id,JSON.stringify(n),art,profile,price,cost,WS_STOCK_UNKNOWN,act).run();await q(db,'INSERT INTO ws_products(product_id,markup_bps,round_tetri) VALUES(?,?,10)',pid,markup).run()}
 else{await q(db,'UPDATE products SET vendor_id=?,names=?,art=?,profile=?,price=?,cost=?,active=?,version=version+1 WHERE id=?',vendor.id,JSON.stringify(n),art,profile,price,cost,act,pid).run();await q(db,'UPDATE ws_products SET markup_bps=?,round_tetri=10 WHERE product_id=?',markup,pid).run()}
 if(b.stock!==undefined)await setStock(db,{product_id:pid,stock:b.stock});
 return {ok:true,id:pid,price}}
// Stock: a number = what is really available now; empty = not known (it does not limit an order). The technical value is never shown.
export async function setStock(db,b){
 const p=await q(db,'SELECT p.id,p.reserved,p.profile FROM products p JOIN ws_products w ON w.product_id=p.id WHERE p.id=?',String(b.product_id||'')).first();if(!p)fail('NOT_FOUND',404);
 if(supplierStockUnknown(parse(p.profile,{}))){if(b.stock===null||b.stock==='')return {ok:true,known:false,available:null};fail('INVALID_ACTION',409)}
 if(b.stock===null||b.stock===''){await q(db,'UPDATE products SET stock=?,version=version+1 WHERE id=?',Math.max(WS_STOCK_UNKNOWN,p.reserved),p.id).run();await q(db,'UPDATE ws_products SET stock_known=0 WHERE product_id=?',p.id).run();return {ok:true,known:false}}
 const byWeight=gramStock(parse(p.profile,{}).mode);const n=byWeight?integer(Number(String(b.stock).replace(',','.'))*1000,0,1000000):integer(b.stock,0,1000000);await q(db,'UPDATE products SET stock=?,version=version+1 WHERE id=?',p.reserved+n,p.id).run();await q(db,'UPDATE ws_products SET stock_known=1 WHERE product_id=?',p.id).run();return {ok:true,known:true,available:n/(byWeight?1000:1)}}
// Mass recalculation: set a new general markup and/or recompute the prices of a scope (all / a category / a brand / a manufacturer) from the purchase prices.
export async function reprice(db,b){
 let general=await globalMarkup(db);
 if(b.markup_bps!==undefined&&b.markup_bps!==null&&b.markup_bps!==''){general=integer(b.markup_bps,0,10000);await q(db,"INSERT INTO app_config(key,value) VALUES('ws-markup-bps',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",String(general)).run()}
 const rows=(await db.prepare('SELECT p.id,p.profile,p.cost,p.price,w.markup_bps,w.round_tetri,w.flat_markup_minor FROM products p JOIN ws_products w ON w.product_id=p.id').all()).results,brands=new Map((await db.prepare('SELECT id,manufacturer_id FROM ws_brands').all()).results.map(r=>[r.id,r.manufacturer_id])),sc=b.scope||{all:true};
 const inScope=r=>{const ws=parse(r.profile,{}).ws||{};if(sc.all)return true;if(sc.category_id)return ws.category_id===sc.category_id;if(sc.brand_id)return ws.brand_id===sc.brand_id;if(sc.manufacturer_id)return (ws.manufacturer_id||brands.get(ws.brand_id))===sc.manufacturer_id;return false};
 let changed=0,total=0;
 for(const r of rows){if(!inScope(r))continue;total++;if(b.reset_individual&&(r.markup_bps!==null||r.flat_markup_minor!==null))await q(db,'UPDATE ws_products SET markup_bps=NULL,flat_markup_minor=NULL WHERE product_id=?',r.id).run();
  const m=b.reset_individual?general:(r.markup_bps??general);if(r.cost===null)continue;const price=optSalePrice(r.cost,m,b.reset_individual?null:r.flat_markup_minor);
  if(price!==r.price){await q(db,'UPDATE products SET price=?,version=version+1 WHERE id=?',price,r.id).run();changed++}}
 return {ok:true,markup_bps:general,products:total,changed}}

// Wholesale orders with what the owner needs: by manufacturer, brand, supplier and period; revenue, cost and gross profit from the cost saved on every order line.
export async function wholesaleOrders(db,b){
 const brands=new Map((await db.prepare('SELECT id,manufacturer_id,names FROM ws_brands').all()).results.map(r=>[r.id,{manufacturer_id:r.manufacturer_id,names:parse(r.names,{})}]));
 const rows=(await db.prepare("SELECT l.order_id,l.product_id,l.vendor_id,l.quote,l.cost,o.created_at,o.status,o.day,o.customer,o.actuals,p.names AS pnames,p.profile FROM order_lines l JOIN orders o ON o.id=l.order_id JOIN ws_products w ON w.product_id=l.product_id JOIN products p ON p.id=l.product_id WHERE o.status<>'CANCELLED' ORDER BY o.created_at DESC,l.line_id LIMIT 3000").all()).results;
 const from=b.from?String(b.from):'',to=b.to?String(b.to):'',orders=new Map();let revenue=0,cost=0,unknown=0;
 for(const r of rows){const day=String(r.created_at).slice(0,10);if(from&&day<from)continue;if(to&&day>to)continue;
  const ws=parse(r.profile,{}).ws||{},brand=ws.brand_id?brands.get(ws.brand_id):null,man=ws.manufacturer_id||brand?.manufacturer_id||null;
  if(b.vendor_id&&r.vendor_id!==b.vendor_id)continue;if(b.brand_id&&ws.brand_id!==b.brand_id)continue;if(b.manufacturer_id&&man!==b.manufacturer_id)continue;
  const qt=parse(r.quote,{}),byGram=gramStock(qt.mode),count=qt.mode==='WEIGHED'?qt.target_g/1000:qt.count||0;
  const a=byGram?parse(r.actuals,[])?.find(x=>x.line_id===qt.line_id):null;
  const actualG=qt.mode==='WHOLE_BY_WEIGHT'&&Array.isArray(a?.each_net_g)?a.each_net_g.reduce((sum,n)=>sum+n,0):a?.net_g;
  const grams=Number.isSafeInteger(actualG)&&actualG>0?actualG:qt.target_g;
  const rate=qt.price_per_kg_minor??qt.product?.price_per_kg_minor;
  const rev=byGram&&a&&Number.isSafeInteger(rate)&&Number.isSafeInteger(grams)?weightPrice(rate,grams):qt.estimate_minor||0;
  const c=r.cost===null||r.cost===undefined?null:byGram&&Number.isSafeInteger(grams)?weightPrice(r.cost,grams):r.cost*count;
  const o=orders.get(r.order_id)||{order_id:r.order_id,created_at:r.created_at,status:r.status,day:r.day,customer:(()=>{const x=parse(r.customer,{});return {name:x.name||'',phone:x.phone||''}})(),lines:[],revenue:0,cost:0,gross:0,cost_unknown:false};
  o.lines.push({product_id:r.product_id,names:parse(r.pnames,{}),brand_id:ws.brand_id||null,manufacturer_id:man,vendor_id:r.vendor_id,count,revenue:rev,cost:c,gross:c===null?null:rev-c});
  o.revenue+=rev;if(c===null)o.cost_unknown=true;else{o.cost+=c;o.gross+=rev-c}orders.set(r.order_id,o);
  revenue+=rev;if(c===null)unknown++;else cost+=c}
 return {orders:[...orders.values()],totals:{orders:orders.size,revenue,cost,gross:revenue-cost,lines_without_cost:unknown}}}

export async function wholesaleManage(db,path,b){
 const op=path.replace('/api/manage/wholesale','').replace(/^\//,'')||'overview';
 switch(op){
  case 'overview':return overview(db);
  case 'category':return saveCategory(db,b);
  case 'manufacturer':return saveManufacturer(db,b);
  case 'brand':return saveBrand(db,b);
  case 'product':return saveProduct(db,b);
  case 'stock':return setStock(db,b);
  case 'image':return saveImage(db,b);
  case 'reprice':return reprice(db,b);
  case 'orders':return wholesaleOrders(db,b);
  default:fail('NOT_FOUND',404)}}
