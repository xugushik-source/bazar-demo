import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {openingEligible,winterDecorActive,openingPhoto,openingDelay,OPENING_HOLD_MS,OPENING_SLIDE_MS} from '../public/storefront-opening.js';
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
test('the two panels are first in the HTML, have a small inline preview and high-priority image fetch; not a second spinner',()=>{
 const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');const css=fs.readFileSync(new URL('../public/app.css',import.meta.url),'utf8');const js=fs.readFileSync(new URL('../public/storefront-opening.js',import.meta.url),'utf8');
 assert.ok(html.indexOf('id="opening-restored"')<html.indexOf('id="app"'));assert.match(html,/id="opening-restored"[^>]*aria-hidden="true"/);
 assert.match(html,/opening-restored-left/);assert.match(html,/opening-restored-right/);assert.match(html,/data:image\/webp;base64,/);assert.match(html,/fetchPriority='high'/);assert.match(html,/bazar\.awning\.v4/);
 assert.match(css,/\.opening-restored\{[^}]*pointer-events:none/);assert.match(css,/\.opening-restored-left\{[^}]*--opening-end:-103%/);assert.match(css,/\.opening-restored-right\{[^}]*--opening-end:103%/);
 assert.match(css,/\.opening-restored\.is-opening \.opening-restored-panel\{animation:opening-restored-out 1.05s/);assert.match(css,/opening-restored-end 1ms 15s forwards/);assert.match(css,/prefers-reduced-motion:reduce\)\{\.opening-restored\{display:none!important/);assert.match(js,/setTimeout\(dismiss,OPENING_CLEANUP_MS\)/);
});
test('the eye sees the picture for at least 1.2 seconds; the slide lasts another 1.05 seconds without delaying a slow catalogue further',()=>{
 assert.equal(OPENING_HOLD_MS,1200);assert.equal(OPENING_SLIDE_MS,1050);
 assert.equal(openingDelay({now:500,start:100,firstPaint:150,imageReady:180}),880);
 assert.equal(openingDelay({now:1800,start:100,firstPaint:150,imageReady:180}),0);
 assert.equal(openingDelay({now:700,start:100,firstPaint:650,imageReady:500}),1150);
});
test('only a ready real shop starts the curtain; a shopper interaction dismisses synchronously',async()=>{
 const original={document:globalThis.document};const attributes=new Map([['data-market-opening',true]]),events=new Map(),classes=new Set();
 const root={dataset:{start:'0',imageReady:'0'},isConnected:true,removed:false,querySelector:()=>({textContent:''}),classList:{add:k=>classes.add(k)},remove(){this.removed=true;this.isConnected=false}};
 try{
  globalThis.document={documentElement:{toggleAttribute:(k,v)=>attributes.set(k,v),hasAttribute:k=>attributes.has(k),removeAttribute:k=>attributes.delete(k)},getElementById:()=>root,querySelector:()=>null,addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:(k,fn)=>{if(events.get(k)===fn)events.delete(k)}};
  const {enhanceStorefront}=await import('../public/storefront-opening.js?dom-test=2');enhanceStorefront();enhanceStorefront();
  assert.equal(root.removed,false);assert.equal(events.has('pointerdown'),true);events.get('pointerdown')();assert.equal(root.removed,true);assert.equal(attributes.has('data-market-opening'),false);assert.equal(events.has('pointerdown'),false);assert.equal(events.has('keydown'),false);assert.equal(events.has('wheel'),false);
 }finally{if(original.document===undefined)delete globalThis.document;else globalThis.document=original.document}
});
