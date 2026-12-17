const locale = new URLSearchParams(location.search).get('lang');
const lang = ['ru','hy','ka'].includes(locale) ? locale : 'ru';
const strings = {
ru: {
 page:'Ахалкалашки — персональные куклы | Базар',back:'← Базар',eyebrow:'Персональные куклы из Ахалкалаки',title:'Ахалкалашки',intro:'Узнаваемая причёска, любимое платье или смешная маленькая деталь. Рипсиме свяжет игрушку по одному из своих образцов или придумает куклу под конкретного человека.',create:'Собери свою Ахалкалашку',examples:'Посмотреть образцы ↓',time:'Изготовление: 5 дней',by:'Работа Рипсиме',collection:'Галерея',samples:'Примеры работ Рипсиме',sampleNote:'Это примеры для вдохновения, а не товары в наличии. Можно выбрать понравившийся образ, попросить изменить цвет или предложить свой.',orderTag:'Ручная работа на заказ',order:'Собери свою Ахалкалашку',pricingLead:'Ты придумываешь, мы воплощаем.',size:'Размер',sampleType:'По образцу',portraitType:'Под человека',cm:'см',pricingNote:'Рост ручной игрушки может немного отличаться. Другой размер укажите в заявке. Изготовление занимает 5 дней после согласования. Доставку согласуем отдельно.',format:'Какую куклу сделать?',chooseSize:'На усмотрение мастера',reference:'Образец из галереи',noExample:'Без образца',wish:'Пожелания',wishHint:'Причёска, цвет глаз, одежда, аксессуары…',photoHint:'До трёх фото. Для куклы под человека нужно хотя бы одно.',select:'Выбрать образец',
 kindSample:'По образцу другой игрушки',kindPortrait:'По фотографии человека',kindIdea:'По собственной задумке',dollName:'Имя куклы',dollNameHint:'Например, Ани',photos:'Фото для ориентира',galleryPick:'Выбрать из галереи',cameraPick:'Сфотографировать',wrap:'Хочу подарочную упаковку',card:'Пожелания для открытки (необязательно)',contact:'Как с вами связаться',buyerName:'Ваше имя',phone:'Телефон',summary:'Твоя будущая игрушка',consent:'Согласен на обработку контактов и фото для этой заявки. Есть разрешение на использование приложенных фото.',privacy:'Политика данных',send:'Отправить заявку',confirmNote:'Оплачивать сейчас не нужно. Мы свяжемся с вами, чтобы согласовать детали и итоговую цену.',remove:'Убрать фото',photoLimit:'Можно приложить не больше трёх фото.',photoBad:'Это фото не открылось. Попробуйте выбрать JPEG или сделать снимок камерой.',photoNeeded:'Для куклы под человека добавьте хотя бы одно фото.',sending:'Отправляем заявку…',sent:'Заявка принята. Мы свяжемся с вами по указанному телефону.',ticket:'Номер заявки',oops:'Заявка не отправилась. Ваши данные остались на экране. Попробуйте ещё раз.',badPhone:'Проверьте номер телефона: нужно от 8 до 15 цифр.',wrapSummary:'Подарочная упаковка',rough:'Ориентир',checkPrice:'Цену согласуем',photoCount:'Фото',ideaNeeded:'Выберите образец, приложите фото или опишите задумку.'
},
hy: {
 page:'Ախալքալաշկաներ | Բազար',back:'← Բազար',eyebrow:'Անհատական տիկնիկներ Ախալքալաքից',title:'Ախալքալաշկաներ',intro:'Ճանաչելի սանրվածք, սիրելի զգեստ կամ զվարճալի փոքրիկ դետալ։ Հռիփսիմեն կգործի խաղալիք ըստ իր աշխատանքներից մեկի կամ ըստ կոնկրետ մարդու լուսանկարի։',create:'Ստեղծիր քո Ախալքալաշկան',examples:'Տեսնել օրինակները ↓',time:'Պատրաստումը՝ 5 օր',by:'Հռիփսիմեի աշխատանքը',collection:'Պատկերասրահ',samples:'Հռիփսիմեի աշխատանքներից',sampleNote:'Լուսանկարներն օրինակներ են, ոչ թե առկա ապրանքներ։ Կարող եք ընտրել սիրած տարբերակը, փոխել գույնը կամ առաջարկել ձեր գաղափարը։',orderTag:'Ձեռագործ՝ պատվերով',order:'Ստեղծիր քո Ախալքալաշկան',pricingLead:'Դու մտածում ես, մենք իրականացնում ենք։',size:'Չափսը',sampleType:'Ըստ օրինակի',portraitType:'Ըստ լուսանկարի',cm:'սմ',pricingNote:'Ձեռագործ խաղալիքի չափսը կարող է փոքր-ինչ տարբերվել։ Այլ չափսի համար նշեք այն հայտում։ Համաձայնեցումից հետո պատրաստումը տևում է 5 օր։ Առաքումը կհամաձայնեցնենք առանձին։',format:'Ինչպիսի՞ տիկնիկ պատրաստենք։',chooseSize:'Վարպետի ընտրությամբ',reference:'Օրինակ պատկերասրահից',noExample:'Առանց օրինակի',wish:'Ցանկություններ',wishHint:'Սանրվածք, աչքերի գույն, հագուստ, աքսեսուարներ…',photoHint:'Մինչև երեք լուսանկար։ Կոնկրետ մարդու տիկնիկի համար անհրաժեշտ է առնվազն մեկ լուսանկար։',select:'Ընտրել օրինակը',
 kindSample:'Մեկ այլ խաղալիքի օրինակով',kindPortrait:'Մարդու լուսանկարով',kindIdea:'Իմ գաղափարով',dollName:'Տիկնիկի անունը',dollNameHint:'Օրինակ՝ Անի',photos:'Լուսանկարներ որպես օրինակ',galleryPick:'Ընտրել պատկերասրահից',cameraPick:'Լուսանկարել',wrap:'Նվերային փաթեթավորում եմ ուզում',card:'Բացիկի տեքստը (ըստ ցանկության)',contact:'Ինչպե՞ս կապվենք ձեզ հետ։',buyerName:'Ձեր անունը',phone:'Հեռախոսահամար',summary:'Քո ապագա խաղալիքը',consent:'Համաձայն եմ, որ այս հայտի համար օգտագործվեն իմ կոնտակտներն ու լուսանկարները։ Ունեմ կցված լուսանկարներն օգտագործելու թույլտվություն։',privacy:'Տվյալների քաղաքականություն',send:'Ուղարկել հայտը',confirmNote:'Հիմա վճարել պետք չէ։ Կկապվենք ձեզ հետ, որպեսզի համաձայնեցնենք մանրամասներն ու վերջնական գինը։',remove:'Հեռացնել լուսանկարը',photoLimit:'Կարող եք կցել առավելագույնը երեք լուսանկար։',photoBad:'Չհաջողվեց բացել լուսանկարը։ Ընտրեք JPEG կամ նկարեք տեսախցիկով։',photoNeeded:'Կոնկրետ մարդու տիկնիկի համար ավելացրեք առնվազն մեկ լուսանկար։',sending:'Հայտն ուղարկվում է…',sent:'Հայտն ընդունված է։ Կզանգենք նշված հեռախոսահամարով։',ticket:'Հայտի համարը',oops:'Հայտը չուղարկվեց։ Ձեր տվյալները մնացել են էկրանին։ Կրկին փորձեք։',badPhone:'Ստուգեք հեռախոսահամարը՝ 8-ից 15 նիշ։',wrapSummary:'Նվերային փաթեթավորում',rough:'Մոտավոր գին',checkPrice:'Գինը կհամաձայնեցնենք',photoCount:'Լուսանկար',ideaNeeded:'Ընտրեք օրինակ, կցեք լուսանկար կամ նկարագրեք ձեր գաղափարը։'
},
ka: {
 page:'ახალქალაქური თოჯინები | ბაზარი',back:'← ბაზარი',eyebrow:'პერსონალური თოჯინები ახალქალაქიდან',title:'ახალქალაქური თოჯინები',intro:'ნაცნობი ვარცხნილობა, საყვარელი კაბა ან პატარა სახალისო დეტალი. რიფსიმე მოქსოვს სათამაშოს თავისი ნამუშევრის მიხედვით ან კონკრეტული ადამიანის ფოტოთი.',create:'შექმენი შენი თოჯინა',examples:'იხილე ნიმუშები ↓',time:'დამზადება: 5 დღე',by:'რიფსიმეს ნამუშევარი',collection:'გალერეა',samples:'რიფსიმეს ნამუშევრები',sampleNote:'ფოტოები მხოლოდ ნიმუშებია და არა მარაგში არსებული ნივთები. შეგიძლიათ აირჩიოთ დიზაინი, შეცვალოთ ფერი ან შემოგვთავაზოთ თქვენი იდეა.',orderTag:'ხელნაკეთი შეკვეთით',order:'შექმენი შენი თოჯინა',pricingLead:'შენ მოიფიქრე, ჩვენ შევქმნით.',size:'ზომა',sampleType:'ნიმუშის მიხედვით',portraitType:'ადამიანის მიხედვით',cm:'სმ',pricingNote:'ხელნაკეთი სათამაშოს ზომა შეიძლება მცირედ განსხვავდებოდეს. სხვა ზომა მიუთითეთ განაცხადში. შეთანხმების შემდეგ დამზადებას 5 დღე სჭირდება. მიწოდებას ცალკე შევათანხმებთ.',format:'როგორი თოჯინა დავამზადოთ?',chooseSize:'ოსტატის არჩევით',reference:'ნიმუში გალერეიდან',noExample:'ნიმუშის გარეშე',wish:'სურვილები',wishHint:'ვარცხნილობა, თვალის ფერი, ტანსაცმელი, აქსესუარები…',photoHint:'მაქსიმუმ სამი ფოტო. ადამიანის მიხედვით თოჯინისთვის საჭიროა მინიმუმ ერთი ფოტო.',select:'ნიმუშის არჩევა',
 kindSample:'სხვა სათამაშოს ნიმუშით',kindPortrait:'ადამიანის ფოტოს მიხედვით',kindIdea:'ჩემი იდეის მიხედვით',dollName:'თოჯინის სახელი',dollNameHint:'მაგალითად, ანი',photos:'ფოტოები ნიმუშად',galleryPick:'გალერეიდან არჩევა',cameraPick:'ფოტოს გადაღება',wrap:'მინდა სასაჩუქრე შეფუთვა',card:'ბარათის ტექსტი (არასავალდებულო)',contact:'როგორ დაგიკავშირდეთ?',buyerName:'თქვენი სახელი',phone:'ტელეფონი',summary:'შენი მომავალი სათამაშო',consent:'ვეთანხმები, რომ ამ განაცხადისთვის გამოიყენონ ჩემი საკონტაქტო მონაცემები და ფოტოები. თანდართული ფოტოების გამოყენების ნებართვა მაქვს.',privacy:'მონაცემთა პოლიტიკა',send:'განაცხადის გაგზავნა',confirmNote:'ახლა გადახდა არ არის საჭირო. დეტალებისა და საბოლოო ფასის შესათანხმებლად დაგიკავშირდებით.',remove:'ფოტოს წაშლა',photoLimit:'შეგიძლიათ დაურთოთ მაქსიმუმ სამი ფოტო.',photoBad:'ფოტო არ გაიხსნა. აირჩიეთ JPEG ან გადაიღეთ ახალი ფოტო.',photoNeeded:'კონკრეტული ადამიანის თოჯინისთვის დაამატეთ მინიმუმ ერთი ფოტო.',sending:'განაცხადი იგზავნება…',sent:'განაცხადი მიღებულია. მითითებულ ნომერზე დაგიკავშირდებით.',ticket:'განაცხადის ნომერი',oops:'განაცხადი ვერ გაიგზავნა. შეყვანილი მონაცემები ეკრანზე დარჩა. კიდევ სცადეთ.',badPhone:'შეამოწმეთ ნომერი: საჭიროა 8-დან 15-მდე ციფრი.',wrapSummary:'სასაჩუქრე შეფუთვა',rough:'საორიენტაციო ფასი',checkPrice:'ფასს შევათანხმებთ',photoCount:'ფოტო',ideaNeeded:'აირჩიეთ ნიმუში, დაამატეთ ფოტო ან აღწერეთ იდეა.'
}};
const examples = [
 ['rose-dress','Кукла в розовом платье с сумочкой','Տիկնիկ՝ վարդագույն զգեստով ու պայուսակով','თოჯინა ვარდისფერი კაბითა და ჩანთით'],
 ['pink-bunny','Зайка в розовом с бантиком','Նապաստակ՝ վարդագույն զգեստով ու ժապավենով','კურდღელი ვარდისფერი კაბითა და ბაფთით'],
 ['gold-bow','Белый зайка с золотистым бантом','Սպիտակ նապաստակ՝ ոսկեգույն ժապավենով','თეთრი კურდღელი ოქროსფერი ბაფთით'],
 ['red-dress','Зайка в красном платье','Նապաստակ՝ կարմիր զգեստով','კურდღელი წითელი კაბით'],
 ['yellow-dress','Зайка в жёлтом платье','Նապաստակ՝ դեղին զգեստով','კურდღელი ყვითელი კაბით'],
 ['blue-bear','Мишка в голубом колпачке','Արջուկ՝ երկնագույն գլխարկով','დათუნია ცისფერი ქუდით'],
 ['mint-kitten','Котёнок в мятном наряде','Փիսիկ՝ անանուխի գույնի հագուստով','კნუტი პიტნისფერი სამოსით'],
 ['sky-dress','Зайка в голубом платье','Նապաստակ՝ երկնագույն զգեստով','კურდღელი ცისფერი კაბით'],
 ['carrot-bunny','Зайка в зелёном с морковкой','Նապաստակ՝ կանաչ զգեստով ու գազարով','კურდღელი მწვანე კაბითა და სტაფილოთი'],
 ['pumpkin-bunny','Зайка в оранжевой шапочке','Նապաստակ՝ նարնջագույն գլխարկով','კურდღელი ნარინჯისფერი ქუდით'],
 ['berry-bunny','Зайка в розовом с ягодкой','Նապաստակ՝ վարդագույն զգեստով ու հատապտղով','კურდღელი ვარდისფერი კაბითა და კენკრით'],
];
const copy = strings[lang], index = {ru:1,hy:2,ka:3}[lang];
document.documentElement.lang = lang;
document.title = copy.page;
for(const el of document.querySelectorAll('[data-t]')) el.textContent = copy[el.dataset.t];
for(const el of document.querySelectorAll('[data-placeholder]')) el.placeholder = copy[el.dataset.placeholder];
document.querySelector('[data-alt=rose]').alt=examples[0][index];
document.querySelector('.langs a[lang='+lang+']').setAttribute('aria-current','page');
for(const id of ['back','back-bottom']) document.getElementById(id).href=lang==='ru'?'../':'../'+lang+'/';

const form=document.getElementById('brief'), gallery=document.getElementById('gallery'), e=form.elements, previews=document.getElementById('previews');
const photoStatus=document.getElementById('photo-status'), status=document.getElementById('request-status'), summary=document.getElementById('summary-lines');
const photos=[];
const sizes=[['small',20,60,80],['medium',30,75,100],['large',40,90,120]];
let reading=0,sending=false,finished=false,command=crypto.randomUUID();
for(const option of Array.from(e.size.options).slice(1)) option.textContent=option.textContent.replace('см',copy.cm);
function node(tag, text){const el=document.createElement(tag);if(text)el.textContent=text;return el}
function updateSummary(){
 const kind=e.kind.value, size=e.size.value;
 const price=kind!=='idea'&&sizes.find(row=>row[0]===size)?.[kind==='portrait'?3:2];
 summary.textContent=[e.kind.selectedOptions[0].textContent,e.dollName.value.trim(),size==='unsure'?'':e.size.selectedOptions[0].textContent,e.sample.value?e.sample.selectedOptions[0].textContent:'',photos.length?copy.photoCount+': '+photos.length:'',e.wrap.checked?copy.wrapSummary:'',price?copy.rough+': '+price+' ₾':copy.checkPrice].filter(Boolean).join(' · ');
}
for(const item of examples){
 const [id]=item,title=item[index],card=node('article'),img=node('img'),heading=node('h3',title),pick=node('button',copy.select);
 const group=node('div'),price=node('span');group.className='size-options';group.setAttribute('role','group');group.setAttribute('aria-label',copy.size+' · '+title);price.className='sample-price';price.setAttribute('aria-live','polite');
 let selected='medium';
 function choose(value){
  selected=value;price.textContent=sizes.find(row=>row[0]===value)[2]+' ₾';
  for(const button of group.children)button.setAttribute('aria-pressed',String(button.dataset.size===value));
 }
 for(const [size,cm] of sizes){const button=node('button',cm+' '+copy.cm);button.type='button';button.dataset.size=size;button.onclick=()=>choose(size);group.append(button)}
 choose('medium');
 card.className='card';img.src='../media/dolls/'+id+'.webp';img.alt=title;img.loading='lazy';img.decoding='async';pick.type='button';pick.className='sample-select';
 pick.addEventListener('click',()=>{e.wishes.setCustomValidity('');e.kind.value='sample';e.sample.value=id;e.size.value=selected;updateSummary();document.getElementById('order').scrollIntoView();e.sample.focus({preventScroll:true})});
 card.append(img,heading,group,price,pick);gallery.append(card);e.sample.add(new Option(title,id));
}
function showPhotoMessage(key){e.wishes.setCustomValidity('');photoStatus.textContent=key?copy[key]:'';photoStatus.classList.toggle('error',Boolean(key))}
function drawPreviews(){
 previews.replaceChildren();
 photos.forEach((uri,i)=>{
  const wrap=node('span'),img=node('img'),remove=node('button','×');
  img.src=uri;img.alt=copy.photoCount+' '+(i+1);remove.type='button';remove.setAttribute('aria-label',copy.remove+' '+(i+1));
  remove.onclick=()=>{photos.splice(i,1);showPhotoMessage('');drawPreviews()};wrap.append(img,remove);previews.append(wrap);
 });
 updateSummary();
}
async function jpeg(file){
 if(!file.type.startsWith('image/')||file.size>22_000_000)throw Error('bad-photo');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  for(const max of [1024,850,700,540,420]){
   const ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.86,.77,.66]){const output=canvas.toDataURL('image/jpeg',quality);if(output.startsWith('data:image/jpeg;base64,')&&output.length<=175000)return output}
  }
  throw Error('bad-photo');
 }finally{URL.revokeObjectURL(url)}
}
for(const input of document.querySelectorAll('.photo-controls input')){
 input.addEventListener('change',async()=>{
  if(sending||finished){input.value='';return}
  const files=[...input.files];input.value='';let message='';
  for(const file of files){
   if(photos.length+reading>=3){message='photoLimit';break}
   reading++;
   try{photos.push(await jpeg(file))}catch{message='photoBad'}finally{reading--}
  }
  showPhotoMessage(message);drawPreviews();
 });
}
form.addEventListener('input',()=>{e.wishes.setCustomValidity('');updateSummary()});updateSummary();
function showStatus(message, error=false){status.textContent=message;status.classList.toggle('error',error);status.focus({preventScroll:true})}
form.addEventListener('submit',async event=>{
 event.preventDefault();if(finished||sending||reading)return;
 if((e.kind.value==='idea'&&!photos.length&&!e.wishes.value.trim())||(e.kind.value==='sample'&&!photos.length&&!e.sample.value&&!e.wishes.value.trim())){e.wishes.setCustomValidity(copy.ideaNeeded);e.wishes.reportValidity();return}
 if(e.kind.value==='portrait'&&!photos.length){showPhotoMessage('photoNeeded');photoStatus.scrollIntoView({block:'center'});return}
 const phone=e.phone.value.trim();if(!/^\+?[\d\s().-]+$/.test(phone)||!/^\d{8,15}$/.test(phone.replace(/\D/g,''))){showStatus(copy.badPhone,true);e.phone.focus();return}
 const payload={command,kind:e.kind.value,sample:e.sample.value,dollName:e.dollName.value.trim(),size:e.size.value,wishes:e.wishes.value.trim(),wrap:e.wrap.checked,card:e.card.value.trim(),name:e.name.value.trim(),phone,consent:e.consent.checked,photos:[...photos],lang};
 const submit=form.querySelector('[type=submit]');sending=true;submit.disabled=true;showStatus(copy.sending);
 try{
  const res=await fetch('/api/doll-requests',{method:'POST',headers:{'Content-Type':'application/json','X-Bazar-CSRF':'1'},body:JSON.stringify(payload)});
  if(!res.ok)throw Error('request-failed');
  const data=await res.json();if(!data.id)throw Error('request-failed');
  finished=true;form.reset();photos.splice(0);drawPreviews();
  showStatus(copy.sent+' '+copy.ticket+': '+data.id.slice(-8).toUpperCase()+'.');
 }catch{showStatus(copy.oops,true)}finally{sending=false;submit.disabled=finished}
});
