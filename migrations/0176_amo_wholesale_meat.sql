-- Amo meat only, a standalone wholesale department. Use the current recorded
-- purchase cost, names, photo and sell-by-weight policy; never alter retail rows.
-- Plant the first offer at +7%, rounded UP to one tetri, with unknown stock.
-- Initial minimums are 3 kg or 4 pieces (unless the source has a higher minimum).
-- Whole lamb/piglet are request-only; existing pet bones keep their explicit name.
INSERT INTO ws_categories(id,names,sort)
VALUES('amo-meat',json_object('ru','Опт мяса','hy','Մսի մեծածախ վաճառք','ka','ხორცის საბითუმო გაყიდვა'),3)
ON CONFLICT(id) DO NOTHING;

INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock)
SELECT 'akhalkalaki--ws_amo_' || substr(p.id,length('akhalkalaki--')+1),p.vendor_id,p.names,'opt',p.art,
       CASE json_extract(p.profile,'$.mode')
         WHEN 'WEIGHED' THEN json_set(p.profile,
           '$.minimum_g',max(3000,coalesce(json_extract(p.profile,'$.minimum_g'),0)),
           '$.order_step_g',1000,
           '$.ws',json_object('category_id','amo-meat','min',max(3000,coalesce(json_extract(p.profile,'$.minimum_g'),0))/1000,
             'step',1,'unit','kg','brand_id',null,'manufacturer_id',null,'volume',''))
         ELSE json_set(p.profile,'$.ws',
           json_object('category_id','amo-meat','min',4,'step',1,
             'brand_id',null,'manufacturer_id',null,'volume',''))
       END,
       (p.cost*107+99)/100,p.cost,1000000
FROM products p
JOIN vendors v ON v.id=p.vendor_id AND v.active=1
WHERE p.vendor_id='akhalkalaki-amo' AND p.category='meat' AND p.active=1
  AND p.id GLOB 'akhalkalaki--*'
  AND p.cost>0 AND json_extract(p.profile,'$.mode') IN ('WEIGHED','EACH')
ON CONFLICT(id) DO NOTHING;

INSERT INTO ws_products(product_id,markup_bps,round_tetri,stock_known)
SELECT id,700,1,0 FROM products
WHERE id GLOB 'akhalkalaki--ws_amo_*' AND vendor_id='akhalkalaki-amo'
  AND json_extract(profile,'$.ws.category_id')='amo-meat'
ON CONFLICT(product_id) DO NOTHING;

-- The old combined heading still contains only fish; do not move or modify its offers.
UPDATE ws_categories SET names=json_object('ru','Рыба','hy','Ձուկ','ka','თევზი'),version=version+1
WHERE id='fresh' AND NOT EXISTS(SELECT 1 FROM ws_categories WHERE parent_id='fresh' AND id<>'fish');

INSERT INTO app_config(key,value) VALUES('catalog-rev','amo-wholesale-0176')
ON CONFLICT(key) DO UPDATE SET value=excluded.value;
