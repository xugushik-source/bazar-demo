import {canOrderProduct} from './supplier-stock.js?v=supplier-untracked-dec27';
// Local multilingual matching; no external service or customer-data transmission.
const normalize=value=>String(value??'').normalize('NFKC').toLocaleLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const terms=v=>normalize(v).split(' ').filter(Boolean);
const aliases=[
 ['картофель','картошка','картошки','картофеля','կարտոֆիլ','կարտոլ','კარტოფილი'],
 ['лук','лука','репчатый','սոխ','ხახვი'],
 ['помидор','помидоры','помидоров','помидора','томат','томаты','томатов','լոլիկ','պոմիդոր','პომიდორი'],
 ['огурец','огурцы','огурцов','огурца','վարունգ','კიტრი'],
 ['сыр','сыра','сыры','сыров','պանիր','ყველი'],
 ['лаваш','լավաշ','ლავაში'],
 ['бастурма','բաստուրմա','ბաստურმა'],
 ['суджук','сужух','սուջուխ','სუჯუხი'],
 ['курица','курицы','курицу','куриный','հավ','ქათამი'],
 ['молоко','молока','կաթ','რძე'],
 ['яйца','яйцо','яиц','ձու','კვერცხი'],
 ['сметана','сметаны','թթվասեր','არაჟანი'],
 ['масло','масла','կարագ','კარაქი'],
 ['яблоко','яблоки','яблок','яблока','խնձոր','ვაშლი'],
 ['груша','груши','груш','տանձ','მსხალი'],
 ['банан','бананы','бананов','банана','բանան','ბანანი'],
 ['мандарин','мандарины','мандаринов','մանդարին','მანდარინი'],
 ['морковь','моркови','գազար','სტაფილო'],
 ['капуста','капусты','կաղամբ','კომბოსტო'],
 ['хлеб','хлеба','հաց','პური']
].map(a=>a.map(normalize));
function distance(a,b){let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]!==b[j-1]));prev=row}return prev[b.length]}
function wordScore(q,w){if(q===w)return 12;if(q.length>=3&&w.startsWith(q))return 9;if(q.length>=4&&w.includes(q))return 6;if(q.length>=4&&((Math.abs(q.length-w.length)<=1&&distance(q,w)<=1)||(w.length>q.length&&distance(q,w.slice(0,q.length))<=1)))return 4;return 0}
export function rankedProducts(products,query,extra=()=> ''){
 const q=normalize(query);if(!q)return products.map(product=>({product,score:0}));
 const qs=terms(q);return products.map(product=>{
  const names=Object.values(product.names||{}).filter(x=>typeof x==='string').map(normalize), words=names.flatMap(terms), extraWords=terms(extra(product));
  if(names.includes(q))return {product,score:1000};
  let score=0;for(const token of qs){const variants=aliases.find(a=>a.includes(token))||[token];const s=Math.max(0,...variants.flatMap(v=>words.map(w=>wordScore(v,w)-(v===token?0:2))),...extraWords.map(w=>Math.max(0,wordScore(token,w)-5)));if(s<=0)return {product,score:0};score+=s}
  return {product,score:score+(names.some(n=>n.startsWith(q+' '))?25:0)};
 }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score);
}
export const searchProducts=(products,query,extra)=>rankedProducts(products,query,extra).map(r=>r.product);
const unitPattern='кг|килограмм(?:а|ов)?|kg|կգ|կիլոգրամ|კგ|კილოგრამი|грамм(?:а|ов)?|гр|г|g|գրամ|գ|გრამი|გრ|გ|шт(?:ук(?:а|и)?)?|pcs?|հատ|ცალი|ც';
const qtyPattern='(\\d+(?:[.,]\\d+)?)\\s*('+unitPattern+')?';
const units=u=>/^(кг|килограмм|kg|կգ|կիլոգրամ|კგ|კილოგრამი)/u.test(u)?'kg':/^(грамм(?:а|ов)?|гр|г|g|գրամ|գ|გრამი|გრ|გ)$/u.test(u)?'g':u?'count':null;
export function splitOrderLine(line){
 let m=line.match(new RegExp('^'+qtyPattern+'\\s*[-–:]?\\s+(.+)$','iu'));
 if(m)return {query:m[3].trim(),amount:Number(m[1].replace(',','.')),unit:units((m[2]||'').toLowerCase())};
 m=line.match(new RegExp('^(.+?)\\s*[-–:]?\\s+'+qtyPattern+'$','iu'));
 if(m)return {query:m[1].trim(),amount:Number(m[2].replace(',','.')),unit:units((m[3]||'').toLowerCase())};
 return {query:line.trim(),amount:null,unit:null};
}
export function selectionFor(product,amount,unit){
 if(!canOrderProduct(product)||!Number.isFinite(amount)||amount<=0)return null;
 const p=product.profile||{};
 if(p.mode==='WEIGHED'){
  if(!['kg','g'].includes(unit))return null;
  const grams=unit==='kg'?Math.round(amount*1000):amount;
  if(!Number.isSafeInteger(grams)||Math.abs((unit==='kg'?amount*1000:amount)-grams)>1e-7||!p.order_step_g||grams<p.minimum_g||(grams-p.minimum_g)%p.order_step_g!==0)return null;
  return {grams};
 }
 if(p.mode==='EACH'&&(!unit||unit==='count')&&Number.isSafeInteger(amount))return {count:amount};
 return null;
}
// Normalize a small set of spoken numerals without guessing unspecified order quantities.
export function spokenOrderText(text){const map={один:'1',одна:'1',одну:'1',два:'2',две:'2',три:'3',четыре:'4',пять:'5',мեկ:'1',երկու:'2',երեք:'3',չորս:'4',հինգ:'5',ერთი:'1',ორი:'2',სამი:'3',ოთხი:'4',ხუთი:'5'};return String(text??'').replace(/(^|\s)(один|одна|одну|два|две|три|четыре|пять|մեկ|երկու|երեք|չորս|հինգ|ერთი|ორი|სამი|ოთხი|ხუთი)(?=\s)/giu,(m,p,x)=>p+(map[x.toLowerCase()]||x)).replace(/(^|[\s;,\n])пол(?:кило(?:грамма)?|килограмма)(?=\s)/giu,'$1 500 г').replace(/(^|[\s;,\n])(?:կես\s+կիլո(?:գրամ)?|ნახევარი\s+კილო(?:გრამი)?)(?=\s)/giu,'$1 500 g').replace(/(^|[;,\n]\s*)килограмм(?=\s)/giu,'$1 1 кг');}
const conjunctionPattern=new RegExp('\\s+(?:и|և|եւ|და)\\s+(?=\\d+(?:[.,]\\d+)?\\s*(?:'+unitPattern+')(?:\\s|$))','giu');
export function parseOrderText(text,products){
 const valid=products.filter(p=>canOrderProduct(p)&&!['SOON','REQUEST'].includes(p.profile?.mode));
 return spokenOrderText(String(text).slice(0,12000)).replace(conjunctionPattern,'; ').split(/\r?\n|;|,(?!\d)/).map(s=>s.trim()).filter(Boolean).slice(0,100).map(line=>{
  const {query,amount,unit}=splitOrderLine(line.replace(/^(?:(?:мне|хочу|добавьте|пожалуйста)\s+)+/iu,'')),rankedAll=rankedProducts(valid,query),weighted=rankedAll.filter(r=>r.product.profile?.mode==='WEIGHED'),ranked=['kg','g'].includes(unit)&&weighted.length?weighted:rankedAll,choices=ranked.slice(0,12).map(r=>r.product);
  // Exact unique names or a single strong weighted match may be preselected; confirmation is always required.
  const exact=ranked[0]?.score===1000&&ranked[1]?.score!==1000;
  const uniqueWeight=ranked.length===1&&ranked[0].score>=10&&ranked[0].product.profile.mode==='WEIGHED'&&['kg','g'].includes(unit);
  const chosen=exact||uniqueWeight?choices[0]:null;
  return {line,query,amount,unit,choices,chosen,selection:selectionFor(chosen,amount,unit)};
 });
}
const dictionary={
 ru:{paste:'Заказ из WhatsApp',placeholder:'Вставьте сообщение клиента на любом из трёх языков',parse:'Разобрать заказ',add:'Добавить проверенные',choose:'Выберите товар',none:'Не найдено — проверьте вручную',review:'Проверьте товар и количество. Неясные строки не добавляются.',manual:'Уточните количество или вес вручную',ready:'Готово к добавлению',duplicate:'Уже в корзине — измените количество вручную',added:'Добавлено в корзину',remaining:'Остались строки для проверки',departments:'Другие отделы',search:'Поиск по названию на русском, армянском или грузинском',welcome:'Всё нужное — в одном месте',sub:'Продукты, готовая еда и доставка по Ахалкалаки и сёлам района',customer:'Данные клиента',noResults:'Ничего не найдено'},
 hy:{paste:'Պատվեր WhatsApp-ից',placeholder:'Տեղադրեք հաճախորդի հաղորդագրությունը երեք լեզուներից որևէ մեկով',parse:'Վերլուծել պատվերը',add:'Ավելացնել ստուգվածը',choose:'Ընտրեք ապրանքը',none:'Չգտնվեց — ստուգեք ձեռքով',review:'Ստուգեք ապրանքն ու քանակը։ Անորոշ տողերը չեն ավելացվում։',manual:'Ճշտեք քանակը կամ քաշը ձեռքով',ready:'Պատրաստ է ավելացման',duplicate:'Արդեն զամբյուղում է — փոխեք քանակը ձեռքով',added:'Ավելացվեց զամբյուղում',remaining:'Կան ստուգման ենթակա տողեր',departments:'Այլ բաժիններ',search:'Որոնում ռուսերեն, հայերեն կամ վրացերեն',welcome:'Ամեն անհրաժեշտը՝ մեկ տեղում',sub:'Մթերքներ, պատրաստի ուտեստներ և առաքում Ախալքալաքում ու շրջանի գյուղերում',customer:'Հաճախորդի տվյալները',noResults:'Արդյունք չկա'},
 ka:{paste:'შეკვეთა WhatsApp-იდან',placeholder:'ჩასვით მომხმარებლის შეტყობინება სამიდან ნებისმიერ ენაზე',parse:'შეკვეთის დამუშავება',add:'შემოწმებულის დამატება',choose:'აირჩიეთ პროდუქტი',none:'ვერ მოიძებნა — შეამოწმეთ ხელით',review:'შეამოწმეთ პროდუქტი და რაოდენობა. გაურკვეველი ხაზები არ დაემატება.',manual:'დააზუსტეთ რაოდენობა ან წონა ხელით',ready:'მზადაა დასამატებლად',duplicate:'უკვე კალათაშია — შეცვალეთ რაოდენობა ხელით',added:'დაემატა კალათაში',remaining:'დარჩა შესამოწმებელი ხაზები',departments:'სხვა განყოფილებები',search:'ძებნა რუსულ, სომხურ ან ქართულ ენაზე',welcome:'ყველაფერი საჭირო ერთ ადგილას',sub:'პროდუქტები, მზა კერძები და მიტანა ახალქალაქსა და რაიონის სოფლებში',customer:'მომხმარებლის მონაცემები',noResults:'ვერაფერი მოიძებნა'}
};
export const orderTextWords=lang=>dictionary[lang]||dictionary.ru;
