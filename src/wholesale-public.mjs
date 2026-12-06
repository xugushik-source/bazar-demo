// «ОПТ» (owner 05.12): the public part — what the storefront may know about the wholesale tree. A leaf module (no imports from the shop),
// so that the catalogue can use it without import cycles. Purchase prices, markups and stock flags never come through here.
const parse=(s,d)=>{try{return JSON.parse(s)}catch{return d}};
export const logoUrl=id=>id?'/api/ws/image?id='+encodeURIComponent(id):null;
export async function wsPublic(db){
 try{
  const [c,m,b]=await Promise.all([
   db.prepare('SELECT id,names,sort,image,parent_id FROM ws_categories WHERE active=1 ORDER BY sort,id').all(),
   db.prepare('SELECT id,names,country,logo,sort FROM ws_manufacturers WHERE active=1 ORDER BY sort,id').all(),
   db.prepare('SELECT id,manufacturer_id,names,logo,sort FROM ws_brands WHERE active=1 ORDER BY sort,id').all()]);
  return {
   categories:c.results.map(r=>({id:r.id,names:parse(r.names,{}),sort:r.sort,image:logoUrl(r.image),parent_id:r.parent_id||null})),
   manufacturers:m.results.map(r=>({id:r.id,names:parse(r.names,{}),country:r.country||null,logo:logoUrl(r.logo),sort:r.sort})),
   brands:b.results.map(r=>({id:r.id,manufacturer_id:r.manufacturer_id||null,names:parse(r.names,{}),logo:logoUrl(r.logo),sort:r.sort}))};
 }catch{return {categories:[],manufacturers:[],brands:[]}}   // a database from before the migration: no wholesale yet
}
export async function wsImage(db,id){
 const r=await db.prepare('SELECT mime,data FROM ws_images WHERE id=?').bind(String(id||'').slice(0,80)).first();
 if(!r)return null;return {mime:r.mime,bytes:Uint8Array.from(atob(r.data),c=>c.charCodeAt(0))};
}
