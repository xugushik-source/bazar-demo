// A regular browser can install directly; embedded social browsers often cannot.
// Never redirect automatically: browser handoff must follow a user's tap.
export function installPlatform(ua='',touchPoints=0){
 const ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&touchPoints>1),android=/Android/i.test(ua);
 const namedApp=/Instagram|FBAN|FBAV|FB_IAB|Messenger|Telegram|WhatsApp|TikTok|Bytedance|musical_ly|GSA|Line\/|; wv\)/i.test(ua);
 const iosBrowser=/Safari\/|CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\/|DuckDuckGo/i.test(ua);
 const inApp=namedApp||(ios&&!iosBrowser);
 return {ios,android,inApp,device:ios?'iphone':android?'android':'',chrome:!inApp&&(ios?/CriOS\//i.test(ua):android&&/Chrome\//i.test(ua)&&!/EdgA|SamsungBrowser|OPR|YaBrowser|Vivaldi|DuckDuckGo|HuaweiBrowser|MiuiBrowser|UCBrowser/i.test(ua))};
}
export function installPageURL(href,device='',lang='ru'){
 const u=new URL('./',href);u.searchParams.set('install',device||'1');u.searchParams.set('install_lang',lang);return u;
}
export function browserInstallLink(u,device){
 if(u.protocol!=='https:')return '';
 if(device==='iphone')return 'googlechromes://'+u.host+u.pathname+u.search;
 if(device==='android')return 'intent://'+u.host+u.pathname+u.search+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(u.href)+';end';
 return '';
}
