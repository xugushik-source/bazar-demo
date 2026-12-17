-- КАРО: separate wholesale offers based on the active production retail assortment.
-- Select directly from D1: reuse the photos and latest stored purchase costs, not retail prices.
INSERT INTO ws_categories(id,names,sort,parent_id) VALUES
 ('karo-food','{"ru":"Овощи, фрукты и другие продукты","hy":"Բանջարեղեն, մրգեր և այլ մթերքներ","ka":"ბოსტნეული, ხილი და სხვა პროდუქტები"}',4,NULL),
 ('karo-veg','{"ru":"Овощи и зелень","hy":"Բանջարեղեն և կանաչի","ka":"ბოსტნეული და მწვანილი"}',1,'karo-food'),
 ('karo-fruit','{"ru":"Фрукты и ягоды","hy":"Մրգեր և հատապտուղներ","ka":"ხილი და კენკრა"}',2,'karo-food'),
 ('karo-nuts','{"ru":"Орехи и семечки","hy":"Ընկույզ և սերմեր","ka":"თხილეული და თესლები"}',3,'karo-food'),
 ('karo-dried','{"ru":"Сухофрукты и цукаты","hy":"Չրեր և շաքարապատ մրգեր","ka":"ჩირი და დაშაქრული ხილი"}',4,'karo-food'),
 ('karo-jars','{"ru":"Соленья и консервы","hy":"Թթուներ և պահածոներ","ka":"მწნილი და კონსერვები"}',5,'karo-food'),
 ('karo-grains','{"ru":"Крупы и бобовые","hy":"Ձավարեղեն և ընդեղեն","ka":"ბურღულეული და პარკოსნები"}',6,'karo-food'),
 ('karo-other','{"ru":"Другие продукты","hy":"Այլ մթերքներ","ka":"სხვა პროდუქტები"}',7,'karo-food')
ON CONFLICT(id) DO NOTHING;

INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active)
WITH karo AS (
 SELECT p.*,
   json_extract(p.profile,'$.mode') AS mode,
   json_extract(p.profile,'$.mode') IN ('WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED') AS by_weight,
   (p.category='candied' OR p.id LIKE '%candied%' OR json_extract(p.names,'$.ru') LIKE '%цукат%' OR json_extract(p.names,'$.ru') LIKE '%Цукат%') AS candied,
   CASE
    WHEN p.category IN ('dried','candied') OR lower(p.id) LIKE '%candied%' OR json_extract(p.names,'$.ru') LIKE '%цукат%' OR json_extract(p.names,'$.ru') LIKE '%Цукат%' THEN 'karo-dried'
    WHEN p.category='vegetables' THEN 'karo-veg'
    WHEN p.category IN ('fruit','berries') THEN 'karo-fruit'
    WHEN p.category='nuts' THEN 'karo-nuts'
    WHEN p.category='preserves' OR p.id LIKE '%_jar' THEN 'karo-jars'
    WHEN p.category='grains' THEN 'karo-grains'
    ELSE 'karo-other'
   END AS ws_cat
 FROM products p
 WHERE p.vendor_id='akhalkalaki-karo' AND p.active=1 AND json_extract(p.profile,'$.ws') IS NULL
   AND json_extract(p.profile,'$.mode') IN ('WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED','EACH','FIXED_PACK','BUNCH')
), offer AS (
 SELECT *,CASE
  WHEN ws_cat='karo-jars' AND NOT by_weight THEN 6
  WHEN NOT by_weight THEN 4
  WHEN candied THEN 1
  WHEN ws_cat IN ('karo-fruit','karo-veg') THEN 10
  ELSE 3 END AS min_qty
 FROM karo
)
SELECT 'akhalkalaki--ws_karo_'||substr(id,instr(id,'--')+2),vendor_id,names,'opt',art,
 json_set(
  CASE WHEN by_weight THEN json_object('mode','WEIGHED','policy_version',1,'minimum_g',min_qty*1000,'order_step_g',1000,'tolerance_bps',CASE WHEN ws_cat IN ('karo-veg','karo-fruit') THEN 2000 ELSE 1000 END,'tolerance_cap_g',1000000)
       WHEN mode='FIXED_PACK' THEN json_object('mode',mode,'policy_version',1,'declared_net_g',json_extract(profile,'$.declared_net_g'))
       ELSE json_object('mode',mode,'policy_version',1) END,
  '$.ws',json_object('category_id',ws_cat,'min',min_qty,'step',1,'unit',CASE WHEN by_weight THEN 'kg' ELSE 'each' END)
 ),
 COALESCE((cost*107+99)/100,0),cost,1000000,1
FROM offer WHERE 1
ON CONFLICT(id) DO NOTHING;

INSERT INTO ws_products(product_id,markup_bps,round_tetri)
SELECT id,700,1 FROM products WHERE vendor_id='akhalkalaki-karo' AND id GLOB 'akhalkalaki--ws_karo_*'
ON CONFLICT(product_id) DO NOTHING;

INSERT INTO app_config(key,value) VALUES('catalog-rev','karo-wholesale-0175')
ON CONFLICT(key) DO UPDATE SET value=excluded.value;
