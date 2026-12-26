// Rollout switch. Disabled by default: existing production jobs and historical orders are untouched.
// Set app_config manual-dispatch-v2=1 on an isolated database to test the owner-led flow.
export async function manualDispatch(db){return (await db.prepare("SELECT value FROM app_config WHERE key='manual-dispatch-v2'").first())?.value==='1'}
// Exact retail weights only for loose produce. Whole-by-weight products and wholesale keep their existing profile.
export function manualRetailProfile(profile,category,enabled){if(!enabled||profile?.mode!=='WEIGHED'||profile.ws||!['fruit','vegetables','herbs','berries'].includes(category))return profile;return {...profile,minimum_g:1,order_step_g:1,suggested_order_g:1000,exact_order_weight:true,tolerance_bps:0,tolerance_cap_g:0};}
