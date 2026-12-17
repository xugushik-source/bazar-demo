export const isPrepayOrder = o => {
  let c=o?.customer;
  if(typeof c==='string')try{c=JSON.parse(c);}catch{return false;}
  return c?.method==='transfer'&&c.prepay_first===true;
};
export const firstPrepayDue=o=>isPrepayOrder(o)&&o.status==='NEW'&&!o.confirmed&&!o.actuals&&o.paid<o.total;
// Awaiting bank verification: photo must belong to the same order, not merely a click.
export const hasPrepayReceipt=async(db,id)=>!!await db.prepare("SELECT 1 FROM order_photos WHERE order_id=? AND kind='RECEIPT' LIMIT 1").bind(id).first();
export const hasWeightedQuote=o=>{
  let q=o?.quotes;if(typeof q==='string')try{q=JSON.parse(q);}catch{return false;}
  return Array.isArray(q)&&q.some(l=>['WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED'].includes(l.mode));
};
// First staff-visible signal: buyer supplied proof. 'orders' must be aliased as o.
export const prepayVisibleSql="(COALESCE(json_extract(o.customer,'$.prepay_first'),0)<>1 OR o.paid>0 OR EXISTS(SELECT 1 FROM order_photos r WHERE r.order_id=o.id AND r.kind='RECEIPT'))";
// Release abandoned holds without reusing the customer's order ID. Proof that
// reached the database before this transaction always prevents expiration.
export async function expirePrepayHolds(db, at=new Date()) {
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 const cutoff=new Date(at.getTime()-60*60_000).toISOString();
 const rows=(await q("SELECT id,version,city_id,day,minute FROM orders o WHERE o.created_at<=? AND NOT "+prepayVisibleSql+" AND o.status='NEW' ORDER BY o.created_at LIMIT 40",cutoff).all()).results;
 for(const o of rows){
  const items=(await q('SELECT product_id,reserved FROM order_lines WHERE order_id=?',o.id).all()).results;
  const guard=db.prepare('INSERT INTO guards(value) VALUES(changes())');
  try{await db.batch([
   q("UPDATE orders AS o SET status='CANCELLED', updated_at=?,version=version+1 WHERE o.id=? AND o.version=? AND o.status='NEW' AND NOT "+prepayVisibleSql,at.toISOString(),o.id,o.version),
   guard,
   ...items.flatMap(x=>[q('UPDATE products SET reserved=reserved-? WHERE id=?',x.reserved,x.product_id),guard]),
   q('UPDATE slots SET reserved=reserved-1 WHERE city_id=? AND day=? AND minute=?',o.city_id,o.day,o.minute),guard,
   q("INSERT INTO events(id,order_id,at,actor,event,data) VALUES(?,?,?,'SYSTEM','CANCEL',?)",crypto.randomUUID(),o.id,at.toISOString(),JSON.stringify({reason_code:'OTHER',reason:'Не получен чек предоплаты за час'})),
   q('DELETE FROM tg_jobs WHERE order_id=?',o.id),
   db.prepare('DELETE FROM guards')
  ]);}catch(e){if(!/CHECK|constraint/i.test(e.message||''))throw e;}
 }
}
