import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
test('generated HTML renders and role switching runs through approval, dispatch and courier', async()=>{
const html=await readFile(new URL('./index.html',import.meta.url),'utf8'),script=html.match(/<script type="module">([\s\S]*)<\/script>/)[1];
const dom={app:{innerHTML:''},nav:{innerHTML:''},notice:{textContent:'',hidden:true},courierPick:{value:'Тестовый курьер 1'}};const events={}; const kv=new Map();
globalThis.document={querySelector:q=>dom[q.slice(1)]||null,addEventListener:(n,fn)=>events[n]=fn};globalThis.localStorage={getItem:k=>kv.get(k),setItem:(k,v)=>kv.set(k,v)};globalThis.window={addEventListener(){}};
await import('data:text/javascript;base64,'+Buffer.from(script).toString('base64'));
const click=(act,extra={})=>events.click({target:{closest:()=>({dataset:{act,...extra}})}});const state=()=>JSON.parse(kv.get('bazar-dispatch-lab-v1'));
assert.match(dom.app.innerHTML,/Состав заказа/);assert.match(dom.app.innerHTML,/Маршрут закупки/);
click('preview');assert.match(dom.app.innerHTML,/Тот же экран клиента/);click('closepreview');
click('nav',{page:'supplier'});assert.match(dom.app.innerHTML,/Нет заданий/);click('nav',{page:'courier'});assert.match(dom.app.innerHTML,/Нет назначенного маршрута/);
click('nav',{page:'client'});assert.match(dom.app.innerHTML,/Согласен/);click('accept');assert.match(dom.app.innerHTML,/Вы подтвердили/);
click('nav',{page:'owner'});let key=dom.app.innerHTML.match(/data-act="choose"\s+data-key="([^"]+)"/)[1];click('choose',{key});for(const id of key.split('|'))click('confirm',{id});click('dispatch');assert.ok(state().tasks.length>0);
for(const t of state().tasks){click('nav',{page:'supplier'});events.change({target:{matches:()=>false,id:'supplierSelect',value:t.store}});assert.match(dom.app.innerHTML,/Задание/);click('prepare');click('ready');}
click('nav',{page:'owner'});click('courier');assert.equal(state().courier.name,'Тестовый курьер 1');click('nav',{page:'courier'});assert.match(dom.app.innerHTML,/Тестовый курьер 1/);click('delivered');assert.equal(state().courier.status,'delivered');
});
