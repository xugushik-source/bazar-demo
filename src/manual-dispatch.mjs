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
// Exact retail weights for loose produce. Owner 27.12: new loose retail fruit
// orders start at 500 g, while exact input remains available in single grams.
// Historical quotes are retained separately and never change during weighing.
export function manualRetailProfile(profile,category,enabled,{retainMinimum=false}={}){
 if(profile?.mode!=='WEIGHED'||profile.ws)return profile;
 const fruit=category==='fruit';
 if(!enabled){
  if(!fruit||retainMinimum||profile.minimum_g>=500)return profile;
  const step=profile.order_step_g||1,min=profile.minimum_g||1;
  return {...profile,minimum_g:min+Math.ceil((500-min)/step)*step};
 }
 if(!['fruit','vegetables','herbs','berries'].includes(category))return profile;
 return {...profile,minimum_g:fruit?(retainMinimum?profile.minimum_g:500):1,order_step_g:1,suggested_order_g:1000,exact_order_weight:true,tolerance_bps:0,tolerance_cap_g:0};
}
