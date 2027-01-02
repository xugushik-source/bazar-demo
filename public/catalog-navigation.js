// The browser's own history is the catalogue's navigation stack. Each entry
// identifies only a public catalogue screen; no basket, customer, order, payment
// or unsent checkout data is ever recorded.
const key='bazarCatalogNavigation';
const cleanId=value=>/^[a-z0-9_-]{1,180}$/i.test(value||'')?value:'';
const pos=value=>Number.isFinite(value)?Math.max(0,Math.round(value)):0;
export const safeCatalogScreen=source=>{
 const section=cleanId(source?.section)||'home',modal=['product','cart','checkout'].includes(source?.modal)?source.modal:'',pid=modal==='product'?cleanId(source?.pid):'';
 return {section,query:String(source?.query||'').slice(0,60),searchEntry:source?.searchEntry===true,opt:section==='wholesale'?cleanId(source?.opt):'',brand:section==='wholesale'?cleanId(source?.brand):'',man:section==='wholesale'?cleanId(source?.man):'',modal:modal==='product'&&!pid?'':modal,pid,scroll:pos(source?.scroll),pageScroll:pos(source?.pageScroll)};
};
const sameScreen=(a,b)=>['section','query','searchEntry','opt','brand','man','modal','pid'].every(k=>a[k]===b[k]);
export function createCatalogNavigation(history){
 let current=null,sequence=0,pending=false,enabled=true;
 // Memory supplements the stored position on native Back/Forward (the outgoing
 // entry cannot be replaced after popstate). It is bounded by actual navigation.
 const remembered=new Map();
 const read=state=>{const v=state?.[key];if(!v||v.v!==1||!Number.isSafeInteger(v.id)||v.id<1||!Number.isSafeInteger(v.depth)||v.depth<0)return null;return {v:1,id:v.id,depth:v.depth,screen:safeCatalogScreen(v.screen)}};
 const commit=(method,entry,url)=>{if(!enabled)return false;try{history[method]({[key]:entry},'',url);current=entry;remembered.set(entry.id,entry.screen);return true}catch{enabled=false;pending=false;return false}};
 const entry=(screen,depth)=>({v:1,id:++sequence,depth,screen:safeCatalogScreen(screen)});
 function init(screen,url,{home=null,homeURL=url}={}){
  try{history.scrollRestoration='manual'}catch{}
  const old=read(history.state);
  if(old){sequence=Math.max(sequence,old.id);current=old;remembered.set(old.id,old.screen);return old.screen}
  if(home&&safeCatalogScreen(screen).section!=='home'&&commit('replaceState',entry(home,0),homeURL))commit('pushState',entry(screen,1),url);
  else commit('replaceState',entry(screen,0),url);
  return null;
 }
 // Before a push, capture the outgoing position. Search edits replace the
 // current entry rather than generating a Back step for every character.
 function replace(screen,url){if(!current||pending)return false;return commit('replaceState',{...current,screen:safeCatalogScreen(screen)},url)}
 function push(screen,url){if(!current||pending)return false;const next=safeCatalogScreen(screen);if(sameScreen(current.screen,next))return replace(next,url);return commit('pushState',entry(next,current.depth+1),url)}
 function rememberPosition(scroll,pageScroll){if(!current)return;const screen={...current.screen,scroll:pos(scroll),pageScroll:pos(pageScroll)};remembered.set(current.id,screen);current={...current,screen}}
 function pop(state){pending=false;const dest=read(state);if(!dest){current=null;return null}sequence=Math.max(sequence,dest.id);current={...dest,screen:remembered.get(dest.id)||dest.screen};return current.screen}
 function back(){if(pending)return true;if(!enabled||!current||current.depth<1)return false;try{pending=true;history.back();return true}catch{pending=false;return false}}
 return {init,replace,push,rememberPosition,pop,back,get screen(){return current?.screen||null},get ready(){return enabled&&!!current},get pending(){return pending}};
}
