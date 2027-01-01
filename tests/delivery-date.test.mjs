import test from 'node:test';
import assert from 'node:assert/strict';
import {deliveryDate,firstAvailable,nextDelivery,deliveryNotice} from '../public/delivery-date.js';

test('skips a multi-day closure, returning the first available time for the basket',async()=>{
 const calls=[]; const pick=await nextDelivery(async day=>{calls.push(day);return {slots:day==='2027-01-04'?[{minute:540,available:0},{minute:570,available:2}]:[]}},'2027-01-01','2027-01-15');
 assert.deepEqual(calls,['2027-01-01','2027-01-02','2027-01-03','2027-01-04']);
 assert.equal(pick.day,'2027-01-04');assert.equal(pick.slot.minute,570);
 for(const lang of ['ru','hy','ka'])for(const checkout of [true,false]){
  const msg=deliveryNotice(pick,lang,checkout);assert.match(msg,/4/);assert.match(msg,{ru:/января/,hy:/հունվարի/,ka:/იანვარი/}[lang]);assert.match(msg,/09:30/);assert.doesNotMatch(msg,/\{day\}|\{time\}|завтра|Tomorrow/);
 }
});
test('stops at the API booking horizon and does not invent a time',async()=>{
 const calls=[];const pick=await nextDelivery(async d=>{calls.push(d);return {slots:[{minute:540,available:0}]}},'2027-01-14','2027-01-15');
 assert.deepEqual(calls,['2027-01-14','2027-01-15']);assert.equal(pick,null);assert.equal(firstAvailable({slots:[]}),null);
 for(const lang of ['ru','hy','ka'])assert.doesNotMatch(deliveryNotice(pick,lang),/\{day\}|\{time\}|09:00|завтра/);
});
test('Georgia date correctly rolls over at local midnight',()=>{
 assert.equal(deliveryDate(0,new Date('2026-12-31T20:01:00Z')),'2027-01-01');
 assert.equal(deliveryDate(3,new Date('2026-12-31T20:01:00Z')),'2027-01-04');
});
