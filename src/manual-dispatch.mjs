// Rollout switch. Disabled by default: existing production jobs and historical orders are untouched.
// Set app_config manual-dispatch-v2=1 on an isolated database to test the owner-led flow.
export async function manualDispatch(db,order=null){
 const enabled=(await db.prepare("SELECT value FROM app_config WHERE key='manual-dispatch-v2'").first())?.value==='1';
 if(!enabled||!order)return enabled;
 // The cutover timestamp is set only on the production rollout. Existing orders preserve their original workflow.
 if(typeof order.manual_dispatch==='boolean')return order.manual_dispatch;
 const cutoff=(await db.prepare("SELECT value FROM app_config WHERE key='manual-dispatch-started-at'").first())?.value;
 return !cutoff||!order.created_at||order.created_at>=cutoff;
}
// Exact retail weights only for loose produce. Whole-by-weight products and wholesale keep their existing profile.
export function manualRetailProfile(profile,category,enabled){if(!enabled||profile?.mode!=='WEIGHED'||profile.ws||!['fruit','vegetables','herbs','berries'].includes(category))return profile;return {...profile,minimum_g:1,order_step_g:1,suggested_order_g:1000,exact_order_weight:true,tolerance_bps:0,tolerance_cap_g:0};}
