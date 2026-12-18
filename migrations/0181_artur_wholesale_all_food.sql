-- Artur Farmanyan: add the missing orderable non-alcoholic retail assortment to opt.
-- Copy confirmed cost, name, original art and currently free stock; never rewrite existing offers.
INSERT INTO ws_categories(id,names,sort,parent_id) VALUES
 ('artur-dairy','{"ru":"Молочные продукты","hy":"Կաթնամթերք","ka":"რძის პროდუქტები"}',3,'artur-food'),
 ('artur-belarus','{"ru":"Белорусские продукты","hy":"Բելառուսական մթերք","ka":"ბელარუსული პროდუქტები"}',4,'artur-food'),
 ('artur-seafood','{"ru":"Рыба и морепродукты","hy":"Ձուկ և ծովամթերք","ka":"თევზი და ზღვის პროდუქტები"}',5,'artur-food'),
 ('artur-pantry','{"ru":"Бакалея","hy":"Բակալեա","ka":"ბაკალეა"}',7,'artur-food'),
 ('artur-preserves','{"ru":"Соленья и консервация","hy":"Թթու և պահածոներ","ka":"მწნილი და კონსერვები"}',8,'artur-food'),
 ('artur-drinks','{"ru":"Безалкогольные напитки","hy":"Ոչ ալկոհոլային ըմպելիքներ","ka":"უალკოჰოლო სასმელები"}',9,'artur-food')
ON CONFLICT(id) DO NOTHING;

UPDATE ws_categories SET names='{"ru":"Артур Фарманян","hy":"Արթուր Ֆարմանյան","ka":"არტურ ფარმანიანი"}'
 WHERE id='artur-food';
-- Keep the established sweets URL, its Sorini card, and the unchanged flat price of 36 GEL/kg.
UPDATE ws_categories SET parent_id='artur-food',sort=6,
 names='{"ru":"Конфеты и сладости","hy":"Կոնֆետներ և քաղցրավենիք","ka":"კანფეტები და ტკბილეული"}'
 WHERE id='ws-sweets' AND parent_id IN ('grocery','artur-food');

INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active)
WITH seafood(id) AS (VALUES ('artur_crayfish_1kg'),('artur_octopus'),('artur_octopus_kg'),
 ('artur_salmon_steak'),('artur_shrimp_king'),('artur_shrimp_vanoni')),
 candidates AS (
 SELECT p.*, json_extract(p.profile,'$.mode') AS mode,
        CASE WHEN s.id IS NOT NULL THEN 'artur-seafood'
             WHEN p.category='sweets' THEN 'ws-sweets'
             WHEN p.category='alcohol' THEN 'artur-drinks'
             WHEN p.category='frozen' THEN 'artur-poultry'
             ELSE 'artur-'||p.category END AS dest,
        CASE WHEN p.category='frozen' AND json_extract(p.profile,'$.mode')='WEIGHED' THEN 10 ELSE 5 END AS minimum
 FROM products p LEFT JOIN seafood s ON p.id='akhalkalaki--'||s.id
 WHERE p.vendor_id='akhalkalaki-artur' AND p.active=1 AND p.cost>0 AND p.price>0
   AND p.id<>'akhalkalaki--artur_soreni'
   AND (p.category IN ('sweets','belarus','dairy','deli','drinks','frozen','pantry','preserves')
        OR p.id='akhalkalaki--artur_baltika_0')
   AND json_extract(p.profile,'$.mode') IN ('WEIGHED','WHOLE_BY_WEIGHT','EACH','FIXED_PACK','BUNCH')
)
SELECT 'akhalkalaki--ws_'||substr(id,instr(id,'--')+2),vendor_id,names,'opt',art,
       json_set(
         CASE WHEN mode='WEIGHED' THEN json_set(json_remove(profile,'$.bulk'),'$.minimum_g',minimum*1000,'$.order_step_g',1000)
              ELSE json_remove(profile,'$.bulk') END,
         '$.ws',json_object('category_id',dest,'min',minimum,'step',1,
         'unit',CASE WHEN mode='WEIGHED' THEN 'kg' ELSE 'each' END,'retail_category',category)
       ),
       ((cost*107+999)/1000)*10,cost,stock-reserved,1
FROM candidates WHERE 1
ON CONFLICT(id) DO NOTHING;

INSERT INTO ws_products(product_id,markup_bps,stock_known,round_tetri)
SELECT id,700,1,10 FROM products
WHERE vendor_id='akhalkalaki-artur' AND category='opt' AND json_extract(profile,'$.ws.retail_category') IS NOT NULL
ON CONFLICT(product_id) DO NOTHING;

-- Keep any existing temporary/permanent "not in stock" signal for each newly copied row.
INSERT INTO day_closures(product_id,day,vendor_id,closed_by,at)
SELECT copy.id,d.day,d.vendor_id,d.closed_by,d.at
FROM day_closures d JOIN products copy ON copy.id='akhalkalaki--ws_'||substr(d.product_id,instr(d.product_id,'--')+2)
WHERE d.vendor_id='akhalkalaki-artur' AND copy.vendor_id=d.vendor_id
 AND json_extract(copy.profile,'$.ws.retail_category') IS NOT NULL
 AND d.day IN (date('now','+4 hours'),'9999-12-31')
ON CONFLICT(product_id,day) DO NOTHING;

INSERT INTO app_config(key,value) VALUES('catalog-rev','artur-wholesale-all-0181')
ON CONFLICT(key) DO UPDATE SET value=excluded.value;
