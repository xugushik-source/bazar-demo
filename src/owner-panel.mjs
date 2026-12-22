// Owner 22.12: «все возможности в Телеграме». Buttons on the owner's order card that the site or nobody had:
// bring back a cancelled order, name the recipient, mark a surprise, move the delivery time, record money, reweigh.
import {q,parse,action,orderView}from './commerce.mjs';import {startSteps}from './weigh-steps.mjs';

const RU={revive:'♻️ Вернуть заказ',recipient:'👤 Получатель',surpriseOn:'🎁 Это сюрприз',surpriseOff:'🎁 Убрать «сюрприз»',time:'🕒 Время доставки',money:'💰 Деньги получены: {sum}',moneyAsk:'Заказ {id}: записать, что получено {sum}? Отменить эту запись потом нельзя.',moneyYes:'✅ Да, получил {sum}',reweigh:'⚖️ Перевзвесить: {v}',askRecipient:'Заказ {id}. Напишите ответом: имя и телефон получателя. Например: Ани +995599123456',askTime:'Заказ {id}. Напишите ответом день и время: 22.12 15:30',bad:'Не понял. {hint}',needPhone:'Сначала запишите получателя с телефоном.',done:'✅ Сохранено: {what}'};
export const panelWords={ru:RU,
 hy:{revive:'♻️ Վերականգնել պատվերը',recipient:'👤 Ստացող',surpriseOn:'🎁 Սա անակնկալ է',surpriseOff:'🎁 Հանել «անակնկալը»',time:'🕒 Առաքման ժամը',money:'💰 Գումարը ստացվել է՝ {sum}',moneyAsk:'Պատվեր {id}․ գրանցե՞լ, որ ստացվել է {sum}։ Այս գրառումը հետո հնարավոր չէ չեղարկել։',moneyYes:'✅ Այո, ստացել եմ {sum}',reweigh:'⚖️ Նորից կշռել՝ {v}',askRecipient:'Պատվեր {id}։ Պատասխանեք՝ ստացողի անունը և հեռախոսը։ Օրինակ՝ Անի +995599123456',askTime:'Պատվեր {id}։ Պատասխանեք՝ օրը և ժամը՝ 22.12 15:30',bad:'Չհասկացա։ {hint}',needPhone:'Նախ գրանցեք ստացողին՝ հեռախոսով։',done:'✅ Պահպանվեց՝ {what}'},
 ka:{revive:'♻️ შეკვეთის აღდგენა',recipient:'👤 მიმღები',surpriseOn:'🎁 ეს სიურპრიზია',surpriseOff:'🎁 „სიურპრიზის“ მოხსნა',time:'🕒 მიტანის დრო',money:'💰 თანხა მიღებულია: {sum}',moneyAsk:'შეკვეთა {id}: ჩავწეროთ, რომ მიღებულია {sum}? ამ ჩანაწერს შემდეგ ვერ გააუქმებთ.',moneyYes:'✅ დიახ, მივიღე {sum}',reweigh:'⚖️ ხელახლა აწონვა: {v}',askRecipient:'შეკვეთა {id}. მიპასუხეთ: მიმღების სახელი და ტელეფონი. მაგალითად: ანი +995599123456',askTime:'შეკვეთა {id}. მიპასუხეთ: დღე და დრო: 22.12 15:30',bad:'ვერ გავიგე. {hint}',needPhone:'ჯერ ჩაწერეთ მიმღები ტელეფონით.',done:'✅ შენახულია: {what}'}};
const W=l=>panelWords[l]||RU;
export const panelActions=['own_revive','own_recipient','own_surprise','own_time','own_money','own_money_yes','own_reweigh'];
const sum=(n,c)=>(n/100).toFixed(2)+' '+c,json=v=>Array.isArray(v)?v:parse(v,[])||[];
const forbid=code=>{throw Object.assign(new Error(code),{code,status:code==='FORBIDDEN'?403:409})};

export async function panelRows(db,l,o,addButton){
 const w=W(l.lang),rows=[],btn=async(a,label,x={})=>rows.push([await addButton(db,l,o,a,label,x)]);
 if(o.status==='CANCELLED'){await btn('own_revive',w.revive);return rows}
 if(o.status==='COMPLETED')return rows;
 if(o.total>(o.paid||0)&&o.status!=='AWAITING_APPROVAL')await btn('own_money',w.money.replace('{sum}',sum(o.total-(o.paid||0),o.currency)));
 if(o.fulfillment==='delivery'){await btn('own_recipient',w.recipient);if(o.customer?.recipient_phone)await btn('own_surprise',o.customer.surprise?w.surpriseOff:w.surpriseOn)}
 await btn('own_time',w.time);
 if(o.confirmed&&['WEIGHING','ASSEMBLING','CHECKING','CUSTOMER_REVIEW','READY'].includes(o.status)){
  const done=new Set([...json(o.actuals),...json(o.weighing)].map(a=>a.line_id)),vendors=[...new Set(json(o.quotes).filter(x=>done.has(x.line_id)&&['WEIGHED','WHOLE_BY_WEIGHT'].includes(x.mode)).map(x=>x.vendor_id))];
  for(const id of vendors){const n=parse((await q(db,'SELECT names FROM vendors WHERE id=?',id).first())?.names,{});await btn('own_reweigh',w.reweigh.replace('{v}',n[l.lang]||n.ru||id),{vendor_id:id})}}
 return rows}

async function ask(db,env,call,l,o,from,kind,text){
 await q(db,'INSERT INTO tg_dialogs(telegram_user,link_id,order_id,version,action,expires) VALUES(?,?,?,?,?,?) ON CONFLICT(telegram_user) DO UPDATE SET link_id=excluded.link_id,order_id=excluded.order_id,version=excluded.version,action=excluded.action,expires=excluded.expires',String(from),l.id,o.id,o.version,kind,Date.now()+900000).run();
 await call(env,'sendMessage',{chat_id:l.chat_id,text,reply_markup:{force_reply:true,selective:true}})}

export async function panelCallback(db,env,call,addButton,c,l,p,o,user,version,command){
 if(!user?.owner||l.kind!=='OWNER')forbid('FORBIDDEN');
 const w=W(l.lang),say=text=>call(env,'sendMessage',{chat_id:l.chat_id,text});
 if(version!==o.version)forbid('STALE_VERSION');
 const view=await orderView(db,o.id,user),base={id:o.id,version,command},id=o.id.slice(-6);
 if(p.action==='own_revive'){const r=await action(db,{...base,action:'owner_edit',items:view.quotes.map(x=>({product_id:x.product_id,selection:x.selection}))},user);await say(w.done.replace('{what}',w.revive+' '+id));return r}
 if(p.action==='own_recipient'){await ask(db,env,call,l,o,c.from.id,'own_recipient',w.askRecipient.replace('{id}',id));return {ok:true}}
 if(p.action==='own_time'){await ask(db,env,call,l,o,c.from.id,'own_time',w.askTime.replace('{id}',id));return {ok:true}}
 if(p.action==='own_surprise'){if(!view.customer.recipient_phone){await say(w.needPhone);return {ok:true}}
  return action(db,{...base,action:'owner_recipient',recipient_name:view.customer.recipient_name||'',recipient_phone:view.customer.recipient_phone,surprise:!view.customer.surprise},user)}
 if(p.action==='own_money'){const due=view.total-(view.paid||0),money=sum(due,view.currency);
  await call(env,'sendMessage',{chat_id:l.chat_id,text:w.moneyAsk.replace('{id}',id).replace('{sum}',money),reply_markup:{inline_keyboard:[[await addButton(db,l,o,'own_money_yes',w.moneyYes.replace('{sum}',money),{amount:due})]]}});return {ok:true}}
 if(p.action==='own_money_yes'){const r=await action(db,{...base,action:'payment',amount:p.amount,reason:'Владелец отметил в Telegram'},user);await say(w.done.replace('{what}',sum(p.amount,view.currency)));return r}
 if(p.action==='own_reweigh')return startSteps(db,env,call,l,view,c.from.id,p.vendor_id,true);
 forbid('INVALID_ACTION')}

export async function panelAnswer(db,env,call,m,l,d,user){
 if(!user?.owner||l.kind!=='OWNER')forbid('FORBIDDEN');
 const w=W(l.lang),text=String(m.text||'').trim(),id=d.order_id.slice(-6),again=hint=>call(env,'sendMessage',{chat_id:l.chat_id,text:w.bad.replace('{hint}',hint),reply_markup:{force_reply:true,selective:true}});
 const o=await q(db,'SELECT * FROM orders WHERE id=?',d.order_id).first(),base={id:o.id,version:o.version,command:'tgpanel-'+d.order_id.slice(-10)+'-'+m.chat.id+'-'+m.message_id};
 let what;
 if(d.action==='own_recipient'){const hit=text.match(/^(.*?)[\s,;:]*(\+?\d[\d ()-]{4,})$/);if(!hit){await again(w.askRecipient.replace('{id}',id));return true}
  const old=parse(o.customer,{}),name=hit[1].trim();await action(db,{...base,action:'owner_recipient',recipient_name:name,recipient_phone:hit[2].trim(),surprise:old.surprise===true},user);what=[name,hit[2].trim()].filter(Boolean).join(' · ')}
 else {const hit=text.match(/^(\d{1,2})[.\/](\d{1,2})\s+(\d{1,2})[:.](\d{2})$/),day=hit&&o.day.slice(0,4)+'-'+hit[2].padStart(2,'0')+'-'+hit[1].padStart(2,'0');
  if(!hit||Number.isNaN(Date.parse(day))||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day||Number(hit[3])>23||Number(hit[4])>59){await again(w.askTime.replace('{id}',id));return true}
  // December orders moved into January belong to the next year
  const next=day<o.day&&o.day.slice(5,7)==='12'&&day.slice(5,7)==='01'?(Number(day.slice(0,4))+1)+day.slice(4):day;
  await action(db,{...base,action:'owner_time',day:next,minute:Number(hit[3])*60+Number(hit[4])},user);what=text}
 await q(db,'DELETE FROM tg_dialogs WHERE telegram_user=?',String(m.from.id)).run();await call(env,'sendMessage',{chat_id:l.chat_id,text:w.done.replace('{what}',what)});return true}
