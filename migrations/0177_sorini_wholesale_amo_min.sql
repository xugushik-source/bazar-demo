-- 17 December: a separate Sorini wholesale card, 33 + 3 GEL/kg, from 10 kg.
-- No change to the retail offer, its image, or its supplier's retail cost.
ALTER TABLE ws_products ADD COLUMN flat_markup_minor INTEGER CHECK(flat_markup_minor IS NULL OR flat_markup_minor>=0);

INSERT INTO ws_categories(id,names,sort,parent_id)
VALUES('ws-sweets',json_object('ru','Сладости','hy','Քաղցրավենիք','ka','ტკბილეული'),2,'grocery')
ON CONFLICT(id) DO NOTHING;

INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active)
SELECT 'akhalkalaki--ws_sorini',p.vendor_id,p.names,'opt',p.art,
       json_set(p.profile,'$.minimum_g',10000,'$.order_step_g',1000,
         '$.ws',json_object('category_id','ws-sweets','min',10,'step',1,'unit','kg')),3600,3300,1000000,1
FROM products p
WHERE p.id='akhalkalaki--artur_soreni' AND p.active=1 AND json_extract(p.profile,'$.mode')='WEIGHED'
ON CONFLICT(id) DO NOTHING;

INSERT INTO ws_products(product_id,flat_markup_minor,round_tetri)
SELECT id,300,1 FROM products WHERE id='akhalkalaki--ws_sorini'
ON CONFLICT(product_id) DO NOTHING;

-- Amo: meat and semi-finished products only, with kilogram checkout.
-- Retain previously quoted SKU units in order history: the 250 g cuts get new weight SKUs.
UPDATE products
SET profile=json_set(profile,'$.minimum_g',10000,'$.ws.min',10),version=version+1
WHERE vendor_id='akhalkalaki-amo'
  AND json_extract(profile,'$.ws.category_id')='amo-meat'
  AND json_extract(profile,'$.mode')='WEIGHED' AND json_extract(profile,'$.minimum_g')<10000;

INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active)
SELECT p.id||'_kg',p.vendor_id,json_set(p.names,
        '$.ru',replace(json_extract(p.names,'$.ru'),'штука 250 г','порции по 250 г'),
        '$.hy',replace(json_extract(p.names,'$.hy'),'հատ 250 գ','250 գ-անոց բաժիններ'),
        '$.ka',replace(json_extract(p.names,'$.ka'),'ცალი 250 გ','250 გ-იანი ულუფები')),
       'opt',p.art,
       json_object('mode','WEIGHED','policy_version',1,'minimum_g',3000,'order_step_g',1000,
         'tolerance_bps',1000,'tolerance_cap_g',1000000,'ws',
         json_object('category_id','amo-meat','min',3,'step',1,'unit','kg')),
       (4*p.cost*107+99)/100,4*p.cost,1000000,1
FROM products p
WHERE p.vendor_id='akhalkalaki-amo'
  AND p.id IN ('akhalkalaki--ws_amo_cutlet_beef_pork_each','akhalkalaki--ws_amo_lyulya_beef_pork_each','akhalkalaki--ws_amo_lyulya_chicken_each')
  AND json_extract(p.names,'$.ru') LIKE '%250 г%' AND p.cost>0
ON CONFLICT(id) DO NOTHING;

INSERT INTO ws_products(product_id,markup_bps,round_tetri)
SELECT id,700,1 FROM products WHERE vendor_id='akhalkalaki-amo' AND id GLOB 'akhalkalaki--ws_amo_*_each_kg'
ON CONFLICT(product_id) DO NOTHING;

UPDATE products SET active=0,version=version+1
WHERE vendor_id='akhalkalaki-amo' AND active=1
  AND json_extract(profile,'$.ws.category_id')='amo-meat'
  AND id NOT IN (
    'akhalkalaki--ws_amo_beef_bone_in','akhalkalaki--ws_amo_beef_boneless','akhalkalaki--ws_amo_beef_mince',
    'akhalkalaki--ws_amo_pork_bone_in','akhalkalaki--ws_amo_pork_boneless','akhalkalaki--ws_amo_pork_loin',
    'akhalkalaki--ws_amo_pork_mince','akhalkalaki--ws_amo_shashlik_bone','akhalkalaki--ws_amo_shashlik_loin',
    'akhalkalaki--ws_amo_shashlik_pork','akhalkalaki--ws_amo_kupaty','akhalkalaki--ws_amo_cutlet_beef_pork_each_kg',
    'akhalkalaki--ws_amo_lyulya_beef_pork_each_kg','akhalkalaki--ws_amo_lyulya_chicken_each_kg'
  );

INSERT INTO app_config(key,value) VALUES('catalog-rev','sorini-amo-min-0177')
ON CONFLICT(key) DO UPDATE SET value=excluded.value;
