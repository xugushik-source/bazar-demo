// «ОПТ» (owner 05.12): the wholesale section — rules, prices and the first assortment (18 goods of «Бытовая химия»).
// Money is integer tetri. Purchase prices stay exactly as received (4,96 ₾ = 496); the sale price is the purchase price + 20 %, rounded to 10 tetri:
//   Math.round(purchase × 1.20 × 10) / 10 lari  ≡  Math.round(purchase × 12 / 100) × 10 tetri, done in integers (no floating point).
// The owner's table also lists the sale prices; the test checks that the formula gives exactly those.
export const WS_MIN=12,WS_STEP=1,WS_MAX=5000,WS_MARKUP_BPS=2000;
export const WS_STOCK_UNKNOWN=1000000;          // technical, never shown: stock is not known yet (ws_products.stock_known=0), so it does not limit an order
export const WS_VENDOR={id:'akhalkalaki-opt',city_id:'akhalkalaki',names:{ru:'ОПТ: поставщик уточняется',hy:'ՄԵԾԱԾԱԽ՝ մատակարարը կճշտվի',ka:'საბითუმო: მომწოდებელი დაზუსტდება'}};
export const WS_PSEUDO_CATEGORY={id:'opt',names:{ru:'ОПТ',hy:'ՄԵԾԱԾԱԽ',ka:'საბითუმო'},sort:990};
// The first seed (migration 0141, already live) was priced to the NEAREST 10 tetri; it must stay byte-identical, so it keeps this frozen rule. Everything else rounds UP (wsSalePrice).
const wsSeedPrice=(costTetri,markupBps=WS_MARKUP_BPS)=>Math.round(Math.round(costTetri)*(10000+markupBps)/100000)*10;
// Rounds UP: to 10 tetri, or to 50 tetri for a good with round=50 (the cognacs, Mado). Owner 09.12: «на закуп плюс 7 % должно быть» — never below
// the markup, so no more rounding to the nearest (it gave 5–6 % on small bottles).
// Migration 0149 (already live) was priced to the NEAREST 50 tetri; its generator keeps that frozen rule so it stays byte-identical. Prices now: 0164.
const wsNearest50Price=(costTetri,markupBps)=>Math.floor((Math.round(costTetri)*(10000+markupBps)+250000)/500000)*50;
export const wsSalePrice=(costTetri,markupBps=WS_MARKUP_BPS,round=null)=>round===50?Math.ceil(Math.round(costTetri)*(10000+markupBps)/500000)*50:Math.ceil(Math.round(costTetri)*(10000+markupBps)/100000)*10;
export const wsCategories=[{id:'chem',names:{ru:'Бытовая химия',hy:'Կենցաղային քիմիա',ka:'საყოფაცხოვრებო ქიმია'},sort:1}];
// Brands only; no manufacturer is confirmed for any of them (the field stays empty until the owner says), no logos, no countries.
export const wsBrands=[
 {id:'eagle',names:{ru:'Eagle',hy:'Eagle',ka:'Eagle'},sort:1},{id:'wc',names:{ru:'WC',hy:'WC',ka:'WC'},sort:2},{id:'luga',names:{ru:'Luga',hy:'Luga',ka:'Luga'},sort:3},
 {id:'domex',names:{ru:'Domex',hy:'Domex',ka:'Domex'},sort:4},{id:'krot',names:{ru:'Крот',hy:'Կրոտ',ka:'კროტი'},sort:5},{id:'belizna',names:{ru:'Белизна',hy:'Բելիզնա',ka:'ბელიზნა'},sort:6},
 {id:'luis',names:{ru:'Luis',hy:'Luis',ka:'Luis'},sort:7}];
// [key, ru, hy, ka, brand, volume, purchase (tetri), sale given by the owner (tetri)] — the hy/ka names are drafts for a native speaker to check.
export const wsProducts=[
 ['eagle_gel_spray','Eagle — чистящий гель с распылителем, 500 мл','Eagle — մաքրող գել ցողացիրով, 500 մլ','Eagle — საწმენდი გელი სპრეით, 500 მლ','eagle','500 мл',496,600],
 ['eagle_shower','Eagle — средство для душевых кабин, 500 мл','Eagle — լոգարանի խցիկների մաքրող միջոց, 500 մլ','Eagle — საშხაპე კაბინების საწმენდი, 500 მლ','eagle','500 мл',456,550],
 ['eagle_bathroom','Eagle — универсальное средство для ванной комнаты, 500 мл','Eagle — լոգասենյակի համընդհանուր մաքրող միջոց, 500 մլ','Eagle — აბაზანის უნივერსალური საწმენდი, 500 მლ','eagle','500 мл',456,550],
 ['eagle_pump_platinum','Eagle Pump Platinum — гипоаллергенное средство для мытья посуды, 1 л','Eagle Pump Platinum — հիպոալերգենային սպասք լվանալու միջոց, 1 լ','Eagle Pump Platinum — ჰიპოალერგიული ჭურჭლის სარეცხი, 1 ლ','eagle','1 л',576,690],
 ['wc_gel_white','WC — отбеливающий гель для унитазов, белый, 500 г','WC — զուգարանակոնքի սպիտակեցնող գել, սպիտակ, 500 գ','WC — უნიტაზის გამათეთრებელი გელი, თეთრი, 500 გ','wc','500 г',188,230],
 ['wc_gel_blue','WC — отбеливающий гель для унитазов, синий, 500 г','WC — զուգարանակոնքի սպիտակեցնող գել, կապույտ, 500 գ','WC — უნიტაზის გამათეთრებელი გელი, ლურჯი, 500 გ','wc','500 г',188,230],
 ['luga_degreaser','Luga — средство для удаления жира, 500 мл','Luga — ճարպահանող միջոց, 500 մլ','Luga — ცხიმის მოსაცილებელი საშუალება, 500 მლ','luga','500 мл',320,380],
 ['domex_white','Domex — чистящее средство, белое, 750 мл','Domex — մաքրող միջոց, սպիտակ, 750 մլ','Domex — საწმენდი საშუალება, თეთრი, 750 მლ','domex','750 мл',196,240],
 ['domex_blue','Domex — чистящее средство, синее, 750 мл','Domex — մաքրող միջոց, կապույտ, 750 մլ','Domex — საწმენდი საშუალება, ლურჯი, 750 მლ','domex','750 мл',196,240],
 ['krot_red_600','Крот — средство для прочистки труб, красное, 600 г','Կրոտ — խողովակների մաքրման միջոց, կարմիր, 600 գ','კროტი — მილების გამწმენდი, წითელი, 600 გ','krot','600 г',256,310],
 ['krot_1200','Крот — средство для прочистки труб, 1,2 кг','Կրոտ — խողովակների մաքրման միջոց, 1,2 կգ','კროტი — მილების გამწმენდი, 1,2 კგ','krot','1,2 кг',424,510],
 ['luga_starch','Luga — жидкое средство для подкрахмаливания белья, 400 г','Luga — սպիտակեղենի օսլայման հեղուկ միջոց, 400 գ','Luga — თეთრეულის გასახამებელი თხევადი საშუალება, 400 გ','luga','400 г',120,140],
 ['belizna_new','Белизна New, 1 л','Բելիզնա New, 1 լ','ბელიზნა New, 1 ლ','belizna','1 л',132,160],
 ['belizna','Белизна, 1 л','Բելիզնա, 1 լ','ბელიზნა, 1 ლ','belizna','1 л',156,190],
 ['mastika_cream','Мастика кремообразная, 250 г','Կրեմանման մաստիկա, 250 գ','კრემისებური მასტიკა, 250 გ',null,'250 г',348,420],
 ['eagle_mastika','Eagle — жидкая мастика, 500 мл','Eagle — հեղուկ մաստիկա, 500 մլ','Eagle — თხევადი მასტიკა, 500 მლ','eagle','500 мл',340,410],
 ['eagle_mastika_laminate','Eagle — жидкая мастика для ламината, 500 мл','Eagle — հեղուկ մաստիկա լամինատի համար, 500 մլ','Eagle — თხევადი მასტიკა ლამინატისთვის, 500 მლ','eagle','500 мл',340,410],
 ['luis_glass','Luis — средство для мытья стёкол, голубое, 675 мл','Luis — ապակու լվացման միջոց, երկնագույն, 675 մլ','Luis — მინის სარეცხი საშუალება, ცისფერი, 675 მლ','luis','675 мл',184,220]];
export const wsProductId=key=>'akhalkalaki--ws_'+key;
// The public profile of a wholesale product: how it is sold (minimum, step) and where it sits in the tree. No prices, no markup, no stock.
export const wsProfile=({category_id,brand_id,manufacturer_id,volume,min=WS_MIN,step=WS_STEP,unit})=>({mode:'EACH',policy_version:1,ws:{min,step,category_id,brand_id:brand_id||null,manufacturer_id:manufacturer_id||null,volume:volume||'',...(unit?{unit}:{})}});
const s=x=>"'"+String(x).replaceAll("'","''")+"'",j=o=>s(JSON.stringify(o));
export function wholesaleSeedSql(){
 const v=WS_VENDOR,c=WS_PSEUDO_CATEGORY;
 return [
  `INSERT INTO vendors(id,city_id,names) SELECT ${s(v.id)},${s(v.city_id)},${j(v.names)} WHERE EXISTS(SELECT 1 FROM cities WHERE id=${s(v.city_id)}) ON CONFLICT(id) DO NOTHING;`,
  `INSERT INTO categories(id,names,sort,active) VALUES(${s(c.id)},${j(c.names)},${c.sort},1) ON CONFLICT(id) DO NOTHING;`,
  ...wsCategories.map(x=>`INSERT INTO ws_categories(id,names,sort) VALUES(${s(x.id)},${j(x.names)},${x.sort}) ON CONFLICT(id) DO NOTHING;`),
  ...wsBrands.map(x=>`INSERT INTO ws_brands(id,names,sort) VALUES(${s(x.id)},${j(x.names)},${x.sort}) ON CONFLICT(id) DO NOTHING;`),
  `INSERT INTO app_config(key,value) VALUES('ws-markup-bps','${WS_MARKUP_BPS}') ON CONFLICT(key) DO NOTHING;`,
  ...wsProducts.flatMap(([key,ru,hy,ka,brand,volume,cost])=>[
   `INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) SELECT ${s(wsProductId(key))},${s(v.id)},${j({ru,hy,ka})},${s(c.id)},'ws/placeholder',${j(wsProfile({category_id:'chem',brand_id:brand,volume}))},${wsSeedPrice(cost)},${cost},${WS_STOCK_UNKNOWN} WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(v.id)}) ON CONFLICT(id) DO NOTHING;`,
   `INSERT INTO ws_products(product_id) SELECT ${s(wsProductId(key))} WHERE EXISTS(SELECT 1 FROM products WHERE id=${s(wsProductId(key))}) ON CONFLICT(product_id) DO NOTHING;`])];
}

// Owner 05.12: «Eagle» is only what he named as Eagle — the name is not put before every product, and the mastics are not Eagle.
// Migration 0142 renames the five goods and clears the brand of the two mastics; the first seed (0141) stays as it was.
export const wsRenames=[
 ['eagle_gel_spray','Чистящий гель с распылителем, 500 мл','Մաքրող գել ցողացիրով, 500 մլ','საწმენდი გელი სპრეით, 500 მლ',false],
 ['eagle_shower','Средство для душевых кабин, 500 мл','Լոգարանի խցիկների մաքրող միջոց, 500 մլ','საშხაპე კაბინების საწმენდი, 500 მლ',false],
 ['eagle_bathroom','Универсальное средство для ванной комнаты, 500 мл','Լոգասենյակի համընդհանուր մաքրող միջոց, 500 մլ','აბაზანის უნივერსალური საწმენდი, 500 მლ',false],
 ['eagle_mastika','Жидкая мастика, 500 мл','Հեղուկ մաստիկա, 500 մլ','თხევადი მასტიკა, 500 მლ',true],
 ['eagle_mastika_laminate','Жидкая мастика для ламината, 500 мл','Հեղուկ մաստիկա լամինատի համար, 500 մլ','თხევადი მასტიკა ლამინატისთვის, 500 მლ',true]];
export const wholesaleRenameSql=()=>wsRenames.map(([key,ru,hy,ka,noBrand])=>`UPDATE products SET names=${j({ru,hy,ka})}${noBrand?`,profile=json_set(profile,'$.ws.brand_id',NULL)`:''} WHERE id=${s(wsProductId(key))};`);
// Owner 05.12: «Luga как средство для удаления жира надо удалить» — taken off sale (hidden, not deleted from the database, so old orders keep their line). Migration 0143.
export const wsRemoved=['luga_degreaser'];
export const wholesaleRemoveSql=()=>wsRemoved.map(key=>`UPDATE products SET active=0 WHERE id=${s(wsProductId(key))};`);
// Owner 05.12: photos for six goods; a card for the Krot powder (no price yet, so it cannot be ordered: price 0, cost unknown); «Luis» is «Luys» on the label.
export const wsPhotoKeys=['mastika_cream','krot_1200','krot_red_600','krot_powder','eagle_mastika','luis_glass'];
export const wsPowder=['krot_powder','Крот — порошок для прочистки труб','Կրոտ — խողովակների մաքրման փոշի','კროტი — მილების გამწმენდი ფხვნილი','krot',''];
export const wsLuys={brand:{ru:'Luys',hy:'Luys',ka:'Luys'},name:{ru:'Luys — средство для мытья стёкол, голубое, 675 мл',hy:'Luys — ապակու լվացման միջոց, երկնագույն, 675 մլ',ka:'Luys — მინის სარეცხი საშუალება, ცისფერი, 675 მლ'}};
export const wholesalePhotosSql=()=>{const [key,ru,hy,ka,brand,volume]=wsPowder;return [
 ...wsPhotoKeys.filter(k=>k!==key).map(k=>`UPDATE products SET art=${s('ws/'+k)} WHERE id=${s(wsProductId(k))};`),
 `UPDATE products SET names=${j(wsLuys.name)} WHERE id=${s(wsProductId('luis_glass'))};`,
 `UPDATE ws_brands SET names=${j(wsLuys.brand)} WHERE id='luis';`,
 `INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) SELECT ${s(wsProductId(key))},${s(WS_VENDOR.id)},${j({ru,hy,ka})},${s(WS_PSEUDO_CATEGORY.id)},${s('ws/'+key)},${j(wsProfile({category_id:'chem',brand_id:brand,volume}))},0,NULL,${WS_STOCK_UNKNOWN} WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(WS_VENDOR.id)}) ON CONFLICT(id) DO NOTHING;`,
 `INSERT INTO ws_products(product_id) SELECT ${s(wsProductId(key))} WHERE EXISTS(SELECT 1 FROM products WHERE id=${s(wsProductId(key))}) ON CONFLICT(product_id) DO NOTHING;`]};
// Owner 05.12 (later): the Luga bottle is the starch, the yellow Eagle bottle is the laminate mastic, and the «Синька» 400 ml is a good of its own (a card without a price, like the Krot powder).
export const wsPhoto2Keys=['luga_starch','eagle_mastika_laminate','sinka'];
export const wsSinka=['sinka','Синька для белья, 400 мл','Սպիտակեղենի կապույտ, 400 մլ','თეთრეულის ლურჯი (სინკა), 400 მლ','','400 мл'];
export const wholesalePhotos2Sql=()=>{const [key,ru,hy,ka,brand,volume]=wsSinka;return [
 ...wsPhoto2Keys.filter(k=>k!==key).map(k=>`UPDATE products SET art=${s('ws/'+k)} WHERE id=${s(wsProductId(k))};`),
 `INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) SELECT ${s(wsProductId(key))},${s(WS_VENDOR.id)},${j({ru,hy,ka})},${s(WS_PSEUDO_CATEGORY.id)},${s('ws/'+key)},${j(wsProfile({category_id:'chem',brand_id:brand||null,volume}))},0,NULL,${WS_STOCK_UNKNOWN} WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(WS_VENDOR.id)}) ON CONFLICT(id) DO NOTHING;`,
 `INSERT INTO ws_products(product_id) SELECT ${s(wsProductId(key))} WHERE EXISTS(SELECT 1 FROM products WHERE id=${s(wsProductId(key))}) ON CONFLICT(product_id) DO NOTHING;`]};
// Owner 05.12 (later): the 400 ml Синька costs 1,20 GEL at purchase; the price follows the usual rule (cost x markup, 10 tetri).
export const wsSinkaCost=120;
export const wholesaleSinkaCostSql=()=>[`UPDATE products SET cost=${wsSinkaCost},price=${wsSalePrice(wsSinkaCost)} WHERE id=${s(wsProductId('sinka'))};`];
// Owner 05.12 (later): the sale price is rounded UP to 10 tetri. Goods that were priced by the earlier rounding are re-priced from their purchase price (own markup kept, else the general one).
export const wholesaleCeilPriceSql=()=>[`UPDATE products SET price=((cost*(10000+COALESCE((SELECT w.markup_bps FROM ws_products w WHERE w.product_id=products.id),(SELECT CAST(value AS INTEGER) FROM app_config WHERE key='ws-markup-bps'),${WS_MARKUP_BPS}))+99999)/100000)*10 WHERE id IN (SELECT product_id FROM ws_products) AND cost IS NOT NULL AND cost>0;`];
// Owner 06.12: the Domochem catalogue (the supplier's own photos and labels). The brand is spelled EGLE and DOMOX on the bottles; eleven goods get their catalogue photo; the gas-stove gel is an anti-grease gel.
export const wsCatalogueKeys=['eagle_gel_spray','eagle_shower','eagle_bathroom','eagle_pump_platinum','wc_gel_white','wc_gel_blue','domex_white','domex_blue','belizna','belizna_new','mastika_cream'];
export const wsCatalogueGel=['Гель-антижир для плит, с распылителем, 500 мл','Յուղահեռացնող գել սալօջախների համար, ցողացիրով, 500 մլ','ანტიცხიმი გელი ქურისთვის, სპრეით, 500 მლ'];
export const wsEgleKeys=['wc_gel_white','wc_gel_blue','mastika_cream','eagle_mastika','eagle_mastika_laminate'];
const wsSpell=t=>t.replaceAll('Eagle','EGLE').replaceAll('Domex','Domox');
export const wholesaleCatalogueSql=()=>[
 ...wsCatalogueKeys.map(k=>`UPDATE products SET art=${s('ws/'+k)} WHERE id=${s(wsProductId(k))};`),
 `UPDATE products SET names=${j({ru:wsCatalogueGel[0],hy:wsCatalogueGel[1],ka:wsCatalogueGel[2]})} WHERE id=${s(wsProductId('eagle_gel_spray'))};`,
 ...['eagle_pump_platinum','domex_white','domex_blue'].map(k=>{const [,ru,hy,ka]=wsProducts.find(p=>p[0]===k);return `UPDATE products SET names=${j({ru:wsSpell(ru),hy:wsSpell(hy),ka:wsSpell(ka)})} WHERE id=${s(wsProductId(k))};`}),
 ...[['eagle','EGLE'],['domex','Domox']].map(([id,n])=>`UPDATE ws_brands SET names=${j({ru:n,hy:n,ka:n})} WHERE id=${s(id)};`),
 // owner 06.12: the WC gels and the three mastics are EGLE too (the bottles say so); the empty brand «WC» goes
 ...wsEgleKeys.map(k=>`UPDATE products SET profile=json_set(profile,'$.ws.brand_id','eagle') WHERE id=${s(wsProductId(k))};`),
 `DELETE FROM ws_brands WHERE id='wc' AND NOT EXISTS(SELECT 1 FROM products WHERE json_extract(profile,'$.ws.brand_id')='wc');`,
 // the supplier is Гарри Виликович, who also supplies the cognacs: the wholesale goods move from the placeholder vendor to him (staff only; a customer never sees a vendor name)
 `UPDATE products SET vendor_id='akhalkalaki-garri' WHERE vendor_id=${s(WS_VENDOR.id)} AND id IN (SELECT product_id FROM ws_products) AND EXISTS(SELECT 1 FROM vendors WHERE id='akhalkalaki-garri');`];
// Owner 06.12: the cognacs of Гарри Виликович in ОПТ — his purchase prices, +7 %, rounded to the nearest 50 tetri (by the rules of arithmetic); the smallest order is one box, 6 bottles.
// The tree: category «Коньяки» → the producer's brand (Арарат, Ной) → its whole range.
export const WS_COGNAC_MARKUP=700,WS_COGNAC_ROUND=50,WS_COGNAC_MIN=6;
export const wsCognacCategory={id:'cognac',names:{ru:'Коньяки',hy:'Կոնյակներ',ka:'კონიაკები'},sort:2};
export const wsCognacBrands=[{id:'ararat',names:{ru:'Арарат',hy:'Արարատ',ka:'არარატი'},sort:8},{id:'noy',names:{ru:'Ной',hy:'Նոյ',ka:'ნოი'},sort:9}];
const wsCognacName=([ru,hy,ka],years,vol,gl)=>[
 `${ru}${years?` ${years} ${years===3?'года':'лет'}`:''}${vol?`, ${vol} л`:''}${gl?` + ${gl} ${gl===1?'стакан':gl<5?'стакана':'стаканов'}`:''}`,
 `${hy}${years?` ${years} տարի`:''}${vol?`, ${vol} լ`:''}${gl?` + ${gl} բաժակ`:''}`,
 `${ka}${years?` ${years} წელი`:''}${vol?`, ${vol} ლ`:''}${gl?` + ${gl} ჭიქა`:''}`];
const wsAraratLines={ararat:['Арарат','Արարատ','არარატი'],ani:['Ани','Անի','ანი'],akhtamar:['Ахтамар','Ախթամար','ახთამარი'],vaspurakan:['Васпуракан','Վասպուրական','ვასპურაკანი'],nairi:['Наири','Նաիրի','ნაირი'],dvin:['Двин','Դվին','დვინი'],otbornyi:['Отборный','Ընտիր','შერჩეული'],armenia:['Армения','Հայաստան','სომხეთი'],
 apricot:['Арарат «Абрикос»','Արարատ «Ծիրան»','არარატი „გარგარი“'],coffee:['Арарат «Кофе»','Արարատ «Սուրճ»','არარატი „ყავა“'],aznavour:['Шарль Азнавур','Շառլ Ազնավուր','შარლ აზნავური'],erebuni:['Эребуни','Էրեբունի','ერებუნი']};
// [key, line, years, volume (l), glasses, purchase in tetri] — as the owner wrote them; no volume is invented where he gave none
export const wsAraratList=[
 ['ararat_3_050','ararat',3,'0,5',0,3100],['ararat_3_070','ararat',3,'0,7',0,4400],['ararat_5_005','ararat',5,'0,05',0,1000],['ararat_5_020','ararat',5,'0,2',0,2200],['ararat_5_050','ararat',5,'0,5',0,4500],['ararat_5_070','ararat',5,'0,7',0,5700],['ararat_5_100','ararat',5,'1',0,8000],['ararat_5_070_g3','ararat',5,'0,7',3,8500],
 ['ani_005','ani',0,'0,05',0,1100],['ani_050','ani',0,'0,5',0,6000],['ani_070_g2','ani',0,'0,7',2,13000],
 ['akhtamar_005','akhtamar',0,'0,05',0,1700],['akhtamar_020','akhtamar',0,'0,2',0,3400],['akhtamar_050','akhtamar',0,'0,5',0,8800],['akhtamar_070','akhtamar',0,'0,7',0,11000],['akhtamar_070_g2','akhtamar',0,'0,7',2,15500],
 ['vaspurakan_050','vaspurakan',0,'0,5',0,20000],['vaspurakan_070','vaspurakan',0,'0,7',0,22000],
 ['nairi_050','nairi',0,'0,5',0,26000],['nairi_070','nairi',0,'0,7',0,31500],['nairi_070_g2','nairi',0,'0,7',2,36000],
 ['dvin_070','dvin',0,'0,7',0,23000],['otbornyi_070','otbornyi',0,'0,7',0,14000],['armenia_070','armenia',0,'0,7',0,15000],
 ['ararat_apricot','apricot',0,'0,7',0,5800],['ararat_coffee','coffee',0,'0,7',0,5800],['aznavour','aznavour',0,'0,7',0,63000],['erebuni_30','erebuni',30,'0,7',0,200000]];
export const wsNoyLines=[
 ['gift',['Подарочный','Նվերային','სასაჩუქრე'],[[3,2700],[5,3780],[7,5850],[10,6750]]],
 ['araspel',['Араспел','Առասպել','არასპელი'],[[3,2700],[5,3780],[7,5850]]],
 ['classic',['Классик','Կլասիկ','კლასიკი'],[[7,5850],[10,6750],[15,10350],[20,15750]]],
 ['traditional',['Традиционный','Ավանդական','ტრადიციული'],[[3,2700],[5,3780],[7,5850],[10,6750]]]];
// [key, ru, hy, ka, cost, brand, volume]
export const wsCognacs=[
 ...wsAraratList.map(([key,line,years,vol,gl,cost])=>[key,...wsCognacName(wsAraratLines[line],years,vol,gl),cost,'ararat',vol?vol+' л':'']),
 ...wsNoyLines.flatMap(([line,[ru,hy,ka],list])=>list.map(([stars,cost])=>[`noy_${line}_${stars}`,`Коньяк «Ной ${ru}» ${stars} ${stars===3?'года':'лет'}`,`Կոնյակ «Նոյ ${hy}» ${stars} տարի`,`კონიაკი „ნოი ${ka}“ ${stars} წელი`,cost,'noy','']))];
// Photos (owner 06.12: found on the internet; one shot per line, used for every size of the line). A good without an entry keeps the placeholder.
export const wsCognacArt={ararat_3_050:'ararat3',ararat_3_070:'ararat3',ararat_5_005:'ararat5',ararat_5_020:'ararat5',ararat_5_050:'ararat5',ararat_5_070:'ararat5',ararat_5_100:'ararat5',ararat_5_070_g3:'ararat5',ani_005:'ani',ani_050:'ani',ani_070_g2:'ani',
 akhtamar_005:'akhtamar',akhtamar_020:'akhtamar',akhtamar_050:'akhtamar',akhtamar_070:'akhtamar',akhtamar_070_g2:'akhtamar',vaspurakan_050:'vaspurakan',vaspurakan_070:'vaspurakan',nairi_050:'nairi',nairi_070:'nairi',nairi_070_g2:'nairi',dvin_070:'dvin',
 ararat_apricot:'apricot',ararat_coffee:'coffee',aznavour:'aznavour',erebuni_30:'erebuni',noy_classic_7:'noy_classic7',noy_classic_10:'noy_classic10',noy_araspel_5:'noy_araspel5',noy_araspel_7:'noy_araspel7'};
export const wholesaleCognacSql=()=>[
 `INSERT INTO ws_categories(id,names,sort) VALUES(${s(wsCognacCategory.id)},${j(wsCognacCategory.names)},${wsCognacCategory.sort}) ON CONFLICT(id) DO NOTHING;`,
 ...wsCognacBrands.map(b=>`INSERT INTO ws_brands(id,names,sort) VALUES(${s(b.id)},${j(b.names)},${b.sort}) ON CONFLICT(id) DO NOTHING;`),
 ...wsCognacs.flatMap(([key,ru,hy,ka,cost,brand,volume])=>[
  `INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) SELECT ${s(wsProductId(key))},'akhalkalaki-garri',${j({ru,hy,ka})},${s(WS_PSEUDO_CATEGORY.id)},${s(wsCognacArt[key]?'ws/cog_'+wsCognacArt[key]:'ws/placeholder')},${j(wsProfile({category_id:wsCognacCategory.id,brand_id:brand,volume,min:WS_COGNAC_MIN}))},${wsNearest50Price(cost,WS_COGNAC_MARKUP)},${cost},${WS_STOCK_UNKNOWN} WHERE EXISTS(SELECT 1 FROM vendors WHERE id='akhalkalaki-garri') ON CONFLICT(id) DO NOTHING;`,
  `INSERT INTO ws_products(product_id,markup_bps,round_tetri) SELECT ${s(wsProductId(key))},${WS_COGNAC_MARKUP},${WS_COGNAC_ROUND} WHERE EXISTS(SELECT 1 FROM products WHERE id=${s(wsProductId(key))}) ON CONFLICT(product_id) DO NOTHING;`])];
// Owner 06.12: second batch of cognac photos (shop pages); each shows the age printed on the label, so Gift 10 and Traditional 10 keep the placeholder until a matching shot is found.
export const wsCognacArt2={noy_gift_3:'noy_gift3',noy_gift_5:'noy_gift5',noy_gift_7:'noy_gift7',noy_traditional_3:'noy_trad3',noy_traditional_5:'noy_trad5',noy_traditional_7:'noy_trad7',noy_araspel_3:'noy_araspel3',noy_classic_15:'noy_classic15',noy_classic_20:'noy_classic20'};
export const wholesaleCognacArt2Sql=()=>Object.entries(wsCognacArt2).map(([k,a])=>`UPDATE products SET art=${s('ws/cog_'+a)} WHERE id=${s(wsProductId(k))};`);
// Owner 06.12: rainbow trout in wholesale — bought at 16 ₾/kg from Рафо Вови, sold at 17 ₾/kg, from 10 kg in 1 kg steps (the quantity is kilograms: profile.ws.unit='kg'). Delivery is paid like every wholesale order.
export const WS_TROUT={key:'trout_rainbow',vendor:'akhalkalaki-rafo-vovi',names:['Форель радужная','Ծիածանափայլ իշխան','ცისარտყელა კალმახი'],cost:1600,markup:625,min:10,step:1,art:'trout-rainbow'};
export const wsFishCategory={id:'fish',names:{ru:'Рыба',hy:'Ձուկ',ka:'თევზი'},sort:3};
export const wholesaleTroutSql=()=>{const t=WS_TROUT,id=s(wsProductId(t.key));return [
 `INSERT INTO ws_categories(id,names,sort) VALUES(${s(wsFishCategory.id)},${j(wsFishCategory.names)},${wsFishCategory.sort}) ON CONFLICT(id) DO NOTHING;`,
 `INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) SELECT ${id},${s(t.vendor)},${j({ru:t.names[0],hy:t.names[1],ka:t.names[2]})},${s(WS_PSEUDO_CATEGORY.id)},${s(t.art)},${j(wsProfile({category_id:wsFishCategory.id,volume:'',min:t.min,step:t.step,unit:'kg'}))},${wsSalePrice(t.cost,t.markup)},${t.cost},${WS_STOCK_UNKNOWN} WHERE EXISTS(SELECT 1 FROM vendors WHERE id=${s(t.vendor)}) ON CONFLICT(id) DO NOTHING;`,
 `INSERT INTO ws_products(product_id,markup_bps) SELECT ${id},${t.markup} WHERE EXISTS(SELECT 1 FROM products WHERE id=${id}) ON CONFLICT(product_id) DO NOTHING;`]};
// Owner 06.12: the tree has three levels — group → category → brand. Бытовая химия sits in «Хозтовары», Коньяки in «Крепкие алкогольные напитки» (vodka will join them), Рыба in «Рыба, мясо свежее» (fresh meat will join it). The goods keep their category ids (chem, cognac, fish), so old links keep working.
export const wsGroups=[
 {id:'household',names:{ru:'Хозтовары',hy:'Տնտեսական ապրանքներ',ka:'სამეურნეო საქონელი'},sort:1,children:['chem']},
 {id:'strong',names:{ru:'Крепкие алкогольные напитки',hy:'Ուժեղ ալկոհոլային խմիչքներ',ka:'ძლიერი ალკოჰოლური სასმელები'},sort:2,children:['cognac']},
 {id:'fresh',names:{ru:'Рыба, мясо свежее',hy:'Թարմ ձուկ և միս',ka:'თევზი და ახალი ხორცი'},sort:3,children:['fish']}];
export const wholesaleTreeSql=()=>[
 'ALTER TABLE ws_categories ADD COLUMN parent_id TEXT;',
 ...wsGroups.map(g=>`INSERT INTO ws_categories(id,names,sort) VALUES(${s(g.id)},${j(g.names)},${g.sort}) ON CONFLICT(id) DO NOTHING;`),
 ...wsGroups.flatMap(g=>g.children.map(c=>`UPDATE ws_categories SET parent_id=${s(g.id)},sort=1 WHERE id=${s(c)};`))];

// Owner 06.12: the supplier of the Ararat cognacs is Amo; Noy and the household chemistry stay with Garri. Customers never see vendor names.
export const wholesaleCognacVendorSql=()=>[`UPDATE products SET vendor_id='akhalkalaki-amo' WHERE id IN (${wsCognacs.filter(c=>c[5]==='ararat').map(c=>s(wsProductId(c[0]))).join(',')}) AND EXISTS(SELECT 1 FROM vendors WHERE id='akhalkalaki-amo');`];
// Owner 06.12: three photos sent by the owner — Ararat Armenia 10, Ararat Otbornyi 7, Noy Gift 10 (the gift box).
export const wsCognacArt3={armenia_070:'ararat_armenia',otbornyi_070:'ararat_otbor',noy_gift_10:'noy_gift10'};
export const wholesaleCognacArt3Sql=()=>Object.entries(wsCognacArt3).map(([k,a])=>`UPDATE products SET art=${s('ws/cog_'+a)} WHERE id=${s(wsProductId(k))};`);
// Owner 06.12: ALL the goods of Мадо go to ОПТ (40). Alcohol: brandy (Арташат, Царь Хосров) joins «Коньяки» as brands, vodka is its own category «Водка». Sausages and snacks get the group «Колбасы и мясные деликатесы», the energy drink and the khash their own groups. Names, photos and the purchase price are taken from the retail cards of the same goods; one rule for all (owner): +7 %, rounded to the nearest 50 tetri, from a box of 6, step 1. Retail is untouched.
export const WS_MADO_VENDOR='akhalkalaki-mado';
export const wsMadoGroups=[
 {id:'meatprod',names:{ru:'Колбасы и мясные деликатесы',hy:'Երշիկներ և մսային դելիկատեսներ',ka:'ძეხვეული და ხორცის დელიკატესები'},sort:4,children:[
  {id:'sausage',names:{ru:'Колбасы',hy:'Երշիկներ',ka:'ძეხვი'},sort:1},{id:'frankfurters',names:{ru:'Сосиски',hy:'Նրբերշիկներ',ka:'სოსისი'},sort:2},
  {id:'snacks',names:{ru:'Снеки и джерки',hy:'Նախուտեստներ և ջերկի',ka:'სნექები და ჯერკი'},sort:3},{id:'sliced',names:{ru:'Нарезка',hy:'Կտրատած',ka:'ჭრილი'},sort:4}]},
 {id:'softdrinks',names:{ru:'Безалкогольные напитки',hy:'Ոչ ալկոհոլային ըմպելիքներ',ka:'უალკოჰოლო სასმელები'},sort:5,children:[{id:'energy',names:{ru:'Энергетики',hy:'Էներգետիկ ըմպելիքներ',ka:'ენერგეტიკები'},sort:1}]},
 {id:'grocery',names:{ru:'Бакалея и консервы',hy:'Նպարեղեն և պահածոներ',ka:'ბაკალეა და კონსერვები'},sort:6,children:[{id:'canned',names:{ru:'Консервы и готовые блюда',hy:'Պահածոներ և պատրաստի ուտեստներ',ka:'კონსერვები და მზა კერძები'},sort:1}]}];
export const wsVodkaCategory={id:'vodka',names:{ru:'Водка',hy:'Օղի',ka:'არაყი'},sort:2,parent:'strong'};
export const wsMadoBrands=[
 {id:'artashat',names:{ru:'Арташат',hy:'Արտաշատ',ka:'არტაშატი'},sort:10},{id:'khosrov',names:{ru:'Царь Хосров',hy:'Խոսրով Արքա',ka:'მეფე ხოსროვი'},sort:11},
 {id:'gubernator',names:{ru:'Губернатор',hy:'Գուբեռնատոր',ka:'გუბერნატორი'},sort:12},{id:'druzhba',names:{ru:'Дружба',hy:'Դրուժբա',ka:'დრუჟბა'},sort:13},{id:'piton',names:{ru:'Питон',hy:'Պիտոն',ka:'პიტონი'},sort:14},
 {id:'atenk',names:{ru:'Атенк',hy:'Ատենք',ka:'ატენკი'},sort:15},{id:'gandzasar',names:{ru:'Гандзасар',hy:'Գանձասար',ka:'განძასარი'},sort:16},{id:'mush',names:{ru:'Муш',hy:'Մուշ',ka:'მუში'},sort:17},
 {id:'adrenaline',names:{ru:'Adrenaline Rush',hy:'Adrenaline Rush',ka:'Adrenaline Rush'},sort:18},{id:'vana',names:{ru:'VANA Food',hy:'VANA Food',ka:'VANA Food'},sort:19}];
// [retail key, brand (null = none), category]
export const wsMadoGoods=[["mado_artashat10_050","artashat","cognac"],["mado_artashat5_050","artashat","cognac"],["mado_artashat7_050","artashat","cognac"],["mado_druzhba_050","druzhba","vodka"],["mado_druzhba_classic_050","druzhba","vodka"],["mado_gubernator_050","gubernator","vodka"],["mado_gubernator_070","gubernator","vodka"],["mado_gubernator_collection_050","gubernator","vodka"],["mado_gubernator_exclusive_050","gubernator","vodka"],["mado_piton_050","piton","vodka"],["mado_tsar_khosrov7_050","khosrov","cognac"],["mado_158","atenk","frankfurters"],["mado_159","atenk","frankfurters"],["mado_164","atenk","frankfurters"],["mado_3512","atenk","snacks"],["mado_3513","atenk","snacks"],["mado_372","gandzasar","sausage"],["mado_373","gandzasar","sausage"],["mado_3791","mush","sausage"],["mado_3801","mush","sausage"],["mado_406","gandzasar","sausage"],["mado_407","gandzasar","sausage"],["mado_4112","atenk","sliced"],["mado_416","gandzasar","sausage"],["mado_4292","mush","sausage"],["mado_442","mush","sausage"],["mado_451",null,"sausage"],["mado_453",null,"sausage"],["mado_455",null,"sausage"],["mado_479",null,"sausage"],["mado_480",null,"sausage"],["mado_486",null,"sausage"],["mado_543","atenk","snacks"],["mado_549","atenk","snacks"],["mado_625","atenk","snacks"],["mado_6611","atenk","sliced"],["mado_722","atenk","snacks"],["mado_728","atenk","snacks"],["mado_adrenaline_025","adrenaline","energy"],["mado_vana_khash","vana","canned"]];
export const wholesaleMadoSql=()=>[
 `INSERT INTO ws_categories(id,names,sort,parent_id) VALUES(${s(wsVodkaCategory.id)},${j(wsVodkaCategory.names)},${wsVodkaCategory.sort},${s(wsVodkaCategory.parent)}) ON CONFLICT(id) DO NOTHING;`,
 ...wsMadoGroups.flatMap(g=>[`INSERT INTO ws_categories(id,names,sort) VALUES(${s(g.id)},${j(g.names)},${g.sort}) ON CONFLICT(id) DO NOTHING;`,...g.children.map(c=>`INSERT INTO ws_categories(id,names,sort,parent_id) VALUES(${s(c.id)},${j(c.names)},${c.sort},${s(g.id)}) ON CONFLICT(id) DO NOTHING;`)]),
 ...wsMadoBrands.map(b=>`INSERT INTO ws_brands(id,names,sort) VALUES(${s(b.id)},${j(b.names)},${b.sort}) ON CONFLICT(id) DO NOTHING;`),
 ...wsMadoGoods.flatMap(([key,brand,cat])=>[
  `INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock) SELECT ${s(wsProductId(key))},${s(WS_MADO_VENDOR)},r.names,${s(WS_PSEUDO_CATEGORY.id)},r.art,${j(wsProfile({category_id:cat,brand_id:brand,volume:'',min:WS_COGNAC_MIN}))},((r.cost*${10000+WS_COGNAC_MARKUP}+250000)/500000)*50,r.cost,${WS_STOCK_UNKNOWN} FROM products r WHERE r.id=${s('akhalkalaki--'+key)} AND r.vendor_id=${s(WS_MADO_VENDOR)} AND r.cost>0 ON CONFLICT(id) DO NOTHING;`,
  `INSERT INTO ws_products(product_id,markup_bps,round_tetri) SELECT ${s(wsProductId(key))},${WS_COGNAC_MARKUP},${WS_COGNAC_ROUND} WHERE EXISTS(SELECT 1 FROM products WHERE id=${s(wsProductId(key))}) ON CONFLICT(product_id) DO NOTHING;`])];
// Owner 06.12: «розницу спрячь, оставь только опт» — Мадо was switched off on 04.12 (0137); it is switched on again so that its wholesale goods show, and its retail goods are hidden (active=0, nothing deleted: prices and settlements stay). To bring the retail back: UPDATE products SET active=1 WHERE vendor_id='akhalkalaki-mado' AND category<>'opt';
export const wholesaleMadoOnSql=()=>[
 `UPDATE products SET active=0 WHERE vendor_id=${s(WS_MADO_VENDOR)} AND category<>${s(WS_PSEUDO_CATEGORY.id)};`,
 `UPDATE vendors SET active=1 WHERE id=${s(WS_MADO_VENDOR)};`];
// Owner 09.12: «на все должно быть 7 % в опте» — every wholesale good is its purchase price +7 %, rounded up; new goods get 7 % too.
export const WS_MARKUP_ALL=700;
export function wsSevenSql(){return [`INSERT INTO app_config(key,value) VALUES('ws-markup-bps','${WS_MARKUP_ALL}') ON CONFLICT(key) DO UPDATE SET value=excluded.value;`,
 `UPDATE ws_products SET markup_bps=${WS_MARKUP_ALL};`,
 `UPDATE products SET price=CASE WHEN (SELECT round_tetri FROM ws_products w WHERE w.product_id=products.id)=50 THEN ((cost*${10000+WS_MARKUP_ALL}+499999)/500000)*50 ELSE ((cost*${10000+WS_MARKUP_ALL}+99999)/100000)*10 END WHERE cost IS NOT NULL AND cost>0 AND id IN (SELECT product_id FROM ws_products);`]}
