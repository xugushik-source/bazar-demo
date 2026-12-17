import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {handle} from '../src/worker.mjs';
import {passwordHash,sha,token} from '../src/security.mjs';

test('owner password recovery requires a trusted private Telegram and the initiating session; keeps it and revokes others', async () => {
  const DB=new LocalD1(); migrate(DB);
  try{
   const owner='local-owner', employee='local-staff', old='A sample old password 123', fresh='Qu2&Wa9!', salt=token();
   const a=token(), b=token(), c=token(), hashA=await sha(a), hashB=await sha(b), hashC=await sha(c);
   const q=(sql,...args)=>DB.prepare(sql).bind(...args);
   const oldDate=new Date(Date.now()-48*3600000).toISOString();
   const password=await passwordHash(old,salt);
   for(const [id,email,isOwner] of [[owner,'test@example.invalid',1],[employee,'staff@example.invalid',0]])await q('INSERT INTO users(id,email,name,hash,salt,active,owner) VALUES(?,?,?,?,?,1,?)',id,email,id,password,salt,isOwner).run();
   for(const [id,hash] of [[owner,hashA],[owner,hashB],[employee,hashC]])await q('INSERT INTO sessions VALUES(?,?,?)',hash,id,Date.now()+3600000).run();
   let sent;
   const env={DB,TELEGRAM_BOT_TOKEN:'fixture-token',TELEGRAM_WEBHOOK_SECRET:'fixture-check'.repeat(3),TELEGRAM_FETCH:async(_url, init)=>{sent=JSON.parse(init.body);return Response.json({ok:true,result:{message_id:11}});}};
   const call=(route,cookie=a,body={},origin='https://bazarka.ge',host='https://bazarka.ge')=>handle(new Request(host+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Bazar-CSRF':'1',Origin:origin,...(cookie?{Cookie:'bazar_session='+cookie}:{})},body:JSON.stringify(body)}),env);
   const send='manage/owner-recovery/send', finish='manage/owner-recovery/finish';
   assert.equal((await call(send,'')).status,401);
   assert.equal((await call(send,c)).status,403);
   assert.equal((await call(send,a,{},'https://bogus.invalid')).status,403);
   assert.equal((await call(send,a,{},'https://bogus.invalid','https://bogus.invalid')).status,403);
   assert.equal((await call(send)).status,409);
   await q('INSERT INTO tg_links(id,kind,ref_id,chat_id,telegram_user,title,created_at) VALUES(?,?,?,?,?,?,?)','tg-local','OWNER',owner,'100','100','Private fixture',oldDate).run();
   await q('INSERT INTO tg_identities(telegram_user,user_id,chat_id,linked_at) VALUES(?,?,?,?)','100',owner,'100',new Date().toISOString()).run();
   assert.equal((await call(send)).status,409);
   await q('UPDATE tg_identities SET linked_at=? WHERE user_id=?',oldDate,owner).run();
   assert.equal((await call(send,a,{},'https://bazar.xugushik.workers.dev','https://bazar.xugushik.workers.dev')).status,200);
   assert.match(sent.text,/bazar\.xugushik\.workers\.dev/);
   assert.equal(sent.chat_id,'100');
   const code=sent.text.match(/[A-F0-9]{10}/)[0];
   assert.equal((await call(send)).status,429);
   assert.equal((await call(finish,b,{code,password:fresh})).status,409);
   assert.equal((await call(finish,a,{code,password:'1234aB!'})).status,400);
   assert.equal((await call(finish,a,{code,password:'12345678'})).status,400);
   assert.equal((await call(finish,a,{code:code[0]==='F'?'A'+code.slice(1):'F'+code.slice(1),password:fresh})).status,400);
   assert.equal((await call(finish,a,{code,password:fresh})).status,200);
   assert.equal((await call(finish,a,{code,password:fresh})).status,409);
   assert.ok(await q('SELECT hash FROM sessions WHERE hash=?',hashA).first());
   assert.equal(await q('SELECT hash FROM sessions WHERE hash=?',hashB).first(),null);
   assert.ok(await q('SELECT hash FROM sessions WHERE hash=?',hashC).first());
   assert.equal((await call('login','',{email:'test@example.invalid',password:old})).status,401);
   assert.equal((await call('login','',{email:'test@example.invalid',password:fresh})).status,200);
  }finally{DB.close();}
});
