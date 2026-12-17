'use strict';
const lang = new URLSearchParams(location.search).get('lang');
const copy = {
 ru:['В кабинет','Смена пароля владельца','Открой эту страницу в том же браузере, где уже открыт кабинет. Код придёт в личный Telegram, который ранее был привязан к Базару.','Получить код в Telegram','Код из Telegram','Новый пароль, от 8 символов','Повтори новый пароль','Сохранить пароль','Код отправлен. Он действует 10 минут.','Пароль изменён. Этот вход сохранён, остальные сеансы владельца завершены.','Пароли не совпадают.','Открой страницу в том же браузере, где ты вошёл в админку владельца.','Ранее привязанный личный Telegram недоступен. Пароль не изменён.','Подожди две минуты и попробуй снова.','Проверь код.','Запроси новый код.','Нужно не менее 8 символов, без пробелов в начале и конце.','Не удалось завершить действие. Попробуй ещё раз.'],
 hy:['Դեպի կառավարման վահանակ','Սեփականատիրոջ գաղտնաբառի փոփոխություն','Բացիր էջը այն նույն դիտարկիչում, որտեղ մուտք ես գործել։ Կոդը կգա Բազարին նախկինում կցված անձնական Telegram-ում։','Ստանալ կոդը Telegram-ում','Կոդը Telegram-ից','Նոր գաղտնաբառ՝ առնվազն 8 նիշ','Կրկնիր նոր գաղտնաբառը','Պահպանել գաղտնաբառը','Կոդն ուղարկված է և վավեր է 10 րոպե։','Գաղտնաբառը փոխված է։ Այս մուտքը պահպանվել է, մյուսներն ավարտվել են։','Գաղտնաբառերը չեն համընկնում։','Բացիր էջը այն դիտարկիչում, որտեղ արդեն մուտք ես գործել որպես սեփականատեր։','Նախկինում կցված անձնական Telegram-ը հասանելի չէ։ Գաղտնաբառը չի փոխվել։','Սպասիր երկու րոպե և նորից փորձիր։','Ստուգիր կոդը։','Նոր կոդ խնդրիր։','Առնվազն 8 նիշ՝ առանց սկզբի և վերջի բացատների։','Չհաջողվեց ավարտել գործողությունը։ Կրկին փորձիր։'],
 ka:['კაბინეტში დაბრუნება','მფლობელის პაროლის შეცვლა','გახსენი ეს გვერდი იმავე ბრაუზერში, რომელშიც უკვე შესული ხარ. კოდი ბასარზე ადრე მიბმულ პირად Telegram-ში მოვა.','კოდის მიღება Telegram-ში','კოდი Telegram-იდან','ახალი პაროლი, სულ მცირე 8 სიმბოლო','გაიმეორე ახალი პაროლი','პაროლის შენახვა','კოდი გაიგზავნა და 10 წუთი მოქმედებს.','პაროლი შეიცვალა. ეს სესია შენარჩუნდა, დანარჩენი სესიები დასრულდა.','პაროლები არ ემთხვევა.','გახსენი ეს გვერდი იმ ბრაუზერში, რომელშიც მფლობელის კაბინეტში შესული ხარ.','ადრე მიბმული პირადი Telegram მიუწვდომელია. პაროლი არ შეცვლილა.','დაელოდე ორ წუთს და ისევ სცადე.','შეამოწმე კოდი.','მოითხოვე ახალი კოდი.','სულ მცირე 8 სიმბოლო, დასაწყისსა და ბოლოში გამოტოვებების გარეშე.','მოქმედება ვერ დასრულდა. სცადე ხელახლა.'],
};
const t = Object.hasOwn(copy, lang) ? copy[lang] : copy.ru;
if(Object.hasOwn(copy,lang)) document.documentElement.lang=lang;
const $ = id => document.getElementById(id);
['back','title','intro','send','codeLabel','passLabel','repeatLabel','save'].forEach((id,i)=>$(id).textContent=t[i]);
const errors={LOGIN_REQUIRED:11,FORBIDDEN:11,RECOVERY_TELEGRAM_UNAVAILABLE:12,RECOVERY_TELEGRAM_SEND_FAILED:12,RECOVERY_WAIT:13,RECOVERY_CODE:14,RECOVERY_EXPIRED:15,RECOVERY_PASSWORD_LENGTH:16};
async function request(action,data){
 const response=await fetch('/api/manage/owner-recovery/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Bazar-CSRF':'1'},body:JSON.stringify(data),cache:'no-store'});
 const result=await response.json();
 if(!response.ok||result.ok!==true)throw new Error(result.error || '');
}
const weak={ru:'Этот пароль слишком легко угадать. Выбери другой.',hy:'Այս գաղտնաբառը հեշտ է գուշակել։ Ընտրիր ուրիշը։',ka:'ამ პაროლის გამოცნობა მარტივია. აირჩიე სხვა.'};
function feedback(err){$('status').textContent=err.message==='RECOVERY_WEAK_PASSWORD'?(Object.hasOwn(weak,lang)?weak[lang]:weak.ru):t[errors[err.message]??17];}
$('send').addEventListener('click',async()=>{
 $('send').disabled=true;$('status').textContent='';
 try{await request('send',{});$('status').textContent=t[8];$('change').hidden=false;$('code').focus();}
 catch(err){feedback(err);if(err.message==='RECOVERY_WAIT')$('change').hidden=false;}
 finally{$('send').disabled=false;}
});
$('change').addEventListener('submit',async event=>{
 event.preventDefault();$('status').textContent='';
 if($('password').value!==$('repeat').value){$('status').textContent=t[10];return;}
 $('save').disabled=true;
 try{await request('finish',{code:$('code').value,password:$('password').value});$('change').reset();$('change').hidden=true;$('send').hidden=true;$('status').textContent=t[9];}
 catch(err){feedback(err);}
 finally{$('save').disabled=false;}
});
