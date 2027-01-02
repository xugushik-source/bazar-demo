import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {groceryFront,quickFront,otherFront,designCopy} from '../public/storefront-design.js';import {groceryDepartments,isKnownRoute} from '../public/department-nav.js';import {safeCatalogScreen,createCatalogNavigation} from '../public/catalog-navigation.js';
const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),css=fs.readFileSync(new URL('../public/storefront-modern.css',import.meta.url),'utf8'),html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
test('front page exposes groceries, independent coffee, restaurant with no separate wholesale entry and no duplicates or lost existing department',()=>{
 assert.equal(quickFront[0],'coffee');
 const all=[...quickFront,...groceryFront,...otherFront];
 assert.equal(new Set(all).size,all.length);assert.ok(all.includes('coffee')&&all.includes('restaurant')&&!all.includes('wholesale'));
 for(const id of groceryDepartments)assert.ok(all.includes(id),id);
 for(const id of all)assert.ok(isKnownRoute(id),id);
 for(const lang of ['ru','hy','ka'])for(const id of [...all,'headline','intro','groceries','other','all','vypechka','cakes'])assert.ok(designCopy(lang)[id],lang+id);
 assert.match(app,/groceryFront\.map\(navTile\)/);assert.doesNotMatch(app,/<div class="market-welcome">/);
});
test('restaurant shortcut occupies full outer grid, not one product column; responsive rules and scoped design asset',()=>{
 assert.match(app,/class="department-grid restaurant-shortcuts"/);
 assert.match(css,/#products>\.department-grid,.storefront-modern #products>\.department-landing\{grid-column:1\/-1;min-width:0;width:100%/);
 assert.match(css,/\.department-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.restaurant-shortcuts\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.product-action \.quantity-picker\{position:static/);
 assert.match(html,/class="storefront-modern"/);assert.match(html,/storefront-modern\.css\?v=jan02-coffee/);
 const card=app.slice(app.indexOf('function productCard(p)'),app.indexOf('const phone=p'));
 assert.ok(card.indexOf('</div>\x24{cardUntil')<card.indexOf('class="product-action"'));
 assert.ok(card.indexOf('class="product-foot"')<card.indexOf('data-do="quickadd"'));
 for(const action of ['quickadd','less','more','product'])assert.match(card,new RegExp('data-do="'+action+'"'));
});
test('clear is visible when a query exists on home and section, and uses search history instead of recreating the catalogue',()=>{
 assert.match(app,/data-clear-home-search/);assert.match(app,/data-clear-section-search/);assert.match(app,/if\(clear\)clear.hidden=!search/);
 assert.match(app,/if\(search.trim\(\)&&catalogNav.screen\?\.searchEntry&&catalogNav.back\(\)\)/);
 assert.match(app,/syncCatalogRoute\(starting\?'search':'replace'\)/);
 assert.match(css,/body.searching #catalog\{position:sticky/);
 assert.match(css,/data-clear-home-search\]\[hidden\]\{display:none\}/);
});
test('one search entry for typed query, clear/back restores old section, both scroll positions and query',()=>{
 let entries=[],at=-1,h={get state(){return entries[at]?.state},replaceState(state,_,url){if(at<0){entries.push({state,url});at=0}else entries[at]={state,url}},pushState(state,_,url){entries=entries.slice(0,at+1);entries.push({state,url});at++},back(){at--}};
 const nav=createCatalogNavigation(h);nav.init({section:'dairy',query:'',scroll:320,pageScroll:160},'/?cat=dairy');
 nav.push({section:'dairy',query:'ч',searchEntry:true},'/?cat=dairy&q=ч');
 nav.replace({section:'dairy',query:'чечил',searchEntry:true},'/?cat=dairy&q=чечил');
 assert.equal(entries.length,2);assert.equal(nav.screen.searchEntry,true);assert.ok(nav.back());
 const previous=nav.pop(h.state);assert.deepEqual([previous.section,previous.query,previous.scroll,previous.pageScroll],['dairy','',320,160]);
 assert.equal(safeCatalogScreen({section:'dairy',query:'сыр'}).searchEntry,false);
});
