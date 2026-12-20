-- New product, retail by net weight and wholesale by whole heads with the
-- same agreed price per kilogram. The actual supplier name stays private.
INSERT INTO vendors(id,city_id,names,active)
SELECT 'akhalkalaki-dairy-02','akhalkalaki','{"ru":"Базар","hy":"Բազար","ka":"ბაზარი"}',1
WHERE EXISTS(SELECT 1 FROM cities WHERE id='akhalkalaki')
ON CONFLICT(id) DO NOTHING;
INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active)
SELECT 'akhalkalaki--sheep_cheese','akhalkalaki-dairy-02',
  '{"ru":"Сыр овечий","hy":"Ոչխարի պանիր","ka":"ცხვრის ყველი"}',
  'dairy','cheese/sheep-cheese',
  '{"mode":"WEIGHED","policy_version":1,"minimum_g":1000,"order_step_g":100,"tolerance_bps":1000,"tolerance_cap_g":1000000}',
  6000,NULL,1000000,1
WHERE EXISTS(SELECT 1 FROM vendors WHERE id='akhalkalaki-dairy-02')
ON CONFLICT(id) DO NOTHING;
INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active)
SELECT 'akhalkalaki--ws_sheep_cheese','akhalkalaki-dairy-02',
  '{"ru":"Сыр овечий, целая головка 14–16 кг","hy":"Ոչխարի պանիր, ամբողջ գլուխը՝ 14–16 կգ","ka":"ცხვრის ყველი, მთლიანი თავი 14–16 კგ"}',
  'opt','cheese/sheep-cheese',
  '{"mode":"WHOLE_BY_WEIGHT","policy_version":1,"ranges":[{"id":"head-14-16kg","min_g":14000,"estimate_g":15000,"max_g":16000}],"ws":{"category_id":"cheese","min":1,"step":1}}',
  5000,NULL,1000000,1
WHERE EXISTS(SELECT 1 FROM vendors WHERE id='akhalkalaki-dairy-02')
ON CONFLICT(id) DO NOTHING;
INSERT INTO ws_products(product_id,stock_known)
SELECT 'akhalkalaki--ws_sheep_cheese',0
WHERE EXISTS(SELECT 1 FROM products WHERE id='akhalkalaki--ws_sheep_cheese')
ON CONFLICT(product_id) DO NOTHING;
INSERT INTO app_config(key,value) VALUES('catalog-rev','sheep-cheese-0187')
ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE value<>excluded.value;
