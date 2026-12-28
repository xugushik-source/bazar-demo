import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {openingEligible,winterDecorActive,openingPhoto} from '../public/storefront-opening.js';
test('opening only once per session on home, never on a section, checkout, cabinet, accessibility or save-data view',()=>{
 assert.equal(openingEligible('https://bazarka.ge/'),true);
 assert.equal(openingEligible('https://bazarka.ge/?utm_source=instagram'),true);
 for(const route of ['?cat=fruit','?q=лаваш','?opt=fish','#cabinet','#catalog','?order=1','?review=1','?token=x'])assert.equal(openingEligible('https://bazarka.ge/'+route),false,route);
 for(const pref of ['seen','reduced','saveData'])assert.equal(openingEligible('https://bazarka.ge/',{[pref]:true}),false,pref);
});
test('holiday decoration expires at midnight of 8 Jan in Georgia; curtains are separate and retained',()=>{
 for(const [date,expected] of [['2026-12-28T19:59:59Z',false],['2026-12-28T20:00:00Z',true],['2027-01-07T19:59:59Z',true],['2027-01-07T20:00:00Z',false],['2027-12-29T00:00:00Z',false]])assert.equal(winterDecorActive(Date.parse(date)),expected,date);
 assert.equal(openingPhoto(Date.parse('2026-12-29T10:00:00Z')),'./media/bazar-opening-market-winter.webp');
 assert.equal(openingPhoto(Date.parse('2027-01-07T20:00:00Z')),'./media/bazar-opening-market.jpg');
 assert.equal(openingEligible('https://bazarka.ge/'),true);
});
test('the original two-panel opening is decorative, click-through, bounded and motion-aware',()=>{
 const css=fs.readFileSync(new URL('../public/app.css',import.meta.url),'utf8');const js=fs.readFileSync(new URL('../public/storefront-opening.js',import.meta.url),'utf8');
 assert.match(css,/\.opening-restored\{[^}]*pointer-events:none/);assert.match(css,/\.opening-restored-left\{[^}]*--opening-end:-103%/);assert.match(css,/\.opening-restored-right\{[^}]*--opening-end:103%/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.opening-restored\{display:none!important/);assert.match(js,/setTimeout\(dismiss,1080\)/);assert.match(js,/preview\?\.complete/);assert.match(js,/setAttribute\('aria-hidden','true'\)/);
});
test('opening mounts once with both image panels and a user action dismisses it synchronously',async()=>{
 const original={document:globalThis.document,Image:globalThis.Image,location:globalThis.location,sessionStorage:globalThis.sessionStorage,matchMedia:globalThis.matchMedia};
 const attrs=new Map(),stored=new Map(),events=new Map(),mounted=[];
 const node=tag=>({tag,children:[],attributes:{},className:'',append(...xs){this.children.push(...xs);if(tag==='body')mounted.push(...xs)},setAttribute(name,value){this.attributes[name]=value},remove(){this.removed=true}});
 const brand={getAttribute:()=> 'Базар',querySelector:()=>({textContent:'Онлайн-маркет'})};
 try{
  globalThis.document={documentElement:{toggleAttribute:(k,v)=>attrs.set(k,v)},body:node('body'),createElement:node,querySelector:q=>q==='header a.brand'?brand:null,addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:(k,fn)=>{if(events.get(k)===fn)events.delete(k)}};
  globalThis.Image=class {complete=true;naturalWidth=1100};globalThis.location={href:'https://bazarka.ge/'};globalThis.sessionStorage={getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)};globalThis.matchMedia=()=>({matches:false});
  const {enhanceStorefront}=await import('../public/storefront-opening.js?dom-test=1');enhanceStorefront();enhanceStorefront();
  assert.equal(mounted.length,1);const root=mounted[0];assert.equal(root.attributes['aria-hidden'],'true');assert.deepEqual(root.children.slice(0,2).map(c=>c.className),['opening-restored-panel opening-restored-left','opening-restored-panel opening-restored-right']);assert.equal(root.children[0].children[0].src,root.children[1].children[0].src);
  events.get('pointerdown')();assert.equal(root.removed,true);assert.equal(events.has('pointerdown'),false);assert.equal(events.has('keydown'),false);assert.equal(events.has('wheel'),false);assert.equal(stored.get('bazar.awning.v3'),'1');
 }finally{for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}}
});
