import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {storefrontSearch,searchGroups,searchSuggestions,transliterateSearch,storefrontSearchCopy} from '../public/storefront-search.js';
import {init,wsSearchCard,wsSearchFields,wsRoute,wsSearchInScope} from '../public/wholesale.js';
import {words} from '../public/i18n.js';
const p=(id,category,ru,hy='',ka='',wsCategory='')=>({id,category:wsCategory?'opt':category,names:{ru,hy,ka},price:1000,profile:{mode:wsCategory?'WEIGHED':'EACH',...(wsCategory?{ws:{category_id:wsCategory,unit:'kg',min:5,step:1}}:{})},available:null});
const products=[
 p('potato','vegetables','Картофель','Կարտոֆիլ','კარტოფილი'),
 p('fries','rf_rs_sides','Картофель фри','Կարտոֆիլ ֆրի','კარტოფილი ფრი'),
 p('ws-potato','vegetables','Картофель','Կարտոֆիլ','კარტოფილი','karo-veg'),
 p('cucumber','vegetables','Огурцы тёмные','Մուգ վարունգ','მუქი კიტრი'),
 p('tomato','vegetables','Помидоры светлые','Բաց լոլիկ','ღია პომიდორი'),
 p('cheese-dish','rf_rs_cold','Сыр','Պանիր','ყველი'),
 p('cheese','dairy','Сыр Лори','Լոռի պանիր','ლორის ყველი'),
 p('rice-distractor','ap_oils','Присадка-антигель'),
 p('wine','alcohol','Игристое Martini'),
 p('oil','pantry','Масло авокадо'),
 p('pasta','pantry','Макароны Barilla'),
 p('flour','pantry','Мука Базара, 5 кг','Բազարի ալյուր 5 կգ','ბაზარის ფქვილი 5 კგ','flour'),
 p('egg-chocolate','sweets','Kinder Surprise, большое яйцо'),
 p('egg-dish','rf_rs_sides','Горошек с яйцом'),
 p('condensed','pantry','Сгущённое молоко'),
 p('birdmilk','sweets','Птичье молоко'),
 p('sugar','pantry','Сахар-песок','Շաքարավազ','შაქარი'),
 p('sujuk400','deli','Суджук · 400 г','Սուջուխ · 400 գ','სუჯუხი · 400 გ','basturma'),
 p('sujuk800','deli','Суджук · 800 г','Սուջուխ · 800 գ','სუჯუხი · 800 გ','basturma'),
 p('powder','household','Ariel — стиральный порошок'),
 p('spoon','household','Ложка')
];
const meta=p=>({category:({pantry:['Мука, масло и бакалея'],household:['Бытовая химия']})[p.category]||[]});
const query=q=>storefrontSearch(products,q,meta);
const ids=q=>query(q).map(r=>r.product.id);
test('search tolerates ordinary misspellings, synonyms and RU/HY/KA transliteration',()=>{
 for(const q of ['кортошка','kartoshka','картошки','Կարտոֆիլ','კარტოფილი','kartofel'])assert.equal(ids(q)[0],'potato',q);
 for(const q of ['агурец','ogurets','վարունգ','კიტრი'])assert.ok(ids(q).includes('cucumber'),q);
 for(const q of ['lolik','լոլիկ','პომიდორი','томат'])assert.ok(ids(q).includes('tomato'),q);
 for(const q of ['panir','պանիր','ყველი','сыр'])assert.equal(ids(q)[0],'cheese',q);
 assert.equal(ids('сохар')[0],'sugar');
 assert.equal(ids('shakar')[0],'sugar');
 assert.equal(ids('შაქარი')[0],'sugar');
 assert.equal(transliterateSearch('чай'),'chay');
});
test('staples do not yield false results from middle substrings, category labels, sweets or side dishes',()=>{
 assert.deepEqual(ids('рис'),[]);assert.deepEqual(ids('ris'),[]);
 assert.deepEqual(ids('яйца'),[]);assert.deepEqual(ids('молоко'),['condensed']);
 assert.deepEqual(ids('мука'),['flour']);assert.deepEqual(ids('muka'),['flour']);
 assert.deepEqual(ids('бытовая химия'),['powder','spoon']);
 assert.ok(ids('порошок').includes('powder'));assert.ok(!ids('порошок').includes('spoon'));
 assert.deepEqual(ids('...'),[]);
});
test('quoted deep links and exact numeric model/pack sizes remain precise',()=>{
 assert.deepEqual(ids('Суджук · 400 г'),['sujuk400']);
 assert.deepEqual(ids('Սուջուխ 400 գ'),['sujuk400']);
 assert.deepEqual(ids('სუჯუხი 400 გ'),['sujuk400']);
 assert.deepEqual(ids('Суджук · 800 г'),['sujuk800']);
});
test('global search preserves the chosen section first and separates retail/wholesale everywhere',()=>{
 let g=searchGroups(query('картошка'),{inScope:p=>p.category==='vegetables'});
 assert.deepEqual(g.primary.map(p=>p.id),['potato']);
 assert.deepEqual(g.other.map(p=>p.id),['fries']);
 assert.deepEqual(g.opposite.map(p=>p.id),['ws-potato']);
 g=searchGroups(query('молоко'),{inScope:p=>p.category==='meat'});
 assert.equal(g.primary.length,0);assert.deepEqual(g.other.map(p=>p.id),['condensed']);
 g=searchGroups(query('мука'),{home:true});
 assert.equal(g.primary.length,0);assert.deepEqual(g.opposite.map(p=>p.id),['flour']);
 g=searchGroups(query('картофель'),{wholesale:true,inScope:p=>p.profile?.ws?.category_id==='karo-veg'});
 assert.deepEqual(g.primary.map(p=>p.id),['ws-potato']);assert.deepEqual(g.opposite.map(p=>p.id),['potato','fries']);
});
test('wholesale global search reuses wholesale scope and cards with minimum quantity, never retail + controls',()=>{
 const old=globalThis.document;globalThis.document={addEventListener(){}};
 try{
  init({data:()=>({products,ws:{categories:[{id:'karo-veg',names:{ru:'Овощи'}},{id:'flour',names:{ru:'Мука'}}],brands:[],manufacturers:[]}}),locale:()=> 'ru',t:k=>words.ru[k]||k,esc:String,money:String,name:o=>o?.names?.ru||'',basket:()=>[],photo:()=>'/photo.jpg',search:()=>''});
  wsRoute(new URLSearchParams({opt:'karo-veg'}));
  assert.equal(wsSearchInScope(products[2]),true);
  const flour=products.find(x=>x.id==='flour');
  assert.equal(wsSearchInScope(flour),false);
  assert.deepEqual(wsSearchFields(flour).category,['Мука']);
  const html=wsSearchCard(flour);
  assert.match(html,/data-ws-id="flour"/);assert.match(html,/min="5"/);assert.match(html,/data-ws="add"/);assert.doesNotMatch(html,/data-do="quickadd"/);
 }finally{globalThis.document=old}
});
test('no-results help and section suggestions exist in all locales; search input stays mounted',()=>{
 assert.equal(searchSuggestions('рис',products,'ru').hint,'grains');
 assert.equal(searchSuggestions('рис',products,'ru').suggestion,'');
 const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const css=fs.readFileSync(new URL('../public/app.css',import.meta.url),'utf8');
 for(const l of ['ru','hy','ka'])for(const k of ['search','retail','wholesale','here','other','empty','help','wa','message','suggest','browse','all'])assert.ok(storefrontSearchCopy(l)[k]);
 assert.match(app,/drawProducts\(searchResultsHTML\(q\)\)/);assert.match(app,/isWs\(p\)\?wsSearchCard\(p\)/);
 assert.match(app,/wa\.me\/\$\{BAZAR_PHONE\}\?text=\$\{encodeURIComponent\(copy\.message/);
 assert.match(app,/head\.insertAdjacentHTML\('afterend',html\)/);assert.match(css,/\.search-group\.subhead\{grid-column:1\/-1/);
});

test('one-word cheese queries do not mistake Armenian breading for cheese, even in the meat aisle',()=>{
 const items=[{id:'shrimp',category:'frozen',names:{ru:'Креветки в панировке',hy:'Ծովախեցգետին պանիրովկայով'}},{id:'cheese',category:'dairy',names:{ru:'Сыр Лори',hy:'Լոռի պանիր'}},{id:'cream',category:'belarus',names:{ru:'Крем-сыр',hy:'Կրեմ-պանիր'}}];
 for(const q of ['պանիր','panir','сыр']){const res=storefrontSearch(items,q).map(x=>x.product.id);assert.deepEqual(new Set(res),new Set(['cheese','cream']),q)}
 assert.equal(storefrontSearch(items,'панировке')[0]?.product.id,'shrimp');
});
