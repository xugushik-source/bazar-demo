// Isolated test only: no production database, real customer data or network calls.
export const PRODUCTS=[
{id:'apple',names:{ru:'Яблоки',hy:'Խնձոր',ka:'ვაშლი'},unit:'kg',price:450},
{id:'pear',names:{ru:'Груши',hy:'Տանձ',ka:'მსხალი'},unit:'kg',price:550},
{id:'tomato',names:{ru:'Помидоры',hy:'Լոլիկ',ka:'პომიდორი'},unit:'kg',price:600},
{id:'cucumber',names:{ru:'Огурцы',hy:'Վարունգ',ka:'კიტრი'},unit:'kg',price:500},
{id:'sausage',names:{ru:'Колбаса',hy:'Երշիկ',ka:'ძეხვი'},unit:'kg',price:2100},
{id:'cheese',names:{ru:'Сыр',hy:'Պանիր',ka:'ყველი'},unit:'kg',price:2600},
{id:'watermelon',names:{ru:'Арбуз целый',hy:'Ձմերուկ',ka:'საზამთრო'},unit:'pc',price:1200},
{id:'cabbage',names:{ru:'Капуста целая',hy:'Կաղամբ',ka:'კომბოსტო'},unit:'pc',price:450},
{id:'bread',names:{ru:'Хлеб',hy:'Հաց',ka:'პური'},unit:'pc',price:180}
];
const offer=(cost,qty=20000,available=true)=>({cost,qty,available,confirmed:true});
export const initial=()=>({revision:1,accepted:0,orderId:'УЧЕБНЫЙ-001',buyer:'Учебный покупатель',delivery:500,paid:0,lines:[{id:'apple',qty:1000,price:450},{id:'tomato',qty:1000,price:600},{id:'cucumber',qty:1000,price:500},{id:'sausage',qty:1000,price:2100}],draft:null,selected:null,confirmed:[],tasks:[],courier:null,customerRequest:null,tariff:{base:500,extra:200,startMinutes:8,stopMinutes:7,minuteValue:0},stores:[
{id:'A',name:'Магазин А',address:'Учебная точка А — впишите адрес',wait:5,offers:{apple:offer(300),pear:offer(400),tomato:offer(420),cucumber:offer(350),sausage:offer(1600),cheese:offer(2000),watermelon:offer(900,10),cabbage:offer(300,10),bread:offer(130,20)}},
{id:'B',name:'Магазин Б',address:'Учебная точка Б — впишите адрес',wait:2,offers:{apple:offer(250),pear:offer(350),tomato:offer(320),cucumber:offer(280),sausage:offer(1750),bread:offer(120,20)}},
{id:'C',name:'Магазин В',address:'Учебная точка В — впишите адрес',wait:12,offers:{sausage:offer(1200),cheese:offer(1800),bread:offer(140,25)}}],daily:{}});
export const product=id=>PRODUCTS.find(p=>p.id===id);
export const amount=(id,qty,price)=>Math.round(price*qty/(product(id).unit==='kg'?1000:1));
export const total=(lines,delivery)=>lines.reduce((a,x)=>a+amount(x.id,x.qty,x.price),delivery);
const copy=x=>structuredClone(x);
export function setLine(s,id,qty){if(!product(id)||!Number.isSafeInteger(qty)||qty<0)throw Error('Некорректное количество');if(s.courier||s.tasks.length)throw Error('Сначала отмените задания в тесте');if(!s.draft)s.draft=copy(s.lines);let i=s.draft.findIndex(x=>x.id===id);if(qty===0){if(i>=0)s.draft.splice(i,1)}else if(i>=0)s.draft[i].qty=qty;else s.draft.push({id,qty,price:product(id).price});return s;}
export function publish(s){if(!s.draft?.length)throw Error('Пустой заказ или нет изменений');s.lines=copy(s.draft);s.draft=null;s.revision++;s.accepted=0;s.selected=null;s.confirmed=[];s.customerRequest=null;return s;}
export function approve(s,version){if(version!==s.revision)throw Error('Версия изменилась. Откройте актуальный заказ');s.accepted=version;s.customerRequest=null;return s;}
export const isApproved=s=>s.accepted===s.revision;
export function plans(s){const out=new Map();let n=s.stores.length;for(let mask=1;mask<1<<n;mask++){
const available=s.stores.filter((v,i)=>mask>>i&1),groups={},purchases=[];let valid=true;
for(const line of s.lines){let options=available.filter(v=>{const o=v.offers[line.id];return o?.available&&o.confirmed&&o.qty>=line.qty&&Number.isInteger(o.cost)&&o.cost>=0}).sort((a,b)=>a.offers[line.id].cost-b.offers[line.id].cost||a.id.localeCompare(b.id));if(!options.length){valid=false;break;}const v=options[0];const cost=amount(line.id,line.qty,v.offers[line.id].cost);(groups[v.id]??=[]).push({...line,cost});purchases.push(cost);}
if(!valid)continue;const ids=Object.keys(groups).sort();const key=ids.join('|');const buy=purchases.reduce((a,b)=>a+b,0),taxi=s.tariff.base+s.tariff.extra*(ids.length-1),minutes=s.tariff.startMinutes+s.tariff.stopMinutes*(ids.length-1)+Math.max(...ids.map(id=>s.stores.find(v=>v.id===id).wait));const full=buy+taxi;const rec={key,groups,ids,buy,taxi,minutes,full,score:full+s.tariff.minuteValue*minutes};const prev=out.get(key);if(!prev||rec.score<prev.score)out.set(key,rec);}
return [...out.values()].sort((a,b)=>a.score-b.score||a.ids.length-b.ids.length||a.minutes-b.minutes||a.key.localeCompare(b.key));}
export function choose(s,key){if(s.tasks.length||s.courier)throw Error('Отмените старое назначение перед изменением маршрута');const p=plans(s).find(x=>x.key===key);if(!p)throw Error('Нет такого маршрута');s.selected=key;s.confirmed=[];return s;}
export function confirmStore(s,id){const p=plans(s).find(x=>x.key===s.selected);if(!p?.ids.includes(id))throw Error('Сначала выберите маршрут');s.confirmed=[...new Set([...s.confirmed,id])];return s;}
export function dispatch(s){if(s.tasks.length)return s;const p=plans(s).find(x=>x.key===s.selected);if(!isApproved(s)||!p||!p.ids.every(id=>s.confirmed.includes(id)))throw Error('Нужно согласие покупателя и подтверждение наличия во всех магазинах');s.tasks=p.ids.map(id=>({store:id,status:'assigned',lines:copy(p.groups[id])}));return s;}
export function supplierTask(s,id){const t=s.tasks.find(t=>t.store===id);return t?{store:t.store,status:t.status,lines:t.lines.map(l=>({id:l.id,qty:l.qty}))}:null;}
export function supplierAction(s,id,action){const t=s.tasks.find(t=>t.store===id);if(!t)throw Error('Нет назначенного задания');if(action==='prepare'&&t.status==='assigned')t.status='preparing';else if(action==='ready'&&t.status==='preparing')t.status='ready';else if(!(action==='ready'&&t.status==='ready'||action==='prepare'&&t.status==='preparing'))throw Error('Неверный этап');return s;}
export function sendCourier(s,name){if(!s.tasks.length||!s.tasks.every(t=>t.status==='ready'))throw Error('Дождитесь готовности всех магазинов');if(!name)throw Error('Выберите курьера');s.courier={name,stops:s.tasks.map(t=>({store:t.store,address:s.stores.find(v=>v.id===t.store).address,lines:t.lines.map(l=>({id:l.id,qty:l.qty}))})),destination:'Учебный адрес доставки',status:'assigned'};return s;}
export function updateOffer(s,store,id,data,actor){const v=s.stores.find(v=>v.id===store);if(!v||!product(id)||!Number.isSafeInteger(data.cost)||data.cost<0||!Number.isSafeInteger(data.qty)||data.qty<0)throw Error('Проверьте цену и количество');v.offers[id]={...data,confirmed:false,actor};s.daily[store]=false;if(s.selected&&!s.tasks.length){s.selected=null;s.confirmed=[]}return s;}
export function confirmDaily(s,store){const v=s.stores.find(v=>v.id===store);if(!v)throw Error('Нет поставщика');Object.values(v.offers).forEach(o=>o.confirmed=true);s.daily[store]=true;return s;}
