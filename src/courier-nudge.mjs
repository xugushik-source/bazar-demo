// Owner 08.12: the courier does not wait at home for «Готово» — he goes to the supplier, and if the supplier forgot to press it he says
// so, or taps «Напомнить поставщику». The reminder is the same message the stuck-order timer sends, at once and no more often than every 2 minutes.
import {q,parse}from './commerce.mjs';import {uuid,now}from './security.mjs';import {ctlWords}from './owner-control.mjs';
export const NUDGE_GAP_MINUTES=2;
export async function nudgeSuppliers(db,env,call,o,user){
 if(o.driver_id!==user.id)return {ok:false,reason:'FORBIDDEN'};
 const open=o.confirmed&&['WEIGHING','ASSEMBLING'].includes(o.status)?(o.groups||[]).filter(g=>g.status!=='READY'):[];
 if(!open.length)return {ok:true,sent:[],none:true};
 const last=await q(db,"SELECT at FROM events WHERE order_id=? AND event='COURIER_NUDGE' ORDER BY rowid DESC LIMIT 1",o.id).first();
 if(last&&Date.now()-Date.parse(last.at)<NUDGE_GAP_MINUTES*60000)return {ok:true,sent:[],again:true};
 const since=await q(db,"SELECT at FROM events WHERE order_id=? AND event IN('CONFIRM','CONFIRM_PHONE') ORDER BY rowid LIMIT 1",o.id).first(),minutes=since?Math.max(1,Math.floor((Date.now()-Date.parse(since.at))/60000)):1,sent=[];
 for(const g of open){const v=await q(db,'SELECT names FROM vendors WHERE id=?',g.vendor_id).first(),n=parse(v?.names,{});let any=false;
  for(const l of(await q(db,"SELECT * FROM tg_links WHERE kind='SUPPLIER' AND ref_id=? AND active=1",g.vendor_id).all()).results){const w=ctlWords[l.lang]||ctlWords.ru;
   try{await call(env,'sendMessage',{chat_id:l.chat_id,text:w.nudgeSupplier.replace('{id}',o.id.slice(-6)).replace('{m}',minutes)});any=true}catch{}}
  sent.push({vendor:n.ru||g.vendor_id,names:n,reached:any})}
 await q(db,"INSERT INTO events(id,order_id,at,actor,event,data) VALUES(?,?,?,?,'COURIER_NUDGE',?)",uuid(),o.id,now(),user.id,JSON.stringify({vendors:sent.map(s=>s.vendor)})).run();
 return {ok:true,sent}}
