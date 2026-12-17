const status=document.getElementById('manage-status'),form=document.getElementById('owner-login'),listing=document.getElementById('requests');
const more=document.getElementById('load-more'),logout=document.getElementById('logout');
const kinds={portrait:'По фотографии человека',sample:'По образцу',idea:'Своя задумка'};
const sizes={small:'20 см',medium:'30 см',large:'40 см',unsure:'На усмотрение мастера'};
const samples={'rose-dress':'Кукла в розовом платье с сумочкой','pink-bunny':'Зайка в розовом с бантиком','gold-bow':'Белый зайка с золотистым бантом','red-dress':'Зайка в красном платье','yellow-dress':'Зайка в жёлтом платье','blue-bear':'Мишка в голубом колпачке','mint-kitten':'Котёнок в мятном наряде','sky-dress':'Зайка в голубом платье','carrot-bunny':'Зайка в зелёном с морковкой','pumpkin-bunny':'Зайка в оранжевой шапочке','berry-bunny':'Зайка в розовом с ягодкой'};
const steps={NEW:'Новая',REVIEWED:'На согласовании',CONFIRMED:'Подтверждена',DONE:'Готова',CANCELLED:'Отменена'};
let cursor=null;
function el(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n}
async function api(path,data){
 const r=await fetch(path,{cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json','X-Bazar-CSRF':'1'},body:JSON.stringify(data)}:{})});
 if(!r.ok)throw Object.assign(Error('request failed'),{status:r.status});return r.json();
}
function showLogin(msg='Войдите в аккаунт владельца Базара.'){listing.replaceChildren();form.hidden=false;more.hidden=true;logout.hidden=true;status.textContent=msg}
function card(item){
 const c=el('article'),dl=el('dl'),date=new Date(item.created_at),d=Number.isNaN(date.getTime())?'':new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Tbilisi'}).format(date);
 c.className='owner-request';c.append(el('h2','#'+item.id.slice(-8).toUpperCase()+' · '+steps[item.status]),el('p',d));
 const phone=el('a',item.phone);phone.href='tel:'+item.phone.replace(/[^\d+]/g,'');
 for(const [label,value] of [['Вариант',kinds[item.kind]],['Размер',sizes[item.size]],['Кукла',item.dollName],['Образец',samples[item.sample]||item.sample],['Пожелания',item.wishes],['Упаковка',item.wrap?'Да':'Нет'],['Открытка',item.card],['Покупатель',item.name],['Телефон',phone],['Язык',item.lang?.toUpperCase()]]){
  if(value){const dd=el('dd');if(typeof value==='string')dd.textContent=value;else dd.append(value);dl.append(el('dt',label),dd)}
 }
 c.append(dl);
 if(item.photos?.length){
  const panel=el('div'),open=el('button','Показать фото ('+item.photos.length+')');panel.className='owner-photos';open.type='button';open.className='btn';
  open.onclick=()=>{open.remove();for(const [i,p] of item.photos.entries()){
   const a=el('a'),img=el('img');a.href='/api/manage/doll-request-photo?id='+encodeURIComponent(p.id);a.target='_blank';a.rel='noopener';img.src=a.href;img.alt='Фото к заявке '+(i+1);img.loading='lazy';a.append(img);panel.append(a);
  }};
  panel.append(open);c.append(panel);
 }
 const controls=el('div'),select=el('select'),save=el('button','Сохранить статус'),label=el('p');
 controls.className='owner-controls';select.setAttribute('aria-label','Статус заявки');save.type='button';save.className='btn';label.setAttribute('role','status');
 for(const [v,t] of Object.entries(steps))select.add(new Option(t,v));
 select.value=item.status;
 save.onclick=async()=>{
  save.disabled=true;
  try{const result=await api('/api/manage/doll-requests/status',{id:item.id,status:select.value});item.status=result.status;c.querySelector('h2').textContent='#'+item.id.slice(-8).toUpperCase()+' · '+steps[item.status];label.textContent='Статус сохранён.'}
  catch(err){if(err.status===401||err.status===403)showLogin();else label.textContent='Статус не сохранён. Проверьте выбранный переход и повторите.'}
  finally{save.disabled=false}
 };
 controls.append(select,save);c.append(controls,label);return c;
}
async function load(extend=false){
 more.disabled=true;
 try{
  const data=await api('/api/manage/doll-requests'+(extend&&cursor?'?cursor='+encodeURIComponent(cursor):''));
  form.hidden=true;logout.hidden=false;cursor=data.next_cursor;
  if(!extend)listing.replaceChildren();
  for(const item of data.requests)listing.append(card(item));
  more.hidden=!cursor;status.textContent=listing.children.length?'Фотографии видны только владельцу.':'Заявок пока нет.';
 }catch(err){if(err.status===401||err.status===403)showLogin();else status.textContent='Не удалось загрузить заявки. Обновите страницу.'}
 finally{more.disabled=false}
}
form.onsubmit=async event=>{
 event.preventDefault();const submit=form.querySelector('button');submit.disabled=true;
 try{const {email,password}=form.elements;await api('/api/login',{email:email.value.trim(),password:password.value});form.reset();await load()}
 catch{showLogin('Не удалось войти. Проверьте логин и пароль.')}
 finally{submit.disabled=false}
};
logout.onclick=async()=>{try{await api('/api/logout',{});showLogin()}catch{status.textContent='Не удалось выйти. Попробуйте ещё раз.'}};
more.onclick=()=>load(true);load();
