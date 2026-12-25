// Delivery zones (owner 30.10): only Akhalkalaki; «1 Городок» next to the town has a bad road, so delivery there costs extra,
// without the free-delivery threshold and without the free first order. Ninotsminda and Akhaltsikhe are announced as «скоро».
// Owner 31.10: «1 городок — 6 лари» (taxi Maxim from the centre: 6,7 ₾); the 14th and 15th gorodoks count as the town.
// Owner 07.11: nearby villages, free from 160 ₾ of goods.
const village=(id,fee,ru,hy,ka,aliases)=>({id,fee,free_from:16000,names:{ru,hy,ka},aliases}),far=(id,fee,ru,hy,ka,aliases)=>({id,fee,free_from:null,names:{ru,hy,ka},aliases});
export const zones={akhalkalaki:[{id:'gorodok',fee:700,free_from:15000,names:{ru:'1 Городок',hy:'1 Գորոդոկ',ka:'1 გოროდოკი'},aliases:['1 городок','1-й городок','1й городок','1-ый городок','первый городок','1 gorodok','1 գորոդոկ','1 გოროდოკი']},
 village('bavra',650,'Бавра','Բավրա','ბავრა',['бавр','bavra','բավրա','ბავრა']),village('khulgumo',800,'Хулгумо','Խուլգումո','ხულგუმო',['хулгум','хульгум','khulgumo','xulgumo','խուլգումո','ხულგუმო']),
 village('dilisqa',800,'Дилиска','Դիլիսկա','დილისქა',['дилиск','делиск','dilisqa','dilisca','diliska','դիլիսկա','დილისქა']),village('kartikam',900,'Картикам','Քարթիկամ','ქარტიკამი',['картикам','kartikam','kartikami','քարթիկամ','քարտիկամ','կարտիկամ','ქარტიკამი']),
 village('kulikam',900,'Куликам','Կուլիկամ','კულიკამი',['куликам','kulikam','kulikami','կուլիկամ','კულიკამი']),
 // Owner 25.12.2026: new dictated delivery tariffs; Majadia and Machatia share the same fee.
 // Owner 20.11: Гокио 27 ₾, no free-delivery threshold, like the other farther villages.
 // Owner 11.11: farther villages — Маджадия 10 ₾, Орджа 13 ₾, Хандо 28 ₾, Аластан 22 ₾. No free-delivery threshold was given,
 // so these pay the fee on any order until the owner names one.
 far('majadia',1100,'Маджадия','Մաջադիա','მაჯადია',['маджади','majadia','majadiya','մաջադիա','მაჯადია']),far('orja',1400,'Орджа','Օրջա','ორჯა',['орджа','ордже','орджу','orja','ordja','օրջա','ორჯა']),
 far('khando',2500,'Хандо','Խանդո','ხანდო',['хандо','khando','xando','խանդո','ხანდო']),far('alastani',2500,'Аластан','Ալաստան','ალასტანი',['аластан','alastan','alastani','ալաստան','ალასტანი']),
 far('gokio',3000,'Гокио','Գոկիո','გოკიო',['гокио','гокиа','гокие','gokio','goqio','գոկիո','გოკიო']),
 // Owner 20.11: the price list of the other villages (no free-delivery threshold, like the farther villages above);
 // villages named without a price are not delivered to and are left out.
 far('abuli',1900,'Абули','Աբուլ','აბული',['абул','abuli','աբուլ','აბული']),
 far('agana',2600,'Агана','Աղանա','აგანა',['агана','agana','աղանա','აგანა']),
 far('alatumani',3000,'Алатумани','Ալաթուման','ალათუმანი',['алатуман','alatumani','ալաթուման','ალათუმანი']),
 far('aragva',1500,'Арагва','Արագվա','არაგვა',['арагв','aragva','արագվա','არაგვა']),
 far('azavreti',3000,'Азаврети','Ազավրեթ','აზავრეთი',['азаврет','azavreti','ազավրեթ','აზავრეთი']),
 far('balkho',2000,'Балхо','Բալխո','ბალხო',['балх','balxo','balkho','բալխո','ბალხო']),
 far('baraleti',2100,'Баралети','Բարալեթ','ბარალეთი',['баралет','baraleti','բարալեթ','ბარალეთი']),
 far('bezhano',3300,'Бежано','Բեժանո','ბეჟანო',['бежан','bejano','bezhano','բեժանո','ბეჟანო']),
 far('bugasheni',1700,'Бугашени','Բուղաշեն','ბუღაშენი',['бугашен','бугашэн','bugasheni','bughasheni','բուղաշեն','ბუღაშენი']),
 far('burnasheti',2400,'Бурнашети','Բուռնաշեթ','ბურნაშეთი',['бурнашет','burnasheti','բուռնաշեթ','ბურნაშეთი']),
 far('buzaveti',2100,'Бузавети','Բուզավեթ','ბუზავეთი',['бузавет','buzaveti','բուզավեթ','ბუზავეთი']),
 far('chunchkha',1500,'Чунчха','Ճունճխա','ჭუნჭხა',['чунчх','chunchxa','chunchkha','ճունճխա','ჭუნჭხა']),
 far('didi-samsari',3000,'Диди Самсари','Մեծ Սամսար','დიდი სამსარი',['диди самсар','большой самсар','мец самсар','didi samsari','մեծ սամսար','დიდი სამსარი']),
 far('gogasheni',3500,'Гогашени','Գոգաշեն','გოგაშენი',['гогашен','gogasheni','գոգաշեն','გოგაშენი']),
 far('gomani',1600,'Гомани','Գոման','გომანი',['гоман','gomani','գոման','გომანი']),
 far('ikhtila',2500,'Ихтила','Իխթիլա','იხთილა',['ихтил','ixtila','ikhtila','իխթիլա','იხთილა']),
 far('kartsakhi',5100,'Карцахи','Կարծախ','კარწახი',['карцах','kartsaxi','kartsakhi','կարծախ','კარწახი']),
 far('kartsebi',3000,'Карцеби','Կարցեբ','კარცები',['карцеб','kartsebi','կարցեբ','კარცები']),
 far('khorenia',1500,'Хорениа','Խորենիա','ხორენია',['хорени','xorenia','khorenia','խորենիա','ხორენია']),
 far('khospio',600,'Хоспио','Խոսպիո','ხოსპიო',['хоспи','xospio','khospio','խոսպիո','ხოსპიო']),
 far('kirovakani',1000,'Кировакани','Կիրովական','კიროვაკანი',['кировакан','kirovakani','կիրովական','კიროვაკანი']),
 far('kochio',2500,'Кочио','Կոչիո','კოჩიო',['кочи','kochio','կոչիո','კოჩიო']),
 far('korkhi',1100,'Корхи','Կորխ','კორხი',['корх','korxi','korkhi','կորխ','კორხი']),
 far('kotelia',1500,'Котелиа','Կոթելիա','კოთელია',['котели','kotelia','կոթելիա','კოთელია']),
 far('kumurdo',1500,'Кумурдо','Կումուրդո','კუმურდო',['кумурд','kumurdo','կումուրդո','კუმურდო']),
 far('lomaturtskhi',2400,'Ломатурцхи','Լոմաթուրցխ','ლომათურცხი',['ломатурцх','lomaturtskhi','լոմաթուրցխ','ლომათურცხი']),
 far('machatia',1100,'Мачатиа','Մաճաթիա','მაჭათია',['мачати','machatia','մաճաթիա','მაჭათია']),
 far('martuni',550,'Мартуни','Մարտունի','მარტუნი',['мартун','martuni','մարտունի','მარტუნი']),
 far('merenia',2500,'Мерениа','Մերենիա','მერენია',['мерени','merenia','մերենիա','მერენია']),
 far('miasnikiani',4200,'Мясникиани','Մյասնիկյան','მიასნიკიანი',['мясникян','мясникиан','miasnikian','miasnikiani','մյասնիկյան','მიასნიკიანი']),
 far('modega',4000,'Модега','Մոդեգա','მოდეგა',['модег','modega','մոդեգա','მოდეგა']),
 far('murjakheti',1300,'Мурджахети','Մուրջախեթ','მურჯახეთი',['мурджахет','murjaxeti','murjakheti','մուրջախեթ','მურჯახეთი']),
 far('okami',2600,'Оками','Օկամ','ოკამი',['оками','окам','okami','օկամ','ოკამი']),
 far('olaverdi',2000,'Олаверди','Օլավերդի','ოლავერდი',['олаверд','olaverdi','օլավերդի','ოლავერდი']),
 far('patara-samsari',2900,'Патара Самсари','Փոքր Սամսար','პატარა სამსარი',['патара самсар','малый самсар','покр самсар','patara samsari','փոքր սամսար','პატარა სამსარი']),
 far('ptena',1400,'Птена','Փթենա','ფტენა',['птен','ptena','փթենա','ფტენა']),
 far('sirkva',2500,'Сирква','Սիրկվա','სირკვა',['сирко','сиркв','sirkva','սիրկվա','სირკვა']),
 far('sulda',4000,'Сулда','Սուլդա','სულდა',['сулд','sulda','սուլդա','სულდა']),
 far('takhcha',2300,'Тахча','Թախչա','თახჩა',['тахч','taxcha','takhcha','թախչա','თახჩა']),
 far('tirkna',1600,'Тиркна','Թիրքնա','თირქნა',['тиркн','tirkna','թիրքնա','თირქნა']),
 far('totkhami',1000,'Тотхами','Թոթխամ','თოთხამი',['тотхам','totxami','totkhami','թոթխամ','თოთხამი']),
 far('turtskhi',2200,'Турцхи','Թուրցխ','თურცხი',['турцх','turtskhi','թուրցխ','თურცხი']),
 far('vachiani',2100,'Вачиани','Վաչիան','ვაჩიანი',['вачиан','vachiani','վաչիան','ვაჩიანი']),
 far('varevani',2500,'Варевани','Վարևան','ვარევანი',['варевани','варева','varevani','վարևան','ვარევანი']),
 far('zakvi',1700,'Закви','Զաքվի','ზაქვი',['закв','zaqvi','zakvi','զաքվի','ზაქვი'])]};
// Owner 31.10: free in «1 Городок» from 80 ₾ of goods (the town: from 50 ₾); the free first order stays a town offer.
// Owner 07.11: delivery 5 ₾ below 100 ₾ in the town, «1 Городок» 7 ₾, free from 100 ₾ in the town and from 150 ₾ in «1 Городок» (src/pricing-1107.mjs).
// Owner 07.12: no free-delivery threshold anywhere — the zone fee is always charged.
export const zoneFee=(z)=>z.fee;
export const zoneOf=(c,id)=>(zones[c?.id]||[]).find(z=>z.id===id)||null;
// Owner 09.11: the village written in the address picks its delivery price by itself (site and server use the same rule).
export function detectZone(list,text){const t=' '+String(text||'').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ')+' ';
 for(const z of list||[])for(const a of z.aliases||[]){let i=t.indexOf(a);while(i>=0){if(!/[\p{L}\p{N}]/u.test(t[i-1]||' ')&&!/[\p{L}\p{N}]/u.test(t[i+a.length]||' ')||!/[\p{L}\p{N}]/u.test(t[i-1]||' ')&&/[\p{L}]/u.test(t[i+a.length]||' ')&&!/\d/.test(a[0]))return z.id;i=t.indexOf(a,i+1)}}return ''}
