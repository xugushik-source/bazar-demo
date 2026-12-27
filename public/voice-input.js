// Browser-owned speech recognition only; the editable text fallback needs no service.
const copy={
 ru:{mic:'Голосовой поиск',stop:'Остановить микрофон',starting:'Подключаю микрофон…',listening:'Говорите…',keyboard:'Диктовка клавиатуры',fallback:'Нажмите на поле и микрофон клавиатуры, если он есть, или введите текст.',unsupported:'Голосовое распознавание в этом браузере недоступно.',permission:'Нет доступа к микрофону. Разрешите его для сайта; в Safari также включите Siri.',language:'Распознавание этого языка недоступно на устройстве.',network:'Не удалось подключиться к распознаванию речи.',empty:'Не удалось услышать речь. Попробуйте ещё раз.',ios:'iPhone: Настройки → Основные → Клавиатура → Диктовка. Русский поддерживается, армянский и грузинский Apple не заявляет.',ready:'Текст можно исправить перед продолжением.'},
 hy:{mic:'Ձայնային որոնում',stop:'Անջատել խոսափողը',starting:'Միացնում եմ խոսափողը…',listening:'Խոսեք…',keyboard:'Ստեղնաշարի թելադրում',fallback:'Սեղմեք դաշտը և ստեղնաշարի խոսափողը, եթե այն կա, կամ մուտքագրեք տեքստը։',unsupported:'Այս դիտարկիչում ձայնի ճանաչումը հասանելի չէ։',permission:'Խոսափողի հասանելիություն չկա։ Թույլատրեք այն կայքի համար, իսկ Safari-ում միացրեք նաև Siri-ն։',language:'Այս սարքում տվյալ լեզվի ձայնի ճանաչումը հասանելի չէ։',network:'Չհաջողվեց միանալ ձայնի ճանաչման ծառայությանը։',empty:'Խոսքը չլսվեց։ Փորձեք կրկին։',ios:'iPhone՝ Կարգավորումներ → Հիմնական → Ստեղնաշար → Թելադրում։ Ռուսերենը հասանելի է, Apple-ը հայերեն և վրացերեն չի նշում։',ready:'Տեքստը կարող եք ուղղել։'},
 ka:{mic:'ხმოვანი ძიება',stop:'მიკროფონის გამორთვა',starting:'მიკროფონი ირთვება…',listening:'ისაუბრეთ…',keyboard:'კლავიატურის კარნახი',fallback:'შეეხეთ ველს და კლავიატურის მიკროფონს, თუ ის არის, ან ჩაწერეთ ტექსტი.',unsupported:'ამ ბრაუზერში ხმოვანი ამოცნობა მიუწვდომელია.',permission:'მიკროფონზე წვდომა არ არის. დაუშვით საიტისთვის და Safari-ში ჩართეთ Siri.',language:'ამ მოწყობილობაზე ამ ენის ამოცნობა მიუწვდომელია.',network:'ხმოვანი ამოცნობის სერვისთან დაკავშირება ვერ მოხერხდა.',empty:'ხმა ვერ ამოიცნო. სცადეთ ხელახლა.',ios:'iPhone: პარამეტრები → ძირითადი → კლავიატურა → კარნახი. რუსული ხელმისაწვდომია; Apple სომხურსა და ქართულს არ ასახელებს.',ready:'ტექსტის გასწორება შეგიძლიათ.'}
};
export const voiceInputWords=lang=>copy[lang]||copy.ru;
export const speechLocale=lang=>({ru:'ru-RU',hy:'hy-AM',ka:'ka-GE'})[lang]||'ru-RU';
export const isAppleMobile=(nav=globalThis.navigator)=>/iP(?:hone|ad|od)/.test(nav?.userAgent||'')||(nav?.platform==='MacIntel'&&nav?.maxTouchPoints>1);
export function speechError(error){
 if(['not-allowed','service-not-allowed','audio-capture','NotAllowedError','SecurityError','NotFoundError'].includes(error))return 'permission';
 if(['language-not-supported','language-unavailable'].includes(error))return 'language';
 if(error==='network')return 'network';
 if(error==='no-speech'||error==='aborted')return 'empty';
 return 'unsupported';
}
// Starts synchronously only in a user click. Sessions are single-shot (Safari
// does not reliably sustain continuous mode); stale callbacks cannot affect
// the field after cancellation or navigation.
export function makeVoiceInput({R=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition,locale,onState=()=>{},onText=()=>{},timeout=20000}={}){
 let rec=null,timer=null,latest='';
 const report=s=>onState(s);
 function finish(s,commit=false,abort=false){
  const previous=rec;rec=null;clearTimeout(timer);
  if(previous){previous.onstart=previous.onresult=previous.onerror=previous.onend=null;if(abort){try{previous.abort()}catch{}}}
  if(commit&&latest)onText(latest);
  report(s);
 }
 return {
  get active(){return !!rec},
  start(){
   if(rec)return;
   latest='';
   if(!R){report('unsupported');return}
   let r;
   try{
    r=new R();rec=r;r.lang=typeof locale==='function'?locale():locale;r.continuous=false;r.interimResults=true;r.maxAlternatives=1;
    r.onstart=()=>{if(rec===r)report('listening')};
    r.onresult=e=>{if(rec!==r)return;const parts=[];let final=true;for(let i=0;i<e.results.length;i++){parts.push(e.results[i][0]?.transcript||'');if(!e.results[i].isFinal)final=false}latest=parts.join(' ').trim();if(latest&&final)finish('ready',true,true)};
    r.onerror=e=>{if(rec===r)finish(speechError(e.error),false,true)};
    r.onend=()=>{if(rec===r)finish(latest?'ready':'empty',!!latest)};
    report('starting');timer=setTimeout(()=>{if(rec===r)finish(latest?'ready':'empty',!!latest,true)},timeout);r.start();
   }catch(e){finish(speechError(e?.name),false,true)}
  },
  stop(){if(rec)finish(latest?'ready':'idle',!!latest,true)},
  cancel(){if(rec)finish('idle',false,true)}
 };
}
