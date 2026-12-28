// First-paint market opening. The early HTML displays it immediately, while the normal catalogue renders independently.
const WINTER_START=Date.parse('2026-12-28T20:00:00Z');
const WINTER_END=Date.parse('2027-01-07T20:00:00Z'); // midnight in Georgia, 8 January
export const OPENING_HOLD_MS=1200, OPENING_SLIDE_MS=1050, OPENING_CLEANUP_MS=1100;
export function winterDecorActive(at=Date.now()) { return at>=WINTER_START&&at<WINTER_END; }
export function openingEligible(url,{reduced=false,seen=false,saveData=false}={}) {
 const u=new URL(url,'https://store.example');
 return !reduced&&!seen&&!saveData&&!u.hash.replace(/^#/,'')&&!['cat','q','opt','order','review','token'].some(k=>u.searchParams.has(k));
}
export function openingPhoto(at=Date.now()){return winterDecorActive(at)?'./media/bazar-opening-market-winter.webp':'./media/bazar-opening-market.jpg'}
export function openingDelay({now,start,firstPaint,imageReady}){
 return Math.max(0,OPENING_HOLD_MS-(now-Math.max(start||0,firstPaint||0,imageReady||0)));
}
let attempted=false;
function season(){document.documentElement.toggleAttribute('data-winter-decor',winterDecorActive())}
if(typeof document!=='undefined'){
 season();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)season()});
}
export function enhanceStorefront(){
 if(typeof document==='undefined')return;
 season();
 if(attempted)return;attempted=true;
 const root=document.getElementById('opening-restored');
 if(!root||!document.documentElement.hasAttribute('data-market-opening'))return;
 // The renderer calls here only once the actual shop exists: never slide onto a loading skeleton.
 const brand=document.querySelector('header a.brand');
 const heading=root.querySelector('.opening-restored-sign b');if(heading&&brand)heading.textContent=brand.getAttribute('aria-label')||heading.textContent;
 const tagline=root.querySelector('.opening-restored-sign small');const ownTagline=brand?.querySelector('small')?.textContent;if(tagline&&ownTagline)tagline.textContent=ownTagline;
 let timer;const dismiss=()=>{clearTimeout(timer);root.remove();document.documentElement.removeAttribute('data-market-opening');document.removeEventListener('pointerdown',dismiss,true);document.removeEventListener('keydown',dismiss,true);document.removeEventListener('wheel',dismiss,true)};
 // The overlay never catches clicks. A visitor can dismiss it instantly by shopping or pressing a key.
 document.addEventListener('pointerdown',dismiss,{capture:true,passive:true,once:true});
 document.addEventListener('keydown',dismiss,{capture:true,once:true});
 document.addEventListener('wheel',dismiss,{capture:true,passive:true,once:true});
 const begin=()=>{if(!root.isConnected)return;root.classList.add('is-opening');timer=setTimeout(dismiss,OPENING_CLEANUP_MS)};
 // Count the hold from the first paint (or the already-visible embedded preview), not from the network request.
 const firstPaint=performance.getEntriesByName?.('first-contentful-paint')?.[0]?.startTime||0;
 const start=Number(root.dataset.start)||0;
 const imageReady=Number(root.dataset.imageReady)||0;
 timer=setTimeout(begin,openingDelay({now:performance.now(),start,firstPaint,imageReady}));
}
