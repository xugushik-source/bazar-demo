import {q} from './commerce.mjs';
import {fail,uuid,now,sha} from './security.mjs';
import {configured,telegramCall} from './telegram.mjs';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const statuses=new Set(['NEW','REVIEWED','CONFIRMED','DONE','CANCELLED']);
const kinds=new Set(['portrait','sample','idea']);
const sizes=new Set(['small','medium','large','unsure']);
const langs=new Set(['ru','hy','ka']);
const pageSize=30;
const maxJPEG=180000;

function field(v,max,required=false){
  if(v==null&&!required)return '';
  if(typeof v!=='string'||v.length>max||/\p{Cc}/u.test(v.replace(/[\r\n\t]/g,'')))fail('INVALID_INPUT');
  const out=v.trim();
  if(required&&!out)fail('INVALID_INPUT');
  return out;
}
function identifier(v){if(typeof v!=='string'||!UUID.test(v))fail('INVALID_INPUT');return v.toLowerCase();}
function owner(user){if(!user)fail('LOGIN_REQUIRED',401);if(!user.owner)fail('FORBIDDEN',403);}
function normalizePhone(v){
  const raw=field(v,35,true);if(!/^\+?[0-9 ()-]+$/.test(raw))fail('INVALID_PHONE');
  const digits=raw.replace(/\D/g,'');if(digits.length<7||digits.length>15)fail('INVALID_PHONE');
  return (raw.startsWith('+')?'+':'')+digits;
}

// Canvas uploads are JPEG; strip metadata even for callers bypassing the canvas.
function imageData(v){
  const match=typeof v==='string'&&/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(v);
  if(!match||match[1].length>maxJPEG)fail('INVALID_PHOTO');
  let bin;
  try{bin=atob(match[1]);}catch{fail('INVALID_PHOTO');}
  const byte=i=>bin.charCodeAt(i);
  if(bin.length<30||byte(0)!==255||byte(1)!==216||byte(bin.length-2)!==255||byte(bin.length-1)!==217)fail('INVALID_PHOTO');
  let offset=2,dimensions=false,clean=bin.slice(0,2);
  while(offset+4<bin.length){
    if(byte(offset)!==255)fail('INVALID_PHOTO');
    const marker=byte(offset+1),length=byte(offset+2)*256+byte(offset+3),end=offset+2+length;
    if(length<2||end>bin.length-2)fail('INVALID_PHOTO');
    if(marker===192||marker===193||marker===194){
      if(length<8||dimensions)fail('INVALID_PHOTO');
      const height=byte(offset+5)*256+byte(offset+6),width=byte(offset+7)*256+byte(offset+8);
      if(!width||!height||width>1600||height>1600)fail('INVALID_PHOTO');
      dimensions=true;
    }
    if(marker===218){if(!dimensions||end>=bin.length-2)fail('INVALID_PHOTO');return btoa(clean+bin.slice(offset));}
    if(marker!==254&&!(marker>=224&&marker<=239))clean+=bin.slice(offset,end);
    offset=end;
  }
  fail('INVALID_PHOTO');
}

export async function newDollRequest(db,req,b){
  const command=identifier(b.command),kind=b.kind,size=b.size,lang=langs.has(b.lang)?b.lang:'ru';
  if(b.consent!==true||!kinds.has(kind)||!sizes.has(size)||typeof b.wrap!=='boolean'||!Array.isArray(b.photos)||b.photos.length>3)fail('INVALID_INPUT');
  const photos=b.photos.map(imageData);
  const sample=field(b.sample,100),dollName=field(b.dollName,80),wishes=field(b.wishes,1200),
    card=field(b.card,350),name=field(b.name,80,true),phone=normalizePhone(b.phone);
  if(kind==='portrait'&&!photos.length)fail('PHOTO_REQUIRED');
  if(kind==='sample'&&!sample&&!photos.length&&!wishes)fail('DETAILS_REQUIRED');
  if(kind==='idea'&&!wishes&&!photos.length)fail('DETAILS_REQUIRED');
  const fingerprint=await sha(JSON.stringify([kind,sample,dollName,size,wishes,b.wrap,card,name,phone,lang,photos]));
  const find=()=>q(db,'SELECT id,fingerprint FROM doll_requests WHERE command=?',command).first();
  const duplicate=row=>{if(row.fingerprint!==fingerprint)fail('IDEMPOTENCY_CONFLICT',409);return {id:row.id,created:false};};
  const existing=await find();if(existing)return duplicate(existing);
  const created=now(),cutoff=new Date(Date.now()-3600000).toISOString(),id=uuid();
  const network=await sha('bazar-dolls-v1:'+created.slice(0,10)+':'+(req.headers.get('CF-Connecting-IP')||'local'));
  const prefix=q(db,`INSERT INTO doll_requests
    (id,command,fingerprint,network_key,kind,sample,doll_name,size,wishes,wrap,card,name,phone,lang,created_at,updated_at)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE
      (SELECT COUNT(*) FROM doll_requests WHERE network_key=? AND created_at>?)<10
      AND (SELECT COUNT(*) FROM doll_requests WHERE phone=? AND created_at>?)<4
    ON CONFLICT(command) DO NOTHING`,
    id,command,fingerprint,network,kind,sample,dollName,size,wishes,b.wrap?1:0,card,name,phone,lang,created,created,network,cutoff,phone,cutoff);
  const writes=await db.batch([prefix,...photos.map((jpeg,position)=>q(db,
    'INSERT INTO doll_request_photos(id,request_id,position,jpeg) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM doll_requests WHERE id=?)',
    uuid(),id,position,jpeg,id))]);
  if(!writes[0].meta.changes){const raced=await find();if(raced)return duplicate(raced);fail('RATE_LIMITED',429);}
  return {id,created:true};
}

export async function dollRequests(db,user,cursor){
  owner(user);
  let rows;
  const fields='id,kind,sample,doll_name AS dollName,size,wishes,wrap,card,name,phone,lang,status,created_at,updated_at';
  if(cursor){
    const [at,id,extra]=cursor.split('~');
    if(extra!==undefined||!UUID.test(id||'')||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(at))fail('INVALID_INPUT');
    rows=(await q(db,`SELECT ${fields} FROM doll_requests WHERE (created_at,id)<(?,?) ORDER BY created_at DESC,id DESC LIMIT ?`,at,id,pageSize+1).all()).results;
  }else rows=(await q(db,`SELECT ${fields} FROM doll_requests ORDER BY created_at DESC,id DESC LIMIT ?`,pageSize+1).all()).results;
  const batch=rows.slice(0,pageSize),last=batch.at(-1),next_cursor=rows.length>pageSize?last.created_at+'~'+last.id:null;
  if(!batch.length)return {requests:[],next_cursor};
  const ids=batch.map(row=>row.id),photos=(await q(db,
    'SELECT id,request_id FROM doll_request_photos WHERE request_id IN ('+ids.map(()=>'?').join(',')+') ORDER BY position',...ids).all()).results;
  return {requests:batch.map(row=>({...row,wrap:!!row.wrap,photos:photos.filter(p=>p.request_id===row.id).map(({id})=>({id}))})),next_cursor};
}
export async function dollPhoto(db,user,id){
  owner(user);
  const photo=await q(db,'SELECT jpeg FROM doll_request_photos WHERE id=?',identifier(id)).first();
  if(!photo)fail('NOT_FOUND',404);
  return new Response(Uint8Array.from(atob(photo.jpeg),c=>c.charCodeAt(0)),{headers:{
    'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'
  }});
}
export async function dollStatus(db,user,b){
  owner(user);const id=identifier(b.id),status=b.status;if(!statuses.has(status))fail('INVALID_INPUT');
  const r=await q(db,'UPDATE doll_requests SET status=?,updated_at=? WHERE id=?',status,now(),id).run();
  if(!r.meta.changes)fail('NOT_FOUND',404);
  return {ok:true,id,status};
}
export async function notifyDollRequest(db,env,id){
  if(!configured(env))return;
  const links=(await q(db,`SELECT l.chat_id FROM tg_links l JOIN users u ON u.id=l.ref_id
    WHERE l.kind='OWNER' AND l.active=1 AND u.owner=1 AND u.active=1 AND l.chat_id=l.telegram_user`).all()).results;
  await Promise.allSettled(links.map(l=>telegramCall(env,'sendMessage',{
    chat_id:l.chat_id,
    text:'🧶 Новая заявка «Ахалкалашки» · '+id.slice(-8).toUpperCase(),
    reply_markup:{inline_keyboard:[[{text:'Открыть заявки',url:'https://bazarka.ge/dolls/manage.html'}]]}
  })));
}
