import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createCatalogNavigation,safeCatalogScreen} from '../public/catalog-navigation.js';
import {catalogURL,catalogQuery} from '../public/catalog-search.js';

const browser=()=>{
 let entries=[{url:'https://elsewhere.example/',state:null},{url:'https://bazarka.ge/',state:null}],at=1;
 const h={get entries(){return entries},get index(){return at},get state(){return entries[at].state},get url(){return entries[at].url},replaceState(state,_,url){entries[at]={state:structuredClone(state),url}},pushState(state,_,url){entries=entries.slice(0,at+1);entries.push({state:structuredClone(state),url});at++},back(){if(at>0){at--;h.emit?.(h.state)}},forward(){if(at<entries.length-1){at++;h.emit?.(h.state)}}};
 return h;
};
const screen=(section='home',query='',extra={})=>({section,query,...extra});
test('nested departments push, typing replaces a single entry; native back/forward restore query and scroll',()=>{
 const h=browser(),n=createCatalogNavigation(h);let shown;h.emit=s=>shown=n.pop(s);
 n.init(screen(),'/');assert.equal(h.scrollRestoration,'manual');
 n.replace(screen('home','',{pageScroll:120}),'/');
 n.push(screen('products'), '/?cat=products');
 n.replace(screen('products','',{scroll:160}), '/?cat=products');
 n.push(screen('dairy'), '/?cat=dairy');
 const length=h.entries.length;
 n.replace(screen('dairy','м'), '/?cat=dairy&q=м');
 n.replace(screen('dairy','молоко'), '/?cat=dairy&q=молоко');
 assert.equal(h.entries.length,length);
 n.rememberPosition(732,120);
 assert.equal(n.back(),true);
 assert.equal(shown.section,'products');assert.equal(shown.scroll,160);
 h.forward();assert.equal(shown.query,'молоко');assert.equal(shown.scroll,732);
 n.back();n.back();assert.equal(shown.section,'home');assert.equal(shown.pageScroll,120);assert.equal(n.back(),false);
 assert.equal(h.index,1); // browser stays on BAZAR until the real home screen
});
test('direct category links get a home step, without removing entry URL',()=>{
 const h=browser(),n=createCatalogNavigation(h);let shown;h.emit=s=>shown=n.pop(s);
 n.init(screen('fruit','бананы'), '/?cat=fruit&q=бананы&src=instagram',{home:screen(),homeURL:'/?src=instagram'});
 assert.equal(h.url,'/?cat=fruit&q=бананы&src=instagram');assert.equal(h.entries.length,3);
 n.back();assert.equal(h.url,'/?src=instagram');assert.equal(shown.section,'home');
 h.forward();assert.equal(shown.section,'fruit');assert.equal(shown.query,'бананы');
 const reloaded=createCatalogNavigation(h);assert.equal(reloaded.init(screen('fruit'),h.url).query,'бананы');assert.equal(h.entries.length,3);
});
test('wholesale group, brand and category appear as independent navigation states',()=>{
 const h=browser(),n=createCatalogNavigation(h);let shown;h.emit=s=>shown=n.pop(s);
 n.init(screen(),'/');n.push(screen('wholesale'), '/?cat=wholesale');n.push(screen('wholesale','',{opt:'coffee'}),'/?cat=wholesale&opt=coffee');
 n.push(screen('wholesale','',{opt:'coffee',brand:'ovik'}),'/?cat=wholesale&opt=coffee&brand=ovik');
 n.back();assert.equal(shown.opt,'coffee');assert.equal(shown.brand,'');
 n.back();assert.equal(shown.section,'wholesale');assert.equal(shown.opt,'');
});
test('product, cart and checkout steps never contain private form, order or payment data',()=>{
 const h=browser(),n=createCatalogNavigation(h);let shown;h.emit=s=>shown=n.pop(s);
 n.init(screen('dairy'), '/?cat=dairy');
 n.push(screen('dairy','',{modal:'product',pid:'akhalkalaki--cheese_chechil',phone:'+995123'}),'/?cat=dairy');
 n.push(screen('dairy','',{modal:'cart',pid:'secret',basket:['private']}),'/?cat=dairy');
 n.push(screen('dairy','',{modal:'checkout',customer:{phone:'private'},paymentKey:'secret',orderId:'secret'}),'/?cat=dairy');
 assert.doesNotMatch(JSON.stringify(h.entries),/private|secret|\+995|paymentKey|orderId|customer|basket/);
 n.back();assert.equal(shown.modal,'cart');n.back();assert.equal(shown.modal,'product');assert.equal(shown.pid,'akhalkalaki--cheese_chechil');
 h.forward();assert.equal(shown.modal,'cart');n.back();n.back();assert.equal(shown.modal,'');
 assert.equal(safeCatalogScreen({modal:'track',pid:'private'}).modal,'');
});
test('native back only fires once while asynchronous popstate is pending; unknown entries are not replayed',()=>{
 const h=browser(),n=createCatalogNavigation(h);n.init(screen(),'/');n.push(screen('dairy'),'/?cat=dairy');
 let calls=0;h.back=()=>calls++;
 assert.equal(n.back(),true);assert.equal(n.back(),true);assert.equal(calls,1);
 assert.equal(n.pop({customer:'untrusted'}),null);assert.equal(n.pending,false);
});
test('history restrictions fall back without breaking catalogue',()=>{
 const h={state:null,replaceState(){throw Error('not allowed')},pushState(){throw Error('not allowed')}},n=createCatalogNavigation(h);
 assert.equal(n.init(screen('dairy'),'/?cat=dairy'),null);
 assert.equal(n.ready,false);assert.equal(n.back(),false);
});

const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf('let sheetOrigin=null'),app.indexOf('let catalogVoice=null'));
function appHarness(start='home',initialQuery=''){
 const h=browser(),el={modal:{open:false,close(){this.open=false}},products:{scrollTop:0},search:{value:''}},body={classList:{remove(){}}};
 const watchers={},doc={body,addEventListener:(k,fn)=>watchers[k]=fn};
 const calls={render:0,product:0,cart:0,voice:0};
 const ctx={createCatalogNavigation,history:h,URLSearchParams,URL,catalogURL,catalogQuery,location:{get href(){return new URL(h.url,'https://bazarka.ge/').href},get pathname(){return new URL(this.href).pathname},get origin(){return new URL(this.href).origin},get hash(){return new URL(this.href).hash},get search(){return new URL(this.href).search}},window:{scrollY:0,scrollTo({top}){this.scrollY=top}},document:doc,addEventListener:(k,fn)=>watchers[k]=fn,$:q=>el[q.slice(1)],filter:start,search:initialQuery,data:{categories:[],products:[{id:'p1'}]},chipGroups:[],isKnownRoute:k=>['products','dairy','wholesale'].includes(k),wsLink:()=>'?cat=wholesale',wsRoute(){},cancelCatalogVoice(){calls.voice++},renderProducts(){calls.render++},selectProduct(){calls.product++;el.modal.open=true},cart(){calls.cart++;el.modal.open=true;return Promise.resolve()},toast(){},errorText:x=>String(x),cartOpenId:0,view:''};
 vm.createContext(ctx);vm.runInContext(source+app.slice(app.indexOf('function clearCatalogSearch'),app.indexOf('const closeSheet=')),ctx);
 h.emit=state=>watchers.popstate({state});
 return {h,el,ctx,calls,watchers,run:s=>vm.runInContext(s,ctx)};
}
test('app route hooks preserve live section/search state and never invoke checkout or order actions on Forward',()=>{
 const a=appHarness();a.run('initCatalogHistory();showCatalogSection("products",null);showCatalogSection("dairy",null)');
 a.run('search="chechil";syncCatalogRoute()');
 a.el.products.scrollTop=543;
 a.run('recordCatalogModal("product","p1")');
 a.run('recordCatalogModal("cart")');
 a.run('recordCatalogModal("checkout")');
 a.h.back();assert.equal(a.calls.cart,1);
 a.h.back();assert.equal(a.calls.product,1);
 a.h.back();assert.equal(a.ctx.filter,'dairy');assert.equal(a.ctx.search,'chechil');assert.equal(a.el.products.scrollTop,543);
 a.h.back();assert.equal(a.ctx.filter,'products');
 a.h.forward();assert.equal(a.ctx.filter,'dairy');assert.equal(a.ctx.search,'chechil');
 a.h.forward();a.h.forward();a.h.forward();assert.equal(a.calls.cart,3);assert.equal(a.calls.product,2);
 assert.equal(a.run('catalogNav.screen.modal'),'cart'); // checkout replay is explicitly downgraded to cart
 assert.match(app,/if\(catalogNavVersion!==navAtStart\)return;quoteCache=currentQuote/);
});

test('order completion tracking is never replayed; stale cart/checkout requests are invalidated on navigation',()=>{
 assert.match(app,/kind!=='product'&&!restoringCatalog&&catalogNav.screen\?\.modal\)\{catalogNav.replace\(catalogScreen\('',''\),routeURL\(\)\)/);
 assert.match(app,/cartOpenId\+\+;if\(\$\('#modal'\)\.open\)/);
 assert.match(app,/if\(view!=='cart'\|\|rid!==cartOpenId\)return/);
 assert.match(app,/poll&&\(view!=='track'\|\|tracked!==oid\|\|catalogNavVersion!==navAtStart\)/);
});

test('same-tab cross-catalogue links participate in Back without trapping external links or new tabs',()=>{
 const a=appHarness();a.run('initCatalogHistory();showCatalogSection("dairy",null)');a.el.products.scrollTop=180;
 const anchor={target:'',href:'https://bazarka.ge/?cat=wholesale&opt=coffee',hasAttribute:()=>false,getAttribute:()=>'?cat=wholesale&opt=coffee'};
 let prevented=false;const event={button:0,target:{closest:()=>anchor},preventDefault(){prevented=true}};
 a.watchers.click({...event,ctrlKey:true});assert.equal(prevented,false);
 a.watchers.click(event);assert.equal(prevented,true);assert.equal(a.ctx.filter,'wholesale');
 a.h.back();assert.equal(a.ctx.filter,'dairy');assert.equal(a.el.products.scrollTop,180);
});

test('live app search starts just one entry, clear returns exact previous location; direct links clear without leaving the section',()=>{
 const a=appHarness();a.run('initCatalogHistory()');a.ctx.window.scrollY=480;
 a.run('setCatalogSearch("к");setCatalogSearch("кортошка")');assert.equal(a.ctx.search,'кортошка');assert.equal(a.h.entries.length,3);
 a.run('clearCatalogSearch()');assert.equal(a.ctx.filter,'home');assert.equal(a.ctx.search,'');assert.equal(a.ctx.window.scrollY,480);
 a.run('showCatalogSection("dairy",null)');a.el.products.scrollTop=270;
 a.run('setCatalogSearch("chechil");setCatalogSearch("чечил")');assert.equal(a.ctx.search,'чечил');
 a.h.back();assert.deepEqual([a.ctx.filter,a.ctx.search,a.el.products.scrollTop],['dairy','',270]);
 a.h.forward();assert.equal(a.ctx.search,'чечил');a.run('setCatalogSearch("")');assert.equal(a.ctx.search,'');
 const direct=appHarness('dairy','сыр');direct.run('initCatalogHistory();clearCatalogSearch()');assert.equal(direct.ctx.filter,'dairy');assert.equal(direct.ctx.search,'');
});
