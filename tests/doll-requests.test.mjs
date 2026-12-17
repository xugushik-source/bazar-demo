import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {handle} from '../src/worker.mjs';

const pixel='/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDzeiiitDgP/9k=';
const origin='https://bazar.test';
const actor={id:'owner-dolls-test',owner:true};
const request=(args={})=>({command:crypto.randomUUID(),kind:'portrait',size:'medium',dollName:'Ани',
  wishes:'Платье и коса',wrap:true,card:'С днём рождения!',name:'Тест',phone:'+995 555 001 234',
  lang:'hy',consent:true,photos:['data:image/jpeg;base64,'+pixel],...args});
async function call(DB,path,{b,user=null,ip='192.0.2.11',headers={},env={},ctx}={}){
  return handle(new Request(origin+path,{method:b?'POST':'GET',headers:{
    'CF-Connecting-IP':ip,...(b?{'Content-Type':'application/json','X-Bazar-CSRF':'1','Origin':origin}:{}),...headers
  },...(b?{body:JSON.stringify(b)}:{})}),{DB,PRIVATE_SITES_SESSION:async()=>user,...env},ctx);
}

test('doll requests are isolated from basket orders, saved once, and only the owner can see their private photos',async()=>{
 const db=new LocalD1();try{migrate(db);
  const sent=[],tasks=[];const env={TELEGRAM_BOT_TOKEN:'test',TELEGRAM_FETCH:async(_url,init)=>{
    sent.push(JSON.parse(init.body));return Response.json({ok:true,result:{message_id:99}});
  }};
  db.exec(`INSERT INTO users(id,email,name,hash,salt,owner) VALUES ('${actor.id}','test@bazar.test','Test','x','x',1);
    INSERT INTO tg_links(id,kind,ref_id,chat_id,telegram_user,title,created_at)
    VALUES ('private','OWNER','${actor.id}','8529','8529','Private','test'),
           ('group','SUPPLIER','nobody','-800',NULL,'Group','test');`);
  const ctx={waitUntil(task){tasks.push(task);}},b=request();
  let r=await call(db,'/api/doll-requests',{b,env,ctx});assert.equal(r.status,201);
  const result=await r.json();assert.deepEqual(Object.keys(result).sort(),['id','ok','status']);assert.equal(result.status,'NEW');
  await Promise.all(tasks);assert.equal(sent.length,1);assert.equal(sent[0].chat_id,'8529');
  assert.ok(!JSON.stringify(sent).includes('555001234')&&!JSON.stringify(sent).includes('Платье')&&!JSON.stringify(sent).includes('base64'));
  r=await call(db,'/api/doll-requests',{b,env,ctx});assert.equal(r.status,200);assert.equal((await r.json()).id,result.id);assert.equal(tasks.length,1);
  assert.equal((await call(db,'/api/doll-requests',{b:{...b,dollName:'Другой'}})).status,409);
  assert.equal((await call(db,'/api/manage/doll-requests')).status,401);
  assert.equal((await call(db,'/api/manage/doll-requests',{user:{id:'staff',owner:false}})).status,403);
  const owner=await call(db,'/api/manage/doll-requests',{user:actor});assert.equal(owner.headers.get('cache-control'),'no-store');
  const {requests}=await owner.json();assert.equal(requests.length,1);assert.equal(requests[0].dollName,'Ани');
  assert.equal(requests[0].phone,'+995555001234');assert.equal(requests[0].wrap,true);assert.equal(requests[0].photos.length,1);
  assert.deepEqual(Object.keys(requests[0].photos[0]),['id']);
  const photoPath='/api/manage/doll-request-photo?id='+requests[0].photos[0].id;
  assert.equal((await call(db,photoPath)).status,401);assert.equal((await call(db,photoPath,{user:{owner:false}})).status,403);
  const image=await call(db,photoPath,{user:actor});assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/jpeg');
  assert.equal(image.headers.get('cache-control'),'private, no-store');
  assert.equal((await call(db,'/api/manage/doll-requests/status',{b:{id:result.id,status:'CONFIRMED'}})).status,401);
  assert.equal((await call(db,'/api/manage/doll-requests/status',{user:actor,b:{id:result.id,status:'CONFIRMED'}})).status,200);
  assert.equal((await (await call(db,'/api/manage/doll-requests',{user:actor})).json()).requests[0].status,'CONFIRMED');
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM orders').first()).n,0);
 }finally{db.close();}
});

test('new doll intake rejects missing consent, invalid/incomplete photos, oversized payloads and spam',async()=>{
 const db=new LocalD1();try{migrate(db);
  const callPublic=b=>call(db,'/api/doll-requests',{b});
  assert.equal((await callPublic(request({consent:false}))).status,400);
  let r=await callPublic(request({photos:[]}));assert.equal(r.status,400);assert.equal((await r.json()).error,'PHOTO_REQUIRED');
  r=await callPublic(request({photos:['data:image/jpeg;base64,aGVsbG8=']}));assert.equal((await r.json()).error,'INVALID_PHOTO');
  assert.equal((await callPublic(request({photos:Array(4).fill('data:image/jpeg;base64,'+pixel)}))).status,400);
  assert.equal((await callPublic(request({wishes:'x'.repeat(610000)}))).status,413);
  assert.equal((await call(db,'/api/doll-requests',{b:request(),headers:{Origin:'https://example.com'}})).status,403);
  for(let n=0;n<4;n++)assert.equal((await callPublic(request({kind:'sample',sample:'Розовое платье',photos:[]}))).status,201);
  assert.equal((await callPublic(request({kind:'sample',sample:'Розовое платье',photos:[]}))).status,429);
  const total=(await db.prepare('SELECT COUNT(*) n FROM doll_requests').first()).n;assert.equal(total,4);
 }finally{db.close();}
});
