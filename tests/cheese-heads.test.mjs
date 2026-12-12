import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {LocalD1}from '../tools/sqlite.mjs';import {migrate}from '../tools/migrate.mjs';import {seed}from '../tools/seed.mjs';
import {q,priceBasket}from '../src/commerce.mjs';import {headsSql,headRange}from '../src/cheese-heads.mjs';
import {headStep,headFromTotal,headTotal,headEstimate,headSelection}from '../public/heads.js';
const r=headRange,id='akhalkalaki--ws_jl_zavod_brine';
// the wholesale goods come from migrations, not from seed: replay them all, statement by statement, up to the one under test
const replay=(DB,upTo)=>{for(const f of fs.readdirSync(new URL('../migrations/',import.meta.url)).sort()){if(f>=upTo)break;for(const st of fs.readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8').split(/;\s*\n/)){if(!st.trim())continue;try{DB.exec(st)}catch{}}}};

test('owner 12.12: migration 0172 equals its generator, and a second run changes nothing',async()=>{
 const file=fs.readFileSync(new URL('../migrations/0172_cheese_heads.sql',import.meta.url),'utf8').split('\n').slice(1).filter(Boolean).join('\n');assert.equal(file,headsSql().join('\n'));
 const DB=new LocalD1();migrate(DB);await seed(DB,{karo:false});replay(DB,'0172');try{for(const sql of headsSql())DB.exec(sql);const a=await q(DB,'SELECT price,cost,version,profile FROM products WHERE id=?',id).first();for(const sql of headsSql())DB.exec(sql);const b=await q(DB,'SELECT price,cost,version,profile FROM products WHERE id=?',id).first();
  assert.deepEqual(a,b);const pr=JSON.parse(a.profile);assert.equal(pr.mode,'WHOLE_BY_WEIGHT');assert.equal(pr.ws.head,1);assert.equal(pr.ws.category_id,'cheese');assert.deepEqual(pr.ranges,[r]);assert.equal(a.price,1900,'104.50 per 5.5 kg head → 19.00 per kg');assert.equal(a.cost,1800)}finally{DB.close()}});

test('owner 12.12: the cheese head is priced by the weight the buyer picks (6.3 kg → 119.70) and the weight is checked against 5–7 kg',async()=>{
 const DB=new LocalD1();migrate(DB);await seed(DB,{karo:false});replay(DB,'0172');try{for(const sql of headsSql())DB.exec(sql);
  const price=async sel=>(await priceBasket(DB,{city_id:'akhalkalaki',items:[{product_id:id,selection:sel}],fulfillment:'delivery'})).lines[0];
  const l=await price({count:1,range_id:'head',each_g:6300});assert.equal(l.estimate_minor,11970);assert.equal(l.each_estimate_g,6300);assert.equal(l.maximum_minor,13300,'at most 7 kg');
  assert.equal((await price({count:1,range_id:'head'})).estimate_minor,10450,'without a picked weight: the usual 5.5 kg head');
  assert.equal((await price({count:2,range_id:'head',each_g:5500})).estimate_minor,20900);
  for(const bad of[{count:1,range_id:'head',each_g:4900},{count:1,range_id:'head',each_g:7100},{count:0,range_id:'head',each_g:5500}])await assert.rejects(()=>price(bad),'refused: '+JSON.stringify(bad))}finally{DB.close()}});

test('owner 12.12: the weight stepper — 5.0 is the floor (then nothing), 7.0 is the ceiling (then two heads of 5.5), typed values follow the same rule',()=>{
 let s={n:1,each:5500};for(let i=0;i<5;i++)s=headStep(r,s,-1);assert.deepEqual(s,{n:1,each:5000});
 s=headStep(r,s,-1);assert.deepEqual(s,{n:0,each:5000},'below 5 kg → 0');s=headStep(r,s,1);assert.deepEqual(s,{n:1,each:5000},'plus again → 5.0');
 s={n:1,each:6900};s=headStep(r,s,1);assert.deepEqual(s,{n:1,each:7000});s=headStep(r,s,1);assert.deepEqual(s,{n:2,each:5500},'above 7 kg → 2 heads of 5.5');assert.equal(headTotal(s),11000);
 s=headStep(r,{n:2,each:5000},-1);assert.deepEqual(s,{n:1,each:7000},'back down from 2 heads → one head at 7.0');
 assert.deepEqual(headFromTotal(r,6300),{n:1,each:6300});assert.deepEqual(headFromTotal(r,4900),{n:0,each:5000});assert.deepEqual(headFromTotal(r,8000),{n:2,each:5500},'8 kg is not possible: two 5.5 heads');assert.deepEqual(headFromTotal(r,12000),{n:2,each:6000});assert.deepEqual(headFromTotal(r,14100),{n:3,each:5500});
 assert.equal(headEstimate(1900,{n:1,each:6300}),11970);assert.deepEqual(headSelection(r,{n:2,each:5500}),{count:2,range_id:'head',each_g:5500})});

test('owner 12.12: the cheese head is weighed by the supplier and billed by the real weight',async()=>{
 const {assess}=await import('../src/weight-policy.mjs'),{quote}=await import('../src/weight-policy.mjs');
 const product={id,mode:'WHOLE_BY_WEIGHT',policy_version:1,currency:'GEL',price_per_kg_minor:1900,ranges:[r],ws:{min:1,step:1,head:1}};
 const ql=quote(product,{count:1,range_id:'head',each_g:6300},'l1'),a=assess(ql,{product_id:id,variant_id:id,each_net_g:[6100]});assert.equal(a.actual_minor,11590,'6.1 kg × 19.00')});
