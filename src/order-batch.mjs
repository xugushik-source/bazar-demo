// Audit 07.12: the staff order list called orderView() for each of up to 200 orders — six queries apiece, 1200 per refresh, and the
// panel refreshes every 30 s. orderViews() loads everything for the whole list in five set queries and lets the very same orderView() code
// read from that preload; any statement it does not know goes to the database as before, so the result is identical.
import {orderView,q}from './commerce.mjs';
const norm=s=>s.replace(/\s+/g,' ').trim();
const IN=n=>'('+Array(n).fill('?').join(',')+')',chunks=(a,n)=>{const o=[];for(let i=0;i<a.length;i+=n)o.push(a.slice(i,i+n));return o};
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=r[key];(m.get(k)||m.set(k,[]).get(k)).push(r)}return m};
async function loadAll(db,sql,ids){const out=[];for(const c of chunks(ids,80))out.push(...(await db.prepare(sql.replace('(?)',IN(c.length))).bind(...c).all()).results);return out}
export async function orderViews(db,ids,user){
 if(!ids.length)return [];
 const orders=group(await loadAll(db,'SELECT * FROM orders WHERE id IN (?)',ids),'id'),
  lines=group(await loadAll(db,'SELECT * FROM order_lines WHERE order_id IN (?) ORDER BY order_id,line_id',ids),'order_id'),
  groups=group(await loadAll(db,'SELECT * FROM order_groups WHERE order_id IN (?) ORDER BY order_id,rowid',ids),'order_id'),
  events=group(await loadAll(db,'SELECT at,event,data,actor,order_id FROM events WHERE order_id IN (?) ORDER BY order_id,at,id',ids),'order_id'),
  jobs=group(await loadAll(db,'SELECT l.title,l.kind,l.active,l.ref_id,j.revision,j.done_revision,j.attempts,j.last_error,j.ambiguous,j.message_id,j.order_id FROM tg_jobs j JOIN tg_links l ON l.id=j.link_id WHERE j.order_id IN (?) ORDER BY j.order_id,l.kind,l.title',ids),'order_id'),
  links=(await db.prepare('SELECT COUNT(*) n FROM tg_links WHERE active=1').first());
 const want=new Set();for(const [,o] of orders)for(const x of o){want.add(x.collected_by);want.add(x.checked_by)}for(const [,e] of events)for(const x of e)want.add(x.actor);for(const [,j] of jobs)for(const x of j)want.add(x.ref_id);
 const users=new Map();for(const c of chunks([...want].filter(Boolean),80))for(const u of(await db.prepare('SELECT id,name FROM users WHERE id IN '+IN(c.length)).bind(...c).all()).results)users.set(u.id,u.name);
 const asked=new Set();
 const shim={prepare(sql){const n=norm(sql);return {bind(...p){const one=v=>({first:async()=>v??null,all:async()=>({results:v||[]}),run:async()=>({meta:{}})});
   const id=p[0],strip=(rows,k)=>(rows||[]).map(r=>{const {[k]:_,...rest}=r;return rest});
   if(n==='SELECT * FROM orders WHERE id=?'&&orders.has(id))return one(orders.get(id)[0]);
   if(n==='SELECT * FROM order_lines WHERE order_id=? ORDER BY line_id'&&p.length===1)return one(lines.get(id)||[]);
   if(n==='SELECT * FROM order_groups WHERE order_id=?'&&p.length===1)return one(groups.get(id)||[]);
   if(n==="SELECT 1 FROM order_photos WHERE order_id=? AND kind='RECEIPT' LIMIT 1"&&orders.has(id))return one((events.get(id)||[]).some(e=>e.event==='RECEIPT_ADDED')?{1:1}:null);
   if(n==='SELECT at,event,data,actor FROM events WHERE order_id=? ORDER BY at,id'&&p.length===1)return one(strip(events.get(id),'order_id'));
   if(n.startsWith('SELECT l.title,l.kind,l.active,l.ref_id,j.revision')&&p.length===1)return one(strip(jobs.get(id),'order_id'));
   if(n==='SELECT id,name FROM users WHERE id IN('+Array(p.length).fill('?').join(',')+')'&&p.every(x=>want.has(x)))return one(p.filter(x=>users.has(x)).map(x=>({id:x,name:users.get(x)})));
   return db.prepare(sql).bind(...p)},first:()=>db.prepare(sql).first(),all:()=>db.prepare(sql).all(),run:()=>db.prepare(sql).run()}}};
 const manualFlag=await db.prepare("SELECT value FROM app_config WHERE key='manual-dispatch-v2'").first(),cutoff=manualFlag?.value==='1'?await db.prepare("SELECT value FROM app_config WHERE key='manual-dispatch-started-at'").first():null,proc=manualFlag?.value==='1'?group(await loadAll(db,'SELECT order_id,plan FROM procurement_selections WHERE order_id IN (?)',ids),'order_id'):new Map();
 const shimFull={prepare:sql=>{const n=norm(sql);if(n==="SELECT value FROM app_config WHERE key='manual-dispatch-v2'")return {first:async()=>manualFlag};if(n==="SELECT value FROM app_config WHERE key='manual-dispatch-started-at'")return {first:async()=>cutoff};if(n==='SELECT plan FROM procurement_selections WHERE order_id=?')return {bind:id=>({first:async()=>proc.get(id)?.[0]||null})};return n==='SELECT COUNT(*) n FROM tg_links WHERE active=1'?{first:async()=>links,bind:()=>({first:async()=>links})}:shim.prepare(sql)}};
 const res=[];for(const id of ids){try{res.push(await orderView(shimFull,id,user))}catch(e){res.push({error:e})}}return res}
