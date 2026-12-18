import {sha} from './security.mjs';
import {hasPrepayReceipt,firstPrepayDue} from './order-prepay.mjs';
import {statuses} from '../public/i18n.js';

const copy={
 ru:{order:'Заказ',paid:'Оплата подтверждена',cash:'Наличными при получении',unpaid:'Ожидается оплата',check:'Проверяем оплату',collect:'Взвешиваем и собираем',due:'Доплатить',refund:'К возврату',total:'Итого после взвешивания',refresh:'Обновить статус',site:'Мои заказы на Базаре',expired:'Ссылка устарела. Откройте «Мои заказы» на Базаре и нажмите «Статус в Telegram» ещё раз.'},
 hy:{order:'Պատվեր',paid:'Վճարումը հաստատված է',cash:'Կանխիկ՝ ստանալիս',unpaid:'Սպասում ենք վճարմանը',check:'Ստուգում ենք վճարումը',collect:'Կշռում և հավաքում ենք',due:'Հավելավճար',refund:'Վերադարձվող գումար',total:'Ընդամենը՝ կշռելուց հետո',refresh:'Թարմացնել կարգավիճակը',site:'Իմ պատվերները Բազարում',expired:'Հղման ժամկետն անցել է։ Նոր հղումը բացեք Բազարի «Իմ պատվերները» էջից։'},
 ka:{order:'შეკვეთა',paid:'გადახდა დადასტურებულია',cash:'ნაღდი ანგარიშსწორება მიღებისას',unpaid:'ველოდებით გადახდას',check:'ვამოწმებთ გადახდას',collect:'ვწონით და ვაგროვებთ',due:'დასამატებელი თანხა',refund:'დასაბრუნებელი თანხა',total:'ჯამი აწონვის შემდეგ',refresh:'სტატუსის განახლება',site:'ჩემი შეკვეთები ბაზარში',expired:'ბმულს ვადა გაუვიდა. ახალი ბმული გახსენით ბაზარის «ჩემი შეკვეთები» გვერდიდან.'}
};
const site='https://bazarka.ge/#orders';
const q=(db,sql,...args)=>db.prepare(sql).bind(...args);
export function customerStatusText(o,lang,proof){
 const w=copy[lang]||copy.ru,s=statuses[lang]||statuses.ru;
 const amount=n=>(n/100).toFixed(2).replace('.',',')+' '+(o.currency==='GEL'?'₾':o.currency);
 const stage=['WEIGHING','ASSEMBLING','CHECKING'].includes(o.status)?w.collect:s[o.status];
 const lines=[w.order+' №'+o.id.slice(-6),stage].filter(Boolean);
 if(o.status==='CANCELLED')return lines.join('\n');
 const final=!!o.actuals&&o.status!=='AWAITING_APPROVAL';
 if(final)lines.push(w.total+': '+amount(o.total));
 if(o.payment==='REFUND_REVIEW'&&o.paid>o.total)lines.push(w.refund+': '+amount(o.paid-o.total));
 else if(final&&o.payment==='PARTIAL'&&o.total>o.paid)lines.push(w.due+': '+amount(o.total-o.paid));
 else if(o.paid>0||o.payment==='PAID')lines.push(w.paid);
 else if(proof)lines.push(w.check);
 else if(o.customer?.method==='cash')lines.push(w.cash);
 else if(firstPrepayDue(o)||o.customer?.method==='transfer')lines.push(w.unpaid);
 return lines.join('\n');
}
export async function showCustomerStatus(db,env,call,message,from,code,refresh=false){
 if(message?.chat?.type!=='private'||!from?.id||from.is_bot||String(message.chat.id)!==String(from.id))return false;
 const chat=String(from.id),owner='STATUS:'+chat,now=Date.now(),hash=await sha(code);
 const inv=await q(db,"SELECT * FROM tg_invites WHERE kind='STATUS' AND hash=? AND expires>?",hash,now).first();
 const w=copy[inv?.lang]||copy.ru;
 const missing=async()=>{if(!refresh)await call(env,'sendMessage',{chat_id:chat,text:w.expired});return false};
 if(!inv)return missing();
 if(!inv.used&&!refresh){
  const claimed=await q(db,"UPDATE tg_invites SET used=1,created_by=?,expires=? WHERE kind='STATUS' AND hash=? AND used=0 AND expires>?",owner,now+7*86400000,hash,now).run();
  if(!claimed.meta.changes)return missing();
 }else if(!inv.used||inv.created_by!==owner)return missing();
 const row=await q(db,'SELECT id,status,payment,paid,total,currency,actuals,customer,confirmed FROM orders WHERE id=?',inv.ref_id).first();
 if(!row)return missing();
 const body={chat_id:chat,text:customerStatusText({...row,customer:JSON.parse(row.customer||'{}')},inv.lang,await hasPrepayReceipt(db,row.id)),reply_markup:{inline_keyboard:[[{text:w.refresh,callback_data:'st:'+code}],[{text:w.site,url:site}]]}};
 await call(env,refresh?'editMessageText':'sendMessage',refresh?{...body,message_id:message.message_id}:body);
 return true;
}
