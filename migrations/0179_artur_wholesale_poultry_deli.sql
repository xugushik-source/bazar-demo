-- Artur: current deli and frozen poultry/trotter offers, using their own purchase costs and existing photography.
INSERT INTO ws_categories(id,names,sort,parent_id) VALUES
 ('artur-food','{"ru":"Деликатесы и заморозка","hy":"Մսային նրբահամ ուտեստներ և սառեցված մթերք","ka":"დელიკატესები და გაყინული პროდუქტები"}',7,NULL),
 ('artur-deli','{"ru":"Колбасы и деликатесы","hy":"Երշիկներ և նրբահամ ուտեստներ","ka":"ძეხვეული და დელიკატესები"}',1,'artur-food'),
 ('artur-poultry','{"ru":"Замороженная птица и мясо","hy":"Սառեցված թռչնամիս և միս","ka":"გაყინული ფრინველის ხორცი და ხორცი"}',2,'artur-food')
ON CONFLICT(id) DO NOTHING;

INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active)
WITH frozen(id,qty,by_weight) AS (
 VALUES ('artur_chicken_fillet',10,1),('artur_chicken_legs',10,1),('artur_chicken_wings',10,1),
        ('artur_chicken_super_frango',5,0),('artur_chicken_whole_qualiko',5,0),('artur_chicken_whole_yellow',5,0),
        ('artur_turkey_fillet_stasin',10,1),('artur_turkey_whole_stasin',2,0),('artur_quail_2',5,0),
        ('artur_kiev_cutlets',5,0),('artur_pork_trotters',5,1)
), src AS (
 SELECT p.*,
        CASE WHEN p.category='deli' THEN 'artur-deli' ELSE 'artur-poultry' END AS ws_cat,
        COALESCE(f.qty,5) AS min_qty,
        COALESCE(f.by_weight,json_extract(p.profile,'$.mode') IN ('WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED')) AS by_weight
 FROM products p
 LEFT JOIN frozen f ON p.id='akhalkalaki--'||f.id
 WHERE p.vendor_id='akhalkalaki-artur' AND p.active=1
   AND (p.category='deli' OR (p.category='frozen' AND f.id IS NOT NULL))
   AND json_extract(p.profile,'$.mode') IN ('WEIGHED','WHOLE_BY_WEIGHT','EACH','FIXED_PACK','BUNCH')
)
SELECT 'akhalkalaki--ws_'||substr(id,instr(id,'--')+2),vendor_id,names,'opt',art,
       json_set(
        CASE WHEN by_weight THEN json_object('mode','WEIGHED','policy_version',1,'minimum_g',min_qty*1000,
                      'order_step_g',1000,'tolerance_bps',1000,'tolerance_cap_g',1000000)
             ELSE profile END,
        '$.ws',json_object('category_id',ws_cat,'min',min_qty,'step',1,'unit',CASE WHEN by_weight THEN 'kg' ELSE 'each' END)
       ),
       COALESCE((cost*107+99)/100,0),cost,1000000,1
FROM src WHERE 1
ON CONFLICT(id) DO NOTHING;

INSERT INTO ws_products(product_id,markup_bps,round_tetri)
SELECT id,700,1 FROM products WHERE vendor_id='akhalkalaki-artur'
  AND json_extract(profile,'$.ws.category_id') IN ('artur-deli','artur-poultry')
ON CONFLICT(product_id) DO NOTHING;

-- Keep old item IDs for order history. Artur's current frozen SKU replaces the Amos listing.
UPDATE products SET active=0,version=version+1
WHERE vendor_id='akhalkalaki-amo' AND active=1
  AND id IN ('akhalkalaki--pork_trotters','akhalkalaki--ws_amo_pork_trotters')
  AND EXISTS(SELECT 1 FROM products WHERE id='akhalkalaki--artur_pork_trotters' AND vendor_id='akhalkalaki-artur' AND active=1);

INSERT INTO app_config(key,value) VALUES('catalog-rev','artur-wholesale-0179')
ON CONFLICT(key) DO UPDATE SET value=excluded.value;
