import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installPlatform,installPageURL,browserInstallLink} from '../public/install-flow.js';
const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const android='Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Mobile Safari/537.36';
test('Safari and Chrome on iPhone stay in their respective browser',()=>{
 assert.deepEqual(installPlatform(iphone+' Version/18.5 Mobile/15E148 Safari/604.1'),{ios:true,android:false,inApp:false,device:'iphone',chrome:false});
 assert.equal(installPlatform(iphone+' CriOS/132.0.0.0 Mobile/15E148 Safari/604.1').chrome,true);
});
test('social browsers and unknown iOS webviews get direct browser handoff',()=>{
 assert.equal(installPlatform(iphone+' Mobile/15E148 Instagram 360.0').inApp,true);
 assert.equal(installPlatform(iphone+' Mobile/15E148').inApp,true);
 assert.equal(installPlatform(android+' Instagram 360.0').inApp,true);
 assert.equal(installPlatform(android).inApp,false);
 assert.equal(installPlatform(android).device,'android');
});
test('handoff uses clean origin, intentional install mode and current language, without order query or hash',()=>{
 const u=installPageURL('https://bazarka.ge/?cat=fruit#orders','iphone','hy');
 assert.equal(u.href,'https://bazarka.ge/?install=iphone&install_lang=hy');
 assert.equal(browserInstallLink(u,'iphone'),'googlechromes://bazarka.ge/?install=iphone&install_lang=hy');
 assert.equal(browserInstallLink(u,'android'),'intent://bazarka.ge/?install=iphone&install_lang=hy#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(u.href)+';end');
 assert.equal(browserInstallLink(new URL('http://localhost/'),'iphone'),'');
});
test('iPad desktop mode and normal desktop are distinguished',()=>{
 const ua='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15';
 assert.equal(installPlatform(ua,5).device,'iphone');assert.equal(installPlatform(ua,0).device,'');
});
import fs from 'node:fs';
import vm from 'node:vm';
const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const flow=app.slice(app.indexOf('// Install BAZAR with'),app.indexOf('// Owner 17.11',app.indexOf('// Install BAZAR with')));
function runFlow(ua,lang='ru',standalone=false){
 const state={html:'',opened:0,closed:0,events:{},store:{},calls:0};
 const context=vm.createContext({lang,URL,installPlatform,installPageURL,browserInstallLink,navigator:{userAgent:ua,maxTouchPoints:1,standalone},location:{href:'https://bazarka.ge/',hash:''},matchMedia:()=>({matches:standalone}),read:(k,f)=>state.store[k]??f,write:(k,v)=>state.store[k]=v,esc:x=>String(x).replace(/&/g,'&amp;').replace(/"/g,'&quot;'),t:k=>k,button:(a,label)=>'<button data-do="'+a+'">'+label+'</button>',open:html=>{state.html=html;state.opened++;context.view='install'},close:()=>{state.closed++;context.view=''},render:()=>{},addEventListener:(k,v)=>state.events[k]=v,data:{},view:'',filter:'home',deepLink:false});
 vm.runInContext(flow,context);
 return {state,execute:src=>vm.runInContext(src,context)};
}
test('actual install UI: Safari gets three steps immediately, not a phone or Chrome picker',()=>{
 const {state,execute}=runFlow(iphone+' Version/18.5 Mobile/15E148 Safari/604.1');
 execute('firstInstall()');assert.equal(state.opened,1);assert.match(state.html,/Поделиться/);assert.match(state.html,/На экран Домой/);assert.match(state.html,/Добавить/);assert.doesNotMatch(state.html,/googlechromes:|install-android/);
});
test('actual install UI: Instagram opens Chrome from one visible anchor and provides copy/menu fallback',()=>{
 const {state,execute}=runFlow(iphone+' Instagram 360.0','hy');
 execute('firstInstall()');assert.match(state.html,/googlechromes:\/\/bazarka.ge\/\?install=iphone&amp;install_lang=hy/);assert.match(state.html,/install-copy/);assert.doesNotMatch(state.html,/install-android/);
});
test('actual install UI: Android uses direct prompt on tap and closes on acceptance',async()=>{
 const {state,execute}=runFlow(android);
 execute('firstInstall()');assert.match(state.html,/Добавить на главный экран/);
 await state.events.beforeinstallprompt({preventDefault(){},prompt:async()=>{state.calls++},userChoice:Promise.resolve({outcome:'accepted'})});
 assert.match(state.html,/data-do="install-app"/);await execute('requestInstall()');assert.equal(state.calls,1);assert.equal(state.closed,1);assert.equal(state.store['bazar.install.saved'],true);
});
test('actual install UI: installed app never shows prompt or banner',()=>{
 const {state,execute}=runFlow(iphone+' Version/18.5 Mobile/15E148 Safari/604.1','ru',true);
 execute('firstInstall();installHelp()');assert.equal(state.opened,0);assert.equal(execute('installBanner()'),'');
});
