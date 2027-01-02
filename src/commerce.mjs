import {supplierStockUnknown} from '../public/supplier-stock.js';
import {manualDispatch,manualRetailProfile}from './manual-dispatch.mjs';
import {orderedWeightInputs} from '../public/ordered-weigh.js';
import {roundOptPrice}from '../public/opt-price.js';
import {isPrepayOrder,firstPrepayDue,hasPrepayReceipt,hasWeightedQuote} from './order-prepay.mjs';
import {ownerProfile}from './tolerance.mjs';import {promotionMap,promotionPrice,referralStage}from './promotions.mjs';import {sourceCode,hasSourceColumn}from './sources.mjs';import {firstOrder}from './first-order.mjs';import {closedToday,closedOnDay,isPreorder}from './supplier-day.mjs';import {wsPublic}from './wholesale-public.mjs';import {orderHours,hoursOpen,readyOpen,readyFoodTo,isReadyCat,deliveryCap,ownHoursLine,eveningVendors}from './order-hours.mjs';
import {CONSENT_VERSION}from './legal.mjs';import {zones,zoneOf,zoneFee,detectZone}from './zones.mjs';
// Databases before migration 0063 have no consent columns; the consent is still required, it is just not stored there.
const consentKnown=new WeakSet();async function hasConsentColumns(db){if(consentKnown.has(db))return true;try{await db.prepare('SELECT consent_version,marketing FROM orders LIMIT 0').all();consentKnown.add(db);return true}catch{return false}}
import {quote,assess,assessBasket,weightPrice} from './weight-policy.mjs';
import {fail,integer,text,uuid,now,sha,token,constant,jsonParse,teamRole} from './security.mjs';
export const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const guard=db=>db.prepare('INSERT INTO guards(value) VALUES(changes())');
const weighted=mode=>['WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED'].includes(mode);
// order_lines.reserved is the line's committed/final quantity used by reports,
// procurement, and supplier settlement. For untracked supplier goods, physical
// reservation and inventory movements in the products table are always zero.
const physicalHold=(line,quantity=line.reserve)=>supplierStockUnknown(line.product)?0:quantity;
const rowHold=row=>physicalHold(parse(row.quote),row.reserved);
export const parse=jsonParse;
export const own=(user,vendor,roles=['ADMIN','STAFF','SUPPLIER'])=>!!user&&(user.owner||user.memberships?.some(m=>m.vendor_id===vendor&&roles.includes(m.role)));
// Delivery: the city's (or the zone's) fee, always. Owner 07.12: no free-delivery threshold and no free first order anywhere. Pickup costs nothing.
// Owner 06.12: delivery of wholesale («ОПТ») goods is always paid, at the tariffs: no free-delivery threshold and no free first order, in the town and in every village. One wholesale line makes the whole basket paid.
export const hasWholesale=lines=>(lines||[]).some(l=>l?.product?.ws);
export const deliveryFee=(c,fulfillment,items,zone='',paid=false)=>fulfillment!=='delivery'?0:zoneOf(c,zone)?zoneOf(c,zone).fee:c.delivery_fee;
const optPriced=(p,profile)=>(p.category==='opt'||profile.ws)?{...p,price:roundOptPrice(p.price),...(Number.isSafeInteger(p.regular_price)?{regular_price:roundOptPrice(p.regular_price)}:{})}:p;
export function publicProduct(p,manual=false){const profile=manualRetailProfile(ownerProfile(parse(p.profile,{}),p.category),p.category,manual);p=optPriced(p,profile);return {id:p.id,vendor_id:p.vendor_id,names:parse(p.names),category:p.category,art:p.art,profile,price:p.price,...(p.promotion_id?{regular_price:p.regular_price,promotion_id:p.promotion_id,promotion_kind:p.promotion_kind}:{}),available:supplierStockUnknown(profile)||profile.ws&&p.stock>=1000000?null:p.stock-p.reserved,version:p.version,active:!!p.active};}
// Owner 17.11: the 7 reads run together (they were one after another: ~1.6 s on D1, the home page waited for them).
export async function catalog(db,city){const c=await q(db,'SELECT * FROM cities WHERE id=? AND active=1',city).first();if(!c)fail('NOT_FOUND',404);
 const [promos,closed,hours,cats,vends,prods,manual]=await Promise.all([promotionMap(db,city),closedToday(db,clock(c.timezone).day),orderHours(db),db.prepare('SELECT * FROM categories WHERE active=1 ORDER BY sort,id').all(),q(db,'SELECT * FROM vendors WHERE city_id=? AND active=1 ORDER BY id',city).all(),q(db,'SELECT p.* FROM products p JOIN vendors v ON v.id=p.vendor_id WHERE v.city_id=? AND p.active=1 AND v.active=1 ORDER BY p.category,p.id',city).all(),manualDispatch(db)]);
 return {city:{...c,free_delivery_from:null,first_order_free:0,names:parse(c.names),zones:(zones[c.id]||[]).map(z=>({...z,free_from:null})),order_hours:hours,ready_to:readyFoodTo,evening_vendors:eveningVendors},categories:cats.results.map(c=>({...c,names:parse(c.names)})),vendors:vends.results.map(v=>({...v,names:parse(v.names)})),products:prods.results.filter(p=>isPreorder(p.profile)||!closed.has(p.id)).map(p=>publicProduct(promotionPrice(p,promos),manual)),ws:await wsPublic(db)};}
export function clock(zone,date=new Date()){const a=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(p=>[p.type,p.value]));return {day:`${a.year}-${a.month}-${a.day}`,minute:+a.hour*60+(+a.minute)};}
// Owner 30.10: delivery 30 to 60 minutes after the order — the nearest half-hour slot at least min_lead_minutes away (60 on an old DB).
export const leadMinutes=c=>Number.isInteger(c?.min_lead_minutes)?c.min_lead_minutes:60;
export function validateSlot(c,day,minute){const x=clock(c.timezone),max=clock(c.timezone,new Date(Date.now()+14*86400000)).day;if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||(!Number.isFinite(Date.parse(day+'T12:00:00Z'))||new Date(day+'T12:00:00Z').toISOString().slice(0,10)!==day)||day<x.day||day>max||!Number.isInteger(minute)||minute%10||minute<540||minute>=1440||(day===x.day&&minute<x.minute+leadMinutes(c)))fail('INVALID_SLOT',409);}
// A vendor's working hours (owner 22.10): with its goods in the basket, delivery from an hour after opening; the last slot is 20 minutes before closing (Amo 18:00 → 17:40).
export const lastSlotGap=20;
export async function vendorWindow(db,vendorIds,gap=lastSlotGap){let from=0,to=1440;const ids=[...new Set(vendorIds)].filter(Boolean);if(!ids.length)return {from,to};let rows=[];try{rows=(await q(db,`SELECT open_minute,close_minute FROM vendors WHERE id IN (${ids.map(()=>'?').join(',')}) AND open_minute IS NOT NULL AND close_minute IS NOT NULL`,...ids).all()).results}catch{/* database before migration 0027: no hours */}for(const r of rows){from=Math.max(from,r.open_minute+60);to=Math.min(to,r.close_minute-gap)}return {from,to}}
// The city's day runs until the latest vendor's last slot (owner 22.10: slots follow the vendors' hours); 19:30 before vendors had hours.
async function cityLast(db,city){try{const r=await q(db,'SELECT MAX(close_minute) AS m FROM vendors WHERE city_id=? AND active=1 AND close_minute IS NOT NULL',city).first();if(r?.m)return Math.min(1430,r.m-lastSlotGap)}catch{}return 1170}
// Half-hour grid from 09:00, plus the window's own last minute when it falls between (17:40).
export function slotMinutes(from,to){const out=[];for(let m=540;m<=to;m+=30)if(m>=from)out.push(m);if(to%30&&to>=Math.max(from,540))out.push(to);return out}
// Owner 30.10: «закрывай в 18:00 эти 2 дня» — a day's own last delivery time (day_hours) cuts the window for that day only.
async function dayClose(db,city,day){if(!day)return null;try{return (await q(db,'SELECT close_minute FROM day_hours WHERE city_id=? AND day=?',city,day).first())?.close_minute??null}catch{return null}}
// Owner 11.11: a ready-food-only basket may be delivered up to the supplier's closing time; owner 24.11: so may an evening supplier's (Karo till 20:00) (an order at 19:30 → 20:00).
// 2 Jan 2027: only fresh Amul produce can be delivered on Jan 3; mixed baskets wait for Jan 4.
export function earlyProduceBasket(lines){
 return lines.length>0&&lines.every(l=>{
  const profile=l.product??parse(l.profile,{});
  return l.vendor_id==='akhalkalaki-amul'&&(['fruit','vegetables','herbs','berries'].includes(l.category)||l.category==='opt'&&['karo-fruit','karo-veg'].includes(profile?.ws?.category_id));
 });
}
async function slotWindow(db,city,vendorIds,day,ready=false,evening=false,earlyProduce=false){const own=ready||evening,w=await vendorWindow(db,vendorIds,own?0:lastSlotGap),last=own?1440:await cityLast(db,city),storedClose=await dayClose(db,city,day),close=city==='akhalkalaki'&&day==='2027-01-03'&&storedClose===0&&earlyProduce?null:storedClose,cap=ready||evening?null:await deliveryCap(db),to=Math.min(w.to,last,close??1440,cap??1440);return {from:w.from,to,last,close,minutes:slotMinutes(w.from,to)}}
// Wholesale lines (owner 22.10): ordered at or above the bulk threshold. Their profile may ask for notice (lead_minutes) and say the
// supplier delivers them himself; an order made only of such lines is not offered to the courier group.
const bulkLine=l=>l.mode==='WEIGHED'&&l.product?.bulk&&l.target_g>=l.product.bulk.from_g;
export function bulkLead(quotes){return Math.max(0,...quotes.filter(bulkLine).map(l=>l.product.bulk.lead_minutes||0))}
// Owner 26.11: any product may be a pre-order: profile.lead_minutes = how long before the delivery it must be ordered (6 h, 1 day, 2 days).
// Unlike the wholesale notice above this is counted from now, across days: ordered at 18:00 with 6 hours, the earliest slot is 00:00 the next day.
export const productLead=quotes=>Math.max(0,...quotes.map(l=>Number(l.product?.lead_minutes)||0));
export const minutesAhead=(day,minute,now)=>Math.round((Date.parse(day+'T00:00:00Z')-Date.parse(now.day+'T00:00:00Z'))/60000)+minute-now.minute;
// Owner 24.10: very dear bottles are delivered by the supplier himself, and he brings the rest of that order too; wholesale is
// delivered by the supplier only when the whole order is wholesale.
const bulkBySupplier=l=>bulkLine(l)&&l.product.bulk.supplier_delivers===true,dearBySupplier=l=>l.product?.supplier_delivers===true;
export const bySupplier=l=>bulkBySupplier(l)||dearBySupplier(l);
export function supplierDelivered(quotes){return quotes.length>0&&(quotes.some(dearBySupplier)||quotes.every(bulkBySupplier))}
export async function slots(db,city,day,products='',lead=0){const c=await q(db,'SELECT * FROM cities WHERE id=? AND active=1',city).first();if(!c)fail('NOT_FOUND',404);const ids=String(products||'').split(',').filter(Boolean).slice(0,200),rows=ids.length?(await q(db,`SELECT id,vendor_id,category,profile FROM products WHERE active=1 AND id IN (${ids.map(()=>'?').join(',')})`,...ids).all()).results:[],vendors=[...new Set(rows.map(r=>r.vendor_id))],ready=rows.length>0&&rows.every(r=>isReadyCat(r.category)),evening=rows.length>0&&rows.every(r=>ownHoursLine(r.category,r.vendor_id)),{minutes,...w}=await slotWindow(db,c.id,vendors,day,ready,evening,rows.length===new Set(ids).size&&earlyProduceBasket(rows)),result=[];const ahead=Math.min(1440,Math.max(0,Number.parseInt(lead,10)||0)),now=clock(c.timezone),plead=ids.length?Math.max(0,...(await q(db,`SELECT profile FROM products WHERE id IN (${ids.map(()=>'?').join(',')})`,...ids).all()).results.map(r=>Number(parse(r.profile,{}).lead_minutes)||0)):0;for(const m of minutes){try{validateSlot(c,day,m);if(ahead&&day===now.day&&m<now.minute+ahead)continue;if(plead&&minutesAhead(day,m,now)<plead)continue;const s=await q(db,'SELECT * FROM slots WHERE city_id=? AND day=? AND minute=?',city,day,m).first();result.push({minute:m,available:s?s.capacity-s.reserved:8})}catch{}}return {slots:result,window:w};}
export async function priceBasket(db,b,credits=new Map()){
 const c=await q(db,'SELECT * FROM cities WHERE id=? AND active=1',text(b.city_id,80,true)).first();if(!c)fail('NOT_FOUND',404);
 if(!Array.isArray(b.items)||!b.items.length||b.items.length>30)fail('INVALID_ITEMS');
 const promos=await promotionMap(db,c.id),manual=await manualDispatch(db),seen=new Set(),lines=[];let supplierClosed=null;
 for(const item of b.items){if(seen.has(item.product_id))fail('DUPLICATE_LINE');seen.add(item.product_id);
 let p=await q(db,'SELECT p.* FROM products p JOIN vendors v ON v.id=p.vendor_id WHERE p.id=? AND v.city_id=? AND p.active=1 AND v.active=1',item.product_id,c.id).first();if(p)p=promotionPrice(p,promos);if(!p)fail('PRODUCT_UNAVAILABLE',409);if(['REQUEST','SOON'].includes(parse(p.profile,{}).mode))fail('PRODUCT_UNAVAILABLE',409);// owner 10.11: pre-order only, price by season and weight
 const originalProfile=ownerProfile(parse(p.profile,{}),p.category);
 let profile=manualRetailProfile(originalProfile,p.category,manual);
 // Only internal edits of a previously reserved sub-500g fruit line can keep
 // its old quantity. The reservation may include up to 20% tolerance.
 // New customer quotes/orders have no reservation credit.
 const oldReserve=credits.get(p.id),requested=item.selection?.grams;
 if(p.category==='fruit'&&profile.mode==='WEIGHED'&&!profile.ws&&oldReserve>0&&oldReserve<600&&requested<500&&requested<=oldReserve)profile=manual?{...profile,minimum_g:1}:originalProfile;
 p=optPriced(p,profile);const product={...profile,...(b.exact_order_weight===true?{exact_order_weight:true}:{}),id:p.id,variant_id:p.id,currency:c.currency,...(weighted(profile.mode)?{price_per_kg_minor:p.price}:{price_per_unit_minor:p.price})};
 let line;try{line=quote(product,item.selection,p.id)}catch(e){fail(e.message||'INVALID_SELECTION')}
 const reserve=weighted(line.mode)?line.max_g:line.count;
 if(supplierStockUnknown(profile)){supplierClosed??=await closedToday(db,b.day||clock(c.timezone).day);if(supplierClosed.has(p.id))fail('CLOSED_TODAY',409)}else if(reserve>p.stock-p.reserved+(credits.get(p.id)||0))fail('OUT_OF_STOCK',409);
 lines.push({...line,names:parse(p.names),vendor_id:p.vendor_id,category:p.category,product_version:p.version,...(p.promotion_id?{promotion_id:p.promotion_id,promotion_version:p.promotion_version,regular_price:p.regular_price}:{}),reserve,cost:p.cost});
 }
 return {city:c,lines,estimate_minor:lines.reduce((a,l)=>a+l.estimate_minor,0),maximum_minor:lines.reduce((a,l)=>a+l.maximum_minor,0)};
}
// Owner proposal: keep the agreed commercial terms on retained lines; use live catalogue only for new lines.
async function ownerProposalBasket(db,o,items,oldLines){
 const credits=new Map(oldLines.map(l=>[l.product_id,l.reserved]));const basket=await priceBasket(db,{city_id:o.city_id,items,exact_order_weight:true},credits);
 for(let i=0;i<basket.lines.length;i++){const live=basket.lines[i],old=oldLines.find(l=>l.product_id===live.product_id);if(!old)continue;
  const past=parse(old.quote),p=manualRetailProfile({...past.product,exact_order_weight:true},past.category,true,{retainMinimum:true});let line;try{line=quote(p,live.selection,past.line_id)}catch(e){fail(e.message||'INVALID_SELECTION')}
  const reserve=weighted(line.mode)?line.max_g:line.count;if(!supplierStockUnknown(p)&&reserve>live.reserve) {const row=await q(db,'SELECT stock,reserved FROM products WHERE id=?',live.product_id).first();if(!row||reserve>row.stock-row.reserved+(credits.get(live.product_id)||0))fail('OUT_OF_STOCK',409)}
  basket.lines[i]={...line,names:past.names,vendor_id:live.vendor_id,category:past.category,product_version:live.product_version,reserve,cost:old.cost};
 }
 basket.estimate_minor=basket.lines.reduce((a,l)=>a+l.estimate_minor,0);basket.maximum_minor=basket.lines.reduce((a,l)=>a+l.maximum_minor,0);return basket;
}
export async function ownerProposalPreview(db,b,user){if(!user?.owner)fail('FORBIDDEN',403);const {o}=await access(db,b.id,user);if(!await manualDispatch(db,o))fail('INVALID_ACTION',409);if(o.version!==b.version)fail('STALE_VERSION',409);if(!['NEW','CLAIMED','WEIGHING','ASSEMBLING','AWAITING_APPROVAL','CHECKING','CUSTOMER_REVIEW','READY'].includes(o.status))fail('INVALID_TRANSITION',409);const lines=(await q(db,'SELECT * FROM order_lines WHERE order_id=?',o.id).all()).results,basket=await ownerProposalBasket(db,o,b.items,lines),fee=b.delivery_fee===undefined?o.delivery_fee:integer(b.delivery_fee,0,1000000);if(o.fulfillment!=='delivery'&&fee!==0)fail('INVALID_INPUT');return {quotes:customerQuotes(basket.lines),total:basket.estimate_minor+fee,delivery_fee:fee,maximum_total:basket.maximum_minor+fee,paid:o.paid,currency:o.currency};}
export function customerQuotes(lines){return lines.map(({cost,...l})=>l)}
export async function capability(db,id){const secret=(await q(db,"SELECT value FROM app_config WHERE key='recovery'").first())?.value;if(!secret)fail('SERVER_CONFIG',503);const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode('bazar:'+id))),x=>x.toString(16).padStart(2,'0')).join('');}
function event(db,st,id,actor,name,data={}){const at=now();st.push(q(db,'INSERT INTO events(id,order_id,at,actor,event,data) VALUES(?,?,?,?,?,?)',uuid(),id,at,actor,name,JSON.stringify(data)),q(db,'INSERT INTO outbox(id,order_id,at,event) VALUES(?,?,?,?)',uuid(),id,at,name));}
export async function access(db,id,user,key){const o=await q(db,'SELECT * FROM orders WHERE id=?',text(id,80,true)).first();if(!o)fail('NOT_FOUND',404);
 if(key){if(!constant(o.key_hash,await sha(key)))fail('NOT_FOUND',404);return {o,role:'CUSTOMER'}}
 if(!user)fail('LOGIN_REQUIRED',401);if(user.owner)return {o,role:'OWNER'};
 const manual=await manualDispatch(db,o);if(manual&&(!o.confirmed||o.status==='AWAITING_APPROVAL'&&parse(o.proposal)?.type==='OWNER_EDIT'))fail('FORBIDDEN',403);const team=teamRole(user,o.city_id);if(team)return {o,role:team};
 const vendors=(await q(db,'SELECT vendor_id FROM order_groups WHERE order_id=?',id).all()).results.map(x=>x.vendor_id);
 const memberships=user.memberships.filter(m=>vendors.includes(m.vendor_id));
 // A courier serves every order in his city, whichever vendors are in it (couriers joined in the bot have one vendor membership).
 if(memberships.some(m=>m.role==='DRIVER')||o.fulfillment==='delivery'&&user.memberships.some(m=>m.role==='DRIVER')&&await q(db,"SELECT 1 FROM memberships m JOIN vendors v ON v.id=m.vendor_id WHERE m.user_id=? AND m.role='DRIVER' AND v.city_id=?",user.id,o.city_id).first()){if(o.driver_id===user.id)return {o,role:'DRIVER'};if(!o.driver_id&&!manual)return {o,role:'UNASSIGNED_DRIVER'};fail('FORBIDDEN',403)}
 if(memberships.some(m=>['ADMIN','STAFF','SUPPLIER'].includes(m.role)))return {o,role:'SUPPLIER'};fail('FORBIDDEN',403);
}
export async function orderView(db,id,user,key){const {o,role}=await access(db,id,user,key),supplier=role==='SUPPLIER',unassigned=role==='UNASSIGNED_DRIVER',collector=role==='COLLECTOR',team=collector||role==='CONTROLLER',owner=role==='OWNER';
 const lines=(await q(db,'SELECT * FROM order_lines WHERE order_id=? ORDER BY line_id',id).all()).results.filter(l=>!supplier||own(user,l.vendor_id));
 const groups=(await q(db,'SELECT * FROM order_groups WHERE order_id=?',id).all()).results.filter(g=>!supplier||own(user,g.vendor_id));
 const quotes=customerQuotes(parse(o.quotes,[])).filter(l=>!supplier||own(user,l.vendor_id));
 const out={id:o.id,city_id:o.city_id,status:o.status,payment:collector?null:o.payment,currency:o.currency,day:o.day,minute:o.minute,fulfillment:o.fulfillment,version:o.version,driver_id:o.driver_id,confirmed:!!o.confirmed,manual_dispatch:await manualDispatch(db,o),groups,role};
 if(unassigned)return out;
 const c=parse(o.customer),hideMoney=supplier||collector;
 if(isPrepayOrder(o)&&(role==='CUSTOMER'||owner)&&o.status==='NEW')out.prepay_receipt=await hasPrepayReceipt(db,o.id);
 if(o.status==='CANCELLED'){const e=await q(db,"SELECT data FROM events WHERE order_id=? AND event='CANCEL' ORDER BY at DESC LIMIT 1",id).first();out.cancel_reason=parse(e?.data,{}).reason_code||'OTHER'}
 Object.assign(out,{quotes,original_quotes:customerQuotes(parse(o.original_quotes,[])).filter(l=>!supplier||own(user,l.vendor_id)),actuals:parse(o.actuals),weighing:parse(o.weighing,[]),proposal:parse(o.proposal),customer:supplier?null:collector?{name:c?.name||'',phone:c?.phone||'',note:c?.note||''}:role==='DRIVER'&&c?.recipient_phone?{name:c.recipient_name||'',phone:c.recipient_phone,address:c.address,note:c.note||'',recipient_name:c.recipient_name||'',recipient_phone:c.recipient_phone,...(c.surprise?{surprise:true}:{})}:c,/* owner 21.12: the courier sees only the recipient; questions about the buyer go to the owner */total:hideMoney?null:o.total,maximum_total:hideMoney?null:o.maximum_total,delivery_fee:hideMoney?null:o.delivery_fee,paid:supplier||team?null:o.paid,created_at:o.created_at});
 if(supplier){out.actuals=out.actuals?.filter(a=>lines.some(l=>l.line_id===a.line_id));out.weighing=out.weighing.filter(a=>lines.some(l=>l.line_id===a.line_id));out.proposal=null;}
 if(collector&&out.proposal)out.proposal={id:out.proposal.id,type:out.proposal.type};
 out.availability=Object.fromEntries(lines.map(l=>[l.line_id,l.availability||'PENDING']));
 const events=(await q(db,'SELECT at,event,data,actor FROM events WHERE order_id=? ORDER BY at,id',id).all()).results,people=role==='CUSTOMER'?{}:await names(db,[o.collected_by,o.checked_by,...events.map(e=>e.actor)]);
 out.collection={round:o.collection_round||0,collected_at:o.collected_at||null,checked_at:o.checked_at||null,customer_confirmed_at:o.customer_confirmed_at||null,return_reason:o.return_reason||null,...(role==='CUSTOMER'?{}:{collected_by:people[o.collected_by]||null,checked_by:people[o.checked_by]||null,self_checked:!!o.checked_by&&o.checked_by===o.collected_by})};
 out.events=events.map(e=>{const d=parse(e.data,{});return {at:e.at,event:e.event,...(role==='CUSTOMER'?{}:{actor:e.actor==='CUSTOMER'?'CUSTOMER':people[e.actor]||e.actor}),...(supplier?{}:team?{data:{reason:d.reason||'',line_id:d.line_id||null,source:d.source||null}}:{data:d})}});
 if(owner)out.routing=await routing(db,id);if((owner||role==='DRIVER')&&out.manual_dispatch){const row=await q(db,'SELECT plan FROM procurement_selections WHERE order_id=?',id).first(),plan=parse(row?.plan);if(plan){out.procurement_route=(plan.stores||[]).map(v=>({id:v.id,names:v.names,address:v.address}));if(owner)out.procurement_summary={purchase:plan.purchase,taxi:plan.taxi,minutes:plan.minutes,goodsMargin:plan.goodsMargin,afterTaxi:plan.afterTaxi,estimate:plan.estimate}}}return out;
}
async function names(db,ids){const list=[...new Set(ids.filter(x=>x&&x!=='CUSTOMER'&&x!=='SYSTEM'))];if(!list.length)return {};return Object.fromEntries((await q(db,'SELECT id,name FROM users WHERE id IN('+list.map(()=>'?').join(',')+')',...list).all()).results.map(u=>[u.id,u.name]));}
// Where the order notification went: every chat the order was routed to and the outcome of the last delivery attempt.
async function routing(db,id){const jobs=(await q(db,'SELECT l.title,l.kind,l.active,l.ref_id,j.revision,j.done_revision,j.attempts,j.last_error,j.ambiguous,j.message_id FROM tg_jobs j JOIN tg_links l ON l.id=j.link_id WHERE j.order_id=? ORDER BY l.kind,l.title',id).all()).results,people=await names(db,jobs.filter(j=>j.kind==='PERSONAL').map(j=>j.ref_id));
 return {active_links:(await db.prepare('SELECT COUNT(*) n FROM tg_links WHERE active=1').first()).n,chats:jobs.map(j=>({title:j.kind==='PERSONAL'?people[j.ref_id]||j.title:j.title,kind:j.kind,state:!j.active?'DISABLED':j.ambiguous?'AMBIGUOUS':j.done_revision>=j.revision?'DELIVERED':j.last_error?'ERROR':'QUEUED',sent:!!j.message_id,attempts:j.attempts,error:j.last_error||null}))};}
export async function createOrder(db,b,operator=null,canUseCard=null){const idem=text(b.idem,80,true);if(!/^[a-zA-Z0-9-]{20,80}$/.test(idem))fail('INVALID_IDEMPOTENCY');const fp=await sha(JSON.stringify(b)),prior=await q(db,'SELECT * FROM orders WHERE idem=?',idem).first();
 if(prior){if(prior.fingerprint!==fp)fail('IDEMPOTENCY_CONFLICT',409);const key=await capability(db,prior.id);return {...await orderView(db,prior.id,null,key),key};}
 // Owner 17.11: the site is always open; the slot checks below keep delivery inside the delivery window (09:00–18:00; ready food and cakes up to the bakery's closing).
 const channel=b.customer?.payment_channel;
 if(channel!==undefined&&(!['card','russia'].includes(channel)||b.method!=='transfer'))fail('INVALID_PAYMENT_CHANNEL');
 const basket=await priceBasket(db,b),c=basket.city;
 if(channel==='card'&&(!canUseCard||!await canUseCard(c.id)))fail('CARD_TRANSFER_UNAVAILABLE',409);
 // Owner 09.11: a village written in the address sets its delivery zone even when none was chosen.
 if(!b.zone&&b.fulfillment==='delivery'){const dz=detectZone(zones[c.id],b.customer?.address);if(dz)b={...b,zone:dz}}{const closed=await closedToday(db,b.day),dayOnly=await closedOnDay(db,b.day);if(basket.lines.some(l=>isPreorder(l.product)?dayOnly.has(l.product_id):closed.has(l.product_id)))fail('CLOSED_TODAY',409)}if(!['pickup','delivery'].includes(b.fulfillment)||!['cash','transfer'].includes(b.method))fail('INVALID_INPUT');validateSlot(c,b.day,b.minute);{const w=await slotWindow(db,c.id,basket.lines.map(l=>l.vendor_id),b.day,basket.lines.length>0&&basket.lines.every(l=>isReadyCat(l.category??l.product?.category)),basket.lines.length>0&&basket.lines.every(l=>ownHoursLine(l.category??l.product?.category,l.vendor_id)),earlyProduceBasket(basket.lines));if(!w.minutes.includes(b.minute))fail(b.minute<w.from||b.minute>w.to?'VENDOR_CLOSED':'INVALID_SLOT',409);if(supplierDelivered(basket.lines)&&b.method!=='transfer')fail('BULK_TRANSFER_ONLY',409);const lead=bulkLead(basket.lines),x=clock(c.timezone);if(lead&&b.day===x.day&&b.minute<x.minute+lead)fail('BULK_LEAD_TIME',409);const pl=productLead(basket.lines);if(pl&&minutesAhead(b.day,b.minute,x)<pl)fail('BULK_LEAD_TIME',409)}
 const customer={name:text(b.customer?.name,80,true),phone:text(b.customer?.phone,40,true),address:text(b.customer?.address||'',300,b.fulfillment==='delivery'),note:text(b.customer?.note||'',400),...(b.customer?.recipient_phone?{recipient_phone:text(b.customer.recipient_phone,40)}:{}),...(b.customer?.recipient_name?{recipient_name:text(b.customer.recipient_name,80)}:{}),...(b.customer?.surprise===true?{surprise:true}:{}),method:b.method,...(channel?{payment_channel:channel}:{}),...(!operator&&b.prepay_first===true&&c.id==='akhalkalaki'&&b.method==='transfer'&&channel!=='russia'?{prepay_first:true}:{})};// Owner 21.12: a surprise order needs the recipient's own number (the courier calls only on arrival); a recipient number, if given, must be a phone.
 if(customer.surprise&&(b.fulfillment!=='delivery'||!customer.recipient_phone))fail('RECIPIENT_REQUIRED');if(customer.recipient_phone&&!/^[+0-9 ()-]{5,40}$/.test(customer.recipient_phone))fail('INVALID_PHONE');if(!/^[+0-9 ()-]{5,40}$/.test(customer.phone))fail('INVALID_PHONE');
 const paidDelivery=hasWholesale(basket.lines),fullFee=deliveryFee(c,b.fulfillment,basket.estimate_minor,b.zone,paidDelivery);if(b.expected_total!==basket.estimate_minor+fullFee||b.maximum_total!==basket.maximum_minor+fullFee||b.accepted_weight_rules!==true)fail('QUOTE_CHANGED',409);
 // Owner 30.10: no order without the separate consent to personal data processing (Law of Georgia No. 3144); offers are a second, optional consent.
 if(b.privacy_consent!==true)fail('CONSENT_REQUIRED',409);
 // The buyer agreed to the quote with delivery; on a first order the delivery is then not charged (src/first-order.mjs).
 const zone=b.fulfillment==='delivery'?zoneOf(c,b.zone):null;if(zone&&!customer.address.startsWith(zone.names.ru))customer.address=zone.names.ru+': '+customer.address;const fee=fullFee>0&&!zone&&!paidDelivery&&await firstOrder(db,c,customer.phone)?0:fullFee,total=basket.estimate_minor+fee,max=basket.maximum_minor+fee;
 const id='BZ-'+uuid().replaceAll('-','').slice(0,14).toUpperCase(),key=await capability(db,id),at=now();
 const st=[q(db,'INSERT INTO slots(city_id,day,minute) VALUES(?,?,?) ON CONFLICT DO NOTHING',c.id,b.day,b.minute),q(db,'UPDATE slots SET reserved=reserved+1 WHERE city_id=? AND day=? AND minute=?',c.id,b.day,b.minute)];
 for(const l of basket.lines){if(l.promotion_id)st.push(q(db,"INSERT INTO guards(value) SELECT CASE WHEN EXISTS(SELECT 1 FROM promotions WHERE id=? AND version=? AND active=1 AND starts_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND ends_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND start_minute<=CAST(strftime('%H','now','+4 hours') AS INTEGER)*60+CAST(strftime('%M','now','+4 hours') AS INTEGER) AND end_minute>CAST(strftime('%H','now','+4 hours') AS INTEGER)*60+CAST(strftime('%M','now','+4 hours') AS INTEGER)) THEN 1 ELSE 0 END",l.promotion_id,l.promotion_version));st.push(q(db,'UPDATE products SET reserved=reserved+? WHERE id=? AND version=? AND active=1',physicalHold(l),l.product_id,l.product_version),guard(db));}
 st.push(q(db,'INSERT INTO orders(id,city_id,created_at,updated_at,currency,fulfillment,day,minute,customer,quotes,original_quotes,items_total,total,maximum_total,delivery_fee,key_hash,idem,fingerprint) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,c.id,at,at,c.currency,b.fulfillment,b.day,b.minute,JSON.stringify(customer),JSON.stringify(customerQuotes(basket.lines)),JSON.stringify(customerQuotes(basket.lines)),basket.estimate_minor,total,max,fee,await sha(key),idem,fp));{const src=operator?'PHONE_OPERATOR':sourceCode(b.source);if(src&&await hasSourceColumn(db))st.push(q(db,'UPDATE orders SET source=? WHERE id=?',src,id))}if(await hasConsentColumns(db))st.push(q(db,'UPDATE orders SET consent_version=?,marketing=? WHERE id=?',CONSENT_VERSION,b.marketing_consent===true?1:0,id));
 /* owner 06.11: the supplier collects only after the owner's confirmation call — no auto-confirm, even in the simple flow */
 for(const vendor of new Set(basket.lines.map(l=>l.vendor_id)))st.push(q(db,'INSERT INTO order_groups(order_id,vendor_id) VALUES(?,?)',id,vendor));
 for(const l of basket.lines)st.push(q(db,'INSERT INTO order_lines(order_id,line_id,product_id,vendor_id,quote,cost,reserved) VALUES(?,?,?,?,?,?,?)',id,l.line_id,l.product_id,l.vendor_id,JSON.stringify(l),l.cost,l.reserve));
 await referralStage(db,b,id,st);event(db,st,id,operator?.id||'CUSTOMER','CREATED',operator?{source:'PHONE_OPERATOR'}:{});st.push(db.prepare('DELETE FROM guards'));
 try{await db.batch(st)}catch(e){const replay=await q(db,'SELECT * FROM orders WHERE idem=?',idem).first();if(replay?.fingerprint===fp){const k=await capability(db,replay.id);return {...await orderView(db,replay.id,null,k),key:k}}if(/constraint|CHECK|UNIQUE/i.test(e.message))fail('CAPACITY_CHANGED',409);throw e}
 return {...await orderView(db,id,null,key),key};
}
async function commandContext(db,b,user){const command=text(b.command,80,true);if(!/^[a-zA-Z0-9-]{20,80}$/.test(command))fail('INVALID_IDEMPOTENCY');const fp=await sha(JSON.stringify(b)),old=await q(db,'SELECT * FROM commands WHERE id=?',command).first();if(old&&(old.actor!==user.id||old.fingerprint!==fp))fail('IDEMPOTENCY_CONFLICT',409);return {command,fp,replay:old?parse(old.result):null};}
async function saveCommand(db,st,ctx,user,result){st.push(q(db,'INSERT INTO commands(id,actor,fingerprint,result) VALUES(?,?,?,?)',ctx.command,user.id,ctx.fp,JSON.stringify(result)),db.prepare('DELETE FROM guards'));try{await db.batch(st)}catch(e){const old=await q(db,'SELECT * FROM commands WHERE id=?',ctx.command).first();if(old?.actor===user.id&&old.fingerprint===ctx.fp)return parse(old.result);if(/CHECK|UNIQUE|constraint/i.test(e.message))fail('CONFLICT',409);throw e}return result;}
function orderUpdate(db,st,o,fields){const keys=Object.keys(fields);st.push(q(db,'UPDATE orders SET '+(keys.length?keys.map(k=>k+'=?').join(',')+',':'')+'updated_at=?,version=version+1 WHERE id=? AND version=?',...Object.values(fields),now(),o.id,o.version),guard(db));}
function actualReserve(l,a){return weighted(l.mode)?(l.mode==='WHOLE_BY_WEIGHT'?a.each_net_g.reduce((n,g)=>n+g,0):a.net_g):a.count;}
function stageActual(db,st,o,lines,actuals,total){for(const row of lines){const l=parse(row.quote),a=actuals.find(a=>a.line_id===row.line_id),reserved=actualReserve(l,a),delta=physicalHold(l,reserved-row.reserved);st.push(q(db,'UPDATE products SET reserved=reserved+? WHERE id=? AND active=1',delta,row.product_id),guard(db),q(db,'UPDATE order_lines SET reserved=?,version=version+1 WHERE order_id=? AND line_id=?',reserved,o.id,row.line_id),guard(db));}return {actuals:JSON.stringify(actuals),weighing:JSON.stringify(actuals),items_total:total,total:total+o.delivery_fee,status:'ASSEMBLING',proposal:null,payment:o.paid>total+o.delivery_fee?'REFUND_REVIEW':o.paid===total+o.delivery_fee?'PAID':o.paid?'PARTIAL':'UNPAID'};}
// Weighing is complete once every line has an actual: within the agreed tolerance the order moves on, otherwise the change waits for approval.
// Owner 06.11: a change the person must notice comes as a new message, not a silent edit — the buyer and the owner get the
// weighed sum or the question; the courier gets «можно забирать» once the buyer agreed.
const fresh=(db,id,kinds)=>q(db,`UPDATE tg_jobs SET message_id=NULL WHERE order_id=? AND link_id IN (SELECT id FROM tg_links WHERE kind IN (${kinds.map(k=>"'"+k+"'").join(',')}))`,id);
function closeWeighing(db,st,o,lines,actuals,fields){if(actuals.length!==lines.length)fields.weighing=JSON.stringify(actuals);else {const quotes=lines.map(l=>parse(l.quote)),evaluated=assessBasket(quotes,actuals);if(evaluated.lines.some(l=>l.decision==='QUALITY_REVIEW_REQUIRED'))fail('QUALITY_REVIEW_REQUIRED',409);st.push(fresh(db,o.id,['CUSTOMER','OWNER']));if(evaluated.ready)Object.assign(fields,stageActual(db,st,o,lines,actuals,evaluated.actual_total_minor));else {const sum=evaluated.lines.reduce((n,l)=>n+(l.actual_minor??0),0);fields.proposal=JSON.stringify({id:uuid(),type:'WEIGHT',actuals,total:sum+o.delivery_fee,lines:evaluated.lines});fields.status='AWAITING_APPROVAL';fields.weighing=JSON.stringify(actuals);}}}
// Owner 30.10: «упрости до максимума» — at the suppliers the one who collects is the one who checks (a family business), so in a
// simple-flow city an order goes to them at once, «Готово» fills piece lines as ordered, and the last «Готово» hands it to the courier.
export async function simpleFlow(db,city){try{return (await q(db,'SELECT simple_flow FROM cities WHERE id=?',city).first())?.simple_flow===1}catch{return false}}
const handOn=async(db,o,vendor,fields)=>{if(fields.status!=='ASSEMBLING'&&!(o.status==='ASSEMBLING'&&o.actuals&&!fields.status))return;const rest=(await q(db,"SELECT COUNT(*) AS n FROM order_groups WHERE order_id=? AND status!='READY'"+(vendor?' AND vendor_id!=?':''),...(vendor?[o.id,vendor]:[o.id])).first()).n;if(!rest)fields.status='READY'};
// Owner 30.10: the buyer sees why an order was cancelled — «не дозвонились» above all. The reason is a code the buyer's
// screen and the Telegram card translate; a typed reason that says the same (from the bot's dialog) is recognised too.
export const cancelCodes=['NO_ANSWER','CUSTOMER_ASKED','NO_STOCK','OTHER'];
export const cancelReason=b=>cancelCodes.includes(b?.reason_code)?b.reason_code:/дозвон|не отвеч|не бер[её]т|не взял|չի պատասխան|չի վերցն|չկարողացանք զանգ|არ პასუხ|ვერ დავუკავშ|ვერ დაგიკავშ/i.test(String(b?.reason||''))?'NO_ANSWER':'OTHER';
// Close an old order the owner already fulfilled and paid outside this workflow.
const historicalCloseAllowed=(o,today)=>o.day<today&&o.confirmed&&!['NEW','CLAIMED','CANCELLED','COMPLETED'].includes(o.status);
function historicalActuals(o,lines){
 const recorded=parse(o.actuals)||parse(o.weighing,[]),items=[],absent=[],confirmedPieces=[];
 for(const row of lines){
  const l=parse(row.quote),got=recorded.find(x=>x.line_id===row.line_id);
  if(row.availability==='MISSING'){absent.push(row.line_id);continue}
  if(!got&&weighted(l.mode))fail('WEIGHING_REQUIRED',409);
  const a=got||{line_id:l.line_id,product_id:l.product_id,variant_id:l.variant_id,count:l.count};
  const result=assessBasket([l],[a]).lines[0];
  if(result.actual_minor===null||!Number.isSafeInteger(result.actual_minor))fail('WEIGHING_REQUIRED',409);
  if(!got)confirmedPieces.push(l.names?.ru||l.product_id);
  items.push({row,l,a,reserved:actualReserve(l,a),minor:result.actual_minor});
 }
 if(!items.length)fail('INVALID_TRANSITION',409);
 const subtotal=items.reduce((n,x)=>n+x.minor,0);
 return {items,absent,confirmedPieces,subtotal,total:subtotal+o.delivery_fee};
}
export async function action(db,b,user){let cancelCode=null,insteadOf=null,orderedInputs=null,orderedGroup=null,orderedReady=false;if(!user)fail('LOGIN_REQUIRED',401);const ctx=await commandContext(db,b,user);if(ctx.replay)return ctx.replay;let {o,role}=await access(db,b.id,user);if(integer(b.version)!==o.version)fail('STALE_VERSION',409);const owner=role==='OWNER',driver=role==='DRIVER'||owner&&o.driver_id===user.id,collector=role==='COLLECTOR',controller=role==='CONTROLLER',st=[],fields={};let lines=(await q(db,'SELECT * FROM order_lines WHERE order_id=?',o.id).all()).results;
 if(['close_history_preview','close_history'].includes(b.action)){
  if(!owner)fail('FORBIDDEN',403);
  if(!historicalCloseAllowed(o,clock('Asia/Tbilisi').day))fail('INVALID_TRANSITION',409);
  const h=historicalActuals(o,lines);
  if(o.paid>h.total)fail('PAYMENT_REQUIRED',409);
  if(b.action==='close_history_preview')return {total:h.total,currency:o.currency,confirmedPieces:h.confirmedPieces};
  if(b.attested!==true||b.total!==h.total)fail('STALE_VERSION',409);
  const quantities=new Map();
  for(const row of lines){if(supplierStockUnknown(parse(row.quote).product))continue;const r=quantities.get(row.product_id)||{held:0,sold:0};r.held+=row.reserved;quantities.set(row.product_id,r)}
  for(const item of h.items)if(!supplierStockUnknown(item.l.product))quantities.get(item.row.product_id).sold+=item.reserved;
  for(const [pid,r] of quantities){st.push(q(db,'UPDATE products SET reserved=reserved-?,stock=stock-? WHERE id=? AND reserved>=? AND stock>=?',r.held,r.sold,pid,r.held,r.sold),guard(db));if(r.sold)st.push(q(db,'INSERT INTO inventory(id,product_id,at,actor,delta,reason) VALUES(?,?,?,?,?,?)',uuid(),pid,now(),user.id,-r.sold,'SALE'))}
  for(const id of h.absent)st.push(q(db,'DELETE FROM order_lines WHERE order_id=? AND line_id=? AND NOT EXISTS(SELECT 1 FROM vendor_statement_lines WHERE order_id=? AND line_id=?)',o.id,id,o.id,id),guard(db));
  for(const item of h.items)st.push(q(db,"UPDATE order_lines SET reserved=?,availability='FOUND',version=version+1 WHERE order_id=? AND line_id=?",item.reserved,o.id,item.row.line_id),guard(db));
  const actuals=JSON.stringify(h.items.map(x=>x.a));
  const present=new Set(h.items.map(x=>x.row.vendor_id));
  for(const {vendor_id} of (await q(db,'SELECT vendor_id FROM order_groups WHERE order_id=?',o.id).all()).results)st.push(present.has(vendor_id)?q(db,"UPDATE order_groups SET status='READY' WHERE order_id=? AND vendor_id=?",o.id,vendor_id):q(db,'DELETE FROM order_groups WHERE order_id=? AND vendor_id=?',o.id,vendor_id));
  st.push(q(db,'UPDATE slots SET reserved=reserved-1 WHERE city_id=? AND day=? AND minute=? AND reserved>0',o.city_id,o.day,o.minute),guard(db));
  const amount=h.total-o.paid;
  if(amount>0)st.push(q(db,'INSERT INTO payments(id,order_id,at,actor,amount,currency,command,reason) VALUES(?,?,?,?,?,?,?,?)',uuid(),o.id,now(),user.id,amount,o.currency,ctx.command,'Владелец подтвердил полную оплату ранее выданного заказа'));
  orderUpdate(db,st,o,{status:'COMPLETED',payment:'PAID',paid:h.total,total:h.total,items_total:h.subtotal,quotes:JSON.stringify(h.items.map(x=>x.l)),actuals,weighing:actuals,proposal:null});
  // This audit event intentionally is not a DELIVER/HANDOVER event: external supplier settlements are already done.
  st.push(q(db,'INSERT INTO events(id,order_id,at,actor,event,data) VALUES(?,?,?,?,?,?)',uuid(),o.id,now(),user.id,'CLOSE_HISTORY',JSON.stringify({confirmed_paid:h.total,issued:true,suppliers_paid_externally:true,removed_missing:h.absent})));
  // Same transaction as completion: no intermediate states or queued supplier/driver/customer redelivery.
  st.push(q(db,'DELETE FROM tg_jobs WHERE order_id=?',o.id));
  return saveCommand(db,st,ctx,user,{ok:true,id:o.id,version:o.version+1,total:h.total});
 }
 // Owner 22.12: the owner changes any order that has not left with the courier, with no buyer approval step
 // (agreed by phone), and brings back a cancelled one under the same number, so the buyer still sees it and can pay.
 if(b.action==='owner_propose'){
  if(!owner)fail('FORBIDDEN',403);if(!await manualDispatch(db,o))fail('INVALID_ACTION',409);
  if(!['NEW','CLAIMED','WEIGHING','ASSEMBLING','AWAITING_APPROVAL','CHECKING','CUSTOMER_REVIEW','READY'].includes(o.status))fail('INVALID_TRANSITION',409);
  const oldProposal=parse(o.proposal);if(o.status==='AWAITING_APPROVAL'&&oldProposal?.type!=='OWNER_EDIT')fail('INVALID_TRANSITION',409);
  const basket=await ownerProposalBasket(db,o,b.items,lines),delivery=b.delivery_fee===undefined?o.delivery_fee:integer(b.delivery_fee,0,1000000);
  if(o.fulfillment!=='delivery'&&delivery!==0)fail('INVALID_INPUT');
  const proposal={id:uuid(),type:'OWNER_EDIT',prior_status:oldProposal?.prior_status||o.status,quotes:customerQuotes(basket.lines),delivery_fee:delivery,total:basket.estimate_minor+delivery,maximum_total:basket.maximum_minor+delivery};
  orderUpdate(db,st,o,{status:'AWAITING_APPROVAL',proposal:JSON.stringify(proposal)});event(db,st,o.id,user.id,'OWNER_PROPOSED',{proposal_id:proposal.id,total:proposal.total});return saveCommand(db,st,ctx,user,{ok:true,id:o.id,version:o.version+1,total:proposal.total,proposal_id:proposal.id});
 }
 if(b.action==='owner_edit'){
  if(!owner)fail('FORBIDDEN',403);const revive=o.status==='CANCELLED';if(!revive&&await manualDispatch(db,o))fail('CUSTOMER_APPROVAL_REQUIRED',409);
  if(!['NEW','CLAIMED','WEIGHING','ASSEMBLING','AWAITING_APPROVAL','CHECKING','CUSTOMER_REVIEW','READY','CANCELLED'].includes(o.status))fail('INVALID_TRANSITION',409);
  const credits=new Map(revive?[]:lines.map(l=>[l.product_id,l.reserved])),basket=await priceBasket(db,{city_id:o.city_id,items:b.items,exact_order_weight:true},credits),total=basket.estimate_minor+o.delivery_fee,weighs=basket.lines.some(l=>weighted(l.mode)),status=revive||!o.confirmed?'NEW':'WEIGHING';
  if(!revive)for(const l of lines)st.push(q(db,'UPDATE products SET reserved=MAX(0,reserved-?) WHERE id=?',rowHold(l),l.product_id));
  else st.push(q(db,'UPDATE slots SET reserved=reserved+1 WHERE city_id=? AND day=? AND minute=?',o.city_id,o.day,o.minute),guard(db));
  st.push(q(db,'DELETE FROM order_lines WHERE order_id=?',o.id),q(db,'DELETE FROM order_groups WHERE order_id=?',o.id));
  for(const l of basket.lines)st.push(q(db,'UPDATE products SET reserved=reserved+? WHERE id=? AND active=1',physicalHold(l),l.product_id),guard(db),q(db,'INSERT INTO order_lines(order_id,line_id,product_id,vendor_id,quote,cost,reserved) VALUES(?,?,?,?,?,?,?)',o.id,l.line_id,l.product_id,l.vendor_id,JSON.stringify(l),l.cost,l.reserve));
  for(const vendor of new Set(basket.lines.map(l=>l.vendor_id)))st.push(q(db,'INSERT INTO order_groups(order_id,vendor_id) VALUES(?,?)',o.id,vendor));
  const payment=o.paid>total?'REFUND_REVIEW':!o.paid?'UNPAID':o.paid===total&&!weighs?'PAID':'PARTIAL';
  orderUpdate(db,st,o,{status,quotes:JSON.stringify(customerQuotes(basket.lines)),items_total:basket.estimate_minor,total,maximum_total:basket.maximum_minor+o.delivery_fee,actuals:null,weighing:null,proposal:null,payment,checked_by:null,checked_at:null,collected_by:null,collected_at:null,customer_confirmed_at:null,...(revive?{confirmed:0,driver_id:null,courier_name:null,courier_car:null}:{})});
  event(db,st,o.id,user.id,'OWNER_EDIT',{restored:revive,reason:b.reason||'',before:lines.map(l=>({product_id:l.product_id,selection:parse(l.quote).selection})),after:b.items});
  return saveCommand(db,st,ctx,user,{ok:true,id:o.id,version:o.version+1,total});
 }
 if(!owner&&!o.confirmed&&firstPrepayDue(o)&&['assign','claim','confirm'].includes(b.action))fail('PREPAY_REQUIRED',409);
 if(['COMPLETED','CANCELLED'].includes(o.status)&&b.action!=='payment')fail('INVALID_TRANSITION',409);
 if(b.action==='assign'){// owner 10.11: the owner names the courier (or a new one) himself
  if(!owner||o.fulfillment!=='delivery')fail('FORBIDDEN',403);if(await manualDispatch(db,o)&&(!o.confirmed||o.status==='AWAITING_APPROVAL'))fail('CUSTOMER_APPROVAL_REQUIRED',409);const d=await q(db,"SELECT DISTINCT u.id,u.name,u.car,u.dispatcher FROM users u JOIN memberships m ON m.user_id=u.id AND m.role='DRIVER' JOIN vendors v ON v.id=m.vendor_id WHERE u.id=? AND u.active=1 AND v.city_id=?",text(b.driver_id,80,true),o.city_id).first();if(!d)fail('NOT_FOUND',404);
  fields.driver_id=d.id;if(d.id!==o.driver_id)Object.assign(fields,d.dispatcher?{courier_name:null,courier_car:null}:{courier_name:d.name,courier_car:d.car||null});}
 else if(b.action==='claim'){if(await manualDispatch(db,o))fail('FORBIDDEN',403);if(o.fulfillment!=='delivery')fail('INVALID_TRANSITION',409);if(!(owner||role==='UNASSIGNED_DRIVER'||driver)||o.driver_id&&o.driver_id!==user.id)fail('NOT_AVAILABLE',409);if(!owner){const ck=clock('Asia/Tbilisi'),sh=await q(db,'SELECT * FROM courier_shifts WHERE user_id=? AND city_id=? AND day=?',user.id,o.city_id,ck.day).first();if(!(sh&&!sh.left_at&&(sh.mode==='DAY'||sh.mode==='HOURS'&&ck.minute>=sh.start_minute&&ck.minute<sh.end_minute)))fail('SHIFT_REQUIRED',409)}fields.driver_id=user.id;}
 else if(b.action==='confirm'){if(await manualDispatch(db,o)&&!owner)fail('FORBIDDEN',403);if(!(owner||driver||controller||collector)||!['NEW','CLAIMED'].includes(o.status))fail('FORBIDDEN',403);fields.confirmed=1;fields.status='WEIGHING';}
 else if(['available','missing','prepare','ready','force_ready'].includes(b.action)){const force=b.action==='force_ready';if(force){if(!owner)fail('FORBIDDEN',403);b={...b,action:'ready'};insteadOf='SUPPLIER'}
 if(!o.confirmed||!['WEIGHING','ASSEMBLING'].includes(o.status)||(!owner&&!collector&&!own(user,b.vendor_id)))fail('FORBIDDEN',403);const g=await q(db,'SELECT * FROM order_groups WHERE order_id=? AND vendor_id=?',o.id,b.vendor_id).first();if(!g)fail('NOT_FOUND',404);
 const simple=b.action==='ready'&&await simpleFlow(db,o.city_id),from={available:['WAITING','MISSING'],missing:['WAITING','AVAILABLE','PREPARING'],prepare:['AVAILABLE'],ready:simple?['WAITING','AVAILABLE','PREPARING']:['PREPARING']}[b.action];if(!from.includes(g.status))fail('INVALID_TRANSITION',409);
 if(simple&&!o.actuals){if(o.status!=='WEIGHING')fail('INVALID_TRANSITION',409);let actuals=parse(o.weighing,[]);
  // owner 11.12: «Готово» with an item marked «нет в наличии» — that item leaves the order (reservation released, sums recounted),
  // the weights already written for the rest are kept, and the order goes on. Before, the missing line could never be weighed and the order stuck.
  const gone=lines.filter(l=>l.vendor_id===b.vendor_id&&l.availability==='MISSING');if(gone.length&&await manualDispatch(db,o))fail('CUSTOMER_APPROVAL_REQUIRED',409);if(gone.length){if(gone.length===lines.length)fail('MISSING_LINES',409);const ids=new Set(gone.map(l=>l.line_id));
   for(const row of gone)st.push(q(db,'UPDATE products SET reserved=MAX(0,reserved-?) WHERE id=?',rowHold(row),row.product_id),q(db,'DELETE FROM order_lines WHERE order_id=? AND line_id=?',o.id,row.line_id));
   lines=lines.filter(l=>!ids.has(l.line_id));actuals=actuals.filter(a=>!ids.has(a.line_id));const kept=parse(o.quotes,[]).filter(x=>!ids.has(x.line_id)),sum=k=>kept.reduce((n,x)=>n+(x[k]||0),0);
   Object.assign(fields,{quotes:JSON.stringify(kept),weighing:JSON.stringify(actuals),items_total:sum('estimate_minor'),total:sum('estimate_minor')+o.delivery_fee,maximum_total:sum('maximum_minor')+o.delivery_fee});o={...o,quotes:fields.quotes,weighing:fields.weighing}}
  for(const row of lines.filter(l=>l.vendor_id===b.vendor_id&&!actuals.some(a=>a.line_id===l.line_id))){const l=parse(row.quote);if(row.availability==='MISSING'||!force&&(l.mode==='WEIGHED'||l.mode==='WHOLE_BY_WEIGHT'))fail('WEIGHING_REQUIRED',409);// owner's «Готово за поставщика» (10.11): the ordered weight stands for the weighed one
 actuals=actuals.concat({line_id:l.line_id,product_id:l.product_id,variant_id:l.variant_id,...(l.mode==='WHOLE_BY_WEIGHT'?{each_net_g:Array(l.count).fill(l.each_estimate_g)}:l.mode==='WEIGHED'?{net_g:l.target_g}:{count:l.count,...(l.mode==='PREWEIGHED'?{net_g:l.target_g}:{})})});st.push(q(db,"UPDATE order_lines SET availability='FOUND' WHERE order_id=? AND line_id=?",o.id,row.line_id))}closeWeighing(db,st,o,lines,actuals,fields)}
 if(b.action==='ready'&&!o.actuals&&!simple)fail('WEIGHING_REQUIRED',409);if(simple)await handOn(db,o,b.vendor_id,fields);const next={available:'AVAILABLE',missing:'MISSING',prepare:'PREPARING',ready:'READY'}[b.action];
 st.push(q(db,'UPDATE order_groups SET status=? WHERE order_id=? AND vendor_id=? AND status=?',next,o.id,b.vendor_id,g.status),guard(db));
 }
 else if(b.action==='weigh'||b.action==='weigh_ordered'){
 if(!o.confirmed||!['WEIGHING','ASSEMBLING'].includes(o.status))fail('INVALID_TRANSITION',409);
 let actuals=parse(o.weighing,[]),inputs=b.actuals;
 if(b.action==='weigh_ordered'){
  if(!own(user,b.vendor_id))fail('FORBIDDEN',403);
  const g=await q(db,'SELECT status FROM order_groups WHERE order_id=? AND vendor_id=?',o.id,b.vendor_id).first();
  if(!g||['READY','MISSING'].includes(g.status)||o.actuals)fail('INVALID_TRANSITION',409);
  const vendorLines=lines.filter(l=>l.vendor_id===b.vendor_id);
  inputs=orderedWeightInputs(vendorLines.map(l=>({...parse(l.quote),vendor_id:l.vendor_id})),b.vendor_id,Object.fromEntries(vendorLines.map(l=>[l.line_id,l.availability])),actuals);
  if(!inputs.length)fail('NOTHING_TO_WEIGH',409);
  const done=new Set([...actuals,...inputs].map(a=>a.line_id));
  const pending=vendorLines.filter(l=>!done.has(l.line_id));
  // The supplier attests the whole batch in simple flow. Don't mark it ready
  // if anything is missing, or a legacy size range still needs actual weights.
  if(await simpleFlow(db,o.city_id)&&!vendorLines.some(l=>l.availability==='MISSING')&&pending.every(l=>!['WEIGHED','WHOLE_BY_WEIGHT'].includes(parse(l.quote).mode))){
   orderedGroup=g;
   for(const row of pending){const l=parse(row.quote);inputs.push({line_id:l.line_id,...(l.mode==='PREWEIGHED'?{net_g:l.target_g}:{count:l.count})})}
  }
  orderedInputs=inputs;
 }
 if(!Array.isArray(inputs)||!inputs.length)fail('INVALID_TRANSITION',409);
 const seen=new Set();for(const a of inputs){if(seen.has(a.line_id))fail('DUPLICATE_LINE');seen.add(a.line_id);const row=lines.find(l=>l.line_id===a.line_id);if(!row||!collector&&!own(user,row.vendor_id))fail('FORBIDDEN',403);st.push(q(db,"UPDATE order_lines SET availability='FOUND' WHERE order_id=? AND line_id=?",o.id,row.line_id));const l=parse(row.quote),record={line_id:l.line_id,product_id:l.product_id,variant_id:l.variant_id};if(a.product_id&&a.product_id!==l.product_id)fail('USE_REPLACEMENT');if(l.mode==='WHOLE_BY_WEIGHT'){if(!Array.isArray(a.each_net_g)||a.each_net_g.length!==l.count)fail('INVALID_INPUT');record.each_net_g=a.each_net_g.map(g=>integer(g,1))}else if(weighted(l.mode)){record.net_g=integer(a.net_g,1);if(l.mode==='PREWEIGHED')record.count=1;}else {record.count=integer(a.count,1,orderedGroup?Math.max(100,l.count):100);if(l.mode==='FIXED_PACK'&&a.each_net_g!==undefined){if(!Array.isArray(a.each_net_g)||a.each_net_g.length!==l.count)fail('INVALID_INPUT');record.each_net_g=a.each_net_g.map(g=>integer(g));}if(l.mode==='FIXED_PACK'&&a.net_g!==undefined)record.net_g=integer(a.net_g);}if(!owner&&l.product.exact_order_weight===true&&weighted(l.mode)&&assess(l,record).decision!=='WITHIN_PREAGREED_RANGE')fail('AGREE_WEIGHT_CHANGE',409);actuals=actuals.filter(x=>x.line_id!==a.line_id).concat(record);}
 closeWeighing(db,st,o,lines,actuals,fields);
 if(orderedGroup&&fields.status!=='AWAITING_APPROVAL'){
  // Same readiness gate as the ordinary «Готово»: the final order
  // can advance only after all suppliers have reported ready.
  await handOn(db,o,b.vendor_id,fields);
  st.push(q(db,"UPDATE order_groups SET status='READY' WHERE order_id=? AND vendor_id=? AND status=?",o.id,b.vendor_id,orderedGroup.status),guard(db));orderedReady=true;
 }
 }
 else if(b.action==='replace'){if(await manualDispatch(db,o))fail('CUSTOMER_APPROVAL_REQUIRED',409);
 if(!(owner||driver||collector||role==='SUPPLIER')||!['WEIGHING','ASSEMBLING','AWAITING_APPROVAL'].includes(o.status))fail('FORBIDDEN',403);if(role==='SUPPLIER'){if(!Array.isArray(b.items))fail('INVALID_INPUT');for(const l of lines.filter(l=>!own(user,l.vendor_id))){const item=b.items.find(i=>i.product_id===l.product_id);if(!item)b.items.push({product_id:l.product_id,selection:parse(l.quote).selection});else if(JSON.stringify(item.selection)!==JSON.stringify(parse(l.quote).selection))fail('FORBIDDEN',403)}for(const item of b.items){const p=await q(db,'SELECT vendor_id FROM products WHERE id=?',item.product_id).first();if(!p||!own(user,p.vendor_id)&&!lines.some(l=>l.product_id===item.product_id))fail('FORBIDDEN',403)}}const credits=new Map(lines.map(l=>[l.product_id,l.reserved])),basket=await priceBasket(db,{city_id:o.city_id,items:b.items,exact_order_weight:lines.some(l=>parse(l.quote).product.exact_order_weight===true)},credits);fields.proposal=JSON.stringify({id:uuid(),type:'REPLACEMENT',quotes:customerQuotes(basket.lines),total:basket.estimate_minor+o.delivery_fee,maximum_total:basket.maximum_minor+o.delivery_fee});fields.status='AWAITING_APPROVAL';
 }
 else if(['pickup','depart','deliver','handover'].includes(b.action)){
 const forCourier=owner&&!!o.driver_id&&o.driver_id!==user.id;// owner 10.11: «за курьера» when he forgot to press
 if(forCourier)insteadOf='COURIER';
 if(b.action==='pickup'&&!forCourier&&await (await import('./dispatch.mjs')).detailsMissing(db,o))fail('COURIER_DETAILS_REQUIRED',409);// owner 06.11: a dispatcher names the courier and the car first
 const t={pickup:['READY','PICKED_UP'],depart:['PICKED_UP','OUT_FOR_DELIVERY'],deliver:['OUT_FOR_DELIVERY','COMPLETED'],handover:['READY','COMPLETED']}[b.action];if(o.status!==t[0]||!o.actuals)fail('INVALID_TRANSITION',409);if(b.action==='handover'){if(!(owner||controller)||o.fulfillment!=='pickup')fail('FORBIDDEN',403)}else if(!(driver||forCourier)||o.fulfillment!=='delivery')fail('NOT_ASSIGNED',403);
 fields.status=t[1];if(t[1]==='COMPLETED'){for(const row of lines)if(!supplierStockUnknown(parse(row.quote).product))st.push(q(db,'UPDATE products SET stock=stock-?,reserved=reserved-? WHERE id=?',row.reserved,row.reserved,row.product_id),guard(db),q(db,'INSERT INTO inventory(id,product_id,at,actor,delta,reason) VALUES(?,?,?,?,?,?)',uuid(),row.product_id,now(),user.id,-row.reserved,'SALE'));st.push(q(db,'UPDATE slots SET reserved=reserved-1 WHERE city_id=? AND day=? AND minute=?',o.city_id,o.day,o.minute),guard(db));}
 }
 else if(['line_found','line_missing'].includes(b.action)){
 const row=lines.find(l=>l.line_id===b.line_id);if(!row)fail('NOT_FOUND',404);if(!o.confirmed||!['WEIGHING','ASSEMBLING'].includes(o.status)||!(owner||collector||own(user,row.vendor_id)))fail('FORBIDDEN',403);
 const next=b.action==='line_found'?'FOUND':'MISSING';st.push(q(db,'UPDATE order_lines SET availability=? WHERE order_id=? AND line_id=?',next,o.id,row.line_id));
 if(next==='MISSING'){fields.weighing=JSON.stringify(parse(o.weighing,[]).filter(a=>a.line_id!==row.line_id));if(o.actuals){fields.actuals=null;fields.status='WEIGHING';}}
 }
 else if(b.action==='submit_collection'){
 if(!(owner||collector))fail('FORBIDDEN',403);if(o.status!=='ASSEMBLING'||!o.actuals)fail('WEIGHING_REQUIRED',409);if(lines.some(l=>l.availability==='MISSING'))fail('MISSING_LINES',409);
 st.push(q(db,"UPDATE order_groups SET status='READY' WHERE order_id=?",o.id));Object.assign(fields,{status:'CHECKING',collected_by:user.id,collected_at:now(),checked_by:null,checked_at:null});
 }
 else if(b.action==='check_collection'){
 if(!(owner||controller))fail('FORBIDDEN',403);if(o.status!=='CHECKING')fail('INVALID_TRANSITION',409);if(!owner&&o.collected_by===user.id)fail('SELF_CHECK_FORBIDDEN',403);
 Object.assign(fields,{status:'CUSTOMER_REVIEW',checked_by:user.id,checked_at:now()});
 }
 else if(b.action==='return_collection'){
 if(!(owner||controller))fail('FORBIDDEN',403);if(!['CHECKING','CUSTOMER_REVIEW'].includes(o.status))fail('INVALID_TRANSITION',409);
 st.push(q(db,"UPDATE order_groups SET status='PREPARING' WHERE order_id=? AND status='READY'",o.id));Object.assign(fields,{status:'ASSEMBLING',return_reason:text(b.reason,300,true),checked_by:null,checked_at:null,collection_round:(o.collection_round||0)+1});
 }
 else if(b.action==='confirm_phone'){
 if(!(owner||controller))fail('FORBIDDEN',403);if(o.status!=='CUSTOMER_REVIEW')fail('INVALID_TRANSITION',409);text(b.reason,300,true);Object.assign(fields,{status:'READY',customer_confirmed_at:now()});
 }
 else if(b.action==='payment'){
 const advance=firstPrepayDue(o)&&await hasPrepayReceipt(db,o.id); if(!owner||!o.actuals&&!advance||['AWAITING_APPROVAL','CANCELLED'].includes(o.status))fail('FORBIDDEN',403);const amount=integer(b.amount,1,o.total-o.paid),reason=text(b.reason,300,true);fields.paid=o.paid+amount;fields.payment=fields.paid===o.total&&(!advance||!hasWeightedQuote(o))?'PAID':'PARTIAL';st.push(q(db,'INSERT INTO payments(id,order_id,at,actor,amount,currency,command,reason) VALUES(?,?,?,?,?,?,?,?)',uuid(),o.id,now(),user.id,amount,o.currency,ctx.command,reason));
 }
 else if(b.action==='cancel'){
 // Owner 04.11: a buyer may call and cancel even after the courier took the order — the owner can cancel until it is completed.
 if(!owner)fail('FORBIDDEN',403);text(b.reason,300,true);cancelCode=cancelReason(b);for(const l of lines)st.push(q(db,'UPDATE products SET reserved=reserved-? WHERE id=?',rowHold(l),l.product_id),guard(db));st.push(q(db,'UPDATE slots SET reserved=reserved-1 WHERE city_id=? AND day=? AND minute=?',o.city_id,o.day,o.minute),guard(db));fields.status='CANCELLED';if(o.paid)fields.payment='REFUND_REVIEW';
 // «Забота о близких»: отмена заказа программы не освобождает её деньги сама. Доставка уходит в FAILED с пометкой,
 // деньги остаются занятыми до решения оператора (src/subscriptions.mjs, ownerResolve).
 st.push(q(db,"UPDATE subscription_deliveries SET status='FAILED',reason='ORDER_CANCELLED',updated_at=?,version=version+1 WHERE order_id=? AND status='ORDERED'",now(),o.id));
 }else fail('INVALID_ACTION');
 orderUpdate(db,st,o,fields);event(db,st,o.id,user.id,orderedInputs?'WEIGH':b.action.toUpperCase(),{vendor_id:b.vendor_id||null,...(orderedInputs?{actuals:orderedInputs,source:'SUPPLIER_ORDERED_WEIGHT',supplier_ready:orderedReady}:{}),reason:b.reason||'',...(cancelCode?{reason_code:cancelCode}:{}),...(fields.proposal?{proposal:parse(fields.proposal)}:{}),...(b.action==='weigh'?{actuals:b.actuals}:{}),...(b.line_id?{line_id:b.line_id}:{}),...(b.action==='confirm_phone'?{source:'PHONE'}:{}),...(insteadOf?{instead_of:insteadOf}:{}),...(b.action==='assign'?{driver_id:fields.driver_id}:{}),...(b.action==='payment'?{amount:b.amount}:{})});const saved=await saveCommand(db,st,ctx,user,{ok:true,id:o.id,version:o.version+1,...(orderedInputs?{supplier_ready:orderedReady}:{})});
 // owner 11.12: a staff change is final at once — the owner agrees it with the buyer himself (no «за/против» step)
 if(fields.status==='AWAITING_APPROVAL'&&fields.proposal&&!await manualDispatch(db,o)&&await staffFinal(db))return approve(db,{id:o.id,version:o.version+1,proposal_id:parse(fields.proposal).id,approved:true,reason:'без покупателя: договаривается владелец'},user,true);
 return saved;
}
export async function staffFinal(db){try{return (await q(db,"SELECT value FROM app_config WHERE key='staff-changes-final'").first())?.value==='1'}catch{return false}}
export async function approve(db,b,staff=null,force=false){let o,note='';if(staff){const r=await access(db,b.id,staff);// Owner 22.10: the collector agrees a missing item's replacement with the buyer on the phone and records it; weight changes still need the buyer, owner or controller.
 if(!force&&!['OWNER','CONTROLLER'].includes(r.role)&&!(r.role==='COLLECTOR'&&parse(r.o.proposal)?.type==='REPLACEMENT'))fail('FORBIDDEN',403);o=r.o;note=text(b.reason,300,true)}else o=(await access(db,b.id,null,text(b.key,100,true))).o;if(o.status!=='AWAITING_APPROVAL'||o.version!==b.version)fail('STALE_VERSION',409);const proposal=parse(o.proposal);if(proposal?.id!==b.proposal_id||typeof b.approved!=='boolean')fail('INVALID_INPUT');const manualEdit=proposal.type==='OWNER_EDIT';if(manualEdit&&staff)fail('CUSTOMER_APPROVAL_REQUIRED',403);const st=[],fields={proposal:null,status:manualEdit?(proposal.prior_status||'NEW'):'WEIGHING'};
 if(b.approved){if(manualEdit)st.push(q(db,'DELETE FROM procurement_selections WHERE order_id=?',o.id));st.push(fresh(db,o.id,['PERSONAL']));const lines=(await q(db,'SELECT * FROM order_lines WHERE order_id=?',o.id).all()).results;
 if(proposal.type==='WEIGHT'){const evaluation=assessBasket(lines.map(l=>parse(l.quote)),proposal.actuals);if(evaluation.lines.some(l=>l.actual_minor===null))fail('NEW_QUOTE_REQUIRED',409);const total=evaluation.lines.reduce((s,l)=>s+l.actual_minor,0);if(total+o.delivery_fee!==proposal.total)fail('QUOTE_CHANGED',409);Object.assign(fields,stageActual(db,st,o,lines,proposal.actuals,total));if(await simpleFlow(db,o.city_id))await handOn(db,o,null,fields);}
 else {const credits=new Map(lines.map(l=>[l.product_id,l.reserved])),items=proposal.quotes.map(l=>({product_id:l.product_id,selection:l.selection})),basket=manualEdit?await ownerProposalBasket(db,o,items,lines):await priceBasket(db,{city_id:o.city_id,exact_order_weight:proposal.quotes.some(l=>l.product.exact_order_weight===true),items},credits);if(JSON.stringify(customerQuotes(basket.lines))!==JSON.stringify(proposal.quotes))fail('QUOTE_CHANGED',409);
 for(const row of lines)st.push(q(db,'UPDATE products SET reserved=reserved-? WHERE id=?',rowHold(row),row.product_id),guard(db));st.push(q(db,'DELETE FROM order_lines WHERE order_id=?',o.id),q(db,'DELETE FROM order_groups WHERE order_id=?',o.id));
 for(const l of basket.lines)st.push(q(db,'UPDATE products SET reserved=reserved+? WHERE id=? AND active=1 AND version=?',physicalHold(l),l.product_id,l.product_version),guard(db),q(db,'INSERT INTO order_lines(order_id,line_id,product_id,vendor_id,quote,cost,reserved) VALUES(?,?,?,?,?,?,?)',o.id,l.line_id,l.product_id,l.vendor_id,JSON.stringify(l),l.cost,l.reserve));
 for(const v of new Set(basket.lines.map(l=>l.vendor_id)))st.push(q(db,"INSERT INTO order_groups(order_id,vendor_id,status) VALUES(?,?,'WAITING')",o.id,v));const delivery=manualEdit?proposal.delivery_fee:o.delivery_fee,total=basket.estimate_minor+delivery;Object.assign(fields,{quotes:JSON.stringify(customerQuotes(basket.lines)),actuals:null,weighing:null,items_total:basket.estimate_minor,total,maximum_total:basket.maximum_minor+delivery,payment:manualEdit?(o.paid>total?'REFUND_REVIEW':!o.paid?'UNPAID':o.paid===total&&!basket.lines.some(l=>weighted(l.mode))?'PAID':'PARTIAL'):(o.paid?'REFUND_REVIEW':'UNPAID'),...(manualEdit?{delivery_fee:delivery,status:'NEW',confirmed:0,driver_id:null,courier_name:null,courier_car:null,checked_by:null,checked_at:null,collected_by:null,collected_at:null,customer_confirmed_at:null}:{})});
 }}orderUpdate(db,st,o,fields);event(db,st,o.id,staff?staff.id:'CUSTOMER',b.approved?'CHANGE_APPROVED':'CHANGE_REJECTED',{proposal,...(staff?{source:'PHONE',reason:note}:{})});st.push(db.prepare('DELETE FROM guards'));try{await db.batch(st)}catch(e){if(/CHECK|constraint/i.test(e.message))fail('CONFLICT',409);throw e}return staff?{ok:true,id:o.id,version:o.version+1}:orderView(db,o.id,null,b.key);
}
export async function settle(db,b,user){if(!user?.owner)fail('FORBIDDEN',403);const ctx=await commandContext(db,b,user);if(ctx.replay)return ctx.replay;const {o}=await access(db,b.id,user);if(o.status!=='COMPLETED'||o.payment!=='PAID'||o.paid!==o.total)fail('PAYMENT_REQUIRED',409);if(b.costs_confirmed!==true)fail('COSTS_REQUIRED');const keys=['seller_payout','delivery','payment','packaging','gift','tax','marketing','overhead','reserve','other'];let expenses=0;for(const k of keys){if(b.expenses?.[k]===undefined||b.expenses[k]===null)fail('COSTS_REQUIRED');expenses+=integer(b.expenses[k]);}const net=o.total-expenses,required=Math.ceil(o.total/10),state=net>=required?'CLOSED':'SHORTFALL',old=await q(db,'SELECT * FROM settlements WHERE order_id=?',o.id).first();if(old?.state==='CLOSED')fail('SETTLEMENT_CLOSED',409);if((old?.version??0)!==b.version)fail('STALE_VERSION',409);const evidence=text(b.evidence,1000,true),st=[];
 if(old)st.push(q(db,'UPDATE settlements SET expenses=?,total_expenses=?,net=?,state=?,actor=?,at=?,evidence=?,version=version+1 WHERE order_id=? AND version=?',JSON.stringify(b.expenses),expenses,net,state,user.id,now(),evidence,o.id,old.version),guard(db));else st.push(q(db,'INSERT INTO settlements(order_id,expenses,total_expenses,net,required_net,state,actor,at,evidence,version) VALUES(?,?,?,?,?,?,?,?,?,1)',o.id,JSON.stringify(b.expenses),expenses,net,required,state,user.id,now(),evidence));event(db,st,o.id,user.id,'SETTLEMENT',{state,net});return saveCommand(db,st,ctx,user,{state,net,required_net:required,version:(old?.version??0)+1});}
export async function inventoryAction(db,b,user){const p=await q(db,'SELECT * FROM products WHERE id=?',b.product_id).first();if(!p||!own(user,p.vendor_id,['ADMIN','STAFF']))fail('FORBIDDEN',403);if(supplierStockUnknown(parse(p.profile,{})))fail('INVALID_ACTION',409);const ctx=await commandContext(db,b,user);if(ctx.replay)return ctx.replay;if(integer(b.version)!==p.version)fail('STALE_VERSION',409);const delta=integer(b.quantity,1),sign=b.action==='receipt'?1:b.action==='loss'?-1:0;if(!sign)fail('INVALID_ACTION');const reason=text(b.reason,300,true),st=[q(db,'UPDATE products SET stock=stock+?,version=version+1 WHERE id=? AND version=?',delta*sign,p.id,p.version),guard(db),q(db,'INSERT INTO inventory(id,product_id,at,actor,delta,reason) VALUES(?,?,?,?,?,?)',uuid(),p.id,now(),user.id,delta*sign,reason)];return saveCommand(db,st,ctx,user,{ok:true});}
export async function confirmCollection(db,b){const {o}=await access(db,b.id,null,text(b.key,100,true));if(typeof b.accepted!=='boolean')fail('INVALID_INPUT');
 if(b.accepted&&o.customer_confirmed_at&&o.version===b.version+1)return orderView(db,o.id,null,b.key);if(o.status!=='CUSTOMER_REVIEW'||o.version!==b.version)fail('STALE_VERSION',409);
 const st=[],fields=b.accepted?{status:'READY',customer_confirmed_at:now()}:{status:'ASSEMBLING',return_reason:text(b.reason,300,true),checked_by:null,checked_at:null,collection_round:(o.collection_round||0)+1};
 if(!b.accepted)st.push(q(db,"UPDATE order_groups SET status='PREPARING' WHERE order_id=? AND status='READY'",o.id));
 orderUpdate(db,st,o,fields);event(db,st,o.id,'CUSTOMER',b.accepted?'CUSTOMER_CONFIRMED':'CUSTOMER_DISPUTED',{source:'CUSTOMER',reason:b.accepted?'':fields.return_reason});st.push(db.prepare('DELETE FROM guards'));
 try{await db.batch(st)}catch(e){if(/CHECK|constraint/i.test(e.message))fail('CONFLICT',409);throw e}return orderView(db,o.id,null,b.key);
}
