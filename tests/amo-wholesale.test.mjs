import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {LocalD1} from '../tools/sqlite.mjs';
import {migrate} from '../tools/migrate.mjs';
import {seed} from '../tools/seed.mjs';
import {handle} from '../src/worker.mjs';

const migration=readFileSync(new URL('../migrations/0176_amo_wholesale_meat.sql',import.meta.url),'utf8');
const PREFIX='akhalkalaki--',WS=PREFIX+'ws_amo_',VENDOR='akhalkalaki-amo',CATEGORY='amo-meat';
async function fixture(){
  const DB=new LocalD1();
  migrate(DB);
  await seed(DB);
  // Production is already seeded when D1 runs the new migration. Simulate its
  // current cost/retail rows rather than rewriting any supplier price in 0176.
  DB.exec("UPDATE products SET cost=3060,price=3680 WHERE id='akhalkalaki--beef_boneless'");
  DB.exec("UPDATE products SET cost=2610,price=3140 WHERE id='akhalkalaki--beef_bone_in'");
  return DB;
}
async function api(DB,path,body){
  const r=await handle(new Request('https://bazar.test/api/'+path,{
    method:body?'POST':'GET',
    headers:body?{'x-bazar-csrf':'1','content-type':'application/json'}:{},
    ...(body?{body:JSON.stringify(body)}:{})
  }),{DB});
  return [r.status,await r.json()];
}
const wholesale=DB=>DB.sqlite.prepare("SELECT p.*,w.markup_bps,w.round_tetri,w.stock_known FROM products p JOIN ws_products w ON w.product_id=p.id WHERE p.id GLOB ? ORDER BY p.id").all(WS+'*');
const nonAmoWholesale=DB=>DB.sqlite.prepare("SELECT p.*,w.markup_bps,w.round_tetri,w.stock_known FROM products p JOIN ws_products w ON w.product_id=p.id WHERE p.id NOT GLOB ? ORDER BY p.id").all(WS+'*');
const retail=DB=>DB.sqlite.prepare("SELECT * FROM products WHERE vendor_id=? AND category='meat' ORDER BY id").all(VENDOR);

test('Amo wholesale migration copies only currently orderable Amo meat without changing retail, cognac or trout',async()=>{
  const DB=await fixture();
  try{
    const before=retail(DB),others=nonAmoWholesale(DB);
    const target=before.filter(p=>p.active&&p.cost>0&&['WEIGHED','EACH'].includes(JSON.parse(p.profile).mode));
    assert.equal(target.length,31,'known fixture assortment incl. explicitly named pet bones');
    DB.exec(migration);
    const w=wholesale(DB);
    assert.deepEqual(retail(DB),before);
    assert.deepEqual(nonAmoWholesale(DB),others);
    assert.deepEqual(w.map(p=>p.id),target.map(p=>WS+p.id.slice(PREFIX.length)));
    assert.ok(w.some(p=>p.id===WS+'dog_bones'&&JSON.parse(p.names).ru==='Кости для собак'));
    assert.ok(!w.some(p=>/lamb_fresh|piglet_fresh|charcoal/.test(p.id)));
    const cat=DB.sqlite.prepare('SELECT names,parent_id FROM ws_categories WHERE id=?').get(CATEGORY);
    assert.equal(JSON.parse(cat.names).ru,'Опт мяса');
    assert.equal(cat.parent_id,null);
    for(const [i,p] of w.entries()){
      const s=target[i],pr=JSON.parse(p.profile),sr=JSON.parse(s.profile);
      assert.deepEqual([p.vendor_id,p.category,p.names,p.art,p.cost,p.price,p.markup_bps,p.round_tetri,p.stock_known,p.reserved],
        [VENDOR,'opt',s.names,s.art,s.cost,Math.ceil(s.cost*107/100),700,1,0,0]);
      assert.equal(pr.ws.category_id,CATEGORY);
      assert.equal(pr.ws.step,1);
      assert.equal(pr.mode,sr.mode);
      if(pr.mode==='WEIGHED'){
        assert.deepEqual([pr.minimum_g,pr.order_step_g,pr.ws.min,pr.ws.unit,pr.tolerance_bps,pr.tolerance_cap_g],
          [3000,1000,3,'kg',sr.tolerance_bps,sr.tolerance_cap_g]);
      }else assert.equal(pr.ws.min,4);
    }
    DB.exec(migration);
    assert.deepEqual(wholesale(DB),w,'idempotent, no price or stock reset');
  }finally{DB.close()}
});

test('Amo wholesale is public as a standalone section with true weight quotes; costs, stock and markups stay private',async()=>{
  const DB=await fixture();
  try{
    DB.exec(migration);
    const [http,catalog]=await api(DB,'catalog?city=akhalkalaki');
    assert.equal(http,200);
    assert.ok(catalog.ws.categories.some(p=>p.id===CATEGORY&&p.names.ru==='Опт мяса'&&p.parent_id===null));
    const products=catalog.products.filter(p=>p.profile?.ws?.category_id===CATEGORY);
    assert.equal(products.length,31);
    for(const p of products){
      assert.ok(!('cost' in p)&&!('markup_bps' in p)&&!('stock_known' in p));
      assert.equal(p.available,null);
    }
    const byId=id=>products.find(x=>x.id===WS+id);
    assert.equal(byId('beef_boneless').price,3275);
    assert.equal(byId('beef_bone_in').price,2793);
    const quote=(id,selection)=>api(DB,'quote',{city_id:'akhalkalaki',fulfillment:'pickup',items:[{product_id:WS+id,selection}]});
    const [quoteStatus,ok]=await quote('beef_boneless',{grams:3000});
    assert.equal(quoteStatus,200,JSON.stringify(ok));
    assert.equal(ok.items_total,9825);
    assert.equal(ok.quotes[0].target_g,3000);
    assert.equal(ok.quotes[0].estimate_minor,9825);
    assert.ok(!('cost' in ok.quotes[0]));
    assert.notEqual((await quote('beef_boneless',{grams:2000}))[0],200);
    assert.notEqual((await quote('beef_boneless',{grams:3500}))[0],200);
    assert.equal((await quote('beef_boneless',{grams:4000}))[1].items_total,13100);
    assert.notEqual((await quote('lyulya_chicken_each',{count:3}))[0],200);
    assert.equal((await quote('lyulya_chicken_each',{count:4}))[1].items_total,2140);
  }finally{DB.close()}
});
