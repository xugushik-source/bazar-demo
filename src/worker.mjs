import {sendProcurementConfirmation}from './supplier-check.mjs';import {telegramCall}from './telegram.mjs';
import {saveProcurementOffer,confirmProcurementOffers,procurementOfferList,saveProcurementTariff,saveProcurementRoute,procurementOptions,selectProcurement} from './procurement.mjs';
import {manualDispatch}from './manual-dispatch.mjs';import {capability,ownerProposalPreview}from './commerce.mjs';
import {roundOptPrice}from '../public/opt-price.js';
import {prepayVisibleSql} from './order-prepay.mjs';
import { ownerRecovery } from './owner-recovery.mjs';
import {receivingCardCities,receivingCardsConfigured,manageReceivingCards,cardsForTransferOrder} from './receiving-cards.mjs';
import {newDollRequest,dollRequests,dollPhoto,dollStatus,notifyDollRequest} from './doll-requests.mjs';
import {salesReport}from './sales-report.mjs';
import {phoneAPI} from './phone-operator.mjs';
import {createOrderShare,redeemOrderShare,selectSharedPayment} from './order-share.mjs';
import {advertising,saveAdvertising}from './advertising.mjs';import {sourceReport}from './sources.mjs';import {recordHit}from './traffic.mjs';import {customerBase,marketingOptOut,customersCsv}from './customers.mjs';import {priceSheet,sheetKey}from './price-sheet.mjs';import {setFirstOrderFree}from './first-order.mjs';
import {listPromotions,savePromotion,referralInfo,referralManage}from './promotions.mjs';
import {configured,telegramWebhook,telegramManage,botInvite,drainTelegram,notifyStatement,notifyPayment,careNow}from './telegram.mjs';import {botDomain}from './supplier-bot.mjs';import {savePhoto,listPhotos,photoFile}from './order-photos.mjs';
import {courierSummary,shift,cashReport,cashReview,remit}from './couriers.mjs';
import {ledgerView,fixDay,answerDay,payVendor,reversePayment,resendPayment,resendStatement}from './vendor-ledger.mjs';
import {publicAPI}from './public-api.mjs';
import {catalogAdmin}from './catalog-admin.mjs';
import {weightPrice} from './weight-policy.mjs';
import {access,q,parse,own,catalog,slots,priceBasket,customerQuotes,createOrder,orderView,action,approve,settle,inventoryAction,clock,confirmCollection,deliveryFee,hasWholesale} from './commerce.mjs';
import {Problem,fail,text,integer,uuid,token,sha,passwordHash,constant,userSession,now,teamOf} from './security.mjs';
import config from './config.mjs';
import {subscriptionApi} from './subscriptions.mjs';import {wsImage} from './wholesale-public.mjs';import {wholesaleManage} from './wholesale.mjs';
import {operatorTasks} from './notifications.mjs';
import {deliveryPlan} from './plan.mjs';
import {syncStatus} from './sheets-sync.mjs';
import {zones} from './zones.mjs';
import {dispatchBoard,assignMany} from './dispatch-board.mjs';import {cachedCatalog} from './db-guard.mjs';import {orderViews}from './order-batch.mjs';import {ordersFingerprint,orderFingerprint}from './fingerprint.mjs';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'};
const STAFF_DOMAIN='@staff.bazar.local';
const reply=(value,status=200,extra={})=>new Response(JSON.stringify(value),{status,headers:{...headers,...extra}});
async function readDollBody(req,max){
 const reader=req.body?.getReader();if(!reader)return '';
 const decoder=new TextDecoder(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
  if(size>max){await reader.cancel().catch(()=>{});fail('PAYLOAD_TOO_LARGE',413);}
  chunks.push(decoder.decode(value,{stream:true}));}
  chunks.push(decoder.decode());return chunks.join('');
 }finally{reader.releaseLock();}
}
async function body(req){if(req.method!=='POST')return null;const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('X-Bazar-CSRF')!=='1')fail('FORBIDDEN',403);if(!req.headers.get('content-type')?.includes('application/json'))fail('INVALID_INPUT');const path=new URL(req.url).pathname, max=path==='/api/doll-requests'?600000:['/api/manage/photo','/api/order/receipt'].includes(path)?1600000:65536;if(Number(req.headers.get('content-length'))>max)fail('PAYLOAD_TOO_LARGE',413);const raw=path==='/api/doll-requests'?await readDollBody(req,max):await req.text();if(new TextEncoder().encode(raw).length>max)fail('PAYLOAD_TOO_LARGE',413);let b;try{b=JSON.parse(raw)}catch{fail('INVALID_INPUT')}if(!b||typeof b!=='object'||Array.isArray(b))fail('INVALID_INPUT');return b;}
function staffPassword(v){const p=text(v,200,true);if(p.length<6)fail('PASSWORD_TOO_SHORT');return p}
async function login(req,db,b){let email=text(b.email,200,true).toLowerCase();if(!email.includes('@'))email+=STAFF_DOMAIN;const password=text(b.password,200,true),limit=await sha((req.headers.get('CF-Connecting-IP')||'local')+email),account=await sha('account:'+email),at=Date.now();for(const [key,max] of [[limit,10],[account,30]]){const rate=await q(db,'SELECT * FROM auth_limits WHERE key=?',key).first();if(rate&&rate.expires>at&&rate.attempts>=max)fail('RATE_LIMITED',429)}for(const [key,ttl] of [[limit,15*60000],[account,3600000]])await q(db,'INSERT INTO auth_limits(key,attempts,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN expires>? THEN attempts+1 ELSE 1 END,expires=CASE WHEN expires>? THEN expires ELSE excluded.expires END',key,at+ttl,at,at).run();const u=await q(db,'SELECT * FROM users WHERE email=? AND active=1',email).first();const salt=u?.salt||'dummy-salt-for-constant-login-work';if(!constant(await passwordHash(password,salt),u?.hash||'none'))fail('INVALID_LOGIN',401);const value=token();await q(db,'INSERT INTO sessions(hash,user_id,expires) VALUES(?,?,?)',await sha(value),u.id,at+8*3600000).run();await q(db,'DELETE FROM auth_limits WHERE key IN(?,?)',limit,account).run();return reply({ok:true},200,{'Set-Cookie':`bazar_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${new URL(req.url).protocol==='https:'?'; Secure':''}`});}
export async function handle(req,env,ctx){try{
 const url=new URL(req.url),p=url.pathname,db=env.DB;if(p==='/api/telegram/webhook')return await telegramWebhook(req,env);if(p==='/api/health'){let collection=false;try{collection=!!db&&!!await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='team_roles'").first()}catch{}return reply({ok:true,brand:'BAZAR',operationsVersion:2,demo:config.demo,database:!!db,collection,telegram:configured(env),googleSheets:false});}if(!db)fail('DATABASE_UNAVAILABLE',503);
 const b=await body(req);
 if(p==='/api/doll-requests/status'&&req.method==='GET'){const installed=await q(db,"SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('doll_requests','doll_request_photos')").first();const ready=installed?.n===2;return reply({ready},ready?200:503);}
 if(p==='/api/doll-requests'&&b){const r=await newDollRequest(db,req,b);if(r.created&&ctx?.waitUntil)ctx.waitUntil(notifyDollRequest(db,env,r.id).catch(()=>{}));return reply({ok:true,id:r.id,status:'NEW'},r.created?201:200);}
 const user=env.PRIVATE_SITES_SESSION?await env.PRIVATE_SITES_SESSION(req,db):await userSession(req,db);
 if(b&&(p==='/api/manage/owner-recovery/send'||p==='/api/manage/owner-recovery/finish'))return reply(await ownerRecovery(req,env,user,b,p.endsWith('/send')?'send':'finish'));
 if(p==='/api/manage/doll-requests'&&req.method==='GET')return reply(await dollRequests(db,user,url.searchParams.get('cursor')));
 if(p==='/api/manage/doll-request-photo'&&req.method==='GET')return await dollPhoto(db,user,url.searchParams.get('id'));
 if(p==='/api/manage/doll-requests/status'&&b)return reply(await dollStatus(db,user,b));
 if(p==='/api/bootstrap'&&req.method==='GET')return reply({brand:config.brand,contact:{phone:config.phone,address:config.address},demo:config.demo,advertising:await advertising(db),cities:(await db.prepare('SELECT * FROM cities WHERE active=1 ORDER BY id').all()).results.map(c=>({...c,names:parse(c.names)})),user,manual_card_transfer_cities:await receivingCardCities(db,env),voice_order:await manualDispatch(db),manual_dispatch:!!user?.owner&&await manualDispatch(db),integrations:{telegram:configured(env)?'CONFIGURED':'DISABLED',googleSheets:'DISABLED',acquiring:false}});
 if(p==='/api/delivery-zones'&&req.method==='GET'){const c=await q(db,'SELECT id,delivery_fee FROM cities WHERE id=? AND active=1',url.searchParams.get('city')).first();if(!c)fail('NOT_FOUND',404);return reply({delivery_fee:c.delivery_fee,zones:(zones[c.id]||[]).map(z=>({...z,free_from:null}))});}
 if(p==='/api/catalog'&&req.method==='GET')return reply(await cachedCatalog(db,'c:delivery-dec25:'+url.searchParams.get('city')+':'+clock('Asia/Tbilisi').day+':'+(await manualDispatch(db)?'manual':'classic'),()=>catalog(db,url.searchParams.get('city'))));
 if(p==='/api/slots'&&req.method==='GET')return reply(await slots(db,url.searchParams.get('city'),url.searchParams.get('day'),url.searchParams.get('products')||'',url.searchParams.get('lead')||0));
 if(p==='/api/promotions'&&req.method==='GET')return reply(await listPromotions(db,url.searchParams.get('city')));
 if(p==='/api/manage/order/share'&&b)return reply(await createOrderShare(db,user,b));
 if(p==='/api/manage/order/proposal-preview'&&b)return reply(await ownerProposalPreview(db,b,user));
 if(p==='/api/manage/order/customer-view'&&b){if(!user?.owner)fail('FORBIDDEN',403);const {o}=await access(db,b.id,user);return reply(await orderView(db,o.id,null,await capability(db,o.id)));}
 if(p==='/api/order/share'&&b)return reply(await redeemOrderShare(db,b));
 if(p==='/api/order/shared-payment'&&b)return reply(await selectSharedPayment(db,b,city=>receivingCardsConfigured(db,env,city)));
 if(p==='/api/order/referral'&&b)return reply(await referralInfo(db,b));
 if(p==='/api/sheet/history.tsv'&&req.method==='GET')return new Response(await (await import('./price-journal.mjs')).historySheet(db,url.searchParams.get('key'),url.searchParams.get('days')),{headers:{'Content-Type':'text/tab-separated-values; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'}});if(p==='/api/sheet/prices.tsv'&&req.method==='GET')return new Response(await priceSheet(db,url.searchParams.get('key')),{headers:{'Content-Type':'text/tab-separated-values; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
 if(p==='/api/quote'&&b){const quote=await priceBasket(db,b),fee=deliveryFee(quote.city,b.fulfillment,quote.estimate_minor,b.zone,hasWholesale(quote.lines));if(!['pickup','delivery'].includes(b.fulfillment))fail('INVALID_INPUT');return reply({quotes:customerQuotes(quote.lines),items_total:quote.estimate_minor,total:quote.estimate_minor+fee,maximum_total:quote.maximum_minor+fee,delivery_fee:fee,currency:quote.city.currency});}
 if(p==='/api/order/telegram'&&b)return reply(await botInvite(db,b,null,env,true));
 if(p==='/api/orders'&&b)return reply(await createOrder(db,b,null,city=>receivingCardsConfigured(db,env,city)),201);
 if(p==='/api/order/receiving-cards'){
  if(!b)fail('METHOD_NOT_ALLOWED',405);
  if(typeof b.key!=='string'||!/^([0-9a-f]{64})$/.test(b.key))fail('NOT_FOUND',404);
  const {o}=await access(db,b.id,null,b.key);
  return reply(await cardsForTransferOrder(db,env,o));
 }
 if(p==='/api/manage/receiving-cards'){
  if(!user)fail('LOGIN_REQUIRED',401);if(!user.owner)fail('FORBIDDEN',403);
  if(req.method!=='GET'&&!b)fail('METHOD_NOT_ALLOWED',405);
  const city=url.searchParams.get('city');
  if(b&&city&&b.city_id&&city!==b.city_id)fail('INVALID_INPUT');
  return reply(await manageReceivingCards(db,env,b?.city_id??city,b));
 }
 if(p==='/api/hit'&&b)return reply(await recordHit(db,b));
 if(p==='/api/order/view'&&b){const fp=await orderFingerprint(db,b.id,user,b.key);if(b.fp&&b.fp===fp)return reply({unchanged:true,fp});const v=await orderView(db,b.id,user,b.key);v.fp=fp;return reply(v)}if(p==='/api/order/receipt'&&b)return reply(await savePhoto(db,env,{...b,kind:'RECEIPT'},null,text(b.key,100,true)));if(p==='/api/manage/photo'&&b)return reply(await savePhoto(db,env,{...b,kind:'COLLECTED'},user));if(p==='/api/manage/photos'&&req.method==='GET')return reply(await listPhotos(db,url.searchParams.get('order'),user));if(p==='/api/manage/photo-file'&&req.method==='GET')return await photoFile(db,env,url.searchParams.get('id'),user);
 if(p==='/api/order/approve'&&b)return reply(await approve(db,b));
 if(p==='/api/order/confirm'&&b)return reply(await confirmCollection(db,b));
 if(p==='/api/login'&&b)return await login(req,db,b);
 if(p==='/api/logout'&&b){const cookie=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('bazar_session='))?.slice(14);if(cookie)await q(db,'DELETE FROM sessions WHERE hash=?',await sha(cookie)).run();return reply({ok:true},200,{'Set-Cookie':'bazar_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});}
 if(p==='/api/join'&&b){const invite=await q(db,'SELECT * FROM invites WHERE hash=? AND used=0 AND expires>?',await sha(text(b.invite,100,true)),Date.now()).first();if(!invite)fail('INVALID_INVITE',409);const password=text(b.password,200,true);if(password.length<12)fail('PASSWORD_TOO_SHORT');const id=uuid(),salt=token(),email=text(b.email,200,true).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('INVALID_INPUT');const account=q(db,'INSERT INTO users(id,email,name,hash,salt) VALUES(?,?,?,?,?)',id,email,text(b.name,100,true),await passwordHash(password,salt),salt);
 await db.batch([q(db,'UPDATE invites SET used=1 WHERE hash=? AND used=0',invite.hash),db.prepare('INSERT INTO guards(value) VALUES(changes())'),account,q(db,'INSERT INTO memberships(user_id,vendor_id,role) VALUES(?,?,?)',id,invite.vendor_id,invite.role),db.prepare('DELETE FROM guards')]);return reply({ok:true});}
 if(p.startsWith('/api/manage/dispatch/v2/')){if(!user)fail('LOGIN_REQUIRED',401);const sub=p.split('/').pop();if(sub==='offers'&&req.method==='GET')return reply(await procurementOfferList(db,Object.fromEntries(url.searchParams),user));if(!b)fail('METHOD_NOT_ALLOWED',405);if(sub==='offer')return reply(await saveProcurementOffer(db,b,user));if(sub==='offer-confirm')return reply(await confirmProcurementOffers(db,b,user));if(sub==='offer-send')return reply(await sendProcurementConfirmation(db,env,telegramCall,b,user));if(sub==='tariff')return reply(await saveProcurementTariff(db,b,user));if(sub==='route')return reply(await saveProcurementRoute(db,b,user));if(sub==='options')return reply(await procurementOptions(db,b,user));if(sub==='select')return reply(await selectProcurement(db,b,user));fail('NOT_FOUND',404)}
 if(p==='/api/manage/dispatch/board'||p==='/api/manage/dispatch/assign'){if(!user)fail('LOGIN_REQUIRED',401);if(!user.owner)fail('FORBIDDEN',403);
   if(p==='/api/manage/dispatch/board')return reply(await dispatchBoard(db,b||{}));
   return reply(await assignMany(db,b||{},user))}
 if(p==='/api/manage/sheet-sync'){if(!user)fail('LOGIN_REQUIRED',401);if(!user.owner)fail('FORBIDDEN',403);return reply(await syncStatus(db,env))}
 if(p==='/api/manage/subscriptions/plan'){if(!user)fail('LOGIN_REQUIRED',401);if(!user.owner)fail('FORBIDDEN',403);return reply(await deliveryPlan(db,{from:b?.from,to:b?.to,today:clock('Asia/Tbilisi').day}))}
 if(p==='/api/manage/subscriptions/tasks'){if(!user)fail('LOGIN_REQUIRED',401);if(!user.owner)fail('FORBIDDEN',403);return reply({tasks:await operatorTasks(db)})}
 if(p==='/api/ws/image'&&req.method==='GET'){const im=await wsImage(db,url.searchParams.get('id'));if(!im)fail('NOT_FOUND',404);return new Response(im.bytes,{headers:{'Content-Type':im.mime,'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}})}
 if(p.startsWith('/api/manage/wholesale')){if(!user)fail('LOGIN_REQUIRED',401);if(!user.owner)fail('FORBIDDEN',403);return reply(await wholesaleManage(db,p,b||{},user))}
 if(p.startsWith('/api/subscriptions')||p.startsWith('/api/manage/subscriptions')){const r=await subscriptionApi(db,p,b,user);return reply(r.body,r.status)}
 if(p.startsWith('/api/manage/')){
 if(!user)fail('LOGIN_REQUIRED',401);
 if(p.startsWith('/api/manage/phone/'))return reply(await phoneAPI(db,p.split('/').pop(),b||Object.fromEntries(url.searchParams),user));
 if(p==='/api/manage/advertising'&&req.method==='GET'){if(!user.owner)fail('FORBIDDEN',403);return reply(await advertising(db,true))}
 if(p==='/api/manage/advertising'&&b)return reply(await saveAdvertising(db,b,user));
 if(p.startsWith('/api/manage/telegram/')){if(p.split('/').pop()==='status'?req.method!=='GET':!b)fail('METHOD_NOT_ALLOWED',405);return reply(await telegramManage(db,b,user,env,p.split('/').pop(),url.origin));}
 if(p==='/api/manage/promotions'&&req.method==='GET'){if(!user.owner)fail('FORBIDDEN',403);return reply(await listPromotions(db,url.searchParams.get('city'),true))}
 if(p==='/api/manage/promotion'&&b)return reply(await savePromotion(db,b,user));
 if(p.startsWith('/api/manage/referral/')){if(p.split('/').pop()==='status'?req.method!=='GET':!b)fail('METHOD_NOT_ALLOWED',405);return reply(await referralManage(db,b,user,p.split('/').pop()));}
 if(p==='/api/manage/sheet'){if(!user.owner)fail('FORBIDDEN',403);const key=await sheetKey(db,req.method==='POST'&&b?.rotate===true);return reply({url:new URL(req.url).origin+'/api/sheet/prices.tsv?key='+key})}
 if(p==='/api/manage/first-order'&&b)return reply(await setFirstOrderFree(db,user,b));
 if(p==='/api/manage/customers'&&req.method==='GET'){if(!user.owner)fail('FORBIDDEN',403);return reply(await customerBase(db,url.searchParams.get('city')))}
 if(p==='/api/manage/customers.csv'&&req.method==='GET'){if(!user.owner)fail('FORBIDDEN',403);return new Response(customersCsv((await customerBase(db,url.searchParams.get('city'))).customers),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="bazar-customers.csv"','Cache-Control':'no-store','X-Robots-Tag':'noindex'}})}
 if(p==='/api/manage/customers/optout'&&b)return reply(await marketingOptOut(db,b,user));
 if(p==='/api/manage/sources'&&req.method==='GET'){if(!user.owner)fail('FORBIDDEN',403);const days=Math.min(365,Math.max(1,Number(url.searchParams.get('days'))||30));return reply(await sourceReport(db,url.searchParams.get('city'),days))}
 if(p==='/api/manage/operations'&&req.method==='GET'){if(!user.owner)fail('FORBIDDEN',403);const city=url.searchParams.get('city');return reply({events:(await q(db,'SELECT e.*,o.city_id FROM events e JOIN orders o ON o.id=e.order_id WHERE o.city_id=? ORDER BY e.at DESC LIMIT 200',city).all()).results,audit:(await db.prepare('SELECT * FROM operations_audit ORDER BY at DESC LIMIT 100').all()).results,customers:(await q(db,"SELECT json_extract(customer,'$.phone') phone,json_extract(customer,'$.name') name,COUNT(*) orders,SUM(CASE WHEN status='COMPLETED' THEN total ELSE 0 END) revenue FROM orders WHERE city_id=? GROUP BY json_extract(customer,'$.phone') ORDER BY MAX(created_at) DESC LIMIT 200",city).all()).results,payments:(await q(db,'SELECT p.* FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.city_id=? ORDER BY p.at DESC LIMIT 200',city).all()).results})}
 if(p==='/api/manage/couriers'&&req.method==='GET')return reply(await courierSummary(db,user,url.searchParams.get('city')));
 if(p==='/api/manage/shift'&&b)return reply(await shift(db,b,user));
 if(p==='/api/manage/cash/report'&&b)return reply(await cashReport(db,b,user));
 if(p==='/api/manage/cash/review'&&b)return reply(await cashReview(db,b,user));
 if(p==='/api/manage/cash/remit'&&b)return reply(await remit(db,b,user));
 if(p==='/api/manage/ledger'&&req.method==='GET')return reply(await ledgerView(db,user,url.searchParams.get('city')));
 if(p==='/api/manage/ledger/fix'&&b){const r=await fixDay(db,b,user);if(configured(env))await notifyStatement(db,env,r.id).catch(()=>{});return reply(r)}
 if(p==='/api/manage/ledger/answer'&&b)return reply(await answerDay(db,b,user));
 if(p==='/api/manage/ledger/pay'&&b){const r=await payVendor(db,b,user);if(configured(env)&&r.id)await notifyPayment(db,env,r.id).catch(()=>{});return reply(r)}
 if(p==='/api/manage/ledger/resend-statement'&&b){const r=await resendStatement(db,b,user);let sent=0;if(configured(env))sent=(await notifyStatement(db,env,r.id).catch(()=>({sent:0}))).sent;return reply({ok:true,sent})}
 if(p==='/api/manage/ledger/resend'&&b){const r=await resendPayment(db,b,user);let sent=0;if(configured(env))sent=(await notifyPayment(db,env,r.id).catch(()=>({sent:0}))).sent;return reply({ok:true,sent})}
 if(p==='/api/manage/ledger/reverse'&&b)return reply(await reversePayment(db,b,user));
 if(p==='/api/manage/action'&&b)return reply(await action(db,b,user));
 if(p==='/api/manage/approve-phone'&&b)return reply(await approve(db,b,user));
 if(p==='/api/manage/inventory'&&b)return reply(await inventoryAction(db,b,user));
 if(p==='/api/manage/settle'&&b)return reply(await settle(db,b,user));
 if(p==='/api/manage/orders'&&req.method==='GET'){const city=url.searchParams.get('city'),fp=await ordersFingerprint(db,city);if(url.searchParams.get('fp')&&url.searchParams.get('fp')===fp)return reply({unchanged:true,fp});const rows=(await q(db,`SELECT o.id FROM orders o WHERE o.city_id=? AND ${user?.owner?'1':prepayVisibleSql} ORDER BY o.created_at DESC LIMIT 200`,city).all()).results,result=[];for(const v of await orderViews(db,rows.map(r=>r.id),user)){if(v.error){if(!(v.error instanceof Problem)||v.error.code!=='FORBIDDEN')throw v.error}else if(v.confirmed||['OWNER','CONTROLLER','COLLECTOR','CUSTOMER'].includes(v.role))result.push(v)}return reply({orders:result,fp});}
 if(p==='/api/manage/catalog'&&req.method==='GET'){const data=await catalog(db,url.searchParams.get('city'));const rows=(await q(db,'SELECT p.* FROM products p JOIN vendors v ON v.id=p.vendor_id WHERE v.city_id=? ORDER BY p.id',data.city.id).all()).results.filter(p=>own(user,p.vendor_id,['ADMIN','STAFF']));return reply({...data,products:rows.map(p=>({...p,names:parse(p.names),profile:parse(p.profile)}))});}
 if(p==='/api/manage/city/create'&&b)return reply(await catalogAdmin(db,b,user,'city'));
 if(p==='/api/manage/vendor/create'&&b)return reply(await catalogAdmin(db,b,user,'vendor'));
 if(p==='/api/manage/category/create'&&b)return reply(await catalogAdmin(db,b,user,'category'));
 if(p==='/api/manage/product/create'&&b)return reply(await catalogAdmin(db,b,user,'product'));
 if(p==='/api/manage/product'&&b){const product=await q(db,'SELECT * FROM products WHERE id=?',b.id).first();if(!product||!own(user,product.vendor_id,['ADMIN']))fail('FORBIDDEN',403);const names={};for(const l of ['ru','hy','ka'])names[l]=text(b.names?.[l],120,true);if(product.version!==b.version)fail('STALE_VERSION',409);await db.batch([q(db,'UPDATE products SET names=?,price=?,cost=?,active=?,version=version+1 WHERE id=? AND version=?',JSON.stringify(names),(product.category==='opt'||parse(product.profile,{})?.ws)?roundOptPrice(integer(b.price)):integer(b.price),b.cost===null?null:integer(b.cost),b.active===true?1:0,product.id,product.version),db.prepare('INSERT INTO guards(value) VALUES(changes())'),q(db,'INSERT INTO inventory(id,product_id,at,actor,delta,reason) VALUES(?,?,?,?,0,?)',uuid(),product.id,now(),user.id,'CATALOG: '+text(b.reason,300,true)),db.prepare('DELETE FROM guards')]);return reply({ok:true});}
 if(p==='/api/manage/team'&&req.method==='GET'){if(!user.owner)fail('FORBIDDEN',403);let team=[];try{team=(await db.prepare('SELECT t.user_id,t.city_id,t.role,t.created_at,u.name,u.email,replace(u.email,\''+STAFF_DOMAIN+'\',\'\') login,EXISTS(SELECT 1 FROM tg_identities i WHERE i.user_id=u.id) linked FROM team_roles t JOIN users u ON u.id=t.user_id AND u.active=1 ORDER BY t.city_id,t.role,u.name').all()).results}catch{}return reply({members:(await db.prepare('SELECT u.id,u.name,u.email,u.active,m.vendor_id,m.role FROM users u LEFT JOIN memberships m ON m.user_id=u.id ORDER BY u.name').all()).results,team});}
 // Collector/controller accounts are created by the owner, who sets the password and hands it over; staff cannot change it.
 if(p==='/api/manage/team/create'&&b){if(!user.owner||!['COLLECTOR','CONTROLLER'].includes(b.role))fail('FORBIDDEN',403);if(!await q(db,'SELECT id FROM cities WHERE id=? AND active=1',b.city_id).first())fail('NOT_FOUND',404);const login=text(b.login,40,true).toLowerCase();if(!/^[a-z0-9._-]{2,40}$/.test(login))fail('INVALID_LOGIN_NAME');const email=login+STAFF_DOMAIN,password=staffPassword(b.password),salt=token(),old=await q(db,'SELECT * FROM users WHERE email=?',email).first();if(old?.active)fail('LOGIN_TAKEN',409);const id=old?.id||uuid(),hash=await passwordHash(password,salt),name=text(b.name,100,true);
 await db.batch([old?q(db,'UPDATE users SET name=?,hash=?,salt=?,active=1 WHERE id=? AND active=0',name,hash,salt,id):q(db,'INSERT INTO users(id,email,name,hash,salt) VALUES(?,?,?,?,?)',id,email,name,hash,salt),q(db,'DELETE FROM team_roles WHERE user_id=?',id),q(db,'INSERT INTO team_roles(user_id,city_id,role,created_by,created_at) VALUES(?,?,?,?,?)',id,b.city_id,b.role,user.id,now())]);return reply({ok:true,id,login});}
 if(p==='/api/manage/team/password'&&b){if(!user.owner)fail('FORBIDDEN',403);const target=await q(db,'SELECT u.id FROM users u JOIN team_roles t ON t.user_id=u.id WHERE u.id=? AND u.owner=0 AND u.active=1',b.user_id).first();if(!target)fail('NOT_FOUND',404);const salt=token();await db.batch([q(db,'UPDATE users SET hash=?,salt=? WHERE id=?',await passwordHash(staffPassword(b.password),salt),salt,target.id),q(db,'DELETE FROM sessions WHERE user_id=?',target.id)]);return reply({ok:true});}
 if(p==='/api/manage/team/revoke'&&b){if(!user.owner||b.user_id===user.id)fail('FORBIDDEN',403);await db.batch([q(db,'DELETE FROM team_roles WHERE user_id=? AND city_id=?',b.user_id,b.city_id),q(db,"UPDATE users SET active=0 WHERE id=? AND owner=0 AND email LIKE '%'||?",b.user_id,STAFF_DOMAIN),q(db,'DELETE FROM sessions WHERE user_id=?',b.user_id)]);return reply({ok:true});}
 if(p==='/api/manage/invite'&&b){if(!user.owner||!['ADMIN','STAFF','SUPPLIER','DRIVER'].includes(b.role))fail('FORBIDDEN',403);if(!await q(db,'SELECT id FROM vendors WHERE id=?',b.vendor_id).first())fail('NOT_FOUND',404);const invite=token();await q(db,'INSERT INTO invites(hash,vendor_id,role,expires) VALUES(?,?,?,?)',await sha(invite),b.vendor_id,b.role,Date.now()+86400000).run();return reply({invite,expires_in:86400});}
 if(p==='/api/manage/revoke'&&b){if(!user.owner||b.user_id===user.id)fail('FORBIDDEN',403);await db.batch([q(db,'DELETE FROM memberships WHERE user_id=? AND vendor_id=?',b.user_id,b.vendor_id),q(db,'DELETE FROM sessions WHERE user_id=?',b.user_id),q(db,"UPDATE users SET active=0 WHERE id=? AND email LIKE '%'||?",b.user_id,botDomain)]);return reply({ok:true});}
 if(p==='/api/manage/sales'&&req.method==='GET'){if(!user.owner)fail('FORBIDDEN',403);return reply(await salesReport(db,url.searchParams.get('city'),{from:url.searchParams.get('from'),to:url.searchParams.get('to')}))}
 if(p==='/api/manage/summary'&&req.method==='GET'){if(!user.owner)fail('FORBIDDEN',403);const city=url.searchParams.get('city'),paid=await q(db,"SELECT COUNT(*) AS orders,COALESCE(SUM(CASE WHEN status='COMPLETED' THEN total ELSE 0 END),0) AS revenue,COALESCE(SUM(paid),0) AS received,COALESCE(SUM(CASE WHEN status='COMPLETED' THEN total-paid ELSE 0 END),0) AS debt FROM orders WHERE city_id=?",city).first();const costRows=(await q(db,"SELECT l.cost,l.reserved,json_extract(l.quote,'$.mode') AS mode FROM order_lines l JOIN orders o ON o.id=l.order_id WHERE o.city_id=? AND o.status='COMPLETED'",city).all()).results;const costs={unknown:costRows.some(r=>r.cost===null),cost:costRows.reduce((n,r)=>n+(r.cost===null?0:['WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED'].includes(r.mode)?weightPrice(r.cost,r.reserved):r.cost*r.reserved),0)};const recent=(await q(db,"SELECT date(updated_at,'+4 hours') AS day,SUM(total) AS revenue,COUNT(*) AS orders FROM orders WHERE city_id=? AND status='COMPLETED' GROUP BY day ORDER BY day DESC LIMIT 30",city).all()).results;return reply({...paid,cost:costs.unknown?null:costs.cost,gross_profit:costs.unknown?null:paid.revenue-costs.cost,expenses:(await q(db,'SELECT COALESCE(SUM(amount),0) AS amount FROM expenses WHERE city_id=?',city).first()).amount,settlements:(await q(db,'SELECT s.* FROM settlements s JOIN orders o ON o.id=s.order_id WHERE o.city_id=?',city).all()).results,history:recent,queued:(await db.prepare('SELECT COUNT(*) AS count FROM outbox').first()).count});}
 if(p==='/api/manage/expense'&&b){if(!user.owner)fail('FORBIDDEN',403);const fp=await sha(JSON.stringify(b)),old=await q(db,'SELECT * FROM commands WHERE id=?',text(b.command,80,true)).first();if(old){if(old.fingerprint!==fp||old.actor!==user.id)fail('IDEMPOTENCY_CONFLICT',409);return reply(parse(old.result));}const result={ok:true};await db.batch([q(db,'INSERT INTO expenses(id,city_id,at,actor,amount,category,reason,command) VALUES(?,?,?,?,?,?,?,?)',uuid(),text(b.city_id,80,true),now(),user.id,integer(b.amount,1),text(b.category,60,true),text(b.reason,300,true),b.command),q(db,'INSERT INTO commands(id,actor,fingerprint,result) VALUES(?,?,?,?)',b.command,user.id,fp,JSON.stringify(result))]);return reply(result);}
 }
 fail('NOT_FOUND',404);
 }catch(e){if(e instanceof Problem)return reply({error:e.code},e.status);if(/CHECK|UNIQUE|constraint/i.test(e.message||''))return reply({error:'CONFLICT'},409);return reply({error:'SERVER_ERROR'},500);}}
export default {async fetch(req,env,ctx){if(new URL(req.url).pathname.startsWith('/api/')){const r=await publicAPI(req,env,(r,e)=>handle(r,e,ctx));if(configured(env)&&ctx?.waitUntil){ctx.waitUntil(drainTelegram(env,new URL(req.url).origin).catch(()=>{}));if(req.method==='POST'&&new URL(req.url).pathname.startsWith('/api/subscriptions'))ctx.waitUntil(careNow(env).catch(()=>{}))}return r;}return env.ASSETS.fetch(req)}};
