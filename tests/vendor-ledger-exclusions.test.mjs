import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LocalD1 } from '../tools/sqlite.mjs';
import { migrate } from '../tools/migrate.mjs';
import { q } from '../src/commerce.mjs';
import { balance, fixDay, ledgerView, unsettled } from '../src/vendor-ledger.mjs';
import { ledgerTick, systemStatement } from '../src/ledger-auto.mjs';

const city='ledger-exclusion-test', vendor=city+'-amul', other=city+'-other';
const owner={id:'ledger-exclusion-owner',owner:true,memberships:[]};
const staff={id:'ledger-exclusion-staff',owner:false,memberships:[{vendor_id:vendor,role:'SUPPLIER'}]};
const day='2026-12-27', at=day+'T11:00:00.000Z', nextMorning=new Date('2026-12-28T04:31:00Z');
const reason='Владелец подтвердил: закупка уже закрыта';
const names=JSON.stringify({ru:'Тест',ka:'ტესტი',hy:'Փորձ'});
const old='legacy-closed-test', fresh='new-delivered-test', pending='still-new-test';
const quote=JSON.stringify({mode:'WEIGHED',names:JSON.parse(names)});
const legacy=[
 ['same-1',vendor,400,2000],
 ['same-2',vendor,800,2000],
 ['same-3',vendor,700,2000],
];
const sql=readFileSync(new URL('../migrations/0196_vendor_ledger_exclusions.sql',import.meta.url),'utf8');

async function fixture(){
 const db=new LocalD1();migrate(db);
 await q(db,'INSERT INTO cities(id,names) VALUES(?,?)',city,names).run();
 for(const v of [vendor,other]){
  await q(db,'INSERT INTO vendors(id,city_id,names) VALUES(?,?,?)',v,city,names).run();
  await q(db,'INSERT INTO products(id,vendor_id,names,category,art,profile,price,stock,cost) VALUES(?,?,?,?,?,?,?,?,?)',v+'-product',v,names,'fruit','apple',JSON.stringify({mode:'WEIGHED'}),1000,100000,400).run();
 }
 for(const u of [owner,staff])await q(db,'INSERT INTO users(id,email,name,hash,salt,owner) VALUES(?,?,?,?,?,?)',u.id,u.id+'@test.invalid','Тест','test','test',u.owner?1:0).run();
 await q(db,"INSERT INTO slots(city_id,day,minute,capacity,reserved) VALUES(?,?,600,10,0)",city,day).run();
 return db;
}
async function addOrder(db,id,lines,status='COMPLETED'){
 await q(db,'INSERT INTO orders(id,city_id,created_at,updated_at,status,payment,currency,fulfillment,day,minute,customer,quotes,original_quotes,items_total,total,maximum_total,delivery_fee,key_hash,idem,fingerprint,confirmed) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,city,at,at,status,'PAID','GEL','delivery',day,600,'{}','[]','[]',5000,5500,6000,500,'test',id,'test',1).run();
 for(const v of new Set(lines.map(x=>x[1])))await q(db,'INSERT INTO order_groups(order_id,vendor_id,status) VALUES(?,?,?)',id,v,'READY').run();
 for(const [line,v,cost,reserved] of lines)await q(db,'INSERT INTO order_lines(order_id,line_id,product_id,vendor_id,quote,cost,reserved) VALUES(?,?,?,?,?,?,?)',id,line,v+'-product',v,quote,cost,reserved).run();
 if(status==='COMPLETED')await q(db,"INSERT INTO events(id,order_id,at,actor,event,data) VALUES(?,?,?,?,'DELIVER','{}')",id+'-delivery',id,at,owner.id).run();
}
async function link(db,v){await q(db,"INSERT INTO tg_links(id,kind,ref_id,city_id,chat_id,title,lang,active,created_at) VALUES(?,'SUPPLIER',?,?,?,'Тест','ru',1,?)",v+'-link',v,city,v,at).run()}
async function exclude(db,id,line,v=vendor,actor=owner.id,note=reason){
 return q(db,'INSERT INTO vendor_ledger_exclusions(order_id,line_id,vendor_id,actor,at,reason) VALUES(?,?,?,?,?,?) ON CONFLICT(order_id,line_id,vendor_id) DO NOTHING',id,line,v,actor,at,note).run();
}
async function rows(db,table){return JSON.stringify((await db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all()).results)}
const immutableTables=['orders','order_groups','order_lines','events','payments','products','vendor_payments','settlements'];
async function snapshot(db){return Promise.all(immutableTables.map(t=>rows(db,t)))}
const ids=ls=>ls.map(x=>x.order_id+':'+x.line_id).sort();

test('owner-attested prior closed lines exclude only exact vendor/order/line; no financial or customer history mutation; audit replays safely',async()=>{
 const db=await fixture();try{
  await addOrder(db,old,[...legacy,['same-order-other-valid',vendor,500,1000],['other-vendor',other,600,1000]]);
  await addOrder(db,fresh,[['same-1',vendor,900,1000]]);
  await addOrder(db,pending,[['same-2',vendor,800,1000]],'NEW');
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM vendor_ledger_exclusions').first()).n,0);
  const orig=await snapshot(db);
  assert.equal((await unsettled(db,vendor)).reduce((n,l)=>n+l.amount,0),5200);
  for(const [line] of legacy)assert.equal((await exclude(db,old,line)).meta.changes,1);
  assert.equal((await exclude(db,old,'same-1',vendor,owner.id,'different retry note')).meta.changes,0);
  db.exec(sql); // migration re-run does not erase attestations
  const audit=(await db.prepare('SELECT * FROM vendor_ledger_exclusions ORDER BY line_id').all()).results;
  assert.equal(audit.length,3);
  assert.ok(audit.every(x=>x.order_id===old&&x.vendor_id===vendor&&x.actor===owner.id&&x.reason===reason&&x.at===at));
  assert.deepEqual(ids(await unsettled(db,vendor)),[fresh+':same-1',old+':same-order-other-valid'].sort());
  assert.equal((await unsettled(db,other)).length,1,'other supplier in same order is not altered');
  const ownerView=(await ledgerView(db,owner,city)).vendors.find(v=>v.id===vendor);
  const staffView=(await ledgerView(db,staff,city)).vendors.find(v=>v.id===vendor);
  assert.equal(ownerView.open_days[0].amount,1400);
  assert.equal(staffView.open_days[0].amount,1400);
  assert.deepEqual(ownerView.balance,{agreed:0,pending:0,paid:0,debt:0});
  assert.deepEqual(await snapshot(db),orig);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM vendor_statements').first()).n,0,'attested close is neither a statement nor a payment');

  await link(db,vendor);await link(db,other);
  const sent=[];
  assert.equal((await ledgerTick(db,{},id=>sent.push(id),nextMorning)).sent,2,'both suppliers still receive new legitimate statements');
  assert.equal((await ledgerTick(db,{},id=>sent.push(id),nextMorning)).sent,0,'no repeats');
  const st=await q(db,'SELECT amount,lines,state FROM vendor_statements WHERE vendor_id=?',vendor).first();
  assert.equal(st.amount,1400);
  assert.equal(st.state,'PROPOSED');
  assert.deepEqual(ids(JSON.parse(st.lines)),[fresh+':same-1',old+':same-order-other-valid'].sort());
  assert.equal((await q(db,'SELECT amount FROM vendor_statements WHERE vendor_id=?',other).first()).amount,600);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM vendor_statement_lines').first()).n,3);
  assert.deepEqual(await snapshot(db),orig,'customer, stock, and actual financial history are unchanged');
 }finally{db.close()}
});

test('excluded-only day cannot create a manual or automatic statement and cannot be billed from a stale snapshot',async()=>{
 const db=await fixture();try{
  await addOrder(db,old,legacy);
  for(const [line] of legacy)await exclude(db,old,line);
  assert.deepEqual(await unsettled(db,vendor),[]);
  assert.equal(await systemStatement(db,vendor,day),null);
  await assert.rejects(fixDay(db,{vendor_id:vendor,day,command:'cannot-bill-legacy'},owner),/NOTHING_TO_FIX/);
  await link(db,vendor);
  const sent=[];
  assert.equal((await ledgerTick(db,{},id=>sent.push(id),nextMorning)).sent,0);
  assert.equal(sent.length,0);
  await assert.rejects(db.batch([
    q(db,'INSERT INTO vendor_statements(id,vendor_id,day,amount,lines,created_by,created_at,command) VALUES(?,?,?,?,?,?,?,?)','stale',vendor,day,3800,'[]','system',at,'race-stale'),
    q(db,'INSERT INTO vendor_statement_lines(order_id,line_id,statement_id) VALUES(?,?,?)',old,'same-1','stale'),
  ]),/LEDGER_LINE_ALREADY_CLOSED/);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM vendor_statements').first()).n,0,'stale statement and all its lines rolled back');
  assert.deepEqual(await balance(db,vendor),{agreed:0,pending:0,paid:0,debt:0});
 }finally{db.close()}
});

test('audit table rejects wrong suppliers, staff, uncompleted orders, missing justification and already-stated lines',async()=>{
 const db=await fixture();try{
  await addOrder(db,old,legacy);
  await addOrder(db,pending,[['same-1',vendor,400,1000]],'NEW');
  await assert.rejects(exclude(db,old,'same-1',other),/INVALID_LEDGER_EXCLUSION/);
  await assert.rejects(exclude(db,old,'same-1',vendor,staff.id),/INVALID_LEDGER_EXCLUSION/);
  await assert.rejects(exclude(db,pending,'same-1'),/INVALID_LEDGER_EXCLUSION/);
  await assert.rejects(exclude(db,old,'same-1',vendor,owner.id,'   '),/CHECK constraint failed/);
  const statement=await systemStatement(db,vendor,day);
  assert.ok(statement);
  await assert.rejects(exclude(db,old,'same-1'),/INVALID_LEDGER_EXCLUSION/);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM vendor_ledger_exclusions').first()).n,0);
  assert.equal((await q(db,'SELECT amount FROM vendor_statements WHERE id=?',statement).first()).amount,3800);
 }finally{db.close()}
});
