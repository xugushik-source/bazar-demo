// Customer browsing search only. Never use fuzzy storefront ranking to choose
// items or quantities in the order parser.
export const normalizeSearch=value=>String(value??'').normalize('NFKC').toLocaleLowerCase().replace(/\p{Script=Latin}/gu,c=>c.normalize('NFKD').replace(/\p{M}+/gu,'')).replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const tokens=value=>normalizeSearch(value).split(' ').filter(Boolean);
const russian={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
const armenian={ա:'a',բ:'b',գ:'g',դ:'d',ե:'e',զ:'z',է:'e',ը:'y',թ:'t',ժ:'zh',ի:'i',լ:'l',խ:'kh',ծ:'ts',կ:'k',հ:'h',ձ:'dz',ղ:'gh',ճ:'ch',մ:'m',յ:'y',ն:'n',շ:'sh',ո:'o',չ:'ch',պ:'p',ջ:'j',ռ:'r',ս:'s',վ:'v',տ:'t',ր:'r',ց:'ts',ւ:'v',փ:'p',ք:'k',օ:'o',ֆ:'f',և:'ev'};
const georgian={ა:'a',ბ:'b',გ:'g',დ:'d',ე:'e',ვ:'v',ზ:'z',თ:'t',ი:'i',კ:'k',ლ:'l',მ:'m',ნ:'n',ო:'o',პ:'p',ჟ:'zh',რ:'r',ს:'s',ტ:'t',უ:'u',ფ:'p',ქ:'k',ღ:'gh',ყ:'q',შ:'sh',ჩ:'ch',ც:'ts',ძ:'dz',წ:'ts',ჭ:'ch',ხ:'kh',ჯ:'j',ჰ:'h'};
export function transliterateSearch(value){
 return [...normalizeSearch(value).replace(/ու/g,'u')].map(c=>russian[c]??armenian[c]??georgian[c]??c).join('');
}
const ascii=s=>/^[a-z]+$/u.test(s);
const units=new Map([['г','g'],['գ','g'],['გ','g'],['gr','g'],['гр','g'],['грамм','g'],['kg','kg'],['кг','kg'],['կգ','kg'],['კგ','kg'],['л','l'],['լ','l'],['ლ','l'],['мл','ml'],['մլ','ml'],['მლ','ml']]);
const aliasData=[
 ['potato','картофель картошка картошки картофеля կարտոֆիլ կարտոլ კարտոֆիլի kartoshka kartoshki kartofel kartol'],
 ['onion','лук лука репчатый սոխ ხახვი sox sokh'],
 ['tomato','помидор помидоры помидоров помидора томат томаты томатов լոլիկ պոմիդոր პომიდორი lolik pomidor tomat'],
 ['cucumber','огурец огурцы огурцов огурца վարունգ კიტრი ogurec ogurets varung'],
 ['cheese','сыр сыра сыры сыров сыром պանիր պանրի պանրով ყველი panir paner'],
 ['lavash','лаваш լավաշ ლავაში lavash'],
 ['basturma','бастурма բաստուրմա ბასტურმა basturma'],
 ['sujuk','суджук сужух суджух սուջուխ სუჯუხი sujuk sudzhuk sujux sujukh'],
 ['chicken','курица курицы курицу куриный куриная հավ հավի ქათამი kuritsa kurica kuritza hav'],
 ['milk','молоко молока կաթ რძე moloko kat'],
 ['eggs','яйца яйцо яиц яйцом ձու ձվի კვერცხი yaytsa yaitsa yaica dzu dzoo'],
 ['sourcream','сметана сметаны թթվասեր არაჟანი smetana ttvaser'],
 ['oil','масло масла կարագ կարակի յուղ კარაქი ზეთი maslo karag yux yug'],
 ['apple','яблоко яблоки яблок яблока խնձոր ვაშლი yabloki yabloko xndzor khndzor'],
 ['pear','груша груши груш տանձ მსხალი grusha tandz'],
 ['banana','банан бананы бананов банана բանան ბანანი banan'],
 ['mandarin','мандарин мандарины мандаринов մանդարին მანდარინი mandarin'],
 ['carrot','морковь моркови գազար სტაფილო morkov gazar'],
 ['cabbage','капуста капусты կաղամբ კომბოსტო kapusta kaghamb'],
 ['bread','хлеб хлеба հաց პური hleb khleb hac hats'],
 ['rice','рис риса բրինձ ბრინჯი ris brindz brinji'],
 ['flour','мука муки ալյուր ալիւր ფქვილი muka alyur alur'],
 ['sugar','сахар сахара сахарпесок շաքար շաքարավազ շաքարի შაქარი sakhar sahar shakar'],
 ['coffee','кофе кофеёк սուրճ ყავა kofe surch surj'],
 ['powder','порошок порошка փոշի ფხვნილი poroshok poshi'],
 ['salt','соль соли աղ მარილი sol agh'],
 ['dill','укроп սամիթ კამა ukrop samit'],
 ['cilantro','кинза кориандр համեմ ქინძი kinza hamem'],
 ['parsley','петрушка մաղադանոս ოხრახუში petrushka magadanos'],
 ['chechil','чечил чечила չեչիլ ჩეჩილი chechil'],
 ['fish','рыба рыбы ձուկ თევზი ryba dzuk'],
 ['lemon','лимон лимоны կիտրոն ლიმონი limon kitron'],
 ['pork','свинина свиной խոզի ღორის svinina khozi'],
];
const aliasGroups=aliasData.map(([id,s])=>({id,words:new Set(tokens(s).flatMap(w=>[w,transliterateSearch(w)]))}));
const aliases=new Map();for(const group of aliasGroups)for(const w of group.words)if(!aliases.has(w))aliases.set(w,group);
// Bounded one-edit check includes a swapped adjacent pair. No approximate
// matching for short words or numbers, and no arbitrary substring matches.
function oneEdit(a,b){
 if(a===b)return true;
 if(Math.abs(a.length-b.length)>1)return false;
 if(a.length!==b.length){if(a.length>b.length)[a,b]=[b,a];let i=0,j=0;while(i<a.length&&a[i]===b[j]){i++;j++}j++;return a.slice(i)===b.slice(j)}
 let i=0;while(i<a.length&&a[i]===b[i])i++;
 return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
function term(q){
 const direct=aliases.get(q)||null;
 const approx=!direct&&q.length>=5&&!/\d/u.test(q)?aliasGroups.filter(g=>[...g.words].some(w=>w.length>=4&&oneEdit(q,w))):[];
 return {q,direct,approx,unit:units.get(q)};
}
const nativeMatch=(q,w)=>{
 if(q===w)return 90;
 // A short query is an autocomplete prefix, not a fragment in the middle of a word.
 if(!/^\d+$/u.test(q)&&q.length>=2&&w.startsWith(q))return 55;
 if(q.length>=5&&w.length>=4&&!/\d/u.test(q)&&! /\d/u.test(w)&&oneEdit(q,w))return 36;
 return 0;
};
function scoreWord(t,word,latin){
 const {q,direct,approx,unit}=t;
 let s=nativeMatch(q,word);
 if(unit&&unit===units.get(word))s=Math.max(s,85);
 if(ascii(q)&&latin!==word){const raw=nativeMatch(q,latin);s=Math.max(s,raw>0?raw-3:0)}
 if(direct&&(direct.words.has(word)||direct.words.has(latin)))s=Math.max(s,76);
 for(const g of approx)if(g.words.has(word)||g.words.has(latin))s=Math.max(s,65);
 return s;
}
const wordIndex=labels=>[...new Set(labels.flatMap(tokens))].map(w=>[w,transliterateSearch(w)]);
const displayNames=p=>Object.entries(p.names||{}).filter(([k,v])=>k!=='search'&&typeof v==='string').map(([,v])=>v);
const textList=arr=>[...new Set((arr||[]).map(normalizeSearch).filter(Boolean))];
// When the buyer asks for ordinary staples, do not pass off unrelated dishes
// and confectionery as that commodity (e.g. eggs ≠ Kinder Surprise).
const stapleScopes={
 cheese:{retail:['dairy','belarus'],wholesale:['cheese','dairyws','artur-dairy','artur-belarus']},
 eggs:{retail:['eggs'],wholesale:['eggs','artur-dairy','dairyws','grocery','artur-pantry']},
 milk:{retail:['dairy','pantry','belarus'],wholesale:['dairyws','artur-dairy','artur-pantry','artur-belarus','grocery']},
 flour:{retail:['pantry','grains'],wholesale:['flour','grocery','artur-pantry','karo-grains']},
 rice:{retail:['pantry','grains'],wholesale:['karo-grains','grocery','artur-pantry','rice']},
 sugar:{retail:['pantry','grains','market'],wholesale:['grocery','artur-pantry','karo-grains','karo-other','sugar']}
};
const categoryHint={potato:'vegetables',tomato:'vegetables',onion:'vegetables',cucumber:'vegetables',cheese:'dairy',lavash:'bread',basturma:'basturma',sujuk:'basturma',chicken:'meat',milk:'dairy',eggs:'dairymarket',sourcream:'dairy',oil:'pantry',apple:'fruit',pear:'fruit',banana:'fruit',mandarin:'fruit',carrot:'vegetables',cabbage:'vegetables',bread:'bread',rice:'grains',flour:'pantry',sugar:'pantry',coffee:'coffee',powder:'household',salt:'pantry',dill:'herbs',cilantro:'herbs',parsley:'herbs',chechil:'dairy',fish:'meat',lemon:'fruit',pork:'meat'};
const concept=t=>t.direct?.id||(t.approx.length===1?t.approx[0].id:'');
function eligible(p,only){
 if(!only)return true;
 const scope=stapleScopes[only];if(!scope)return true;
 return p.profile?.ws?scope.wholesale.includes(p.profile.ws.category_id):scope.retail.includes(p.category);
}
// A one-word staple query is usually looking for the raw ingredient, not a
// cooked dish, sandwich or flavoured snack. Keep those matches after it.
const preferredScopes={
 potato:{retail:['vegetables'],wholesale:['karo-veg']},tomato:{retail:['vegetables'],wholesale:['karo-veg']},onion:{retail:['vegetables','herbs'],wholesale:['karo-veg']},cucumber:{retail:['vegetables'],wholesale:['karo-veg']},
 cheese:{retail:['dairy'],wholesale:['cheese','dairyws','artur-dairy','artur-belarus']},chechil:{retail:['dairy'],wholesale:['cheese','dairyws']},lavash:{retail:['bread'],wholesale:['grocery','artur-pantry']},chicken:{retail:['meat','frozen'],wholesale:['artur-poultry','amo-meat']},
 basturma:{retail:['basturma','deli'],wholesale:['basturma','artur-deli','meatprod','sliced']},sujuk:{retail:['basturma','deli'],wholesale:['basturma','artur-deli','meatprod','sliced']},coffee:{retail:['coffee'],wholesale:['coffee']},powder:{retail:['household'],wholesale:['chem','household']}
};
function preferred(p,id){const s=preferredScopes[id];return !!s&&(p.profile?.ws?s.wholesale.includes(p.profile.ws.category_id):s.retail.includes(p.category))}
function phraseSet(a){return new Set(a.flatMap(x=>[x,transliterateSearch(x)]))}
function buildIndex(products,metadata){
 return products.map(product=>{
  const fields=metadata(product)||{},names=textList(displayNames(product)),nameWords=wordIndex(names),
    extraWords=wordIndex([...textList(fields.brand),...textList(fields.extra),...textList([product.names?.search])]),
    categories=phraseSet(textList(fields.category)),fullNames=phraseSet(names);
  return {product,names,nameWords,extraWords,categories,fullNames};
 });
}
const cache=new WeakMap();
export function storefrontSearch(products,query,metadata=()=>({})){
 const q=normalizeSearch(query);
 if(!q)return [];
 const ts=tokens(q).map(term),only=ts.length===1?concept(ts[0]):'';
 // Cached by catalogue array: a fresh catalogue or city naturally builds a new index.
 let index=cache.get(products);
 if(!index||index.metadata!==metadata){index={metadata,rows:buildIndex(products,metadata)};cache.set(products,index)}
 const result=[];
 for(const row of index.rows){
  const {product,nameWords,extraWords,categories,fullNames}=row;
  if(!eligible(product,only))continue;
  let score=0,matched=true,allExact=true;
  for(const t of ts){
   let s=0;for(const [word,latin] of nameWords)s=Math.max(s,scoreWord(t,word,latin));
   for(const [word,latin] of extraWords){const raw=scoreWord(t,word,latin);if(raw>=55)s=Math.max(s,raw-30)}
   if(!s){matched=false;break}
   if(s<72)allExact=false;score+=s;
  }
  if(matched){
   if(fullNames.has(q))score+=1000;
   else if(ts.length===1&&nameWords.length){
    // A whole-name synonym ("картошка" → "Картофель") outranks dishes
    // and compounds with the same token, independent of catalogue sort order.
    const sole=row.names.some(n=>{const ws=tokens(n);return ws.length===1&&scoreWord(ts[0],ws[0],transliterateSearch(ws[0]))>=65});
    if(sole)score+=400;
   }else if(allExact)score+=150;
   result.push({product,score:score+(preferred(product,only)?1300:0)});
  }else if(categories.has(q)){
   // Category/manufacturer fallback is full phrase only; a category that
   // happens to contain "мука" must not match every oil and pasta.
   result.push({product,score:10});
  }
 }
 return result.sort((a,b)=>b.score-a.score);
}
export function searchGroups(ranked,{wholesale=false,inScope=()=>true,home=false}={}){
 const primary=[],other=[],opposite=[];
 for(const {product} of ranked){
  const isWholesale=!!product.profile?.ws;
  (isWholesale!==wholesale?opposite:home||inScope(product)?primary:other).push(product);
 }
 return {primary,other,opposite};
}
export function searchSuggestions(query,products,lang){
 const q=normalizeSearch(query),ts=tokens(q).map(term);
 const hint=ts.length===1?categoryHint[concept(ts[0])]:null;
 let suggestion='';
 // Offer the label of a real product only when one longer word is genuinely
 // close to the buyer's term. Short absent goods such as rice get no typo guess.
 if(ts.length===1&&q.length>=5&&!/\d/u.test(q)){
  let best=Infinity;
  for(const p of products){if(!eligible(p,concept(ts[0])))continue;
   const label=p.names?.[lang]||p.names?.ru;
   if(!label)continue;
   for(const w of tokens(label)){if(w.length>=4&&(oneEdit(q,w)||ascii(q)&&oneEdit(q,transliterateSearch(w)))){
    const rank=tokens(label).length;
    if(rank<best){best=rank;suggestion=label}
   }}
  }
 }
 return {hint,suggestion};
}
const copy={
 ru:{search:'Поиск по всему Базару',retail:'Розница',wholesale:'Опт',here:'В этом разделе',other:'Другие отделы',empty:'Мы не нашли такой товар.',help:'Проверьте название или напишите нам — поможем подобрать.',wa:'Спросить в WhatsApp',message:'Здравствуйте! Ищу товар в Базаре:',suggest:'Возможно, вы искали:',browse:'Посмотреть отделы',all:'Все товары'},
 hy:{search:'Որոնում ամբողջ Բազարում',retail:'Մանրածախ',wholesale:'Մեծածախ',here:'Այս բաժնում',other:'Այլ բաժիններ',empty:'Այս ապրանքը չգտանք։',help:'Ստուգեք անվանումը կամ գրեք մեզ․ կօգնենք գտնել։',wa:'Հարցնել WhatsApp-ով',message:'Բարև ձեզ։ Բազարում փնտրում եմ ապրանք՝',suggest:'Գուցե փնտրում էիք՝',browse:'Դիտել բաժինները',all:'Բոլոր ապրանքները'},
 ka:{search:'ძებნა მთელ ბაზარში',retail:'საცალო',wholesale:'საბითუმო',here:'ამ განყოფილებაში',other:'სხვა განყოფილებები',empty:'ასეთი პროდუქტი ვერ ვიპოვეთ.',help:'შეამოწმეთ დასახელება ან მოგვწერეთ — მოძებნაში დაგეხმარებით.',wa:'კითხვა WhatsApp-ში',message:'გამარჯობა! ბაზარში ვეძებ პროდუქტს:',suggest:'ალბათ ეძებდით:',browse:'განყოფილებების ნახვა',all:'ყველა პროდუქტი'}
};
export const storefrontSearchCopy=lang=>copy[lang]||copy.ru;
