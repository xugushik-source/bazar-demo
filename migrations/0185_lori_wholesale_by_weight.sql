-- Sell this cheese by weight at the same price per kilogram; leave retail untouched.
-- Old products recorded stock in one-kilo units; convert it to integer grams.
UPDATE products SET
 profile=json_set(profile,'$.mode','WEIGHED','$.minimum_g',4000,'$.order_step_g',100,
                  '$.tolerance_bps',0,'$.tolerance_cap_g',0,'$.ws.min',4,'$.ws.step',0.1,'$.ws.legacy_kg_count',1),
 stock=CASE WHEN (SELECT stock_known FROM ws_products WHERE product_id=products.id)=1 THEN stock*1000 ELSE 1000000 END,version=version+1
WHERE id='akhalkalaki--ws_jl_lori' AND vendor_id='akhalkalaki-javakheti-luga' AND category='opt'
  AND reserved=0 AND json_extract(profile,'$.mode')='EACH'
  AND json_extract(profile,'$.ws.category_id')='cheese' AND json_extract(profile,'$.ws.unit')='kg';
INSERT INTO app_config(key,value) VALUES('catalog-rev','lori-wholesale-by-weight-0185') ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE value<>excluded.value;
