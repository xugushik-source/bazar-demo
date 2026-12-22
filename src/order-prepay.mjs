export const isPrepayOrder = o => {
  let c=o?.customer;
  if(typeof c==='string')try{c=JSON.parse(c);}catch{return false;}
  return c?.method==='transfer'&&c.prepay_first===true;
};
export const firstPrepayDue=o=>isPrepayOrder(o)&&['NEW','CLAIMED','WEIGHING','ASSEMBLING'].includes(o.status)&&!o.actuals&&o.paid<o.total;
// Awaiting bank verification: photo must belong to the same order, not merely a click.
export const hasPrepayReceipt=async(db,id)=>!!await db.prepare("SELECT 1 FROM order_photos WHERE order_id=? AND kind='RECEIPT' LIMIT 1").bind(id).first();
export const hasWeightedQuote=o=>{
  let q=o?.quotes;if(typeof q==='string')try{q=JSON.parse(q);}catch{return false;}
  return Array.isArray(q)&&q.some(l=>['WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED'].includes(l.mode));
};
// First staff-visible signal: buyer supplied proof. 'orders' must be aliased as o.
export const prepayVisibleSql="(COALESCE(json_extract(o.customer,'$.prepay_first'),0)<>1 OR o.confirmed=1 OR o.paid>0 OR EXISTS(SELECT 1 FROM order_photos r WHERE r.order_id=o.id AND r.kind='RECEIPT'))";
// Owner 22.12: an unpaid order is never cancelled by itself (money may be sent without the receipt photo).
// After an hour the owner gets one reminder and decides; goods and the slot stay reserved until then.
export async function remindPrepayHolds(db, send, at=new Date()) {
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 const cutoff=new Date(at.getTime()-60*60_000).toISOString();
 const rows=(await q("SELECT id,total,currency FROM orders o WHERE o.created_at<=? AND NOT "+prepayVisibleSql+" AND o.status='NEW' AND o.confirmed=0 AND NOT EXISTS(SELECT 1 FROM app_config c WHERE c.key='prepay-reminded:'||o.id) ORDER BY o.created_at LIMIT 40",cutoff).all()).results;
 if(!rows.length)return;
 const owners=(await q("SELECT chat_id,lang FROM tg_links WHERE kind='OWNER' AND active=1").all()).results;
 for(const o of rows){
  if(!owners.length)break;
  const key='prepay-reminded:'+o.id;
  // claim first, so two cron runs cannot send it twice
  if(!(await q('INSERT INTO app_config(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING',key,at.toISOString()).run()).meta.changes)continue;
  let sent=0;
  for(const own of owners)try{await send(own,o);sent++;}catch{}
  if(!sent)await q('DELETE FROM app_config WHERE key=?',key).run();
 }
}
