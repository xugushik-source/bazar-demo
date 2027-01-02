// Catalogue search is local; URL changes keep other query parameters
// (referral, attribution and campaign parameters) and legacy section hash links.
export const catalogQuery=value=>String(value??'').slice(0,60);
const labels={
 ru:{search:'Поиск по всему Базару',clear:'Очистить поиск'},
 hy:{search:'Որոնում ամբողջ Բազարում',clear:'Մաքրել որոնումը'},
 ka:{search:'ძებნა მთელ ბაზარში',clear:'ძებნის გასუფთავება'}
};
export const sectionSearchCopy=lang=>labels[lang]||labels.ru;
export function catalogURL(current,section,search,wholesale='',isSection=()=>false){
 const u=new URL(current),sp=u.searchParams;
 if(section==='home')sp.delete('cat');else sp.set('cat',section);
 const ws=new URLSearchParams(wholesale);
 for(const key of ['opt','brand','man']){
  if(section==='wholesale'&&ws.has(key))sp.set(key,ws.get(key));
  else sp.delete(key);
 }
 const q=catalogQuery(search).trim();
 if(q)sp.set('q',q);else sp.delete('q');
 // A legacy category hash would otherwise override the new explicit cat on reload.
 try{if(isSection(decodeURIComponent(u.hash.slice(1))))u.hash=''}catch{}
 return u.pathname+u.search+u.hash;
}
