// Decorative, optional opening. The shop renders first; never await an image or a timer.
const WINTER_START=Date.parse('2026-12-28T20:00:00Z');
const WINTER_END=Date.parse('2027-01-07T20:00:00Z'); // midnight in Georgia, 8 January
const OPENING_KEY='bazar.awning.v3';
export function winterDecorActive(at=Date.now()) { return at>=WINTER_START&&at<WINTER_END; }
export function openingEligible(url,{reduced=false,seen=false,saveData=false}={}) {
 const u=new URL(url,'https://store.example');
 return !reduced&&!seen&&!saveData&&!u.hash.replace(/^#/,'')&&!['cat','q','opt','order','review','token'].some(k=>u.searchParams.has(k));
}
export function openingPhoto(at=Date.now()){return winterDecorActive(at)?'./media/bazar-opening-market-winter.webp':'./media/bazar-opening-market.jpg'}
const SOURCE=new URL(openingPhoto(),import.meta.url).href;
let attempted=false,preview;
function preferences(){
 let seen=false;try{seen=sessionStorage.getItem(OPENING_KEY)==='1'}catch{}
 return {seen,reduced:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,saveData:!!globalThis.navigator?.connection?.saveData};
}
// On home only, fetch the smaller original illustration in parallel with the usual catalogue.
if(typeof document!=='undefined'&&openingEligible(location.href,preferences())) {
 preview=new Image();preview.decoding='async';preview.fetchPriority='low';preview.src=SOURCE;
}
function season(){document.documentElement.toggleAttribute('data-winter-decor',winterDecorActive())}
if(typeof document!=='undefined'){
 season();
 // Refresh when a shop tab has been open/suspended over the Georgian holiday boundary.
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)season()});
}
export function enhanceStorefront(){
 if(typeof document==='undefined')return;
 season();
 if(attempted)return;attempted=true;
 if(!openingEligible(location.href,preferences())||!preview?.complete||!preview.naturalWidth)return;
 try{sessionStorage.setItem(OPENING_KEY,'1')}catch{}
 const root=document.createElement('div');root.className='opening-restored';root.setAttribute('aria-hidden','true');
 for(const side of ['left','right']){
  const panel=document.createElement('div');panel.className='opening-restored-panel opening-restored-'+side;
  const img=document.createElement('img');img.src=SOURCE;img.alt='';img.draggable=false;panel.append(img);root.append(panel);
 }
 const sign=document.createElement('div');sign.className='opening-restored-sign';
 const brand=document.querySelector('header a.brand');sign.textContent=brand?.getAttribute('aria-label')||'BAZAR';
 const tagline=brand?.querySelector('small')?.textContent;if(tagline){const small=document.createElement('small');small.textContent=tagline;sign.append(small)}
 root.append(sign);document.body.append(root);
 let timer;const dismiss=()=>{clearTimeout(timer);root.remove();document.removeEventListener('pointerdown',dismiss,true);document.removeEventListener('keydown',dismiss,true);document.removeEventListener('wheel',dismiss,true)};
 // Pointer-events:none + an immediate dismiss if anyone starts shopping; keyboard is never trapped.
 document.addEventListener('pointerdown',dismiss,{capture:true,passive:true,once:true});
 document.addEventListener('keydown',dismiss,{capture:true,once:true});
 document.addEventListener('wheel',dismiss,{capture:true,passive:true,once:true});
 timer=setTimeout(dismiss,1080);
}
