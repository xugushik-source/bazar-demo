// Audit 07.12: «has anything changed?» for the panels that refresh every 30 s. A few indexed reads (≈10 rows) instead of the whole list.
// The token covers the order rows, the history (every action appends an event) and the Telegram jobs still being sent.
import {q,access}from './commerce.mjs';
export async function ordersFingerprint(db,city){
 const [o,e,j]=await Promise.all([q(db,'SELECT MAX(updated_at) m FROM orders WHERE city_id=?',city).first(),db.prepare('SELECT MAX(rowid) m FROM events').first(),db.prepare('SELECT COUNT(*) n,COALESCE(SUM(attempts),0) a,COALESCE(SUM(ambiguous),0) b FROM tg_jobs WHERE done_revision<revision').first()]);
 return [o?.m||'',e?.m||0,j?.n||0,j?.a||0,j?.b||0].join('|')}
export async function orderFingerprint(db,id,user,key){
 const {o}=await access(db,id,user,key),e=await q(db,'SELECT MAX(rowid) m FROM events WHERE order_id=?',o.id).first();
 return [o.version,o.status,o.updated_at||'',e?.m||0].join('|')}
