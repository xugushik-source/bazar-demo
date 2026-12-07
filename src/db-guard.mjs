// D1 load (audit 07.12): the public catalogue is rebuilt from ~1000 product rows on every request. It is now cached in the
// isolate and rebuilt only when something it shows has been written. «Something written» is detected here, in one place,
// by watching the SQL that goes to the database: any write that mentions a table the catalogue reads bumps `catalog-rev`.
// A cached copy also expires after 2 minutes, because promotions and the order hours depend on the clock.
export const GUARD=Symbol.for('bazar.db-guard');
const WRITE=/^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i,WATCH=/\b(products|inventory|vendors|categories|cities|promotions|promotion_products|day_closures|day_hours|slots|ws_\w+)\b|app_config[\s\S]*order_hours/i;
export function guardDb(db){
 if(!db||db[GUARD])return db;const st={n:0};
 return new Proxy(db,{get(t,k){if(k===GUARD)return st;const v=t[k];if(k==='prepare')return sql=>{if(typeof sql==='string'&&WRITE.test(sql)&&WATCH.test(sql))st.n++;return t.prepare(sql)};if(k==='exec')return sql=>{if(typeof sql==='string'&&WRITE.test(sql)&&WATCH.test(sql))st.n++;return t.exec(sql)};return typeof v==='function'?v.bind(t):v}})}
// Called at the end of a request: if anything the catalogue shows may have been written meanwhile, publish a new revision.
export const writes=db=>db?.[GUARD]?.n??0;
export async function flushCatalogRev(db,before){const g=db?.[GUARD];if(!g||g.n===before)return false;await db.prepare("INSERT INTO app_config(key,value) VALUES('catalog-rev',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(crypto.randomUUID()).run();return true}
const store=new Map(),TTL=120000;
const inflight=new Map();/* many visitors arriving together share one rebuild */
export async function cachedCatalog(db,key,build){
 if(!db?.[GUARD])return build();
 const rev=(await db.prepare("SELECT value FROM app_config WHERE key='catalog-rev'").first())?.value||'0',hit=store.get(key);
 if(hit&&hit.rev===rev&&Date.now()-hit.at<TTL)return hit.value;
 const k=key+'|'+rev;if(inflight.has(k))return inflight.get(k);
 const p=build().then(value=>{store.set(key,{rev,at:Date.now(),value});if(store.size>20)store.delete(store.keys().next().value);return value}).finally(()=>inflight.delete(k));inflight.set(k,p);return p}
export const forgetCatalog=()=>store.clear();
