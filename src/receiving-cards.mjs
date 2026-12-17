import {firstPrepayDue} from './order-prepay.mjs';
// Manual recipient details, not a payment processor. No CVV, expiry, account PIN,
// payment initiation or PANs in order records, Telegram, errors, logs or public catalogues.
import {fail,uuid} from './security.mjs';
const PREFIX='manual-receiving-cards:';
const MAX_CARDS=6;
const TAG='bazar/receiving-cards/v1';
const enc=new TextEncoder(),dec=new TextDecoder();
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x)));
const parse=(s,fallback)=>{try{return JSON.parse(s)??fallback}catch{return fallback}};
const slot=city=>PREFIX+city;

async function key(env){
  const dedicated=env.BAZAR_RECEIVING_CARD_KEY;
  const configured=dedicated!==undefined&&dedicated!==null&&dedicated!=='';
  const value=configured?dedicated:env.BAZAR_OWNER_PASSWORD;
  if(typeof value!=='string'||value.length<(configured?32:16)||value.length>4096)return null;
  // The existing owner secret is only a fallback. HKDF isolates this key from
  // the owner account and other uses of the secret. Prefer a dedicated random key.
  const material=await crypto.subtle.importKey('raw',enc.encode(value),'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode(TAG),info:enc.encode('recipient-aes-256-gcm')},
    material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const aad=city=>enc.encode(TAG+'\n'+slot(city));
async function seal(k,city,cards){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(city)},k,enc.encode(JSON.stringify(cards)));
  return JSON.stringify({v:1,iv:b64(iv),data:b64(cipher)});
}
async function unseal(k,city,value){
  if(value===undefined||value===null)return [];
  if(typeof value!=='string'||value.length>8192)throw Error('invalid envelope');
  const e=parse(value,{});
  if(e.v!==1||typeof e.iv!=='string'||typeof e.data!=='string')throw Error('invalid envelope');
  const iv=bytes(e.iv);
  if(iv.length!==12)throw Error('invalid envelope');
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad(city)},k,bytes(e.data));
  const list=JSON.parse(dec.decode(plain));
  if(!Array.isArray(list)||list.length>MAX_CARDS||list.some(c=>!c||typeof c.id!=='string'||typeof c.bank!=='string'||
      typeof c.holder!=='string'||typeof c.number!=='string'||!/^[0-9]{13,19}$/.test(c.number)))throw Error('invalid envelope');
  return list;
}
async function configuredKey(env){try{return await key(env)}catch{return null}}
const query=(db,sql,...values)=>db.prepare(sql).bind(...values);
export function cardNetwork(number){
  if(/^4/.test(number))return 'Visa';
  if(/^(?:34|37)/.test(number))return 'American Express';
  const prefix=Number(number.slice(0,4));
  return /^5[1-5]/.test(number)||(prefix>=2221&&prefix<=2720)?'Mastercard':null;
}
const masked=({id,bank,holder,number})=>({id,bank,holder,last4:number.slice(-4),network:cardNetwork(number)});
async function cardState(db,k,city){
  const row=await query(db,'SELECT value FROM app_config WHERE key=?',slot(city)).first();
  try{return {value:row?.value,cards:await unseal(k,city,row?.value)}}catch{return null}
}
function label(value,max){
  if(typeof value!=='string')fail('INVALID_RECEIVING_CARD');
  const v=value.trim();
  if(!v||v.length>max||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(v))fail('INVALID_RECEIVING_CARD');
  return v;
}
function number(value){
  if(typeof value!=='string'||value.length>38||!/^[0-9 -]+$/.test(value))fail('INVALID_RECEIVING_CARD');
  const n=value.replace(/[^0-9]/g,'');
  if(n.length<13||n.length>19||/^([0-9])\1+$/.test(n))fail('INVALID_RECEIVING_CARD');
  let sum=0;
  for(let i=n.length-1,twice=false;i>=0;i--,twice=!twice){
    const d=Number(n[i])*(twice?2:1);
    sum+=d>9?d-9:d;
  }
  if(sum%10)fail('INVALID_RECEIVING_CARD');
  return n;
}
async function cityId(db,city){
  if(typeof city!=='string'||!/^[a-z0-9_-]{1,80}$/.test(city))fail('INVALID_INPUT');
  if(!await query(db,'SELECT id FROM cities WHERE id=? AND active=1',city).first())fail('NOT_FOUND',404);
  return city;
}
export async function receivingCardCities(db,env){
  const k=await configuredKey(env);
  if(!k)return [];
  const rows=(await query(db,'SELECT c.id,a.value FROM cities c JOIN app_config a ON a.key=?||c.id WHERE c.active=1 ORDER BY c.id',PREFIX).all()).results;
  return (await Promise.all(rows.map(async r=>{try{return (await unseal(k,r.id,r.value)).length?r.id:null}catch{return null}}))).filter(Boolean);
}
export async function receivingCardsConfigured(db,env,city){
  const k=await configuredKey(env);
  return !!(k&&(await cardState(db,k,city))?.cards.length);
}
export async function manageReceivingCards(db,env,city,b){
  await cityId(db,city);
  const k=await configuredKey(env);
  if(!k){
    if(b)fail('CARD_TRANSFER_UNAVAILABLE',409);
    return {cards:[],available:false};
  }
  let add=null,id=null;
  if(b){
    if(b.op==='add')add={id:uuid(),bank:label(b.bank,80),holder:label(b.holder,120),number:number(b.number)};
    else if(b.op==='remove'&&typeof b.id==='string'&&/^[0-9a-f-]{36}$/.test(b.id))id=b.id;
    else fail('INVALID_INPUT');
  }
  // CAS prevents last-write-wins on simultaneous admin changes; repeating a
  // successful add/remove does not create duplicates or write any order data.
  for(let attempt=0;attempt<4;attempt++){
    const state=await cardState(db,k,city);
    if(!state){
      if(b)fail('CARD_TRANSFER_UNAVAILABLE',409);
      return {cards:[],available:false};
    }
    const {value,cards}=state;
    if(!b)return {cards:cards.map(masked),available:true};
    if(add){
      const prior=cards.find(c=>c.number===add.number);
      if(prior){
        if(prior.bank!==add.bank||prior.holder!==add.holder)fail('RECEIVING_CARD_EXISTS',409);
        return {cards:cards.map(masked),available:true};
      }
      if(cards.length>=MAX_CARDS)fail('RECEIVING_CARD_LIMIT',409);
    }else if(!cards.some(c=>c.id===id))return {cards:cards.map(masked),available:true};
    const next=add?[...cards,add]:cards.filter(c=>c.id!==id),nextValue=await seal(k,city,next);
    const sql=value===undefined?
      ['INSERT INTO app_config(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING',slot(city),nextValue]:
      ['UPDATE app_config SET value=? WHERE key=? AND value=?',nextValue,slot(city),value];
    const result=await query(db,...sql).run();
    if(result.meta.changes===1)return {cards:next.map(masked),available:true};
  }
  fail('CONFLICT',409);
}
export function finalManualTransferBalance(o){
  const customer=parse(o.customer,{});
  if(customer.method!=='transfer'||!['card','russia'].includes(customer.payment_channel))fail('FORBIDDEN',403);
  const remaining=o.total-o.paid;
  if(o.status==='CANCELLED'||o.payment==='PAID'||o.payment==='REFUND_REVIEW')fail('CARD_TRANSFER_CLOSED',409);
  if(o.status==='AWAITING_APPROVAL'||o.proposal||!Number.isSafeInteger(remaining))fail('CARD_AMOUNT_PENDING',409);
  if(remaining<=0)fail('CARD_TRANSFER_CLOSED',409);
  if(firstPrepayDue(o))return remaining;
  const quotes=parse(o.quotes,[]);
  if(!Array.isArray(quotes)||!quotes.length)fail('CARD_AMOUNT_PENDING',409);
  if(quotes.some(q=>['WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED'].includes(q.mode))){
    const actuals=parse(o.actuals,null);
    if(!Array.isArray(actuals)||!quotes.every(q=>actuals.some(a=>a?.line_id===q.line_id)))fail('CARD_AMOUNT_PENDING',409);
  }
  return remaining;
}
export async function cardsForTransferOrder(db,env,o){
  if(parse(o.customer,{})?.payment_channel!=='card')fail('FORBIDDEN',403);
  const remaining=finalManualTransferBalance(o);
  const k=await configuredKey(env),state=k&&await cardState(db,k,o.city_id);
  if(!state?.cards.length)fail('CARD_TRANSFER_UNAVAILABLE',409);
  return {cards:state.cards.map(c=>({...masked(c),number:c.number})),remaining_minor:remaining,currency:o.currency,...(firstPrepayDue(o)?{prepayment:true}:{})};
}
