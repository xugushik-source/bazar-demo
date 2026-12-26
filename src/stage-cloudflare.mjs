// Staging-only entry point: no cron, no public access, no live contact/payment bindings.
import app from './cloudflare.mjs';
import {constant} from './security.mjs';
const host='bazar-dispatch-v2-test.xugushik.workers.dev';
const marker='dispatch-v2-isolated-20261226';
const privateHeaders={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive'};
function deny(text,status=503,extra={}){return new Response(text,{status,headers:{...privateHeaders,...extra}})}
export default {async fetch(req,env,ctx){
  const password=env.BAZAR_OWNER_PASSWORD;
  if(new URL(req.url).hostname!==host||typeof password!=='string'||password.length<24)return deny('Private BAZAR staging is not configured');
  const auth=req.headers.get('Authorization')||'';
  if(!constant(auth,'Basic '+btoa('bazar-test:'+password)))return deny('Private BAZAR test',401,{'WWW-Authenticate':'Basic realm="BAZAR TEST", charset="UTF-8"'});
  let safe;
  try{safe=(await env.DB.prepare("SELECT value FROM app_config WHERE key='staging-only-db'").first())?.value===marker;}catch{}
  if(!safe)return deny('Isolated test database is not initialized');
  // Allow only the staging DB, assets, origin and owner settings. No live integrations.
  const stage={DB:env.DB,ASSETS:env.ASSETS,BAZAR_OWNER_EMAIL:env.BAZAR_OWNER_EMAIL,BAZAR_OWNER_PASSWORD:password,BAZAR_PUBLIC_ORIGIN:'https://'+host};
  const r=await app.fetch(req,stage,ctx);
  const headers=new Headers(r.headers);for(const [k,v] of Object.entries(privateHeaders))headers.set(k,v);
  return new Response(r.body,{status:r.status,statusText:r.statusText,headers});
}};
