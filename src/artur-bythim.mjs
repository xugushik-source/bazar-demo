// Owner 08.12: «Артур Бытхимия» is a different supplier from «Артур Фарманян» (09:00–18:00). Release 10.11 had put his household goods
// under Farmanyan's vendor, so orders, notifications and payouts for them went to the wrong person. Only the products move; old orders keep
// the vendor they were taken for. Pickup address and Telegram of the new supplier are not known yet (owner to send; invite in the cabinet).
import {arturVendor}from './artur.mjs';
export const bythimVendor={id:'akhalkalaki-bythim',city_id:'akhalkalaki',names:{ru:'Артур Бытхимия',hy:'Արթուր Բիթխիմիա',ka:'არტურ ბითხიმია'}};
export const bythimHours={open_minute:540,close_minute:1080};
export function bythimSql(){const s=x=>"'"+String(x).replaceAll("'","''")+"'",V=bythimVendor;
 return [`INSERT INTO vendors(id,city_id,names) SELECT ${s(V.id)},${s(V.city_id)},${s(JSON.stringify(V.names))} WHERE EXISTS(SELECT 1 FROM cities WHERE id=${s(V.city_id)}) ON CONFLICT(id) DO NOTHING;`,
  `UPDATE vendors SET open_minute=${bythimHours.open_minute},close_minute=${bythimHours.close_minute} WHERE id=${s(V.id)} AND (open_minute IS NOT ${bythimHours.open_minute} OR close_minute IS NOT ${bythimHours.close_minute});`,
  `UPDATE products SET vendor_id=${s(V.id)},version=version+1 WHERE category='household' AND id LIKE ${s(V.city_id+'--artur_hh_%')} AND vendor_id=${s(arturVendor.id)} AND EXISTS(SELECT 1 FROM vendors WHERE id=${s(V.id)});`]}

// Owner 11.12: where the courier picks up Bythim goods. The hy/ka street spellings are a transliteration — to be checked by a native speaker.
export const bythimPickup={ru:'ул. Налбандяна, 13',hy:'Նալբանդյան փողոց, 13',ka:'ნალბანდიანის ქუჩა, 13'};
export const bythimPickupSql=()=>[`UPDATE vendors SET pickup='${JSON.stringify(bythimPickup).replace(/'/g,"''")}' WHERE id='${bythimVendor.id}';`];
