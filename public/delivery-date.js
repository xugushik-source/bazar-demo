// The order API accepts today through the next 14 Georgian calendar days.
export const deliveryDate=(offset=0,now=new Date())=>new Date(now.getTime()+offset*86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Tbilisi'});
export const firstAvailable=result=>result?.slots?.find(s=>s.available>0)||null;
export async function nextDelivery(fetchSlots,startDay=deliveryDate(),lastDay=deliveryDate(14)){
 for(let day=startDay;day<=lastDay;day=new Date(Date.parse(day+'T12:00:00Z')+86400000).toISOString().slice(0,10)){
  const result=await fetchSlots(day),slot=firstAvailable(result);
  if(slot)return {day,slot,result};
 }
 return null;
}
const formatDate=(day,lang)=>new Intl.DateTimeFormat({ru:'ru-RU',hy:'hy-AM',ka:'ka-GE'}[lang]||'ru-RU',{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
export function deliveryNotice(pick,lang,checkout=false){
 const messages={
  ru:{banner:'🌙 Заказы принимаем. Ближайшая доставка: {day} с {time}.',checkout:'Ближайшая доступная доставка: {day}, {time}.',none:'Свободного времени доставки пока нет. Попробуйте выбрать другой день позже.'},
  hy:{banner:'🌙 Պատվերներն ընդունում ենք։ Մոտակա առաքումը՝ {day}, ժամը {time}-ից։',checkout:'Մոտակա հասանելի առաքումը՝ {day}, ժամը {time}։',none:'Առաքման ազատ ժամեր առայժմ չկան։ Ավելի ուշ ընտրեք մեկ այլ օր։'},
  ka:{banner:'🌙 შეკვეთებს ვიღებთ. უახლოესი მიწოდება: {day}, {time}-დან.',checkout:'უახლოესი ხელმისაწვდომი მიწოდება: {day}, {time}.',none:'მიწოდების თავისუფალი დრო ჯერ არ არის. მოგვიანებით აირჩიეთ სხვა დღე.'}
 }[lang]||{banner:'🌙 Заказы принимаем. Ближайшая доставка: {day} с {time}.',checkout:'Ближайшая доступная доставка: {day}, {time}.',none:'Свободного времени доставки пока нет.'};
 if(!pick)return messages.none;
 return messages[checkout?'checkout':'banner'].replace('{day}',formatDate(pick.day,lang)).replace('{time}',time(pick.slot.minute));
}
