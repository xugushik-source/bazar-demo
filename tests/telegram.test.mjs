import test from 'node:test';import assert from 'node:assert/strict';
import {LocalD1}from '../tools/sqlite.mjs';import {migrate}from '../tools/migrate.mjs';import {seed,createUser}from '../tools/seed.mjs';
import {q,orderView,action,approve,createOrder,priceBasket,clock,confirmCollection}from '../src/commerce.mjs';
import {token}from '../src/security.mjs';import {botInvite,telegramWebhook,drainTelegram,backfill}from '../src/telegram.mjs';import {shift,cashReport,cashReview,courierSummary,remit}from '../src/couriers.mjs';
async function fixture(){const DB=new LocalD1();migrate(DB);await seed(DB,{karo:false});DB.exec('UPDATE cities SET simple_flow=0');const sent=[];let message=100;const env={DB,TELEGRAM_BOT_TOKEN:'fake-test-token',TELEGRAM_WEBHOOK_SECRET:token(),TELEGRAM_FETCH:async(url,init)=>{const method=url.split('/').pop(),body=JSON.parse(init.body);sent.push({method,...body});return Response.json({ok:true,result:method==='getMe'?{id:99,username:'bazar_test_bot'}:method==='getChatMember'?{status:body.user_id===666?'member':'administrator'}:method==='sendMessage'?{message_id:++message}:true})}};const owner={id:await createUser(DB,{email:'owner@test.invalid',name:'Owner',password:'long-test-password',owner:true}),owner:true,memberships:[]};return {env,DB,owner,sent,update:0}}
async function member(f,role,n,v='akhalkalaki-garden'){const id=await createUser(f.DB,{email:role+n+'@test.invalid',name:role+n,password:'long-test-password',vendor_id:v,role});return {id,owner:false,memberships:[{role,vendor_id:v}]}}
async function webhook(f,data){return telegramWebhook(new Request('https://bazar.test/api/telegram/webhook',{method:'POST',headers:{'Content-Type':'application/json','X-Telegram-Bot-Api-Secret-Token':f.env.TELEGRAM_WEBHOOK_SECRET},body:JSON.stringify(data)}),f.env)}

// Owner 22.11: a courier cannot take an order without checking in for the day; tests that claim directly check the courier in first
const checkIn=(f,u)=>f.DB.prepare("INSERT OR IGNORE INTO courier_shifts(user_id,city_id,day,mode,answered_at) VALUES(?,?,?,'DAY',?)").bind(u.id,'akhalkalaki',clock('Asia/Tbilisi').day,new Date().toISOString()).run();
async function bind(f,user,tg,kind='IDENTITY',ref=null,chat=tg){const b={kind,ref_id:ref,city_id:'akhalkalaki',lang:'ru'},inv=await botInvite(f.DB,b,user,f.env);const data={update_id:++f.update,message:{message_id:f.update,text:inv.command,chat:{id:chat,type:chat<0?'supergroup':'private',title:'Тестовая группа'},from:{id:tg,first_name:'Тест'}}};assert.equal((await webhook(f,data)).status,200);return (await q(f.DB,'SELECT * FROM tg_links WHERE chat_id=?',String(chat)).first())}
async function order(f,phone='+995555000001',ref=''){const b={city_id:'akhalkalaki',items:[{product_id:'akhalkalaki--apple_loose',selection:{grams:1000}},{product_id:'akhalkalaki--pear_loose',selection:{grams:1000}}],fulfillment:'delivery'},priced=await priceBasket(f.DB,b);return createOrder(f.DB,{...b,idem:crypto.randomUUID(),day:clock('Asia/Tbilisi',new Date(Date.now()+86400000)).day,minute:600,method:'cash',customer:{name:'ТЕСТ',phone,address:'НЕ ДОСТАВЛЯТЬ'},expected_total:priced.estimate_minor+500,maximum_total:priced.maximum_minor+500,accepted_weight_rules:true,privacy_consent:true,ref})}
async function act(f,o,a,user=f.owner,extra={}){const x=await q(f.DB,'SELECT version FROM orders WHERE id=?',o.id).first();return action(f.DB,{id:o.id,version:x.version,action:a,command:crypto.randomUUID(),...extra},user)}
async function click(f,link,o,action,tg){const buttons=(await q(f.DB,'SELECT * FROM tg_buttons WHERE link_id=? AND order_id=? ORDER BY rowid DESC',link.id,o.id).all()).results,button=buttons.find(b=>JSON.parse(b.payload).action===action);assert.ok(button,'missing '+action);const payload={update_id:++f.update,callback_query:{id:'cb'+f.update,data:'bz:'+button.id,from:{id:tg},message:{message_id:100,chat:{id:Number(link.chat_id),type:Number(link.chat_id)<0?'supergroup':'private'}}}};assert.equal((await webhook(f,payload)).status,200);return payload}
async function drain(f){return drainTelegram(f.env,'https://bazar.test',50)}
test('webhook denies missing/wrong secret before accepting updates; no external traffic without config',async()=>{const f=await fixture();try{const r=await telegramWebhook(new Request('https://bazar.test/api/telegram/webhook',{method:'POST',body:'{}'}),f.env);assert.equal(r.status,403);assert.equal((await drainTelegram({DB:f.DB},'https://bazar.test')).disabled,true);assert.equal((await f.DB.prepare('SELECT COUNT(*) n FROM tg_updates').first()).n,0)}finally{f.DB.close()}});
test('group connection is single use and requires Telegram administrator; private identity is a separate step',async()=>{const f=await fixture();try{const inv=await botInvite(f.DB,{kind:'DRIVER',city_id:'akhalkalaki'},f.owner,f.env),u={update_id:++f.update,message:{text:inv.command,chat:{id:-10,type:'supergroup'},from:{id:666}}};await webhook(f,u);assert.equal(await q(f.DB,'SELECT id FROM tg_links WHERE chat_id=?','-10').first(),null);u.update_id=++f.update;u.message.from.id=11;await webhook(f,u);assert.ok(await q(f.DB,'SELECT id FROM tg_links WHERE chat_id=?','-10').first());u.update_id=++f.update;u.message.chat.id=-20;await webhook(f,u);assert.equal(await q(f.DB,'SELECT id FROM tg_links WHERE chat_id=?','-20').first(),null)}finally{f.DB.close()}});
test('shared courier group uses pressing person, rejects outsiders and second courier; private details stay private',async()=>{const f=await fixture();try{const d=await member(f,'DRIVER','one'),d2=await member(f,'DRIVER','two');await bind(f,d,11);await bind(f,d2,22);const group=await bind(f,f.owner,1,'DRIVER',null,-100),o=await order(f);await drain(f);assert.equal(f.sent.filter(x=>x.chat_id===group.chat_id&&x.text).length,0,'no offer before the confirmation call (owner 22.10)');await act(f,o,'confirm');await drain(f);await click(f,group,o,'claim',666);assert.equal((await q(f.DB,'SELECT driver_id FROM orders WHERE id=?',o.id).first()).driver_id,null);await shift(f.DB,{city_id:'akhalkalaki',mode:'DAY'},d);const payload=await click(f,group,o,'claim',11);await webhook(f,payload);assert.equal((await q(f.DB,'SELECT driver_id FROM orders WHERE id=?',o.id).first()).driver_id,d.id);await drain(f);await shift(f.DB,{city_id:'akhalkalaki',mode:'DAY'},d2);await click(f,group,o,'claim',22);assert.equal((await q(f.DB,'SELECT driver_id FROM orders WHERE id=?',o.id).first()).driver_id,d.id,'second courier cannot take it');assert.ok(!(await q(f.DB,"SELECT id FROM tg_buttons WHERE link_id=? AND payload NOT LIKE '%claim%' AND payload NOT LIKE '%\"join\"%'",group.id).first()),'the group has only «Беру» (and «Я курьер» for outsiders)');assert.ok(f.sent.some(x=>x.chat_id===group.chat_id&&/Я курьер/.test(x.text||'')),'an outsider pressing «Беру» is offered to join');const grouped=f.sent.filter(x=>x.chat_id===group.chat_id&&x.text);assert.ok(grouped.every(x=>!x.text.includes('995555000001')&&!x.text.includes('НЕ ДОСТАВЛЯТЬ')));assert.ok(f.sent.some(x=>x.chat_id==='11'&&x.text?.includes('995555000001')))}finally{f.DB.close()}});
test('two-supplier bot workflow: no preparation before call, missing, buyer approval, edited messages, delivery, separate payment',async()=>{const f=await fixture();try{const d=await member(f,'DRIVER','d'),s1=await member(f,'SUPPLIER','s1'),s2=await member(f,'SUPPLIER','s2','akhalkalaki-farm');const dl=await bind(f,d,11);await bind(f,s1,21);await bind(f,s2,22);const gl=await bind(f,f.owner,1,'DRIVER',null,-100),g1=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),g2=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-farm',-300),ol=await bind(f,f.owner,1,'OWNER'),o=await order(f);const invite=await botInvite(f.DB,{id:o.id,key:o.key,lang:'ru'},null,f.env,true);await webhook(f,{update_id:++f.update,message:{text:invite.command,chat:{id:31,type:'private'},from:{id:31}}});const cl=await q(f.DB,'SELECT * FROM tg_links WHERE chat_id=?','31').first();await drain(f);assert.equal((await q(f.DB,'SELECT COUNT(*) n FROM tg_buttons WHERE link_id=?',g1.id).first()).n,0);assert.ok(f.sent.filter(x=>x.chat_id==='-200').every(x=>!x.text?.includes('Груша')&&!x.text?.includes('995555')));await shift(f.DB,{city_id:'akhalkalaki',mode:'DAY'},d);await act(f,o,'confirm');await drain(f);await click(f,gl,o,'claim',11);await drain(f);await click(f,g1,o,'available',21);await drain(f);await click(f,g2,o,'missing',22);assert.ok(f.sent.some(x=>x.chat_id==='-300'&&/чего нет\?/.test(x.text||'')&&x.reply_markup.inline_keyboard.some(r=>/❌ Груш/.test(r[0].text))),'owner 12.11: the supplier picks the missing item');await click(f,g2,o,'miss_line',22);{const today=clock('Asia/Tbilisi').day;assert.ok(await q(f.DB,'SELECT 1 FROM day_closures WHERE product_id=? AND day=?','akhalkalaki--pear_loose',today).first(),'owner 12.11: the missing item is closed on the site for today')}assert.equal((await q(f.DB,'SELECT status FROM order_groups WHERE order_id=? AND vendor_id=?',o.id,'akhalkalaki-farm').first()).status,'MISSING');await act(f,o,'replace',s2,{items:[{product_id:'akhalkalaki--apple_loose',selection:{grams:1000}},{product_id:'akhalkalaki--pear_loose',selection:{grams:900}}]});await drain(f);await click(f,cl,o,'approve',666);assert.equal((await orderView(f.DB,o.id,f.owner)).status,'AWAITING_APPROVAL');await click(f,cl,o,'approve',31);for(const [u,v] of [[s1,'akhalkalaki-garden'],[s2,'akhalkalaki-farm']])await act(f,o,'available',u,{vendor_id:v});await act(f,o,'weigh',s1,{actuals:[{line_id:'akhalkalaki--apple_loose',net_g:1000}]});await act(f,o,'weigh',s2,{actuals:[{line_id:'akhalkalaki--pear_loose',net_g:900}]});for(const [u,v] of [[s1,'akhalkalaki-garden'],[s2,'akhalkalaki-farm']]){await act(f,o,'prepare',u,{vendor_id:v});await act(f,o,'ready',u,{vendor_id:v})}await act(f,o,'submit_collection');await act(f,o,'check_collection');await confirmCollection(f.DB,{id:o.id,key:o.key,version:(await q(f.DB,'SELECT version FROM orders WHERE id=?',o.id).first()).version,accepted:true});await drain(f);await click(f,dl,o,'pickup_photo',11);assert.equal((await q(f.DB,'SELECT status FROM orders WHERE id=?',o.id).first()).status,'OUT_FOR_DELIVERY','«Забрал» is one tap: pickup and departure, no photo (owner 21.12)');await drain(f);await click(f,dl,o,'handover_photo',11);await drain(f);assert.equal((await orderView(f.DB,o.id,f.owner)).status,'COMPLETED','«Отвёз» is one tap, no photo');assert.equal((await orderView(f.DB,o.id,f.owner)).payment,'UNPAID');const p=await click(f,dl,o,'cash',11);await webhook(f,p);await drain(f);assert.equal((await orderView(f.DB,o.id,f.owner)).payment,'PAID','cash counts at once (owner 22.10)');assert.equal((await f.DB.prepare('SELECT COUNT(*) n FROM courier_cash').first()).n,1);assert.equal((await f.DB.prepare('SELECT COUNT(*) n FROM payments').first()).n,1);assert.equal(f.sent.filter(x=>x.method==='sendMessage'&&x.chat_id==='-100').length,1);assert.ok(f.sent.some(x=>x.method==='editMessageText'&&x.chat_id==='-100'));assert.equal((await f.DB.prepare('SELECT COUNT(*) n FROM orders').first()).n,1)}finally{f.DB.close()}});
test('Telegram 429 queues retry; ambiguous first send is held to prevent duplicate messages; orders survive',async()=>{const f=await fixture();try{await bind(f,f.owner,1,'OWNER');const o=await order(f);f.env.TELEGRAM_FETCH=async()=>Response.json({ok:false,error_code:429,parameters:{retry_after:2}});await drain(f);let j=await f.DB.prepare('SELECT * FROM tg_jobs').first();assert.equal(j.attempts,1);assert.equal(j.message_id,null);await f.DB.prepare('UPDATE tg_jobs SET next_at=0').run();f.env.TELEGRAM_FETCH=async()=>{throw Error('network')};await drain(f);j=await f.DB.prepare('SELECT * FROM tg_jobs').first();assert.equal(j.ambiguous,1);assert.equal((await drain(f)).sent,0);assert.ok(await q(f.DB,'SELECT id FROM orders WHERE id=?',o.id).first())}finally{f.DB.close()}});
test('shifts are immutable for day, emergency leave once, revoked staff lose callback rights',async()=>{const f=await fixture();try{const d=await member(f,'DRIVER','d');await shift(f.DB,{city_id:'akhalkalaki',mode:'DAY'},d);await assert.rejects(shift(f.DB,{city_id:'akhalkalaki',mode:'OFF'},d),/SHIFT_LOCKED/);await shift(f.DB,{city_id:'akhalkalaki',leave:true},d);await assert.rejects(shift(f.DB,{city_id:'akhalkalaki',leave:true},d),/INVALID_TRANSITION/);await bind(f,d,11);const gl=await bind(f,f.owner,1,'DRIVER',null,-100),o=await order(f);await act(f,o,'confirm');await drain(f);await q(f.DB,'DELETE FROM memberships WHERE user_id=?',d.id).run();await click(f,gl,o,'claim',11);assert.equal((await q(f.DB,'SELECT driver_id FROM orders WHERE id=?',o.id).first()).driver_id,null)}finally{f.DB.close()}});
test('courier cash is city scoped, reviewed separately, remittance cannot exceed cash, repeats cannot duplicate',async()=>{const f=await fixture();try{const d=await member(f,'DRIVER','d'),o=await order(f);await checkIn(f,d);await act(f,o,'claim',d);await act(f,o,'confirm',d);await act(f,o,'weigh',f.owner,{actuals:[{line_id:'akhalkalaki--apple_loose',net_g:1000},{line_id:'akhalkalaki--pear_loose',net_g:1000}]});await q(f.DB,"UPDATE orders SET status='COMPLETED' WHERE id=?",o.id).run();const current=await orderView(f.DB,o.id,f.owner),b={id:o.id,version:current.version,command:crypto.randomUUID(),amount:current.total,method:'cash'},r=await cashReport(f.DB,b,d);await cashReport(f.DB,b,d);assert.equal((await orderView(f.DB,o.id,f.owner)).paid,0);await cashReview(f.DB,{report_id:r.id,accepted:true},f.owner);await cashReview(f.DB,{report_id:r.id,accepted:true},f.owner);assert.equal((await courierSummary(f.DB,f.owner,'akhalkalaki')).drivers[0].on_hand,current.total);const rem={driver_id:d.id,city_id:'akhalkalaki',amount:current.total,command:crypto.randomUUID(),reason:'Тест, без реальных денег'};await remit(f.DB,rem,f.owner);await remit(f.DB,rem,f.owner);await assert.rejects(remit(f.DB,{...rem,command:crypto.randomUUID()},f.owner));assert.equal((await courierSummary(f.DB,f.owner,'akhalkalaki')).drivers[0].on_hand,0);assert.equal((await f.DB.prepare('SELECT COUNT(*) n FROM courier_remittances').first()).n,1)}finally{f.DB.close()}});
import {webhookSecret}from '../src/telegram.mjs';
test('one saved bot token is sufficient: derived webhook secret is stable, purpose-bound and never the bot token',async()=>{const f=await fixture();try{delete f.env.TELEGRAM_WEBHOOK_SECRET;const secret=await webhookSecret(f.env);assert.match(secret,/^[a-f0-9]{64}$/);assert.notEqual(secret,f.env.TELEGRAM_BOT_TOKEN);assert.equal(secret,await webhookSecret(f.env));assert.notEqual(secret,await webhookSecret({...f.env,TELEGRAM_BOT_TOKEN:'different-token'}));const r=await telegramWebhook(new Request('https://bazar.test/api/telegram/webhook',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':secret},body:JSON.stringify({update_id:55})}),f.env);assert.equal(r.status,200)}finally{f.DB.close()}});

test('buyer transfer screenshot reaches the owner with «Деньги пришли / Не пришли»; confirming marks the order paid',async()=>{const f=await fixture();try{const ol=await bind(f,f.owner,1,'OWNER'),o=await order(f);const {savePhoto}=await import('../src/order-photos.mjs');
 await act(f,o,'confirm');await act(f,o,'weigh',f.owner,{actuals:[{line_id:'akhalkalaki--apple_loose',net_g:1000},{line_id:'akhalkalaki--pear_loose',net_g:1000}]});
 await savePhoto(f.DB,f.env,{id:o.id,kind:'RECEIPT',image:'data:image/jpeg;base64,'+Buffer.from('x').toString('base64'),command:'r1'},null,o.key);
 await click(f,ol,o,'receipt_bad',1);assert.ok(await q(f.DB,"SELECT id FROM events WHERE order_id=? AND event='RECEIPT_REJECTED'",o.id).first());assert.equal((await orderView(f.DB,o.id,f.owner)).payment,'UNPAID');
 await click(f,ol,o,'receipt_ok',1);assert.equal((await orderView(f.DB,o.id,f.owner)).payment,'PAID')}finally{f.DB.close()}});

test('courier joins from the group, the owner accepts in the bot, roll call marks the day, then «Беру» works; the owner can remove him',async()=>{const f=await fixture();try{
 const ol=await bind(f,f.owner,1,'OWNER'),group=await bind(f,f.owner,1,'DRIVER',null,-100);
 const say=(chat,text,from)=>webhook(f,{update_id:++f.update,message:{message_id:f.update,text,chat:{id:chat,type:chat<0?'supergroup':'private'},from:{id:from,first_name:'Гагик'}}});
 const press=async(link,action,tg)=>{const b=(await q(f.DB,'SELECT * FROM tg_buttons WHERE link_id=? ORDER BY rowid DESC',link.id).all()).results.find(x=>JSON.parse(x.payload).action===action);assert.ok(b,'missing '+action);return webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data:'bz:'+b.id,from:{id:tg,first_name:'Гагик'},message:{message_id:100,chat:{id:Number(link.chat_id)}}}})};
 await say(-100,'/courier',777);await press(group,'join',888);assert.ok(!(await q(f.DB,"SELECT 1 FROM tg_joins").first()),'someone else cannot press the button of another person');
 await press(group,'join',777);assert.equal((await q(f.DB,"SELECT state FROM tg_joins WHERE telegram_user='777'").first()).state,'PENDING');
 assert.ok(f.sent.some(x=>x.chat_id==='1'&&/Гагик хочет стать курьером/.test(x.text||'')),'the owner gets the request');
 await press(ol,'join_ok',1);const u=await q(f.DB,"SELECT u.* FROM users u JOIN tg_identities i ON i.user_id=u.id WHERE i.telegram_user='777'").first();assert.equal(u.name,'Гагик');assert.ok(await q(f.DB,"SELECT 1 FROM tg_links WHERE kind='PERSONAL' AND chat_id='777' AND active=1").first());
 const o=await order(f);await act(f,o,'confirm');await drain(f);await click(f,group,o,'claim',777);assert.equal((await q(f.DB,'SELECT driver_id FROM orders WHERE id=?',o.id).first()).driver_id,null,'no roll call answer — cannot take orders');
 await say(-100,'/smena',777);await press(group,'shift_day',777);assert.equal((await q(f.DB,'SELECT mode FROM courier_shifts WHERE user_id=?',u.id).first()).mode,'DAY');assert.ok(f.sent.some(x=>x.method==='editMessageText'&&/Гагик — ☀️ весь день/.test(x.text||'')),'the roll call shows him by name');
 await click(f,group,o,'claim',777);assert.equal((await q(f.DB,'SELECT driver_id FROM orders WHERE id=?',o.id).first()).driver_id,u.id);await drain(f);assert.ok(f.sent.some(x=>x.chat_id==='777'&&x.text?.includes('995555000001')),'his private chat gets the full card');
 assert.ok(!f.sent.some(x=>String(x.chat_id)==='-100'&&/заказ .* ваш/.test(x.text||'')),'owner 11.11: no hint in the group while the private chat works');
 {const o2=await order(f);await act(f,o2,'confirm');await drain(f);const orig=f.env.TELEGRAM_FETCH;f.env.TELEGRAM_FETCH=async(url,init)=>url.endsWith('/sendChatAction')?Response.json({ok:false,error_code:403,description:"Forbidden: bot can't initiate conversation with a user"}):orig(url,init);
  try{await click(f,group,o2,'claim',777)}finally{f.env.TELEGRAM_FETCH=orig}const hint=f.sent.find(x=>x.method==='sendMessage'&&String(x.chat_id)==='-100'&&/Гагик, заказ .* ваш.*«Старт»/s.test(x.text||''));
  assert.ok(hint,'owner 11.11: the group tells the courier to press «Старт»');assert.equal(hint.reply_markup.inline_keyboard[0][0].url,'https://t.me/bazar_test_bot');assert.ok(!/995555000001/.test(hint.text),'the buyer\'s phone stays out of the group')}
 await say(1,'/couriers',1);await press(ol,'courier_remove',1);assert.equal((await q(f.DB,'SELECT active FROM users WHERE id=?',u.id).first()).active,0);
}finally{f.DB.close()}});
test('supplier works only in its Telegram group (owner 29.10): an unlinked group member gets a bot-only supplier account that cannot log in, a real account is never widened, revoking blocks for good; the daily statement is answered in the group',async()=>{const f=await fixture();try{const {handle}=await import('../src/worker.mjs'),{notifyStatement}=await import('../src/telegram.mjs');
 const g1=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),ol=await bind(f,f.owner,1,'OWNER'),farm=await member(f,'SUPPLIER','farm','akhalkalaki-farm');await bind(f,farm,55);const o=await order(f);await act(f,o,'confirm');await drain(f);
 assert.ok(f.sent.filter(x=>x.chat_id==='-200'&&x.reply_markup).every(x=>!JSON.stringify(x.reply_markup).includes('#cabinet')),'no «open cabinet» for suppliers');
 const before=(await q(f.DB,'SELECT status FROM order_groups WHERE order_id=? AND vendor_id=?',o.id,'akhalkalaki-garden').first()).status;
 await click(f,g1,o,'available',55);assert.equal((await q(f.DB,'SELECT status FROM order_groups WHERE order_id=? AND vendor_id=?',o.id,'akhalkalaki-garden').first()).status,before,'another supplier\'s real account is not widened');assert.equal((await q(f.DB,'SELECT COUNT(*) n FROM memberships WHERE user_id=?',farm.id).first()).n,1);
 await webhook(f,{update_id:++f.update,callback_query:{id:'cbx',data:'bz:'+(await q(f.DB,"SELECT id FROM tg_buttons WHERE link_id=? AND order_id=? AND payload LIKE '%\"available\"%' ORDER BY rowid DESC",g1.id,o.id).first()).id,from:{id:777,first_name:'Каро',last_name:'Помощник'},message:{message_id:100,chat:{id:-200}}}});
 assert.notEqual((await q(f.DB,'SELECT status FROM order_groups WHERE order_id=? AND vendor_id=?',o.id,'akhalkalaki-garden').first()).status,before,'the group member answered without any site login');
 const bot=await q(f.DB,"SELECT u.*,m.vendor_id,m.role FROM tg_identities i JOIN users u ON u.id=i.user_id JOIN memberships m ON m.user_id=u.id WHERE i.telegram_user='777'").first();assert.deepEqual([bot.name,bot.vendor_id,bot.role,bot.owner],['Каро Помощник','akhalkalaki-garden','SUPPLIER',0]);
 for(const password of ['TELEGRAM-ONLY','-','','long-test-password']){const r=await handle(new Request('https://bazar.test/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-Bazar-CSRF':'1'},body:JSON.stringify({email:bot.email,password})}),{DB:f.DB});assert.notEqual(r.status,200,'bot-only account cannot log in')}
 // daily statement in the group
 const st=async(id,day)=>{await q(f.DB,"INSERT INTO vendor_statements(id,vendor_id,day,amount,lines,created_by,created_at,command) VALUES(?,?,?,?,?,?,?,?)",id,'akhalkalaki-garden',day,1234,JSON.stringify([{order_id:o.id,line_id:'x',amount:1234}]),f.owner.id,new Date().toISOString(),'c-'+id).run();f.sent.length=0;assert.equal((await notifyStatement(f.DB,f.env,id)).sent,1);const m=f.sent.find(x=>x.chat_id==='-200');assert.match(m.text,/12\.34 GEL/);return m.reply_markup.inline_keyboard[0].map(b=>b.callback_data)};
 const press=async(data,tg=777)=>webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data,from:{id:tg,first_name:'Каро'},message:{message_id:101,chat:{id:-200}}}});
 const [agree]=await st('st1','2026-10-28');await press(agree);assert.equal((await q(f.DB,'SELECT state FROM vendor_statements WHERE id=?','st1').first()).state,'AGREED');
 {const {payVendor}=await import('../src/vendor-ledger.mjs'),{notifyPayment}=await import('../src/telegram.mjs'),pay=await payVendor(f.DB,{vendor_id:'akhalkalaki-garden',amount:1000,method:'transfer',reason:'тест',command:'pay-1'},f.owner);f.sent.length=0;assert.equal((await notifyPayment(f.DB,f.env,pay.id)).sent,1);const m=f.sent.find(x=>x.chat_id==='-200');assert.match(m.text,/10\.00 GEL/);assert.match(m.text,/Остаток долга: 2\.34 GEL/);assert.equal((await notifyPayment(f.DB,f.env,pay.id)).sent,0,'notified once');
  await press(m.reply_markup.inline_keyboard[0][0].callback_data);assert.ok((await q(f.DB,'SELECT confirmed_at FROM vendor_payments WHERE id=?',pay.id).first()).confirmed_at,'owner 11.11: the supplier confirms the payment');
  const pay2=await payVendor(f.DB,{vendor_id:'akhalkalaki-garden',amount:100,method:'cash',reason:'тест',command:'pay-2'},f.owner);f.sent.length=0;await notifyPayment(f.DB,f.env,pay2.id);const m2=f.sent.find(x=>x.chat_id==='-200');f.sent.length=0;await press(m2.reply_markup.inline_keyboard[0][1].callback_data);assert.ok(f.sent.some(x=>x.chat_id===ol.chat_id&&/не получили/.test(x.text)),'the owner is told about «не получил»');assert.equal((await q(f.DB,'SELECT confirmed_at FROM vendor_payments WHERE id=?',pay2.id).first()).confirmed_at,null)}
 const [,disagree]=await st('st2','2026-10-29');await press(disagree);assert.equal((await q(f.DB,'SELECT state FROM vendor_statements WHERE id=?','st2').first()).state,'PROPOSED','asks why first');f.sent.length=0;
 await webhook(f,{update_id:++f.update,message:{message_id:900,text:'Помидоров было 3 кг, а не 4',chat:{id:-200,type:'supergroup'},from:{id:777,first_name:'Каро'}}});
 const s2=await q(f.DB,'SELECT * FROM vendor_statements WHERE id=?','st2').first();assert.deepEqual([s2.state,s2.answer_note],['DISPUTED','Помидоров было 3 кг, а не 4']);assert.ok(f.sent.some(x=>x.chat_id===ol.chat_id&&/оспорена/.test(x.text)),'the owner is told');
 // revoke: switched off for good, not re-created on the next press
 const r=await handle(new Request('https://bazar.test/api/manage/revoke',{method:'POST',headers:{'Content-Type':'application/json','X-Bazar-CSRF':'1',cookie:'bazar_session='+await (async()=>{const {sha,token}=await import('../src/security.mjs'),s=token();await q(f.DB,'INSERT INTO sessions(hash,user_id,expires) VALUES(?,?,?)',await sha(s),f.owner.id,Date.now()+100000).run();return s})()},body:JSON.stringify({user_id:bot.id,vendor_id:'akhalkalaki-garden'})}),{DB:f.DB});assert.equal(r.status,200);
 const [agree3]=await st('st3','2026-10-30');await press(agree3);assert.equal((await q(f.DB,'SELECT state FROM vendor_statements WHERE id=?','st3').first()).state,'PROPOSED');assert.equal((await q(f.DB,"SELECT COUNT(*) n FROM users WHERE email LIKE 'tg-777@%'").first()).n,1)}finally{f.DB.close()}});
test('supplier morning check (owner 29.10): «нет в наличии» hides a product until the supplier brings it back (owner 11.11), a new cost goes to the owner, «принять» sets cost and retail by the rule, own price and reject work; the first morning post is sent once',async()=>{const f=await fixture();try{const {catalog,clock:ck}=await import('../src/commerce.mjs'),{supplierCheckTick}=await import('../src/supplier-check.mjs'),{telegramCall}=await import('../src/telegram.mjs');
 await bind(f,f.owner,1);const ol=await bind(f,f.owner,1,'OWNER'),g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),apple='akhalkalaki--apple_loose';await q(f.DB,'UPDATE products SET cost=400,price=500 WHERE id=?',apple).run();
 const btn=async(link,pred)=>{const rows=(await q(f.DB,'SELECT * FROM tg_buttons WHERE link_id=? AND order_id IS NULL ORDER BY rowid DESC',link.id).all()).results,b=rows.find(r=>pred(JSON.parse(r.payload)));assert.ok(b,'no button');return 'bz:'+b.id};
 const press=async(link,data,tg)=>webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data,from:{id:tg,first_name:'Каро'},message:{message_id:500,chat:{id:Number(link.chat_id)}}}});
 const say=async(chat,tg,text)=>webhook(f,{update_id:++f.update,message:{message_id:++f.update,text,chat:{id:chat,type:chat<0?'supergroup':'private'},from:{id:tg,first_name:'Каро'}}});
 const ten=new Date(Date.UTC(2026,9,29,4,30));f.sent.length=0;await supplierCheckTick(f.DB,f.env,telegramCall,ten);await supplierCheckTick(f.DB,f.env,telegramCall,ten);assert.equal(f.sent.filter(x=>x.chat_id==='-200'&&/Доброе утро/.test(x.text||'')).length,1,'once a day');
 await press(g,await btn(g,p=>p.action==='sc_list'),777);assert.ok(f.sent.some(x=>x.method==='editMessageText'&&/стр\. 1/.test(x.text)));
 await press(g,await btn(g,p=>p.action==='sc_close'&&p.pid===apple),777);const today=ck('Asia/Tbilisi').day;assert.ok(await q(f.DB,'SELECT 1 FROM day_closures WHERE product_id=? AND day=?',apple,'9999-12-31').first(),'owner 11.11: «нет в наличии» lasts until the supplier brings the product back');assert.ok(!(await catalog(f.DB,'akhalkalaki')).products.some(p=>p.id===apple),'hidden until back');assert.ok(!(await catalog(f.DB,'akhalkalaki')).products.some(p=>p.id===apple),'still hidden on later days too');
 await assert.rejects(createOrder(f.DB,{city_id:'akhalkalaki',items:[{product_id:apple,selection:{grams:1000}}],fulfillment:'pickup',idem:crypto.randomUUID(),day:today,minute:1200,method:'cash',customer:{name:'Т',phone:'+995555000009'},expected_total:0,maximum_total:0,accepted_weight_rules:true,privacy_consent:true}),/CLOSED_TODAY/);
 await press(g,await btn(g,p=>p.action==='sc_close'&&p.pid===apple),777);assert.ok((await catalog(f.DB,'akhalkalaki')).products.some(p=>p.id===apple),'back on a second press');
 // new cost → owner → accept (25 % markup kept: 4.50 → 5.70)
 f.sent.length=0;await press(g,await btn(g,p=>p.action==='sc_list'&&p.mode==='price'),777);await press(g,await btn(g,p=>p.action==='sc_price'&&p.pid===apple),777);await say(-200,777,'четыре');assert.ok(f.sent.some(x=>/Не понял/.test(x.text||'')));await say(-200,777,'6');
 let r=await q(f.DB,"SELECT * FROM price_requests WHERE product_id=? AND state='PROPOSED'",apple).first();assert.deepEqual([r.new_cost,r.new_price,r.rule],[600,750,'25%']);assert.ok(f.sent.some(x=>x.chat_id===ol.chat_id&&/4\.00 ₾ → 6\.00 ₾/.test(x.text)&&/5\.00 ₾ → 7\.50 ₾/.test(x.text)));
 assert.equal((await q(f.DB,'SELECT cost FROM products WHERE id=?',apple).first()).cost,400,'nothing changes before the owner');
 await press(g,await btn(ol,p=>p.action==='pr_ok'&&p.id===r.id),777);assert.equal((await q(f.DB,'SELECT state FROM price_requests WHERE id=?',r.id).first()).state,'PROPOSED','the supplier cannot approve');
 await press(ol,await btn(ol,p=>p.action==='pr_ok'&&p.id===r.id),1);assert.deepEqual({...await q(f.DB,'SELECT cost,price FROM products WHERE id=?',apple).first()},{cost:600,price:750});assert.ok(f.sent.some(x=>x.chat_id==='-200'&&/Владелец принял/.test(x.text||'')));
 // own price, then reject
 await press(g,await btn(g,p=>p.action==='sc_list'&&p.mode==='price'),777);await press(g,await btn(g,p=>p.action==='sc_price'&&p.pid===apple),777);await say(-200,777,'3');r=await q(f.DB,"SELECT * FROM price_requests WHERE product_id=? AND state='PROPOSED'",apple).first();await press(ol,await btn(ol,p=>p.action==='pr_own'&&p.id===r.id),1);await say(1,1,'6.20');assert.deepEqual({...await q(f.DB,'SELECT cost,price FROM products WHERE id=?',apple).first()},{cost:300,price:620});
 await press(g,await btn(g,p=>p.action==='sc_list'&&p.mode==='price'),777);await press(g,await btn(g,p=>p.action==='sc_price'&&p.pid===apple),777);await say(-200,777,'9');r=await q(f.DB,"SELECT * FROM price_requests WHERE product_id=? AND state='PROPOSED'",apple).first();await press(ol,await btn(ol,p=>p.action==='pr_no'&&p.id===r.id),1);assert.equal((await q(f.DB,'SELECT state FROM price_requests WHERE id=?',r.id).first()).state,'REJECTED');assert.equal((await q(f.DB,'SELECT cost FROM products WHERE id=?',apple).first()).cost,300);
 // owner 06.11: a change within ±30 % applies by itself with the product's own markup; the owner is told
 f.sent.length=0;await press(g,await btn(g,p=>p.action==='sc_list'&&p.mode==='price'),777);await press(g,await btn(g,p=>p.action==='sc_price'&&p.pid===apple),777);await say(-200,777,'3,5');assert.equal((await q(f.DB,'SELECT cost FROM products WHERE id=?',apple).first()).cost,350);assert.ok(f.sent.some(x=>x.chat_id===ol.chat_id&&/автоматически/.test(x.text||'')));
 assert.ok(await q(f.DB,"SELECT 1 FROM operations_audit WHERE event='PRICE_CHANGE'").first())}finally{f.DB.close()}});
test('owner 04.11: every order message tells couriers and suppliers to call Арутюн (+995 579 145 634); couriers are told not to contact the buyer; buyers never see it',async()=>{const f=await fixture();try{
 const group=await bind(f,f.owner,1,'DRIVER',null,-100),sup=await bind(f,f.owner,2,'SUPPLIER','akhalkalaki-garden',-200),o=await order(f);{const {pickupSql}=await import('../src/pickup.mjs');for(const st of pickupSql())f.DB.exec(st)}await act(f,o,'confirm');await drain(f);
 const of=chat=>f.sent.filter(x=>x.chat_id===chat&&x.text);
 assert.ok(of(group.chat_id).length&&of(group.chat_id).every(x=>x.text.includes('579 145 634')&&x.text.includes('Получателю звоните, когда приехали')&&x.text.includes('Заказчику не звоните никогда')&&x.text.includes('Никаких вопросов')),'courier group');
 assert.ok(of(sup.chat_id).length&&of(sup.chat_id).every(x=>x.text.includes('579 145 634')&&x.text.includes('на месте никого нет')),'supplier group');
 assert.ok(of(group.chat_id).every(x=>x.text.includes('📍')&&/Джавахетская/.test(x.text)),'owner 11.11: the courier is told where to pick the goods up');assert.ok(!of(sup.chat_id).some(x=>x.text.includes('📍')),'the address is for couriers only');
 assert.ok(f.sent.filter(x=>![group.chat_id,sup.chat_id].includes(x.chat_id)&&x.text?.includes('Клиенту не звоните')).length===0,'nobody else gets the courier reminder');
}finally{f.DB.close()}});
test('owner 06.11: the supplier weighs item by item in the bot (kg or grams), sees the tolerance at once, confirms the summary; out of tolerance goes to the buyer',async()=>{const f=await fixture();try{f.DB.exec('UPDATE cities SET simple_flow=1');
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200);await bind(f,f.owner,1,'OWNER');const o=await order(f);await act(f,o,'confirm');await drain(f);
 const last=()=>f.sent.filter(x=>x.method==='sendMessage').at(-1),say=async (text,extra={})=>{const data={update_id:++f.update,message:{message_id:f.update,...(text==null?{}:{text}),chat:{id:-200,type:'supergroup'},from:{id:777,first_name:'Каро'},...extra}};assert.equal((await webhook(f,data)).status,200)};
 const reply={reply_to_message:{message_id:1,from:{id:42,is_bot:true,first_name:'Базар'}}},count=()=>f.sent.filter(x=>x.method==='sendMessage').length;
 await click(f,g,o,'weigh',777);assert.match(last().text,/1\/1 · Яблоки — заказано 1 кг/);
 // owner 20.11: a photo or a remark that is not a reply to the weight question gets no «Не понял число»
 let n=count();await say(null,{photo:[{file_id:'chek',width:10,height:10}]});await say('Ок, понял');assert.equal(count(),n,'the bot keeps quiet');
 await say('абв',reply);assert.match(last().text,/Не понял число/);
 await say('1,05');assert.match(last().text,/✅ Яблоки: 1,05 кг — в допуске/);assert.match(last().text,/Проверьте вес/);
 await click(f,g,o,'weigh_redo',777);assert.match(last().text,/1\/1 · Яблоки/);
 await say('1500');assert.match(last().text,/⚠️ Яблоки: 1,5 кг — вне допуска \(0,8 кг–1,2 кг\)/);
 await click(f,g,o,'weigh_ok',777);assert.match(last().text,/Вес записан/);
 const w=JSON.parse((await q(f.DB,'SELECT weighing FROM orders WHERE id=?',o.id).first()).weighing);assert.deepEqual(w.map(a=>[a.line_id,a.net_g]),[['akhalkalaki--apple_loose',1500]]);
 await drain(f);await click(f,g,o,'ready',777);assert.equal((await q(f.DB,"SELECT status FROM order_groups WHERE order_id=? AND vendor_id='akhalkalaki-garden'",o.id).first()).status,'READY')}finally{f.DB.close()}});
test('owner 20.11: when the supplier\'s part is ready the bot forgets the weight question and answers nothing until the next order',async()=>{const f=await fixture();try{f.DB.exec('UPDATE cities SET simple_flow=1');
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200);await bind(f,f.owner,1,'OWNER');const o=await order(f);await act(f,o,'confirm');await drain(f);
 const count=()=>f.sent.filter(x=>x.method==='sendMessage').length,say=async (text,extra={})=>{const data={update_id:++f.update,message:{message_id:f.update,...(text==null?{}:{text}),chat:{id:-200,type:'supergroup'},from:{id:777,first_name:'Каро'},...extra}};assert.equal((await webhook(f,data)).status,200)};
 await click(f,g,o,'weigh',777);assert.ok(await q(f.DB,"SELECT 1 FROM tg_dialogs WHERE action='weigh_step'").first());
 // the part is closed another way (the owner's «Готово за поставщика»)
 await act(f,o,'force_ready',f.owner,{vendor_id:'akhalkalaki-garden'});
 const n=count();await say('Нет денег');await say(null,{photo:[{file_id:'chek',width:10,height:10}]});await say('абв',{reply_to_message:{message_id:1,from:{id:42,is_bot:true,first_name:'Базар'}}});
 assert.ok(!f.sent.slice(n).some(x=>/Не понял число/.test(x.text||'')),'no «Не понял число» after the order is ready');
 assert.equal(await q(f.DB,"SELECT 1 FROM tg_dialogs WHERE action='weigh_step'").first(),null,'the question is forgotten')}finally{f.DB.close()}});
test('owner 06.11: out of tolerance the buyer sees every item ordered → weighed with its sum; the courier sees «ждём подтверждения», after the buyer agrees the courier\'s chat gets a new message',async()=>{const f=await fixture();try{const {renderMessage}=await import('../src/telegram.mjs');
 const o=await order(f);await act(f,o,'confirm');await act(f,o,'weigh',f.owner,{actuals:[{line_id:'akhalkalaki--apple_loose',net_g:1500},{line_id:'akhalkalaki--pear_loose',net_g:1000}]});
 assert.equal((await q(f.DB,'SELECT status FROM orders WHERE id=?',o.id).first()).status,'AWAITING_APPROVAL');
 for(const [id,kind,ref,chat]of [['fake-buyer','CUSTOMER',o.id,'901'],['fake-group','DRIVER','akhalkalaki','-901']])await q(f.DB,"INSERT INTO tg_links(id,kind,ref_id,city_id,chat_id,title,lang,created_at) VALUES(?,?,?,'akhalkalaki',?,'t','ru','2026-11-06')",id,kind,ref,chat).run();
 const buyer=await renderMessage(f.DB,{id:'fake-buyer',kind:'CUSTOMER',ref_id:o.id,lang:'ru'},o.id,'https://bazar.test');
 assert.match(buyer.text,/⚠️ Яблоки: заказано 1 кг → факт 1,5 кг = \d+\.\d\d GEL/);assert.match(buyer.text,/• Груши: заказано 1 кг → факт 1 кг/);assert.match(buyer.text,/Итого: /);
 const group=await renderMessage(f.DB,{id:'fake-group',kind:'DRIVER',city_id:'akhalkalaki',lang:'ru'},o.id,'https://bazar.test');assert.match(group.text,/Ждём подтверждения клиента/);
 const d=await member(f,'DRIVER','d');await checkIn(f,d);await bind(f,d,11);await act(f,o,'claim',d);await drain(f);const personal="SELECT j.message_id FROM tg_jobs j JOIN tg_links l ON l.id=j.link_id WHERE l.kind='PERSONAL' AND j.order_id=?";await q(f.DB,"UPDATE tg_jobs SET message_id=555 WHERE order_id=? AND link_id IN (SELECT id FROM tg_links WHERE kind='PERSONAL')",o.id).run();assert.ok((await q(f.DB,personal,o.id).all()).results.length,'the courier has a personal chat');
 const v=await orderView(f.DB,o.id,f.owner);await approve(f.DB,{id:o.id,version:v.version,proposal_id:v.proposal.id,approved:true,reason:'по телефону'},f.owner);
 assert.ok((await q(f.DB,personal,o.id).all()).results.every(r=>r.message_id===null),'the courier gets a new message, not a silent edit')}finally{f.DB.close()}});
test('owner 06.11: a dispatcher names the courier and the car after «Беру» (pick-up refused before); a self-registered courier\'s name and car go on the order at once; the supplier sees who takes the bags',async()=>{const f=await fixture();try{const {renderMessage}=await import('../src/telegram.mjs');
 const arpik=await member(f,'DRIVER','arpik'),solo=await member(f,'DRIVER','solo');await bind(f,arpik,11);await bind(f,solo,12);f.DB.exec(`UPDATE users SET dispatcher=1 WHERE id='${arpik.id}'`);f.DB.exec(`UPDATE users SET car='GE-777-XX' WHERE id='${solo.id}'`);
 const group=await bind(f,f.owner,1,'DRIVER',null,-100),sup=await bind(f,f.owner,2,'SUPPLIER','akhalkalaki-garden',-200);
 const say=async(text,from=11)=>assert.equal((await webhook(f,{update_id:++f.update,message:{message_id:f.update,text,chat:{id:-100,type:'supergroup'},from:{id:from,first_name:'Т'}}})).status,200);
 for(const tg of [11,12])await webhook(f,{update_id:++f.update,message:{message_id:f.update,text:'/shift DAY',chat:{id:-100,type:'supergroup'},from:{id:tg,first_name:'Т'}}});
 const o=await order(f);await act(f,o,'confirm');await drain(f);await click(f,group,o,'claim',11);
 assert.match(f.sent.filter(x=>x.method==='sendMessage').at(-1).text,/кто везёт/);
 await act(f,o,'weigh',f.owner,{actuals:[{line_id:'akhalkalaki--apple_loose',net_g:1000},{line_id:'akhalkalaki--pear_loose',net_g:1000}]});
 const detailsMissing=(await import('../src/dispatch.mjs')).detailsMissing;assert.ok(await detailsMissing(f.DB,await q(f.DB,'SELECT * FROM orders WHERE id=?',o.id).first()),'pick-up waits for the courier and the car');
 await say('Ашот');assert.match(f.sent.filter(x=>x.method==='sendMessage').at(-1).text,/Номер машины курьера Ашот/);await say('AB-123-CD');
 assert.deepEqual({...await q(f.DB,'SELECT courier_name,courier_car FROM orders WHERE id=?',o.id).first()},{courier_name:'Ашот',courier_car:'AB-123-CD'});
 assert.match((await renderMessage(f.DB,sup,o.id,'https://bazar.test')).text,/🚗 Везёт: Ашот · AB-123-CD/);
 const o2=await order(f,'+995555000002');await act(f,o2,'confirm');await drain(f);await click(f,group,o2,'claim',12);
 assert.deepEqual({...await q(f.DB,'SELECT courier_name,courier_car FROM orders WHERE id=?',o2.id).first()},{courier_name:solo.name||'DRIVERsolo',courier_car:'GE-777-XX'});
 const o3=await order(f,'+995555000003');await act(f,o3,'confirm');await drain(f);f.sent.length=0;await click(f,group,o3,'claim',11);
 const pick=f.sent.filter(x=>x.method==='sendMessage').find(x=>x.reply_markup?.inline_keyboard?.some(r=>/Ашот · AB-123-CD/.test(r[0].text)));assert.ok(pick,'owner 11.11: couriers sent before are offered as buttons');
 await webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data:pick.reply_markup.inline_keyboard[0][0].callback_data,from:{id:11,first_name:'Т'},message:{message_id:300,chat:{id:-100}}}});
 assert.deepEqual({...await q(f.DB,'SELECT courier_name,courier_car FROM orders WHERE id=?',o3.id).first()},{courier_name:'Ашот',courier_car:'AB-123-CD'},'one tap names the courier and the car')}finally{f.DB.close()}});
test('owner 06.11: the morning post lists every product of the supplier with its cost and says that silence means «всё есть, цены те же»',async()=>{const f=await fixture();try{const {morning}=await import('../src/supplier-check.mjs');const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200);const sent=[];
 await morning(f.DB,f.env,async(env,m,b)=>{sent.push(b);return {message_id:1}},g);const all=(await q(f.DB,"SELECT names FROM products WHERE vendor_id='akhalkalaki-garden' AND active=1").all()).results.map(r=>JSON.parse(r.names).ru),text=sent.map(b=>b.text).join('\n');
 assert.ok(all.length>3);for(const n of all)assert.ok(text.includes('• '+n+' — '),n);assert.match(sent.at(-1).text,/Если до \d\d:\d\d ничего не отметите — считаем, что всё есть и цены те же/);assert.ok(sent.at(-1).reply_markup)}finally{f.DB.close()}});
test('owner 12.11: the supplier picks the missing item in the simple flow — the line goes, the item is closed on the site for today only, the rest stays',async()=>{const f=await fixture();try{f.DB.exec('UPDATE cities SET simple_flow=1');const s1=await member(f,'SUPPLIER','s1');await bind(f,s1,21);const g1=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200);
 const b={city_id:'akhalkalaki',items:[{product_id:'akhalkalaki--apple_loose',selection:{grams:1000}},{product_id:'akhalkalaki--lemon_loose',selection:{grams:1000}}],fulfillment:'delivery'},priced=await priceBasket(f.DB,b);
 const o=await createOrder(f.DB,{...b,idem:crypto.randomUUID(),day:clock('Asia/Tbilisi',new Date(Date.now()+86400000)).day,minute:600,method:'cash',customer:{name:'ТЕСТ',phone:'+995555000001',address:'НЕ ДОСТАВЛЯТЬ'},expected_total:priced.estimate_minor+500,maximum_total:priced.maximum_minor+500,accepted_weight_rules:true,privacy_consent:true});
 await act(f,o,'confirm');await drain(f);await click(f,g1,o,'missing',21);const pick=f.sent.filter(x=>x.chat_id==='-200'&&/чего нет\?/.test(x.text||'')).at(-1);assert.equal(pick.reply_markup.inline_keyboard.length,3,'two items and «нет ничего»');
 const lemon=(await q(f.DB,"SELECT line_id FROM order_lines WHERE order_id=? AND product_id='akhalkalaki--lemon_loose'",o.id).first()).line_id,btn=(await q(f.DB,'SELECT id,payload FROM tg_buttons WHERE link_id=? AND order_id=?',g1.id,o.id).all()).results.find(x=>JSON.parse(x.payload).line_id===lemon);
 await webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data:'bz:'+btn.id,from:{id:21},message:{message_id:100,chat:{id:-200}}}});
 const today=clock('Asia/Tbilisi').day,tomorrow=clock('Asia/Tbilisi',new Date(Date.now()+86400000)).day;assert.ok(await q(f.DB,'SELECT 1 FROM day_closures WHERE product_id=? AND day=?','akhalkalaki--lemon_loose',today).first());assert.equal(await q(f.DB,'SELECT 1 FROM day_closures WHERE product_id=? AND day=?','akhalkalaki--apple_loose',today).first(),null,'the apple stays on sale');
 assert.equal((await q(f.DB,'SELECT availability FROM order_lines WHERE order_id=? AND line_id=?',o.id,lemon).first()).availability,'MISSING');assert.notEqual((await q(f.DB,"SELECT status FROM order_groups WHERE order_id=? AND vendor_id='akhalkalaki-garden'",o.id).first()).status,'MISSING','the supplier still sends the apple');
 const {closedToday}=await import('../src/supplier-day.mjs');assert.ok((await closedToday(f.DB,today)).has('akhalkalaki--lemon_loose'));assert.ok(!(await closedToday(f.DB,tomorrow)).has('akhalkalaki--lemon_loose'),'tomorrow it is back by itself');
 assert.ok(f.sent.some(x=>x.chat_id==='-200'&&/Закрыто на сайте до конца дня: Лимон/.test(x.text||'')))}finally{f.DB.close()}});
test('owner 13.11: the morning list says to page through and «Готово» / «Всё есть» ask once more; pages not opened are named',async()=>{const f=await fixture();try{const {supplierCheckTick}=await import('../src/supplier-check.mjs'),{telegramCall}=await import('../src/telegram.mjs');
 await bind(f,f.owner,1);const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200);
 const btn=async(pred)=>{const rows=(await q(f.DB,'SELECT * FROM tg_buttons WHERE link_id=? AND order_id IS NULL ORDER BY rowid DESC',g.id).all()).results,b=rows.find(r=>pred(JSON.parse(r.payload)));assert.ok(b,'no button');return 'bz:'+b.id};
 const press=async data=>webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data,from:{id:777,first_name:'Каро'},message:{message_id:500,chat:{id:-200}}}});
 const last=()=>f.sent.filter(x=>x.method==='editMessageText').at(-1);
 await supplierCheckTick(f.DB,f.env,telegramCall,new Date(Date.UTC(2026,9,29,4,30)));
 await press(await btn(p=>p.action==='sc_all'));assert.match(last().text,/Точно всё есть\?/);assert.equal((await q(f.DB,'SELECT COUNT(*) n FROM supplier_checks WHERE link_id=? AND answered_at IS NOT NULL',g.id).first()).n,0,'nothing is taken before the second answer');
 await press(await btn(p=>p.action==='sc_list'&&p.page===0));const page1=last();assert.match(page1.text,/стр\. 1 из (\d+)/);const pages=Number(page1.text.match(/стр\. 1 из (\d+)/)[1]);assert.ok(pages>1,'the garden list has several pages');
 assert.match(page1.text,/Листайте кнопкой «Дальше ▶»/);const labels=page1.reply_markup.inline_keyboard.flat().map(b=>b.text);assert.ok(labels.includes(`Дальше ▶ (2 из ${pages})`));assert.ok(labels.includes('Готово'));assert.ok(labels.includes('🟢 Клюква сушёная'),'one wide button: state and the full name (no cost known → no dash)');assert.match(page1.text,/🟢 — товар есть, в продаже на сайте\.\n🔴 — товара нет, он скрыт с сайта\./);assert.ok(labels.includes('💲 Изменить цену закупа'));assert.ok(page1.reply_markup.inline_keyboard.every(r=>r.length<=2)&&page1.reply_markup.inline_keyboard.filter(r=>r[0].text.startsWith('🟢')).every(r=>r.length===1),'a product takes the whole row');
 await press(await btn(p=>p.action==='sc_close'&&p.page===0));assert.ok(last().reply_markup.inline_keyboard.flat().some(b=>b.text.startsWith('🔴 ')),'a hidden product shows red');
 await press(await btn(p=>p.action==='sc_done'));const ask=last();assert.match(ask.text,/🔴 Скрыто с сайта: /);assert.match(ask.text,/Вы точно всё отметили\?/);assert.match(ask.text,new RegExp(`Страниц в списке: ${pages}, вы открыли: 1`));assert.match(ask.text,/Вы не открыли страницы: 2/);
 const askLabels=ask.reply_markup.inline_keyboard.flat().map(b=>b.text);assert.ok(askLabels.includes('✅ Да, всё отметил')&&askLabels.includes('📋 Открыть страницу 2'));
 await press(await btn(p=>p.action==='sc_list'&&p.page===1));assert.match(last().text,/стр\. 2 из/);assert.ok(last().reply_markup.inline_keyboard.flat().some(b=>b.text==='◀ Назад'));
 await press(await btn(p=>p.action==='sc_done_ok'));assert.match(last().text,/Принято/);assert.equal((await q(f.DB,'SELECT COUNT(*) n FROM supplier_checks WHERE link_id=? AND answered_at IS NOT NULL',g.id).first()).n,1,'answered after the second question');
 const {botWords}=await import('../src/bot-words.mjs');for(const k of ['scPrev','scNext','scPagesHint','scAllAsk','scAllYes','scDoneAsk','scNotSeen','scDoneYes','scBackToList','scOpenMissed'])for(const lang of ['ru','hy','ka'])assert.ok(botWords[lang][k],lang+' '+k)}finally{f.DB.close()}});
test('owner 18.11: our purchase price next to every line (supplier: only his own, owner: all + total); the owner weighs and closes an item for the supplier',async()=>{const f=await fixture();try{f.DB.exec('UPDATE cities SET simple_flow=1');
 f.DB.exec("UPDATE products SET cost=400 WHERE id='akhalkalaki--apple_loose'");f.DB.exec("UPDATE products SET cost=300 WHERE id='akhalkalaki--pear_loose'");
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),ol=await bind(f,f.owner,1,'OWNER');const o=await order(f);await act(f,o,'confirm');await drain(f);
 const lastTo=chat=>f.sent.filter(x=>x.chat_id===String(chat)&&x.text).at(-1).text;
 const sup=lastTo(g.chat_id);assert.match(sup,/закуп 4\.00\/кг = ≈4\.00/,'the supplier sees our purchase price and the line sum');assert.ok(!sup.includes('закуп 3.00'),'never another supplier\'s price');assert.match(sup,/Чек для БАЗАРА: ≈4\.00 GEL/);
 const own=lastTo(ol.chat_id);assert.match(own,/закуп 4\.00\/кг = ≈4\.00/);assert.match(own,/закуп 3\.00\/кг = ≈3\.00/);assert.match(own,/Закуп всего: ≈7\.00 GEL/);
 // the owner's buttons: weigh / «нет» / «готово» — one set for each supplier
 const buttons=async a=>(await q(f.DB,'SELECT * FROM tg_buttons WHERE link_id=? AND order_id=? ORDER BY rowid DESC',ol.id,o.id).all()).results.filter(b=>JSON.parse(b.payload).action===a);
 const press=async(link,b,tg)=>assert.equal((await webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data:'bz:'+b.id,from:{id:tg},message:{message_id:100,chat:{id:Number(link.chat_id)}}}})).status,200);
 const say=async text=>assert.equal((await webhook(f,{update_id:++f.update,message:{message_id:f.update,text,chat:{id:Number(ol.chat_id),type:'private'},from:{id:1}}})).status,200);
 const weighBtn=(await buttons('own_weigh')).find(b=>JSON.parse(b.payload).vendor_id==='akhalkalaki-garden');assert.ok(weighBtn,'«Взвесить за» the supplier');assert.ok((await buttons('own_missing')).length>=2);assert.ok((await buttons('force_ready')).length>=2);
 await press(ol,weighBtn,1);assert.match(lastTo(ol.chat_id),/1\/1 · Яблоки/,'the owner weighs item by item, as the supplier would');
 await say('1,05');assert.match(lastTo(ol.chat_id),/✅ Яблоки: 1,05 кг — в допуске/);await press(ol,(await buttons('weigh_ok'))[0],1);assert.match(lastTo(ol.chat_id),/Вес записан/);
 const w=JSON.parse((await q(f.DB,'SELECT weighing FROM orders WHERE id=?',o.id).first()).weighing);assert.deepEqual(w.map(a=>[a.line_id,a.net_g]),[['akhalkalaki--apple_loose',1050]]);
 await drain(f);assert.match(lastTo(g.chat_id),/закуп 4\.00\/кг = 4\.20/,'after weighing the line sum is exact');assert.match(lastTo(g.chat_id),/Чек для БАЗАРА: 4\.20 GEL/);
 // the owner closes an item for the other supplier
 const farm=(await buttons('own_missing')).find(b=>JSON.parse(b.payload).vendor_id==='akhalkalaki-farm');assert.ok(farm);await press(ol,farm,1);
 const pick=(await q(f.DB,'SELECT * FROM tg_buttons WHERE link_id=? ORDER BY rowid DESC',ol.id).all()).results.find(b=>JSON.parse(b.payload).action==='miss_line');assert.ok(pick,'the owner picks the item');await press(ol,pick,1);
 assert.ok(await q(f.DB,"SELECT 1 x FROM day_closures WHERE product_id='akhalkalaki--pear_loose'").first(),'the item is closed for the day');
 // a supplier can never press the owner\'s buttons: the button belongs to the owner\'s chat
 const outsider=await webhook(f,{update_id:++f.update,callback_query:{id:'x'+f.update,data:'bz:'+weighBtn.id,from:{id:777},message:{message_id:1,chat:{id:Number(g.chat_id)}}}});assert.equal(outsider.status,200);const ans=f.sent.filter(x=>x.method==='answerCallbackQuery').at(-1);assert.equal(ans.show_alert,true,'refused: the owner\'s button does nothing in the supplier\'s chat');assert.equal((await q(f.DB,"SELECT count(*) n FROM tg_dialogs WHERE telegram_user='777'").first()).n,0,'no weighing dialog was opened for him');
}finally{f.DB.close()}});
test('owner 18.11: «Повторить поставщику» sends the order card again as a NEW message in that supplier\'s group, and only there',async()=>{const f=await fixture();try{f.DB.exec('UPDATE cities SET simple_flow=1');
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),g2=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-farm',-300),ol=await bind(f,f.owner,1,'OWNER');const o=await order(f);await act(f,o,'confirm');await drain(f);
 const to=(chat,m)=>f.sent.filter(x=>x.chat_id===String(chat)&&x.method===m),before={sendG:to(g.chat_id,'sendMessage').length,sendF:to(g2.chat_id,'sendMessage').length,editG:to(g.chat_id,'editMessageText').length};
 const btns=async()=>(await q(f.DB,'SELECT * FROM tg_buttons WHERE link_id=? AND order_id=? ORDER BY rowid DESC',ol.id,o.id).all()).results.filter(b=>JSON.parse(b.payload).action==='own_resend');
 const farm=(await btns()).find(b=>JSON.parse(b.payload).vendor_id==='akhalkalaki-farm');assert.ok(farm,'one «Повторить» for each supplier');assert.ok((await btns()).length>=2);
 assert.equal((await webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data:'bz:'+farm.id,from:{id:1},message:{message_id:100,chat:{id:Number(ol.chat_id)}}}})).status,200);await drain(f);
 assert.equal(to(g2.chat_id,'sendMessage').length,before.sendF+1,'a NEW message in the chosen supplier\'s group');assert.equal(to(g.chat_id,'sendMessage').length,before.sendG,'the other supplier is not bothered');assert.equal(to(g.chat_id,'editMessageText').length,before.editG);
 assert.match(f.sent.filter(x=>x.chat_id===String(ol.chat_id)&&x.method==='sendMessage'&&x.text).find(x=>x.text.startsWith('🔁 Отправил заново')).text,/🔁 Отправил заново: /);
 // an outsider cannot press the owner's button
 const out=await webhook(f,{update_id:++f.update,callback_query:{id:'x'+f.update,data:'bz:'+farm.id,from:{id:777},message:{message_id:1,chat:{id:Number(g.chat_id)}}}});assert.equal(out.status,200);assert.equal(to(g2.chat_id,'sendMessage').length,before.sendF+1,'nothing new after the outsider\'s press')}finally{f.DB.close()}});
test('owner 18.11: «/ask» in the owner\'s chat — a button per supplier; pressing it sends that supplier the full price list and the buttons again and resets today\'s answer',async()=>{const f=await fixture();try{
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),g2=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-farm',-300),ol=await bind(f,f.owner,1,'OWNER');
 const say=async(text,chat,from)=>assert.equal((await webhook(f,{update_id:++f.update,message:{message_id:f.update,text,chat:{id:chat,type:chat>0?'private':'supergroup'},from:{id:from}}})).status,200),to=chat=>f.sent.filter(x=>x.chat_id===String(chat)&&x.method==='sendMessage'&&x.text);
 await say('/ask',Number(ol.chat_id),1);const menu=to(ol.chat_id).at(-1);assert.match(menu.text,/Кого спросить ещё раз/);const caps=menu.reply_markup.inline_keyboard.flat().map(b=>b.text);assert.equal(caps.length,2,'one button per supplier');
 const day=(await import('../src/commerce.mjs')).clock('Asia/Tbilisi').day;f.DB.exec(`INSERT INTO supplier_checks(link_id,day,answered_by,answered_at) VALUES('${g.id}','${day}','x','2026-11-18T05:00:00Z')`);f.DB.exec(`INSERT INTO supplier_pages_seen(link_id,day,page) VALUES('${g.id}','${day}',0)`);
 const btn=(await q(f.DB,'SELECT * FROM tg_buttons WHERE link_id=? ORDER BY rowid DESC',ol.id).all()).results.find(b=>JSON.parse(b.payload).action==='ask_supplier'&&JSON.parse(b.payload).vendor_id==='akhalkalaki-garden');assert.ok(btn);
 const nG=to(g.chat_id).length,nF=to(g2.chat_id).length;
 assert.equal((await webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data:'bz:'+btn.id,from:{id:1},message:{message_id:100,chat:{id:Number(ol.chat_id)}}}})).status,200);
 assert.ok(to(g.chat_id).length>nG+1,'the price list and then the question');assert.ok(to(g.chat_id).some(x=>/Яблоки/.test(x.text)),'the list of his goods');assert.equal(to(g.chat_id).at(-1).reply_markup.inline_keyboard.flat().length,2,'«всё есть» and «список»');assert.equal(to(g2.chat_id).length,nF,'the other supplier is not asked');
 assert.match(to(ol.chat_id).at(-1).text,/📨 Отправил заново/);const row=await q(f.DB,'SELECT answered_by FROM supplier_checks WHERE link_id=? AND day=?',g.id,day).first();assert.equal(row.answered_by,null,'today\'s answer is reset');assert.equal((await q(f.DB,'SELECT COUNT(*) n FROM supplier_pages_seen WHERE link_id=? AND day=?',g.id,day).first()).n,0,'he must look at every page again');
 // the supplier cannot press the owner's button, and a supplier's «/ask» does nothing
 const out=await webhook(f,{update_id:++f.update,callback_query:{id:'x'+f.update,data:'bz:'+btn.id,from:{id:777},message:{message_id:1,chat:{id:Number(g.chat_id)}}}});assert.equal(out.status,200);assert.equal(f.sent.filter(x=>x.method==='answerCallbackQuery').at(-1).show_alert,true);
 const n2=to(g.chat_id).length;await say('/ask',Number(g.chat_id),777);assert.equal(to(g.chat_id).length,n2,'a supplier cannot ask suppliers')}finally{f.DB.close()}});
test('owner 19.11: the owner sees whether the supplier confirmed the money (cabinet status + a Telegram note once), and can send the «деньги получили?» notice again if Telegram did not deliver it',async()=>{const f=await fixture();try{
 const {payVendor,resendPayment,ledgerView}=await import('../src/vendor-ledger.mjs'),{notifyPayment,notifyStatement}=await import('../src/telegram.mjs');
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),ol=await bind(f,f.owner,1,'OWNER');const o=await order(f);
 await q(f.DB,"INSERT INTO vendor_statements(id,vendor_id,day,amount,lines,created_by,created_at,command) VALUES('st1','akhalkalaki-garden','2026-11-18',5000,?,?,?,'c-st1')",JSON.stringify([{order_id:o.id,line_id:'x',amount:5000}]),f.owner.id,new Date().toISOString()).run();
 const press=async(data,tg=777)=>webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data,from:{id:tg,first_name:'Каро'},message:{message_id:101,chat:{id:-200}}}});
 f.sent.length=0;await notifyStatement(f.DB,f.env,'st1');await press(f.sent.find(x=>x.chat_id==='-200').reply_markup.inline_keyboard[0][0].callback_data);assert.equal((await q(f.DB,"SELECT state FROM vendor_statements WHERE id='st1'").first()).state,'AGREED','the supplier agreed');
 // Telegram is down for the supplier's group at the moment the owner records the payment
 const orig=f.env.TELEGRAM_FETCH;let down=true;f.env.TELEGRAM_FETCH=async(url,init)=>{if(down&&JSON.parse(init.body).chat_id==='-200')throw new Error('down');return orig(url,init)};
 const pay=await payVendor(f.DB,{vendor_id:'akhalkalaki-garden',amount:2000,method:'cash',reason:'отдал наличными',command:'pay-1'},f.owner);
 assert.equal((await notifyPayment(f.DB,f.env,pay.id)).sent,0,'not delivered');
 const row=async()=>(await ledgerView(f.DB,f.owner,'akhalkalaki')).vendors.find(v=>v.id==='akhalkalaki-garden').payments.find(p=>p.id===pay.id);
 const r1=await row();assert.equal(r1.notified_at,null,'the cabinet can say «не доставлено»');assert.equal(r1.confirmed_at,null);
 // the owner presses «Отправить поставщику ещё раз» (Telegram is back)
 down=false;f.sent.length=0;const again=await resendPayment(f.DB,{payment_id:pay.id},f.owner);assert.equal((await notifyPayment(f.DB,f.env,again.id)).sent,1);
 const notice=f.sent.find(x=>x.chat_id==='-200');assert.match(notice.text,/20\.00 GEL/);const [ok]=notice.reply_markup.inline_keyboard[0].map(b=>b.callback_data);assert.ok((await row()).notified_at,'now «ждёт подтверждения»');
 // the supplier presses «Получил»: the owner is told once
 f.sent.length=0;await press(ok);const toOwner=()=>f.sent.filter(x=>x.chat_id===String(ol.chat_id)&&/получили/.test(x.text||''));assert.equal(toOwner().length,1,'the owner is told the money was received');assert.match(toOwner()[0].text,/Сад Базара/);assert.match(toOwner()[0].text,/20\.00 GEL/);assert.ok((await row()).confirmed_at,'the cabinet says «получено»');
 await press(ok);assert.equal(toOwner().length,1,'a second press does not repeat the note');
 // a confirmed payment cannot be sent again; only the owner may send
 await assert.rejects(()=>resendPayment(f.DB,{payment_id:pay.id},f.owner),/CONFLICT/);const sup=await member(f,'SUPPLIER','x');await assert.rejects(()=>resendPayment(f.DB,{payment_id:pay.id},sup),/FORBIDDEN/)}finally{f.DB.close()}});
test('owner 19.11: a statement the supplier has not answered can be sent to his group again (a group made after the day was fixed); an answered one cannot; only the owner may',async()=>{const f=await fixture();try{
 const {resendStatement}=await import('../src/vendor-ledger.mjs'),{notifyStatement}=await import('../src/telegram.mjs');const o=await order(f);
 await q(f.DB,"INSERT INTO vendor_statements(id,vendor_id,day,amount,lines,created_by,created_at,command) VALUES('st1','akhalkalaki-garden','2026-11-18',5640,?,?,?,'c-st1')",JSON.stringify([{order_id:o.id,line_id:'x',amount:5640}]),f.owner.id,new Date().toISOString()).run();
 // the day was fixed before the supplier's group existed: nobody got it
 assert.equal((await notifyStatement(f.DB,f.env,'st1')).sent,0);
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200);f.sent.length=0;
 const r=await resendStatement(f.DB,{statement_id:'st1'},f.owner);assert.equal((await notifyStatement(f.DB,f.env,r.id)).sent,1);const m=f.sent.find(x=>x.chat_id==='-200');assert.match(m.text,/56\.40 GEL/);assert.equal(m.reply_markup.inline_keyboard[0].length,2,'«согласен» and «не согласен»');
 const press=async data=>webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data,from:{id:777,first_name:'Вови'},message:{message_id:101,chat:{id:-200}}}});await press(m.reply_markup.inline_keyboard[0][0].callback_data);assert.equal((await q(f.DB,"SELECT state FROM vendor_statements WHERE id='st1'").first()).state,'AGREED','the supplier agreed in his group');
 await assert.rejects(()=>resendStatement(f.DB,{statement_id:'st1'},f.owner),/CONFLICT/);const sup=await member(f,'SUPPLIER','y');await assert.rejects(()=>resendStatement(f.DB,{statement_id:'st1'},sup),/FORBIDDEN/);await assert.rejects(()=>resendStatement(f.DB,{statement_id:'nope'},f.owner),/NOT_FOUND/)}finally{f.DB.close()}});
test('owner 19.11: «я оплатил» in Telegram — after the supplier agrees, and via /pay: ask once, record the whole debt, the supplier gets «Деньги получили?»; never twice, never above the debt',async()=>{const f=await fixture();try{
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),ol=await bind(f,f.owner,1,'OWNER');const o=await order(f);const {notifyStatement}=await import('../src/telegram.mjs');
 await q(f.DB,"INSERT INTO vendor_statements(id,vendor_id,day,amount,lines,created_by,created_at,command) VALUES('st1','akhalkalaki-garden','2026-11-18',5640,?,?,?,'c-st1')",JSON.stringify([{order_id:o.id,line_id:'x',amount:5640}]),f.owner.id,new Date().toISOString()).run();
 const to=chat=>f.sent.filter(x=>x.chat_id===String(chat)&&x.method==='sendMessage'&&x.text),tap=async(buttonData,tg,chat)=>webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data:buttonData,from:{id:tg,first_name:'X'},message:{message_id:101,chat:{id:Number(chat)}}}});
 const say=async(text,chat,from)=>webhook(f,{update_id:++f.update,message:{message_id:f.update,text,chat:{id:chat,type:chat>0?'private':'supergroup'},from:{id:from}}});
 // before any agreement /pay has nothing to offer
 await say('/pay',Number(ol.chat_id),1);assert.match(to(ol.chat_id).at(-1).text,/Нет согласованного долга/);
 // the supplier agrees → the owner's bot offers the payment buttons at once
 f.sent.length=0;await notifyStatement(f.DB,f.env,'st1');await tap(f.sent.find(x=>x.chat_id==='-200').reply_markup.inline_keyboard[0][0].callback_data,777,-200);
 const offer=to(ol.chat_id).at(-1);assert.match(offer.text,/сверка за 2026-11-18 согласована — 56\.40 GEL/);const kb=offer.reply_markup.inline_keyboard.flat();assert.equal(kb.length,2);assert.match(kb[0].text,/56\.40 GEL наличными/);assert.match(kb[1].text,/переводом/);
 // a tap only asks; nothing is recorded yet
 f.sent.length=0;await tap(kb[0].callback_data,1,ol.chat_id);const ask=to(ol.chat_id).at(-1);assert.match(ask.text,/Записать оплату:.*56\.40 GEL/);assert.equal((await q(f.DB,'SELECT COUNT(*) n FROM vendor_payments').first()).n,0,'asked, not recorded');
 const [yes]=ask.reply_markup.inline_keyboard[0];f.sent.length=0;await tap(yes.callback_data,1,ol.chat_id);
 const pay=await q(f.DB,'SELECT * FROM vendor_payments').first();assert.deepEqual([pay.amount,pay.method,pay.vendor_id],[5640,'cash','akhalkalaki-garden']);assert.match(to(ol.chat_id).at(-1).text,/✅ Оплата записана/);
 const notice=to(-200).at(-1);assert.match(notice.text,/56\.40 GEL/);assert.equal(notice.reply_markup.inline_keyboard[0].length,2,'the supplier gets «Получил / Не получил»');
 // the same «Да» pressed again records nothing more; the debt is now zero, so /pay offers nothing
 await tap(yes.callback_data,1,ol.chat_id);assert.equal((await q(f.DB,'SELECT COUNT(*) n FROM vendor_payments').first()).n,1,'never twice');await say('/pay',Number(ol.chat_id),1);assert.match(to(ol.chat_id).at(-1).text,/Нет согласованного долга/);
 // a debt agreed earlier is reachable through /pay; a stale button (the debt changed) records nothing
 await q(f.DB,"INSERT INTO vendor_statements(id,vendor_id,day,amount,lines,created_by,created_at,command,state) VALUES('st2','akhalkalaki-garden','2026-11-19',1000,'[]',?,?,'c-st2','AGREED')",f.owner.id,new Date().toISOString()).run();
 await say('/pay',Number(ol.chat_id),1);const menu=to(ol.chat_id).at(-1);assert.match(menu.reply_markup.inline_keyboard[1][0].text,/10\.00 GEL переводом/);
 f.sent.length=0;await tap(menu.reply_markup.inline_keyboard[1][0].callback_data,1,ol.chat_id);const ask2=to(ol.chat_id).at(-1);
 await q(f.DB,"INSERT INTO vendor_statements(id,vendor_id,day,amount,lines,created_by,created_at,command,state) VALUES('st3','akhalkalaki-garden','2026-11-20',500,'[]',?,?,'c-st3','AGREED')",f.owner.id,new Date().toISOString()).run();
 f.sent.length=0;await tap(ask2.reply_markup.inline_keyboard[0][0].callback_data,1,ol.chat_id);assert.match(to(ol.chat_id).at(-1).text,/Долг изменился \(сейчас 15\.00 GEL\)/);assert.equal((await q(f.DB,'SELECT COUNT(*) n FROM vendor_payments').first()).n,1,'a stale amount is never recorded');
 // a supplier can neither see nor press the owner's buttons
 await tap(kb[0].callback_data,777,-200);assert.equal(f.sent.filter(x=>x.method==='answerCallbackQuery').at(-1).show_alert,true);const n=(await q(f.DB,'SELECT COUNT(*) n FROM vendor_payments').first()).n;await say('/pay',-200,777);assert.equal((await q(f.DB,'SELECT COUNT(*) n FROM vendor_payments').first()).n,n,'/pay in a supplier group does nothing')}finally{f.DB.close()}});

import {careTick}from '../src/owner-care.mjs';import {telegramCall}from '../src/telegram.mjs';
test('owner 22.11: «Забота о близких» reaches the owner bot; the real webhook button «Деньги пришли» confirms the top-up',async()=>{const f=await fixture();try{
 const ol=await bind(f,f.owner,1,'OWNER');
 await f.DB.prepare("INSERT INTO subscription_programs(id,city_id,payer_name,payer_phone,recipient_name,recipient_phone,address,zone,minute,schedule,items,max_delivery_minor,consent_version,consent_at,key_hash,created_at,updated_at) VALUES('sp1','akhalkalaki','Анна','+995555000111','Мама','+995555000222','Ахалкалаки, ул. Тестовая 1','',600,'{\"type\":\"weekly\",\"days\":[2]}','[{\"product_id\":\"akhalkalaki--apple_loose\",\"selection\":{\"grams\":1000}}]',10000,'2026-10-30','2026-11-22','h','2026-11-22','2026-11-22')").run();
 await f.DB.prepare("INSERT INTO subscription_funds(id,program_id,kind,amount_minor,reference,requested_at) VALUES('fd1','sp1','PAYMENT',5000,'Перевод 22.11','2026-11-22')").run();
 f.sent.length=0;assert.equal(await careTick(f.DB,f.env,telegramCall),2);
 const msgs=f.sent.filter(x=>x.method==='sendMessage'&&/Забота/.test(x.text));assert.equal(msgs.length,2);
 const fundMsg=msgs.find(x=>/Деньги пришли\?/.test(x.text));assert.ok(fundMsg&&/50\.00 ₾/.test(fundMsg.text));
 const yes=fundMsg.reply_markup.inline_keyboard[0][0];assert.match(yes.text,/Деньги пришли/);
 const payload={update_id:++f.update,callback_query:{id:'cb'+f.update,data:yes.callback_data,from:{id:1},message:{message_id:100,chat:{id:Number(ol.chat_id)}}}};
 f.sent.length=0;assert.equal((await webhook(f,payload)).status,200);
 assert.equal((await q(f.DB,"SELECT status FROM subscription_funds WHERE id='fd1'").first()).status,'CONFIRMED');
 assert.ok(f.sent.some(x=>x.method==='sendMessage'&&/подтверждена/.test(x.text)),'the owner is told it is confirmed');
}finally{f.DB.close()}});

test('owner 22.11: a courier who has not checked in cannot take an order — by any path; after checking in he can; leaving ends it; the owner is exempt',async()=>{const f=await fixture();try{
 const d=await member(f,'DRIVER','chk'),o=await order(f);await act(f,o,'confirm');
 await assert.rejects(()=>act(f,o,'claim',d),e=>e.code==='SHIFT_REQUIRED','no check-in, no order (core action, as the cabinet and the API use it)');
 assert.equal((await q(f.DB,'SELECT driver_id FROM orders WHERE id=?',o.id).first()).driver_id,null);
 // «off today» is not a check-in either
 const d2=await member(f,'DRIVER','off');await shift(f.DB,{city_id:'akhalkalaki',mode:'OFF'},d2);
 await assert.rejects(()=>act(f,o,'claim',d2),e=>e.code==='SHIFT_REQUIRED');
 // hours outside the window
 const d3=await member(f,'DRIVER','hrs'),c=clock('Asia/Tbilisi');const start=(c.minute+120)%1440,end=start+60;
 if(start<1380){await shift(f.DB,{city_id:'akhalkalaki',mode:'HOURS',start_minute:start,end_minute:end},d3);await assert.rejects(()=>act(f,o,'claim',d3),e=>e.code==='SHIFT_REQUIRED','outside the announced hours')}
 await shift(f.DB,{city_id:'akhalkalaki',mode:'DAY'},d);
 await act(f,o,'claim',d);assert.equal((await q(f.DB,'SELECT driver_id FROM orders WHERE id=?',o.id).first()).driver_id,d.id);
 // a courier who left the shift cannot take the next order
 const o2=await order(f,'+995555000777');await act(f,o2,'confirm');await shift(f.DB,{city_id:'akhalkalaki',leave:true},d);
 const d4=await member(f,'DRIVER','left');await shift(f.DB,{city_id:'akhalkalaki',mode:'DAY'},d4);await shift(f.DB,{city_id:'akhalkalaki',leave:true},d4);
 await assert.rejects(()=>act(f,o2,'claim',d4),e=>e.code==='SHIFT_REQUIRED','left the shift');
 // the owner may always take or assign
 await act(f,o2,'claim',f.owner);assert.equal((await q(f.DB,'SELECT driver_id FROM orders WHERE id=?',o2.id).first()).driver_id,f.owner.id);
}finally{f.DB.close()}});

test('owner 22.11: the courier is told plainly that he must check in; the answer fits the 200 characters Telegram allows for a pop-up',async()=>{const {botWords}=await import('../src/bot-words.mjs');
 for(const l of ['ru','hy','ka']){assert.ok(botWords[l].noShift.length<=200,l+' pop-up too long: '+botWords[l].noShift.length);assert.match(botWords[l].noShift,/\/shift DAY/);assert.match(botWords[l].rollHello,/❗/,l+': the morning roll call says check-in is required')}
 assert.match(botWords.ru.noShift,/не отметились/);assert.match(botWords.ru.rollHello,/Кто не отметился — заказы брать не сможет/)});
test('owner 25.11: in the restaurant chat the owner presses «Указать вес», a staff member answers, the owner confirms; the owner pressing again always starts afresh',async()=>{const f=await fixture();try{f.DB.exec('UPDATE cities SET simple_flow=1');
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200);await bind(f,f.owner,1,'OWNER');const o=await order(f);await act(f,o,'confirm');await drain(f);
 const last=()=>f.sent.filter(x=>x.method==='sendMessage').at(-1),count=()=>f.sent.filter(x=>x.method==='sendMessage').length,
  say=async (from,text,extra={})=>{const data={update_id:++f.update,message:{message_id:f.update,text,chat:{id:-200,type:'supergroup'},from:{id:from,first_name:'Вови'},...extra}};assert.equal((await webhook(f,data)).status,200)},
  reply={reply_to_message:{message_id:1,from:{id:42,is_bot:true,first_name:'Базар'}}};
 await click(f,g,o,'weigh',1);assert.match(last().text,/1\/1 · Яблоки — заказано 1 кг/,'the owner starts the weighing');
 let n=count();await say(888,'2.7');assert.equal(count(),n,'a remark that is not a reply stays a remark');
 await say(888,'1,1',reply);assert.match(last().text,/✅ Яблоки: 1,1 кг — в допуске/,'the staff member\'s reply is taken');assert.match(last().text,/Проверьте вес/);
 await click(f,g,o,'weigh_ok',1);assert.match(last().text,/Вес записан/,'the owner confirms what the staff typed');
 assert.deepEqual(JSON.parse((await q(f.DB,'SELECT weighing FROM orders WHERE id=?',o.id).first()).weighing).map(a=>a.net_g),[1100]);
 // priority: a staff member starts, the owner presses again — the staff's half-typed answers are gone, the owner's count
 const o2=await order(f,'+995555000002');await act(f,o2,'confirm');await drain(f);
 await click(f,g,o2,'weigh',888);await click(f,g,o2,'weigh',1);assert.equal((await f.DB.prepare("SELECT COUNT(*) n FROM tg_dialogs WHERE action='weigh_step'").first()).n,1,'one weighing per chat');
 await say(1,'0,95',reply);assert.match(last().text,/✅ Яблоки: 0,95 кг/)}finally{f.DB.close()}});
test('owner 25.11: the bot sends every card of an order at once after an action, not two at a time',async()=>{const src=(await import('node:fs')).readFileSync(new URL('../src/telegram.mjs',import.meta.url),'utf8');
 assert.match(src,/export async function drainTelegram\(env,origin,limit=25\)/);assert.match(src,/await drainTelegram\(env,origin,50\);/);
 const f=await fixture();try{f.DB.exec('UPDATE cities SET simple_flow=1');await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200);await bind(f,f.owner,1,'OWNER');await bind(f,f.owner,1,'DRIVER',null,-300);
  const o=await order(f);await act(f,o,'confirm');const r=await drainTelegram(f.env,'https://bazar.test');assert.ok(r.sent>=3,'all chats get the card in one go: '+r.sent);
  assert.equal((await f.DB.prepare('SELECT COUNT(*) n FROM tg_jobs WHERE revision>done_revision').first()).n,0,'nothing left waiting')}finally{f.DB.close()}});

// Owner 07.12: after «Беру» a courier saw nothing — the card in his private chat was only edited (no sound, far up the chat), so the «Забрал» button appeared unnoticed.
test('courier: «Беру» says where the buttons will come; his private card is sent anew at every step, the old one loses its buttons',async()=>{const f=await fixture();try{
 const d=await member(f,'DRIVER','x'),dl=await bind(f,d,11),gl=await bind(f,f.owner,1,'DRIVER',null,-100),o=await order(f);await checkIn(f,d);await act(f,o,'confirm');await drain(f);
 const cb=await click(f,gl,o,'claim',11),ans=f.sent.find(x=>x.method==='answerCallbackQuery'&&x.callback_query_id===cb.callback_query.id);assert.equal(ans.show_alert,true,'a popup the courier cannot miss');assert.match(ans.text,/личный чат/);
 await drain(f);const mine=()=>f.sent.filter(x=>x.method==='sendMessage'&&x.chat_id===dl.chat_id&&/Забрал|Еду|ещё собирают|готов/.test(JSON.stringify(x)));const first=mine().length;assert.ok(first>=1,'the private card exists after claiming');
 const oldId=(await q(f.DB,'SELECT message_id FROM tg_jobs WHERE link_id=? AND order_id=?',dl.id,o.id).first()).message_id;
 await q(f.DB,"UPDATE tg_jobs SET revision=revision+1,next_at=0 WHERE link_id=? AND order_id=?",dl.id,o.id).run();await drain(f);assert.equal(mine().length,first,'same step: edited, not re-sent');
 await q(f.DB,"UPDATE orders SET status='READY',version=version+1 WHERE id=?",o.id).run();await q(f.DB,"UPDATE tg_jobs SET revision=revision+1,next_at=0 WHERE link_id=? AND order_id=?",dl.id,o.id).run();await drain(f);
 const after=f.sent.filter(x=>x.method==='sendMessage'&&x.chat_id===dl.chat_id);const last=after.at(-1);assert.ok(/Забрал/.test(JSON.stringify(last.reply_markup)),'the new message carries «Забрал заказ»');
 assert.ok(f.sent.some(x=>x.method==='editMessageReplyMarkup'&&x.message_id===oldId&&x.reply_markup.inline_keyboard.length===0),'the old card loses its buttons');
 assert.notEqual((await q(f.DB,'SELECT message_id FROM tg_jobs WHERE link_id=? AND order_id=?',dl.id,o.id).first()).message_id,oldId,'the job now points at the new card');
}finally{f.DB.close()}});

// Owner 08.12: cooked food — the courier sees when it is ready and to be there 5 minutes earlier.
test('courier card: cooked dish shows ready time and arrival 5 minutes earlier; nothing for goods without prep time',async()=>{const f=await fixture();try{
 const {prepEtaLines}=await import('../src/prep-eta.mjs');
 const d=await member(f,'DRIVER','x'),dl=await bind(f,d,11),gl=await bind(f,f.owner,1,'DRIVER',null,-100),o=await order(f);await checkIn(f,d);await act(f,o,'confirm');await drain(f);await click(f,gl,o,'claim',11);await drain(f);
 const view=async()=>{const {orderView}=await import('../src/commerce.mjs');return orderView(f.DB,o.id,{id:d.id,owner:false,memberships:[]},null).catch(()=>null)};
 const row=await q(f.DB,'SELECT * FROM orders WHERE id=?',o.id).first(),oo={...row,quotes:JSON.parse(row.quotes)};
 assert.deepEqual(await prepEtaLines(f.DB,oo),[],'no prep time on these goods → no line');
 const pid=oo.quotes[0].product_id;await q(f.DB,"UPDATE products SET profile=json_set(profile,'$.prep_minutes',40) WHERE id=?",pid).run();
 const ev=await q(f.DB,"SELECT at FROM events WHERE order_id=? AND event IN('CONFIRM','CONFIRM_PHONE') ORDER BY rowid LIMIT 1",o.id).first(),t0=Date.parse(ev.at);
 const lines=await prepEtaLines(f.DB,{...oo,confirmed:1,status:'WEIGHING'});assert.equal(lines.length,1);assert.match(lines[0],/готовится 40 мин/);assert.match(lines[0],/Быть там к \d\d:\d\d \(за 5 мин до готовности\)/);
 const hhmm=ms=>{const m=new Date(ms+4*3600000);return String(m.getUTCHours()).padStart(2,'0')+':'+String(m.getUTCMinutes()).padStart(2,'0')};
 assert.ok(lines[0].includes('≈ '+hhmm(t0+40*60000)),'ready = confirmation + 40 min (Tbilisi time)');assert.ok(lines[0].includes('к '+hhmm(t0+35*60000)),'arrive = ready − 5');
 assert.deepEqual(await prepEtaLines(f.DB,{...oo,confirmed:1,status:'READY'}),[],'once ready the line is gone');
 await q(f.DB,"UPDATE tg_jobs SET revision=revision+1,next_at=0 WHERE link_id=? AND order_id=?",dl.id,o.id).run();await drain(f);
 const card=f.sent.filter(x=>x.method==='sendMessage'||x.method==='editMessageText').filter(x=>x.chat_id===dl.chat_id).map(x=>x.text).join('\n');assert.match(card,/готовится 40 мин/,'the courier\'s private card carries the line');assert.match(card,/Быть там к/)}finally{f.DB.close()}});
// Owner 08.12: «висит» — the courier's «ещё собирают» now says what exactly the order waits for.
test('courier card names what the order waits for: the supplier still weighing, then the buyer',async()=>{const f=await fixture();try{
 const d=await member(f,'DRIVER','x'),dl=await bind(f,d,11),gl=await bind(f,f.owner,1,'DRIVER',null,-100),o=await order(f);await checkIn(f,d);await act(f,o,'confirm');await drain(f);
 await click(f,gl,o,'claim',11);await drain(f);
 const texts=()=>f.sent.filter(x=>x.method==='sendMessage'&&x.chat_id===dl.chat_id).map(x=>x.text).join('\n');
 assert.match(texts(),/ещё собирают/);assert.match(texts(),/Ждём поставщика/,'names the wait');assert.match(texts(),/Ждём поставщика: [^\n—]*[А-Яа-яA-Za-z]/,'with the supplier name');
 await q(f.DB,"UPDATE orders SET status='CUSTOMER_REVIEW',version=version+1 WHERE id=?",o.id).run();await q(f.DB,"UPDATE tg_jobs SET revision=revision+1,next_at=0 WHERE link_id=? AND order_id=?",dl.id,o.id).run();await drain(f);
 assert.match(texts(),/Ждём покупателя/,'then the buyer')}finally{f.DB.close()}});

test('courier «Напомнить поставщику»: the supplier who forgot «Готово» gets the nudge, twice in a row is throttled, a stranger cannot press it',async()=>{const f=await fixture();try{
 const d=await member(f,'DRIVER','x'),dl=await bind(f,d,11),gl=await bind(f,f.owner,1,'DRIVER',null,-100),g1=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),o=await order(f);await checkIn(f,d);await act(f,o,'confirm');await drain(f);
 await click(f,gl,o,'claim',11);await drain(f);
 const toSupplier=()=>f.sent.filter(x=>x.method==='sendMessage'&&x.chat_id==='-200'&&/ждёт вас/.test(x.text||'')),toCourier=()=>f.sent.filter(x=>x.method==='sendMessage'&&x.chat_id===dl.chat_id).map(x=>x.text);
 const n0=toSupplier().length;
 await click(f,dl,o,'nudge_supplier',11);assert.equal(toSupplier().length,n0+1,'the supplier chat gets the reminder');assert.ok(toCourier().some(t=>/Напомнил/.test(t)),'the courier is told who was reminded');
 await click(f,dl,o,'nudge_supplier',11);assert.equal(toSupplier().length,n0+1,'no spam: a second tap within 2 minutes sends nothing');assert.ok(toCourier().some(t=>/Уже напомнили/.test(t)));
 assert.equal((await q(f.DB,"SELECT COUNT(*) n FROM events WHERE order_id=? AND event='COURIER_NUDGE'",o.id).first()).n,1);
 const {nudgeSuppliers}=await import('../src/courier-nudge.mjs'),ov=await orderView(f.DB,o.id,f.owner);assert.equal((await nudgeSuppliers(f.DB,f.env,async()=>({}),ov,{id:'someone-else'})).reason,'FORBIDDEN')}finally{f.DB.close()}});

test('owner 09.12: /newcourier gives a personal link; the courier taps it and is registered with a private card, once only, no site login',async()=>{const f=await fixture();try{
 const ol=await bind(f,f.owner,1,'OWNER');
 await webhook(f,{update_id:++f.update,message:{message_id:f.update,text:'/newcourier',chat:{id:1,type:'private'},from:{id:1,first_name:'Владелец'}}});
 const msg=f.sent.filter(x=>x.method==='sendMessage'&&x.chat_id===ol.chat_id&&/Ссылка для нового курьера/.test(x.text||'')).pop();assert.ok(msg,'the owner gets the link');const code=(msg.text.match(/\?start=([a-f0-9]{32})/)||[])[1];assert.ok(code,'the link carries a code');
 const tap=(tg)=>webhook(f,{update_id:++f.update,message:{message_id:f.update,text:'/start '+code,chat:{id:tg,type:'private'},from:{id:tg,first_name:'Юра'}}});
 await tap(777);
 const link=await q(f.DB,"SELECT * FROM tg_links WHERE chat_id='777'").first();assert.equal(link.kind,'PERSONAL');assert.equal(link.active,1);
 const u=await q(f.DB,"SELECT u.id,u.owner,m.role FROM users u JOIN memberships m ON m.user_id=u.id WHERE u.id=?",link.ref_id).first();assert.deepEqual([u.owner,u.role],[0,'DRIVER']);
 assert.ok(f.sent.some(x=>x.chat_id==777&&/подключены как курьер/.test(x.text||'')),'the courier is welcomed');assert.ok(f.sent.some(x=>x.chat_id===ol.chat_id&&/Новый курьер подключён/.test(x.text||'')),'the owner is told');
 const before=(await q(f.DB,'SELECT COUNT(*) n FROM users').first()).n;await tap(888);assert.equal(await q(f.DB,"SELECT 1 FROM tg_links WHERE chat_id='888'").first(),null,'a link works once');assert.equal((await q(f.DB,'SELECT COUNT(*) n FROM users').first()).n,before);
 f.sent.length=0;await webhook(f,{update_id:++f.update,message:{message_id:f.update,text:'/newcourier',chat:{id:999,type:'private'},from:{id:999}}});assert.ok(!f.sent.some(x=>/\?start=/.test(x.text||'')),'only the owner can make a link: a stranger gets no link')}finally{f.DB.close()}});
test('owner 11.12: «Изменить состав» in the bot — replace / add / remove / amount by NAME; a staff change is final at once (no «за/против»)',async()=>{const f=await fixture();try{
 const ol=await bind(f,f.owner,1,'OWNER');const o=await order(f);await act(f,o,'confirm');f.DB.exec("INSERT INTO app_config(key,value) VALUES('staff-changes-final','1') ON CONFLICT(key) DO UPDATE SET value='1'");await drain(f);
 const lastTo=()=>f.sent.filter(x=>x.chat_id===String(ol.chat_id)&&x.text).at(-1);
 const say=async text=>assert.equal((await webhook(f,{update_id:++f.update,message:{message_id:f.update,text,chat:{id:Number(ol.chat_id),type:'private'},from:{id:1}}})).status,200);
 const edit=async text=>{await drain(f);await click(f,ol,o,'edit_order',1);await say(text)};
 const state=async()=>{const r=await q(f.DB,'SELECT status,quotes,proposal FROM orders WHERE id=?',o.id).first();return {status:r.status,proposal:r.proposal,lines:JSON.parse(r.quotes).map(x=>[x.product_id.replace('akhalkalaki--',''),x.selection.grams??x.selection.count])}};
 await drain(f);await click(f,ol,o,'edit_order',1);assert.match(lastTo().text,/1\. Яблоки · 1 кг/,'the lines are numbered with names');assert.match(lastTo().text,/Заменить: 1 чёрный жемчуг/);
 await say('1 виноград');let s=await state();assert.deepEqual(s.lines,[['grapes_loose',1000],['pear_loose',1000]],'apples replaced by grapes, same weight');assert.notEqual(s.status,'AWAITING_APPROVAL','no buyer approval step');assert.equal(s.proposal,null);assert.match(lastTo().text,/✅ Состав изменён: Яблоки → Виноград/);
 await edit('+ мандарины 1,5');s=await state();assert.deepEqual(s.lines.at(-1),['mandarin_loose',1500],'added 1.5 kg');
 await edit('- 2');s=await state();assert.deepEqual(s.lines.map(x=>x[0]),['grapes_loose','mandarin_loose'],'pears removed');
 await edit('1 = 2');s=await state();assert.deepEqual(s.lines[0],['grapes_loose',2000],'2 kg of grapes');
 await edit('+ целиком');assert.match(lastTo().text,/Какой товар\?/,'several matches: pick with a button');const pick=(await q(f.DB,'SELECT * FROM tg_buttons WHERE link_id=? ORDER BY rowid DESC',ol.id).all()).results.find(b=>JSON.parse(b.payload).action==='edit_pick'&&JSON.parse(b.payload).product_id.includes('melon'));
 assert.equal((await webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data:'bz:'+pick.id,from:{id:1},message:{message_id:100,chat:{id:Number(ol.chat_id)}}}})).status,200);s=await state();assert.ok(s.lines.some(x=>x[0]==='melon_whole_kg'),'the picked melon is in the order');
 await edit('+ ананасовый торт');assert.match(lastTo().text,/Не нашёл/);await say('абракадабра');assert.match(lastTo().text,/Не понял/);
 const ev=(await q(f.DB,"SELECT data FROM events WHERE order_id=? AND event='CHANGE_APPROVED'",o.id).all()).results;assert.ok(ev.length>=5);assert.match(ev[0].data,/договаривается владелец/);
 const {botWords}=await import('../src/bot-words.mjs');for(const k of ['editOrder','editAsk','editNotFound','editPickAsk','editDone','editBad','editFail','editPcs','editKg'])for(const lang of ['ru','hy','ka'])assert.ok(botWords[lang][k],lang+' '+k);
 const {owner1211bSql}=await import('../src/owner-1211b.mjs'),fs=await import('node:fs');assert.ok(fs.readFileSync(new URL('../migrations/0167_staff_final_fillet_anchor.sql',import.meta.url),'utf8').endsWith(owner1211bSql().join('\n')+'\n'));assert.match(owner1211bSql().join(''),/cost=3600/);assert.match(owner1211bSql().join(''),/'\$\.minimum_g',1000,'\$\.order_step_g',1000/)
}finally{f.DB.close()}});
test('owner 11.12: «Готово» works when an item is «нет в наличии» — the missing item leaves the order, the weighed one stays, the bot shows «Готово»',async()=>{const f=await fixture();try{f.DB.exec('UPDATE cities SET simple_flow=1');
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-300);const b={city_id:'akhalkalaki',items:[{product_id:'akhalkalaki--apple_loose',selection:{grams:2000}},{product_id:'akhalkalaki--grapes_loose',selection:{grams:1000}}],fulfillment:'delivery'},priced=await priceBasket(f.DB,b);
 const o=await createOrder(f.DB,{...b,idem:crypto.randomUUID(),day:clock('Asia/Tbilisi',new Date(Date.now()+86400000)).day,minute:600,method:'cash',customer:{name:'ТЕСТ',phone:'+995555000009',address:'НЕ ДОСТАВЛЯТЬ'},expected_total:priced.estimate_minor+500,maximum_total:priced.maximum_minor+500,accepted_weight_rules:true,privacy_consent:true});
 await act(f,o,'confirm');const grapesBefore=(await q(f.DB,"SELECT reserved FROM products WHERE id='akhalkalaki--grapes_loose'").first()).reserved;
 await act(f,o,'line_missing',f.owner,{line_id:'akhalkalaki--grapes_loose'});await act(f,o,'weigh',f.owner,{actuals:[{line_id:'akhalkalaki--apple_loose',net_g:2000}]});
 await drain(f);const btns=(await q(f.DB,'SELECT payload FROM tg_buttons WHERE link_id=? AND order_id=? ORDER BY rowid DESC',g.id,o.id).all()).results.map(r=>JSON.parse(r.payload).action);assert.ok(btns.includes('ready'),'the bot shows «Готово» (got '+btns.join(',')+')');
 await act(f,o,'ready',f.owner,{vendor_id:'akhalkalaki-garden'});const r=await q(f.DB,'SELECT status,quotes,actuals,items_total FROM orders WHERE id=?',o.id).first();
 assert.notEqual(r.status,'WEIGHING','the order moved on: '+r.status);assert.deepEqual(JSON.parse(r.quotes).map(x=>x.product_id),['akhalkalaki--apple_loose'],'grapes left the order');assert.deepEqual(JSON.parse(r.actuals).map(a=>[a.line_id,a.net_g]),[['akhalkalaki--apple_loose',2000]],'the apple weight is kept');
 assert.equal((await q(f.DB,"SELECT count(*) n FROM order_lines WHERE order_id=?",o.id).first()).n,1);assert.ok((await q(f.DB,"SELECT reserved FROM products WHERE id='akhalkalaki--grapes_loose'").first()).reserved<grapesBefore,'the grapes reservation is released');assert.equal(r.items_total,JSON.parse(r.quotes)[0].estimate_minor)
}finally{f.DB.close()}});

test('a newer update wins: a stale Telegram text reply or product choice cannot change the order',async()=>{const f=await fixture();try{
 const ol=await bind(f,f.owner,1,'OWNER');const o=await order(f);await act(f,o,'confirm');
 const state=()=>q(f.DB,'SELECT version,quotes,weighing,proposal,paid FROM orders WHERE id=?',o.id).first();
 const say=async text=>assert.equal((await webhook(f,{update_id:++f.update,message:{message_id:f.update,text,chat:{id:Number(ol.chat_id),type:'private'},from:{id:1}}})).status,200);
 const open=async()=>{await drain(f);await click(f,ol,o,'edit_order',1)};
 const weigh=()=>act(f,o,'weigh',f.owner,{actuals:[{line_id:'akhalkalaki--apple_loose',net_g:1000}]});
 await open();await weigh();const afterWeigh=await state();await say('- 2');assert.deepEqual(await state(),afterWeigh);
 assert.match(f.sent.at(-1).text,/Заказ уже изменился/);
 await open();await say('1 целиком');const button=(await q(f.DB,'SELECT * FROM tg_buttons WHERE link_id=? AND order_id=? ORDER BY rowid DESC',ol.id,o.id).all()).results.find(b=>JSON.parse(b.payload).action==='edit_pick');
 assert.ok(button);assert.equal(button.version,(await state()).version);
 await act(f,o,'available',f.owner,{vendor_id:'akhalkalaki-garden'});
 const afterAvailable=await state();
 assert.equal((await webhook(f,{update_id:++f.update,callback_query:{id:'cb'+f.update,data:'bz:'+button.id,from:{id:1},message:{message_id:100,chat:{id:Number(ol.chat_id)}}}})).status,200);
 assert.deepEqual(await state(),afterAvailable);assert.ok(f.sent.some(x=>x.method==='sendMessage'&&/Откройте свежую карточку/.test(x.text||'')));
}finally{f.DB.close()}});

test('customer checks one order on demand in a private Telegram chat without replacing the owner link',async()=>{
 const f=await fixture();
 try{
  await bind(f,f.owner,1,'OWNER');
  const o=await order(f);
  await assert.rejects(()=>botInvite(f.DB,{id:o.id,key:token(),status_only:true},null,f.env,true));
  const invite=await botInvite(f.DB,{id:o.id,key:o.key,lang:'ru',status_only:true},null,f.env,true);
  assert.match(invite.url,/^https:\/\/t\.me\/bazar_test_bot\?start=st_[a-f0-9]{32}$/);
  const start=(id,chat=id,type='private')=>webhook(f,{update_id:++f.update,message:{text:invite.command,message_id:11,chat:{id:chat,type},from:{id}}});
  f.sent.length=0;
  assert.equal((await start(1,-900,'supergroup')).status,200);
  assert.equal(f.sent.length,0);
  assert.equal((await start(1)).status,200);
  const first=f.sent.find(x=>x.method==='sendMessage');
  assert.match(first.text,/Наличными при получении/);
  assert.doesNotMatch(first.text,/НЕ ДОСТАВЛЯТЬ|ТЕСТ|apple|555000001/);
  assert.equal((await q(f.DB,"SELECT kind FROM tg_links WHERE chat_id='1'").first()).kind,'OWNER');
  const data=first.reply_markup.inline_keyboard[0][0].callback_data;
  const refresh=(id)=>webhook(f,{update_id:++f.update,callback_query:{id:'status'+f.update,data,from:{id},message:{message_id:11,chat:{id,type:'private'}}}});
  f.sent.length=0;
  await start(7);await refresh(7);
  assert.equal(f.sent.some(x=>x.method==='editMessageText'||x.text?.includes(o.id.slice(-6))),false);
  await act(f,o,'confirm');f.sent.length=0;
  assert.equal((await refresh(1)).status,200);
  assert.match(f.sent.find(x=>x.method==='editMessageText').text,/Взвешиваем и собираем/);
  assert.equal(await q(f.DB,"SELECT 1 FROM tg_links WHERE kind='CUSTOMER'").first(),null);
 }finally{f.DB.close()}
});

test('Telegram status distinguishes unverified payment, confirmed advance, top-up and refund',async()=>{
 const {customerStatusText}=await import('../src/customer-status.mjs');
 const order={id:'ORDER-012345',status:'NEW',payment:'UNPAID',currency:'GEL',total:5000,paid:0,actuals:null,customer:{method:'transfer',prepay_first:true}};
 assert.match(customerStatusText(order,'ru',true),/Проверяем оплату/);
 assert.match(customerStatusText({...order,status:'WEIGHING',paid:5000,payment:'PARTIAL'},'ru',true),/Оплата подтверждена/);
 const after={...order,status:'READY',actuals:'[]',paid:5000};
 assert.match(customerStatusText({...after,payment:'PARTIAL',total:5150},'ru',true),/Доплатить: 1,50 ₾/);
 assert.match(customerStatusText({...after,payment:'REFUND_REVIEW',total:4850},'ru',true),/К возврату: 1,50 ₾/);
 assert.doesNotMatch(customerStatusText({...after,payment:'PAID'},'ru',true),/Доплатить|К возврату/);
});

test('historical completion is atomic, records only the balance, and leaves suppliers untouched',async()=>{
 const f=await fixture();try{
 const o=await order(f),id=o.id;await bind(f,f.owner,1,'OWNER');await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-820);await act(f,o,'confirm');
 const row=await q(f.DB,'SELECT * FROM orders WHERE id=?',id).first(),day=clock('Asia/Tbilisi',new Date(Date.now()-7*86400000)).day;
 const {unsettled}=await import('../src/vendor-ledger.mjs');
 await q(f.DB,'INSERT INTO slots(city_id,day,minute,capacity,reserved) VALUES(?,?,?,5,1)',row.city_id,day,row.minute).run();
 const quotes=JSON.parse(row.quotes),l=quotes[0],missing=quotes[1];
 await q(f.DB,'UPDATE order_lines SET availability=? WHERE order_id=? AND line_id=?','MISSING',id,missing.line_id).run();
 await q(f.DB,'UPDATE orders SET day=?,weighing=?,paid=?,payment=? WHERE id=?',day,JSON.stringify([{line_id:l.line_id,product_id:l.product_id,variant_id:l.variant_id,net_g:1100}]),100,'PARTIAL',id).run();
 const submit=(actionName,more={})=>action(f.DB,{id,action:actionName,command:crypto.randomUUID(),version:row.version,...more},f.owner);
 const p=await submit('close_history_preview');assert.ok(p.total>100);await assert.rejects(()=>submit('close_history',{total:p.total-1,attested:true}));
 const before=await q(f.DB,'SELECT stock,reserved FROM products WHERE id=?',l.product_id).first(), held=(await q(f.DB,'SELECT reserved FROM order_lines WHERE order_id=? AND line_id=?',id,l.line_id).first()).reserved;
 await submit('close_history',{total:p.total,attested:true});
 const saved=await q(f.DB,'SELECT * FROM orders WHERE id=?',id).first();assert.deepEqual([saved.status,saved.payment,saved.total,saved.paid],['COMPLETED','PAID',p.total,p.total]);
 assert.equal((await q(f.DB,'SELECT amount FROM payments WHERE order_id=?',id).first()).amount,p.total-100);
 assert.equal(await q(f.DB,'SELECT 1 FROM tg_jobs WHERE order_id=?',id).first(),null);
 assert.equal((await unsettled(f.DB,'akhalkalaki-garden')).some(x=>x.order_id===id),false);
 assert.equal(await q(f.DB,'SELECT 1 FROM order_lines WHERE order_id=? AND line_id=?',id,missing.line_id).first(),null);
 const after=await q(f.DB,'SELECT stock,reserved FROM products WHERE id=?',l.product_id).first();
 assert.equal(after.stock,before.stock-1100);assert.equal(after.reserved,before.reserved-held);
 assert.equal((await q(f.DB,'SELECT reserved FROM slots WHERE city_id=? AND day=? AND minute=?',row.city_id,day,row.minute).first()).reserved,0);
 }finally{f.DB.close()}
});

test('supplier Telegram «Всё взвешено по заказу»: only its unmeasured lines; manual weight, missing lines and other suppliers are untouched',async()=>{const f=await fixture();try{
 f.DB.exec('UPDATE cities SET simple_flow=1');
 const s1=await member(f,'SUPPLIER','ordered1'),s2=await member(f,'SUPPLIER','ordered2','akhalkalaki-farm');
 await bind(f,s1,21);await bind(f,s2,22);
 const g1=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),g2=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-farm',-300);
 const id=s=>'akhalkalaki--'+s, items=['apple_loose','pear_loose','grapes_loose','banana_loose'].map(x=>({product_id:id(x),selection:{grams:1000}}));
 for(const x of ['apple_loose','grapes_loose','banana_loose'])await q(f.DB,'UPDATE products SET vendor_id=? WHERE id=?','akhalkalaki-garden',id(x)).run();
 const b={city_id:'akhalkalaki',items,fulfillment:'delivery'},p=await priceBasket(f.DB,b);
 const o=await createOrder(f.DB,{...b,idem:crypto.randomUUID(),day:clock('Asia/Tbilisi',new Date(Date.now()+86400000)).day,minute:600,method:'cash',customer:{name:'ТЕСТ',phone:'+995555000068',address:'НЕ ДОСТАВЛЯТЬ'},expected_total:p.estimate_minor+500,maximum_total:p.maximum_minor+500,accepted_weight_rules:true,privacy_consent:true});
 await act(f,o,'confirm');
 await act(f,o,'weigh',s1,{actuals:[{line_id:id('apple_loose'),net_g:1050}]});
 await act(f,o,'line_missing',s1,{line_id:id('banana_loose')});await drain(f);
 assert.ok(f.sent.some(m=>m.chat_id===g1.chat_id&&m.reply_markup?.inline_keyboard?.flat().some(b=>/Всё взвешено по заказу/.test(b.text))));
 await assert.rejects(act(f,o,'weigh_ordered',s2,{vendor_id:'akhalkalaki-garden'}),/FORBIDDEN/);
 const cb=await click(f,g1,o,'weigh_ordered',21);
 const state=()=>q(f.DB,'SELECT status,version,weighing,paid,payment FROM orders WHERE id=?',o.id).first();
 const x=await state(),weights=Object.fromEntries(JSON.parse(x.weighing).map(w=>[w.line_id,w.net_g]));
 assert.deepEqual(weights,{[id('apple_loose')]:1050,[id('grapes_loose')]:1000});
 assert.equal(x.status,'WEIGHING');assert.equal(x.paid,0);assert.equal(x.payment,'UNPAID');
 assert.equal((await q(f.DB,'SELECT availability FROM order_lines WHERE order_id=? AND line_id=?',o.id,id('banana_loose')).first()).availability,'MISSING');
 assert.deepEqual((await q(f.DB,'SELECT status FROM order_groups WHERE order_id=?',o.id).all()).results.map(x=>x.status),['WAITING','WAITING']);
 assert.equal(JSON.parse((await q(f.DB,"SELECT data FROM events WHERE order_id=? AND event='WEIGH' ORDER BY rowid DESC LIMIT 1",o.id).first()).data).source,'SUPPLIER_ORDERED_WEIGHT');
 await webhook(f,cb);assert.equal((await state()).version,x.version);
 await drain(f);assert.ok(f.sent.filter(m=>m.chat_id===g2.chat_id).at(-1).reply_markup.inline_keyboard.flat().some(b=>/Всё взвешено/.test(b.text)));
 await click(f,g2,o,'weigh_ordered',22);
 assert.equal((await q(f.DB,'SELECT status FROM order_groups WHERE order_id=? AND vendor_id=?',o.id,'akhalkalaki-farm').first()).status,'READY','supplier with complete exact items is ready in one tap');
 assert.equal((await state()).status,'WEIGHING','other supplier still has a missing item for explicit resolution');
 await drain(f);await click(f,g1,o,'ready',21);
 assert.equal((await state()).status,'READY');
 assert.equal((await state()).paid,0);
 }finally{f.DB.close()}});

test('ordered-weight button does not overwrite a manually entered draft and exact confirmation skips an estimated range',async()=>{const f=await fixture();try{
 const {orderedWeightInputs}=await import('../public/ordered-weigh.js'),whole={vendor_id:'v',mode:'WHOLE_BY_WEIGHT',count:2,each_min_g:900,each_max_g:1100,each_estimate_g:1000};
 assert.deepEqual(orderedWeightInputs([{...whole,line_id:'range'},{...whole,line_id:'fixed',each_min_g:1000,each_max_g:1000},{...whole,line_id:'explicit',product:{exact_order_weight:true}}],'v'),[{line_id:'fixed',each_net_g:[1000,1000]},{line_id:'explicit',each_net_g:[1000,1000]}]);
 const s=await member(f,'SUPPLIER','ordered-draft');await bind(f,s,21);
 const g=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),o=await order(f);await act(f,o,'confirm');await drain(f);
 await click(f,g,o,'weigh',21);await webhook(f,{update_id:++f.update,message:{message_id:930,text:'1050',chat:{id:-200,type:'supergroup'},from:{id:21},reply_to_message:{from:{is_bot:true}}}});
 await click(f,g,o,'weigh_ordered',21);
 const d=await q(f.DB,"SELECT state FROM tg_dialogs WHERE link_id=? AND order_id=? AND action='weigh_step'",g.id,o.id).first();
 assert.deepEqual(JSON.parse(d.state).answers,[1050]);assert.ok(f.sent.some(m=>m.method==='answerCallbackQuery'&&/уже ввели вес/.test(m.text)));
 assert.equal((await q(f.DB,'SELECT weighing FROM orders WHERE id=?',o.id).first()).weighing,null);
 }finally{f.DB.close()}});

test('day off: owner sees future orders and can confirm transfer; nobody else receives bot updates',async()=>{const f=await fixture();try{
 const ol=await bind(f,f.owner,1,'OWNER'),sl=await bind(f,f.owner,1,'SUPPLIER','akhalkalaki-garden',-200),o=await order(f);
 const inv=await botInvite(f.DB,{id:o.id,key:o.key,lang:'ru'},null,f.env,true);
 await webhook(f,{update_id:++f.update,message:{text:inv.command,chat:{id:31,type:'private'},from:{id:31}}});
 await act(f,o,'confirm');await act(f,o,'weigh',f.owner,{actuals:[{line_id:'akhalkalaki--apple_loose',net_g:1000},{line_id:'akhalkalaki--pear_loose',net_g:1000}]});
 const {savePhoto}=await import('../src/order-photos.mjs');await savePhoto(f.DB,f.env,{id:o.id,kind:'RECEIPT',image:'data:image/jpeg;base64,eA==',command:'r-holiday'},null,o.key);
 const today=clock('Asia/Tbilisi').day;await q(f.DB,"INSERT INTO day_hours(city_id,day,close_minute) VALUES('akhalkalaki',?,0) ON CONFLICT(city_id,day) DO UPDATE SET close_minute=0",today).run();
 f.sent.length=0;await drain(f);
 assert.ok(f.sent.some(x=>x.chat_id===ol.chat_id&&x.text?.includes(o.id)));
 assert.ok(f.sent.every(x=>x.chat_id===ol.chat_id));
 const btn=(await q(f.DB,"SELECT id FROM tg_buttons WHERE link_id=? AND order_id=? AND json_extract(payload,'$.action')='receipt_ok'",ol.id,o.id).first()).id;
 const cb=(from,chat)=>({update_id:++f.update,callback_query:{id:'cb'+f.update,data:'bz:'+btn,from:{id:from},message:{chat:{id:chat,type:'private'}}}});
 assert.equal((await (await webhook(f,cb(31,31))).json()).paused,true);
 assert.equal((await orderView(f.DB,o.id,f.owner)).payment,'UNPAID');
 const response=await webhook(f,cb(1,1));assert.equal(response.status,200);assert.equal((await response.json()).paused,undefined);
 assert.equal((await orderView(f.DB,o.id,f.owner)).payment,'PAID');
 assert.ok(f.sent.some(x=>x.method==='answerCallbackQuery'));
 await drain(f);assert.ok(f.sent.every(x=>x.chat_id===ol.chat_id||x.method==='answerCallbackQuery'));
 assert.ok(await q(f.DB,'SELECT 1 FROM tg_jobs WHERE link_id=? AND order_id=? AND revision>done_revision',sl.id,o.id).first());
 }finally{f.DB.close()}})
test('day off: the owner receives and confirms a new weighed-order advance exactly once',async()=>{const f=await fixture();try{
 const ol=await bind(f,f.owner,1,'OWNER'),o=await order(f);
 await q(f.DB,"UPDATE orders SET customer=json_set(customer,'$.method','transfer','$.prepay_first',json('true')) WHERE id=?",o.id).run();
 const today=clock('Asia/Tbilisi').day;await q(f.DB,"INSERT INTO day_hours(city_id,day,close_minute) VALUES('akhalkalaki',?,0) ON CONFLICT(city_id,day) DO UPDATE SET close_minute=0",today).run();
 const {savePhoto}=await import('../src/order-photos.mjs');
 f.env.TELEGRAM_FETCH=async(url,init)=>{const method=url.split('/').pop();const body=init.body instanceof FormData?{chat_id:init.body.get('chat_id')}:JSON.parse(init.body);f.sent.push({method,...body});return Response.json({ok:true,result:{message_id:222}})};
 f.sent.length=0;await savePhoto(f.DB,f.env,{id:o.id,kind:'RECEIPT',image:'data:image/jpeg;base64,eA==',command:'new-advance-holiday'},null,o.key);
 assert.ok(f.sent.some(x=>x.method==='sendPhoto'&&x.chat_id===ol.chat_id));
 const payment=await click(f,ol,o,'receipt_ok',1);await webhook(f,payment);
 const v=await orderView(f.DB,o.id,f.owner);assert.equal(v.paid,v.total);assert.equal(v.status,'NEW');assert.equal(v.payment,'PARTIAL');assert.equal((await q(f.DB,'SELECT count(*) AS n FROM payments WHERE order_id=?',o.id).first()).n,1);
 assert.ok(f.sent.some(x=>x.method==='answerCallbackQuery'));
 assert.ok(f.sent.every(x=>x.chat_id===ol.chat_id||x.method==='answerCallbackQuery'));
 }finally{f.DB.close()}})
