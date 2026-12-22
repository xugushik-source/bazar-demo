// Recipient details are only obtained for a permitted order. Kept in this view,
// never in browser storage, public config, or analytics.
const words={
 ru:{title:'Карты для переводов',method:'Перевод на карту',note:'Номер карты и имя получателя появятся в заказе. Если есть весовые товары, дождитесь точной суммы после взвешивания.',ownerHint:'Эти реквизиты увидит только покупатель, выбравший перевод на карту в своём заказе. Достаточно номера карты, банка и имени получателя. Код, срок действия и CVV не нужны.',bank:'Банк',holder:'Имя и фамилия получателя',number:'Номер карты',add:'Добавить карту',empty:'Нет карт. Пока не добавите карту, этот способ оплаты покупателям не покажется.',off:'Настройка карт пока недоступна.',remove:'Убрать карту',confirm:'Убрать эту карту из вариантов перевода?',saved:'Сохранено',loading:'Загружаем реквизиты…',retry:'Показать реквизиты',unavailable:'Реквизиты сейчас недоступны. Попробуйте ещё раз или свяжитесь с Базаром.',orderHint:'Переведите точную сумму в приложении своего банка. Базар не списывает деньги с карты сам.',due:'К переводу',copyNumber:'Скопировать номер карты',copyHolder:'Скопировать имя и фамилию',copied:'Скопировано',copyManual:'Скопируйте выделенный текст вручную.',pending:'Реквизиты появятся после взвешивания и подтверждения точной суммы.',closed:'Перевод по этому заказу уже закрыт.',choose:'Карта получателя',international:'Для переводов из-за границы, кроме России. Проверьте в своём банке или сервисе, доступен ли перевод в Грузию на выбранную карту. Для заказа из России уточните способ оплаты у Базара.'},
 hy:{title:'Փոխանցումների քարտեր',method:'Փոխանցում քարտին',note:'Քարտի համարը և ստացողի անունը կհայտնվեն պատվերում։ Կշռվող ապրանքների դեպքում սպասեք կշռելուց հետո ճշգրիտ գումարին։',ownerHint:'Տվյալները կտեսնի միայն իր պատվերում քարտին փոխանցում ընտրած գնորդը։ Բավական են քարտի համարը, բանկը և ստացողի անունը։ Կոդ, ժամկետ և CVV պետք չեն։',bank:'Բանկ',holder:'Ստացողի անունն ու ազգանունը',number:'Քարտի համարը',add:'Ավելացնել քարտ',empty:'Քարտեր չկան։ Մինչև քարտ ավելացնելը գնորդները չեն տեսնի վճարման այս ձևը։',off:'Քարտերի կարգավորումն առայժմ անհասանելի է։',remove:'Հեռացնել քարտը',confirm:'Հեռացնե՞լ այս քարտը փոխանցման տարբերակներից։',saved:'Պահպանված է',loading:'Բեռնվում են տվյալները…',retry:'Ցույց տալ տվյալները',unavailable:'Տվյալներն այժմ անհասանելի են։ Կրկին փորձեք կամ կապվեք «Բազարի» հետ։',orderHint:'Ճշգրիտ գումարը փոխանցեք ձեր բանկի հավելվածում։ «Բազարը» քարտից գումար չի գանձում։',due:'Փոխանցման գումարը',copyNumber:'Պատճենել քարտի համարը',copyHolder:'Պատճենել անունն ու ազգանունը',copied:'Պատճենված է',copyManual:'Պատճենեք ընտրված տեքստը։',pending:'Տվյալները կհայտնվեն կշռելուց և ճշգրիտ գումարը հաստատելուց հետո։',closed:'Այս պատվերի փոխանցումն արդեն փակված է։',choose:'Ստացողի քարտը',international:'Արտերկրից փոխանցումների համար՝ բացի Ռուսաստանից։ Ճշտեք ձեր բանկում կամ ծառայությունում՝ հնարավոր է արդյոք ընտրված քարտին փոխանցում կատարել դեպի Վրաստան։ Ռուսաստանից պատվիրելու դեպքում վճարման ձևը ճշտեք Բազարից։'},
 ka:{title:'გადარიცხვის ბარათები',method:'ბარათზე გადარიცხვა',note:'ბარათის ნომერი და მიმღების სახელი შეკვეთაში გამოჩნდება. ასაწონი პროდუქტის შემთხვევაში დაელოდეთ აწონვის შემდეგ ზუსტ თანხას.',ownerHint:'რეკვიზიტებს მხოლოდ ის მყიდველი ნახავს, რომელმაც თავის შეკვეთაში ბარათზე გადარიცხვა აირჩია. საკმარისია ბარათის ნომერი, ბანკი და მიმღების სახელი. კოდი, ვადა და CVV არ არის საჭირო.',bank:'ბანკი',holder:'მიმღების სახელი და გვარი',number:'ბარათის ნომერი',add:'ბარათის დამატება',empty:'ბარათები არ არის. ბარათის დამატებამდე მყიდველი გადახდის ამ მეთოდს ვერ ნახავს.',off:'ბარათების დაყენება ჯერ მიუწვდომელია.',remove:'ბარათის ამოღება',confirm:'ამოიღოთ ეს ბარათი გადარიცხვის ვარიანტებიდან?',saved:'შენახულია',loading:'რეკვიზიტები იტვირთება…',retry:'რეკვიზიტების ნახვა',unavailable:'რეკვიზიტები ამჟამად მიუწვდომელია. სცადეთ ხელახლა ან დაუკავშირდით „ბაზარს“.',orderHint:'ზუსტი თანხა თქვენი ბანკის აპში გადარიცხეთ. „ბაზარი“ ბარათიდან თანხას არ ჩამოჭრის.',due:'გადასარიცხი თანხა',copyNumber:'ბარათის ნომრის კოპირება',copyHolder:'სახელისა და გვარის კოპირება',copied:'დაკოპირდა',copyManual:'მონიშნული ტექსტი ხელით დააკოპირეთ.',pending:'რეკვიზიტები გამოჩნდება აწონვის და ზუსტი თანხის დადასტურების შემდეგ.',closed:'ამ შეკვეთაზე გადარიცხვა დახურულია.',choose:'მიმღების ბარათი',international:'საზღვარგარეთიდან გადარიცხვებისთვის, რუსეთის გარდა. გადაამოწმეთ თქვენს ბანკში ან სერვისში, შესაძლებელია თუ არა თანხის გადარიცხვა საქართველოში არჩეულ ბარათზე. რუსეთიდან შეკვეთისას გადახდის მეთოდი „ბაზართან“ დააზუსტეთ.'}
};
export const cardWord=(lang,k)=>words[lang]?.[k]||words.ru[k];
export const cardOption=(boot,city)=>Array.isArray(boot?.manual_card_transfer_cities)&&boot.manual_card_transfer_cities.includes(city);
const routeWords={
 ru:{local:'Грузинская карта: по ссылке банка',localNote:'Нажмите «Оформить заказ». В заказе появятся кнопки Bank of Georgia и TBC. Если есть весовые товары, дождитесь точной суммы. После перевода приложите чек.',foreign:'Иностранная карта (кроме России): по реквизитам',foreignNote:'Нажмите «Оформить заказ». В заказе выберите карту и нажмите «Скопировать номер карты» и «Скопировать имя и фамилию». Для весовых товаров кнопки появятся после взвешивания.',russia:'Россия: согласовать оплату с Базаром',russiaNote:'Оформите заказ и напишите Базару. Не отправляйте деньги, пока мы не подтвердим способ оплаты и точную сумму.',contact:'Написать Базару в WhatsApp',message:'Здравствуйте! Хочу уточнить способ оплаты из России. Заказ №'},
 hy:{local:'Վրացական քարտ․ բանկի հղումով',localNote:'Սեղմեք «Ձևակերպել պատվերը»։ Պատվերում բացեք Bank of Georgia-ի կամ TBC-ի հղումը։ Կշռվող ապրանքների դեպքում սպասեք ճշգրիտ գումարին և կցեք կտրոնը։',foreign:'Արտասահմանյան քարտ (բացի Ռուսաստանից)․ ըստ տվյալների',foreignNote:'Սեղմեք «Ձևակերպել պատվերը»։ Պատվերում կարող եք պատճենել ստացողի քարտի համարը և անունը։ Ճշտեք բանկում՝ հնարավոր է արդյոք փոխանցել Վրաստան։ Փոխանցեք ճշգրիտ գումարը և կցեք կտրոնը։',russia:'Ռուսաստան․ վճարումը համաձայնեցնել Բազարի հետ',russiaNote:'Ձևակերպեք պատվերը և գրեք Բազարին։ Մի փոխանցեք գումար, մինչև չհաստատենք վճարման եղանակը և ճշգրիտ գումարը։',contact:'Գրել Բազարին WhatsApp-ով',message:'Բարև։ Ուզում եմ ճշտել Ռուսաստանից վճարման եղանակը։ Պատվեր №'},
 ka:{local:'ქართული ბარათი: ბანკის ბმულით',localNote:'დააჭირეთ „შეკვეთის გაფორმებას“. შეკვეთაში გახსენით Bank of Georgia-ს ან TBC-ის ბმული. ასაწონი პროდუქტების შემთხვევაში დაელოდეთ ზუსტ თანხას და დაურთეთ ქვითარი.',foreign:'უცხოური ბარათი (რუსეთის გარდა): რეკვიზიტებით',foreignNote:'დააჭირეთ „შეკვეთის გაფორმებას“. შეკვეთაში შეგიძლიათ დააკოპიროთ მიმღების ბარათის ნომერი და სახელი. ბანკში გადაამოწმეთ, შესაძლებელია თუ არა საქართველოში გადარიცხვა. გადარიცხეთ ზუსტი თანხა და დაურთეთ ქვითარი.',russia:'რუსეთი: გადახდის შეთანხმება ბაზართან',russiaNote:'გააფორმეთ შეკვეთა და მისწერეთ ბაზარს. თანხას ნუ გადარიცხავთ, სანამ გადახდის მეთოდს და ზუსტ თანხას არ დავადასტურებთ.',contact:'მისწერეთ ბაზარს WhatsApp-ში',message:'გამარჯობა! მსურს რუსეთიდან გადახდის მეთოდის დაზუსტება. შეკვეთა №'},
};

const advanceWords={
 ru:{amount:'Сумма предоплаты',advanceHint:'Переведите эту сумму сейчас. Если итог после взвешивания изменится, покажем разницу.',begin:'Оформите и оплатите предварительную сумму. Нажмите «Заплатил» и приложите чек. Соберём заказ после проверки перевода. На отправку чека есть час.',paid:'Заплатил — приложить чек',waiting:'Предоплата получена. После взвешивания покажем доплату или сумму к возврату.',review:'Чек получен. Базар проверяет поступление.',refund:'К возврату',required:'Сначала подтвердите поступление предоплаты.'},
 hy:{amount:'Կանխավճարի գումար',advanceHint:'Փոխանցեք այս գումարը հիմա։ Կշռելուց հետո կտեսնեք տարբերությունը, եթե գումարը փոխվի։',begin:'Ձևակերպեք պատվերն ու վճարեք նախնական գումարը։ Սեղմեք «Վճարել եմ» և կցեք կտրոնը։ Պատվերը կհավաքենք փոխանցումը ստուգելուց հետո։ Կտրոնն ուղարկելու համար ունեք մեկ ժամ։',paid:'Վճարել եմ․ կցել կտրոնը',waiting:'Կանխավճարը ստացվել է։ Կշռելուց հետո ցույց կտանք հավելավճարի կամ վերադարձի գումարը։',review:'Կտրոնը ստացվել է։ Բազարը ստուգում է փոխանցումը։',refund:'Վերադարձման գումարը',required:'Նախ հաստատեք կանխավճարի ստացումը։'},
 ka:{amount:'წინასწარი გადახდის თანხა',advanceHint:'ახლა გადარიცხეთ ეს თანხა. აწონვის შემდეგ გამოჩნდება სხვაობა, თუ თანხა შეიცვლება.',begin:'გააფორმეთ შეკვეთა და გადაიხადეთ წინასწარი თანხა. დააჭირეთ „გადავიხადე“ და დაურთეთ ქვითარი. შეკვეთას გადარიცხვის შემოწმების შემდეგ მოვამზადებთ. ქვითრის გასაგზავნად გაქვთ ერთი საათი.',paid:'გადავიხადე — ქვითრის დართვა',waiting:'წინასწარი თანხა მიღებულია. აწონვის შემდეგ გამოჩნდება დასამატებელი ან დასაბრუნებელი თანხა.',review:'ქვითარი მიღებულია. ბაზარი ამოწმებს ჩარიცხვას.',refund:'დასაბრუნებელი თანხა',required:'ჯერ დაადასტურეთ წინასწარი თანხის ჩარიცხვა.'},
};
export const advanceWord=(lang,key)=>(advanceWords[lang]||advanceWords.ru)[key];
export const firstAdvance=o=>o?.customer?.prepay_first===true&&['NEW','CLAIMED','WEIGHING','ASSEMBLING'].includes(o.status)&&!o.actuals&&o.paid<o.total;
export const paymentRouteWord=(lang,key)=>(routeWords[lang]||routeWords.ru)[key];
export const cardCheckoutPayment=selection=>selection==='card_transfer'?{method:'transfer',channel:'card'}:selection==='russia_transfer'?{method:'transfer',channel:'russia'}:{method:selection,channel:null};
export const usesRussiaTransfer=o=>o?.customer?.method==='transfer'&&o.customer.payment_channel==='russia';
export const usesCardTransfer=o=>o?.customer?.method==='transfer'&&o.customer.payment_channel==='card';
export function cardReceiptShell(lang,esc){return `<div data-card-receipt><p class="hint" role="status">${esc(cardWord(lang,'loading'))}</p></div>`}
const cardLabel=c=>[c.bank,c.network,'•••• '+c.last4].filter(Boolean).join(' · ');
export function cardReceiptDetails(data,{lang,esc,money}){
 const label=k=>esc(cardWord(lang,k)),first=data.cards[0];
 if(!first)return '';
 const selection=data.cards.length>1?`<label>${label('choose')}<select data-receive-choice>${data.cards.map((c,i)=>`<option value="${i}">${esc(cardLabel(c))}</option>`).join('')}</select></label>`:`<b>${esc(cardLabel(first))}</b>`;
 return `<p>${data.prepayment?esc(advanceWord(lang,'amount')):label('due')}: <b>${esc(money(data.remaining_minor,data.currency))}</b></p><p class="hint">${data.prepayment?esc(advanceWord(lang,'advanceHint')):label('orderHint')}</p><section class="panel">${selection}<p data-receive-holder>${esc(first.holder)}</p><div class="actions"><button type="button" data-receive-copy="number">${label('copyNumber')}</button><button type="button" data-receive-copy="holder">${label('copyHolder')}</button></div></section><p class="hint">${label('international')}</p>`;
}
export async function mountCardReceipt(root,{api,lang,esc,money,toast},id,key){
 if(!root||!id||!key)return;
 const label=k=>esc(cardWord(lang,k));
 const load=async()=>{
  root.replaceChildren();const loading=document.createElement('p');loading.className='hint';loading.textContent=cardWord(lang,'loading');root.append(loading);
  try{
   const details=await api('order/receiving-cards',{id,key});
   if(!root.isConnected)return;
   if(!details?.cards?.length)throw Error('CARD_UNAVAILABLE');
   root.innerHTML=cardReceiptDetails(details,{lang,esc,money});
   const selector=root.querySelector?.('[data-receive-choice]');
   const activeCard=()=>details.cards[Number(selector?.value||0)];
   if(selector)selector.onchange=()=>{
    root.querySelector('[data-receive-fallback]')?.remove();
    const holder=root.querySelector('[data-receive-holder]');if(holder)holder.textContent=activeCard()?.holder||'';
   };
   root.onclick=async e=>{
    const btn=e.target.closest?.('[data-receive-copy]');if(!btn)return;
    const field=btn.dataset.receiveCopy;
    const val=['number','holder'].includes(field)?activeCard()?.[field]:null;if(!val)return;
    try{await navigator.clipboard.writeText(val);toast(cardWord(lang,'copied'))}
    catch{
     root.querySelector('[data-receive-fallback]')?.remove();
     const input=document.createElement('input');input.readOnly=true;input.autocomplete='off';input.dataset.receiveFallback='1';input.value=val;input.setAttribute('aria-label',btn.textContent);
     btn.parentElement.after(input);input.focus();input.select();toast(cardWord(lang,'copyManual'));
    }
   };
  }catch(err){
   if(!root.isConnected)return;
   root.onclick=null;
   const status=err?.message==='CARD_AMOUNT_PENDING'?'pending':err?.message==='CARD_TRANSFER_CLOSED'?'closed':'unavailable';
   root.innerHTML=`<p class="hint">${label(status)}</p>${status==='closed'?'':`<button type="button" data-receive-retry>${label('retry')}</button>`}`;
   const reload=root.querySelector('[data-receive-retry]');if(reload)reload.onclick=load;
  }
 };
 await load();
}
export function receivingCardsAdminHTML(data,{lang,esc}){
 const l=k=>esc(cardWord(lang,k));
 const cards=data.cards||[];
 return `<h3>${l('title')}</h3><p class="hint">${l('ownerHint')}</p>${cards.length?cards.map(c=>`<div class="row"><span class="grow"><b>${esc(cardLabel(c))}</b><br>${esc(c.holder)}</span><button type="button" data-receive-remove="${esc(c.id)}">${l('remove')}</button></div>`).join(''):`<p class="hint">${l('empty')}</p>`}${data.available===false?`<p class="hint warning">${l('off')}</p>`:`<form data-receiving-card-form autocomplete="off"><div class="form-row"><label>${l('bank')}<input name="bank" type="text" maxlength="50" autocomplete="off" required></label><label>${l('holder')}<input name="holder" type="text" maxlength="100" autocomplete="off" required></label></div><label>${l('number')}<input name="number" type="text" inputmode="numeric" maxlength="23" autocomplete="off" spellcheck="false" required></label><button type="submit" class="primary">${l('add')}</button></form>`}`
}
export async function receivingCardsAdmin(tab,{api,city,user,lang,esc,toast,errorText,updateReceivingCards}){
 if(tab!=='receivingCards')return false;
 const root=document.querySelector('#admin-content');if(!root||!user?.owner)return true;
 const options={lang,esc};
 const list=await api('manage/receiving-cards?city='+encodeURIComponent(city));
 if(!root.isConnected)return true;
 const draw=data=>{
  if(!root.isConnected)return;
  root.innerHTML=receivingCardsAdminHTML(data,options);
  const save=async(payload,btn)=>{
   btn.disabled=true;
   try{
    const updated=await api('manage/receiving-cards',{city_id:city,...payload});
    updateReceivingCards(city,updated.cards.length>0);
    toast(cardWord(lang,'saved'));draw(updated);
   }catch(e){toast(errorText(e));btn.disabled=false}
  };
  const form=root.querySelector('[data-receiving-card-form]');
  if(form)form.onsubmit=e=>{
   e.preventDefault();const v=Object.fromEntries(new FormData(form));
   return save({op:'add',bank:v.bank,holder:v.holder,number:v.number},form.querySelector('[type=submit]'));
  };
  for(const btn of root.querySelectorAll('[data-receive-remove]'))btn.onclick=()=>{if(window.confirm(cardWord(lang,'confirm')))return save({op:'remove',id:btn.dataset.receiveRemove},btn)};
 };
 draw(list);
 return true;
}
