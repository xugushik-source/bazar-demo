import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {shopDayOff} from '../src/order-hours.mjs';
import {clock,slots} from '../src/commerce.mjs';
import {telegramCall,telegramScheduled} from '../src/telegram.mjs';
import {supplierCheckTick} from '../src/supplier-check.mjs';
import {buildNotifications,sendNotifications} from '../src/notifications.mjs';
test('BAZAR days off block notifications by Georgian local date; working days and shortened hours are unaffected',async()=>{
 const db=new LocalD1();try{
 migrate(db);await seed(db,{karo:false});
 db.exec("DELETE FROM day_hours");
 db.exec("INSERT INTO day_hours(city_id,day,close_minute) VALUES('akhalkalaki','2027-01-01',0),('akhalkalaki','2027-01-02',0),('akhalkalaki','2027-01-03',1080)");
 assert.equal(await shopDayOff(db,new Date('2026-12-31T19:59:59Z')),false);
 assert.equal(await shopDayOff(db,new Date('2026-12-31T20:00:00Z')),true);
 assert.equal(await shopDayOff(db,new Date('2027-01-02T19:59:59Z')),true);
 assert.equal(await shopDayOff(db,new Date('2027-01-02T20:00:00Z')),false);
 const today=clock('Asia/Tbilisi').day;
 db.prepare("INSERT INTO day_hours(city_id,day,close_minute) VALUES('akhalkalaki',?,0) ON CONFLICT(city_id,day) DO UPDATE SET close_minute=0").bind(today).run();
 let calls=0;const env={DB:db,TELEGRAM_BOT_TOKEN:'test-token',TELEGRAM_FETCH:async()=>{calls++;return Response.json({ok:true,result:{message_id:12}})}};
 await assert.rejects(telegramCall(env,'sendMessage',{chat_id:'123',text:'test'}),/BAZAR_DAY_OFF/);
 await telegramScheduled(env,'https://bazar.test');
 await supplierCheckTick(db,env,async()=>{calls++},new Date('2027-01-01T04:30:00Z'));
 assert.deepEqual(await buildNotifications(db,new Date('2027-01-02T04:30:00Z'),{telegramOn:true}),{supplier:0,driver:0});
 assert.deepEqual(await sendNotifications(db,env,{sender:async()=>{calls++},at:new Date('2027-01-01T05:45:00Z')}),{sent:0,retry:0,ambiguous:0,failed:0});
 assert.equal(calls,0);
 assert.equal((await slots(db,'akhalkalaki',today)).slots.length,0);
 db.prepare("DELETE FROM day_hours WHERE city_id='akhalkalaki' AND day=?").bind(today).run();
 await telegramCall(env,'sendMessage',{chat_id:'123',text:'test'});
 assert.equal(calls,1);
 }finally{db.close()}
});
