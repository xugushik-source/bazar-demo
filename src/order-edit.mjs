import {manualDispatch}from './manual-dispatch.mjs';
// Owner 11.12: in the bot the owner, a collector or a supplier changes an order's contents by NAME — replace a line, add, remove,
// change the amount — instead of typing internal product codes. The change goes through the same «replace» action as the site.
import {q,parse,action,access}from './commerce.mjs';import {fail,token,sha}from './security.mjs';import {botWords}from './bot-words.mjs';
const W=l=>botWords[l]||botWords.ru;
const stale=l=>({ru:'Заказ уже изменился. Откройте свежую карточку и снова нажмите «Изменить состав».',hy:'Պատվերն արդեն փոխվել է։ Բացեք թարմ քարտը և նորից սեղմեք խմբագրման կոճակը։',ka:'შეკვეთა უკვე შეიცვალა. გახსენით განახლებული ბარათი და ხელახლა დააჭირეთ რედაქტირების ღილაკს.'}[l]||'The order changed. Reopen the current order card before editing.');
export const editActions=['edit_order','edit_pick'];
const norm=s=>String(s||'').toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[«»"'“”()]/g,' ').replace(/\s+/g,' ').trim();
async function button(db,l,o,payload){const id=token().slice(0,32);await q(db,'INSERT INTO tg_buttons(id,link_id,order_id,version,payload,expires) VALUES(?,?,?,?,?,?)',id,l.id,o.id,o.version,JSON.stringify(payload),Date.now()+86400000).run();return 'bz:'+id}
const quotesOf=async(db,id)=>parse((await q(db,'SELECT quotes FROM orders WHERE id=?',id).first())?.quotes,[]);
const nameOf=(x,lang)=>x.names?.[lang]||x.names?.ru||x.product_id;
function amountText(x,w){if(x.selection?.grams!==undefined)return (x.selection.grams/1000).toLocaleString('ru')+' '+w.editKg;return (x.selection?.count??x.count??1)+' '+w.editPcs}
// a number for a weighed product: up to 50 is kilos («1,5»), more is grams («1500»); snapped to the product's minimum and step
function selectionFor(profile,amount,old){if(profile.mode==='WHOLE_BY_WEIGHT')return {count:Math.max(1,Math.round(amount||old?.selection?.count||1)),range_id:profile.ranges[0].id};
 if(profile.mode==='WEIGHED'){const min=profile.minimum_g||100,step=profile.order_step_g||100;let g=amount?(amount<=50?Math.round(amount*1000):Math.round(amount)):(old?.selection?.grams??min);g=Math.max(min,min+Math.ceil((g-min)/step)*step);return {grams:g}}
 return {count:Math.max(1,Math.round(amount||(old?.selection?.grams===undefined&&old?.selection?.count)||1))}}
export function parseEdit(text){const t=String(text||'').trim(),num=s=>s?Number(String(s).replace(',','.')):null;let m;
 if(m=t.match(/^[-−–]\s*(\d+)$/))return {op:'remove',n:Number(m[1])};
 if(m=t.match(/^(\d+)\s*=\s*(\d+(?:[.,]\d+)?)$/))return {op:'set',n:Number(m[1]),amount:num(m[2])};
 if(m=t.match(/^\+\s*(.+?)(?:\s+(\d+(?:[.,]\d+)?))?$/))return {op:'add',q:m[1].trim(),amount:num(m[2])};
 if(m=t.match(/^(\d+)[.)]?\s+(.+?)(?:\s+(\d+(?:[.,]\d+)?))?$/))return {op:'replace',n:Number(m[1]),q:m[2].trim(),amount:num(m[3])};
 return null}
export async function findProducts(db,city,query){const words=norm(query).split(' ').filter(x=>x.length>1);if(!words.length)return [];
 const rows=(await q(db,'SELECT p.id,p.names,p.category FROM products p JOIN vendors v ON v.id=p.vendor_id WHERE v.city_id=? AND p.active=1',city).all()).results;
 const hit=rows.filter(r=>{const n=parse(r.names,{}),hay=norm([n.ru,n.hy,n.ka].join(' '));return words.every(w=>hay.includes(w))});
 const retail=hit.filter(r=>r.category!=='opt');return (retail.length?retail:hit).slice(0,8)}
export async function editStart(db,env,call,l,o,version,from){if(version!==o.version)fail('STALE_VERSION',409);const w=W(l.lang),quotes=await quotesOf(db,o.id);
 await q(db,'INSERT INTO tg_dialogs(telegram_user,link_id,order_id,version,action,expires) VALUES(?,?,?,?,?,?) ON CONFLICT(telegram_user) DO UPDATE SET link_id=excluded.link_id,order_id=excluded.order_id,version=excluded.version,action=excluded.action,expires=excluded.expires',String(from),l.id,o.id,o.version,'edit_order',Date.now()+900000).run();
 await call(env,'sendMessage',{chat_id:l.chat_id,text:w.editAsk.replace('{id}',o.id.slice(-6)).replace('{lines}',quotes.map((x,i)=>(i+1)+'. '+nameOf(x,l.lang)+' · '+amountText(x,w)).join('\n')),reply_markup:{force_reply:true,selective:true}});return {ok:true}}
async function apply(db,env,call,l,orderId,user,e,productId,command,expectedVersion){const w=W(l.lang),o=await q(db,'SELECT * FROM orders WHERE id=?',orderId).first();if(!o)fail('NOT_FOUND',404);
 if(expectedVersion!==o.version){await call(env,'sendMessage',{chat_id:l.chat_id,text:stale(l.lang)});return {ok:false}}
 const quotes=parse(o.quotes,[]),old=e.n?quotes[e.n-1]:null;if(e.n&&!old)fail('INVALID_INPUT');let items=quotes.map(x=>({product_id:x.product_id,selection:x.selection})),what='';
 if(e.op==='remove'){items.splice(e.n-1,1);what='− '+nameOf(old,l.lang)}
 else if(e.op==='set'){const p=await q(db,'SELECT profile FROM products WHERE id=?',old.product_id).first();items[e.n-1]={product_id:old.product_id,selection:selectionFor(parse(p?.profile,{}),e.amount,old)};what=nameOf(old,l.lang)+' → '+amountText(items[e.n-1],w)}
 else {const p=await q(db,'SELECT id,names,profile FROM products WHERE id=? AND active=1',productId).first();if(!p)fail('NOT_FOUND',404);const profile=parse(p.profile,{}),nm=parse(p.names,{}),item={product_id:p.id,selection:selectionFor(profile,e.amount,e.op==='replace'?old:null)},label=(nm[l.lang]||nm.ru)+' · '+amountText(item,w);
  if(e.op==='replace'){items[e.n-1]=item;what=nameOf(old,l.lang)+' → '+label}else{const at=items.findIndex(x=>x.product_id===p.id);if(at>=0)items[at]=item;else items.push(item);what='+ '+label}}
 if(!items.length)fail('INVALID_INPUT');
 try{await action(db,{id:o.id,version:o.version,command,action:user.owner&&await manualDispatch(db,o)?'owner_propose':user.owner&&!['WEIGHING','ASSEMBLING','AWAITING_APPROVAL'].includes(o.status)?'owner_edit':'replace',items},user)}catch(err){await call(env,'sendMessage',{chat_id:l.chat_id,text:err.code==='STALE_VERSION'?stale(l.lang):w.editFail.replace('{code}',err.code||'ERROR')});return {ok:false}}
 await call(env,'sendMessage',{chat_id:l.chat_id,text:w.editDone.replace('{what}',what)});return {ok:true}}
export async function editAnswer(db,env,call,m,l,d,user){const w=W(l.lang),e=parseEdit(m.text),done=()=>q(db,'DELETE FROM tg_dialogs WHERE telegram_user=?',String(m.from.id)).run();
 if(!e){await call(env,'sendMessage',{chat_id:l.chat_id,text:w.editBad,reply_markup:{force_reply:true,selective:true}});return true}
 const {o}=await access(db,d.order_id,user);if(d.version!==o.version){await done();await call(env,'sendMessage',{chat_id:l.chat_id,text:stale(l.lang)});return true}const command='tgedit-'+(await sha(String(m.chat.id)+':'+m.message_id)).slice(0,40);
 if(e.op==='remove'||e.op==='set'){await done();await apply(db,env,call,l,d.order_id,user,e,null,command,d.version);return true}
 const found=await findProducts(db,o.city_id,e.q);
 if(!found.length){await call(env,'sendMessage',{chat_id:l.chat_id,text:w.editNotFound.replace('{q}',e.q),reply_markup:{force_reply:true,selective:true}});return true}
 await done();if(found.length===1){await apply(db,env,call,l,o.id,user,e,found[0].id,command,d.version);return true}
 const kb=[];for(const r of found){const n=parse(r.names,{});kb.push([{text:n[l.lang]||n.ru,callback_data:await button(db,l,o,{action:'edit_pick',op:e.op,n:e.n||null,amount:e.amount,product_id:r.id})}])}
 await call(env,'sendMessage',{chat_id:l.chat_id,text:w.editPickAsk.replace('{q}',e.q),reply_markup:{inline_keyboard:kb}});return true}
export async function editPick(db,env,call,l,p,o,user,buttonId,version){await access(db,o.id,user);return apply(db,env,call,l,o.id,user,{op:p.op,n:p.n||null,amount:p.amount??null},p.product_id,'tgedit-pick-'+buttonId,version)}
