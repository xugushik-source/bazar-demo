import {q,parse,capability,access} from './commerce.mjs';
import {fail,token,sha,now} from './security.mjs';

const prefix='order-share:';
const validToken=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const validId=s=>typeof s==='string'&&/^BZ-[0-9A-F]{14}$/.test(s);

export async function createOrderShare(db,user,b){
 if(!user?.owner)fail('FORBIDDEN',403);
 if(!validId(b.id))fail('NOT_FOUND',404);
 const row=await q(db,'SELECT id,status FROM orders WHERE id=?',b.id).first();
 if(!row||row.status==='CANCELLED')fail('NOT_FOUND',404);
 const share=token();
 await q(db,'INSERT INTO app_config(key,value) VALUES(?,?)',prefix+await sha(share),JSON.stringify({id:row.id,expires:Date.now()+7*86400000})).run();
 return {share};
}

export async function redeemOrderShare(db,b){
 if(!validToken(b.share))fail('NOT_FOUND',404);
 const row=await q(db,'SELECT value FROM app_config WHERE key=?',prefix+await sha(b.share)).first();
 const entry=parse(row?.value,{});
 if(!validId(entry?.id)||typeof entry.expires!=='number'||entry.expires<=Date.now())fail('NOT_FOUND',404);
 const key=await capability(db,entry.id);
 const {o}=await access(db,entry.id,null,key);
 if(o.status==='CANCELLED')fail('NOT_FOUND',404);
 return {id:o.id,key};
}

export async function selectSharedPayment(db,b,canUseCard){
 if(!validId(b.id)||!validToken(b.key))fail('NOT_FOUND',404);
 if(!['local','card','russia'].includes(b.channel))fail('INVALID_PAYMENT_CHANNEL',409);
 const {o}=await access(db,b.id,null,b.key);
 if(o.city_id!=='akhalkalaki'||!['NEW','CLAIMED','WEIGHING','ASSEMBLING','CHECKING','CUSTOMER_REVIEW','READY'].includes(o.status)||o.payment!=='UNPAID'||o.paid!==0)fail('INVALID_TRANSITION',409);
 const customer=parse(o.customer,{});
 if(customer.method!=='cash')fail('INVALID_TRANSITION',409);
 if(b.channel==='card'&&!await canUseCard(o.city_id))fail('CARD_TRANSFER_UNAVAILABLE',409);
 customer.method='transfer';
 if(b.channel==='local')delete customer.payment_channel;else customer.payment_channel=b.channel;
 if(!o.actuals&&b.channel!=='russia')customer.prepay_first=true;else delete customer.prepay_first;
 const r=await q(db,"UPDATE orders SET customer=?,updated_at=?,version=version+1 WHERE id=? AND version=? AND payment='UNPAID' AND paid=0 AND NOT EXISTS (SELECT 1 FROM order_photos WHERE order_id=? AND kind='RECEIPT')",JSON.stringify(customer),now(),o.id,o.version,o.id).run();
 if(r.meta.changes!==1)fail('STALE_VERSION',409);
 return {ok:true};
}
