-- Owner 22.12: Koba takes over Anto's assortment. Move current products,
-- not historical order lines/groups, balances, Telegram chats or accounts.
INSERT INTO vendors(id,city_id,names,open_minute,close_minute)
SELECT 'akhalkalaki-koba',city_id,'{"ru":"Коба","hy":"Կոբա","ka":"კობა"}',open_minute,close_minute
FROM vendors WHERE id='akhalkalaki-anto'
ON CONFLICT(id) DO NOTHING;

UPDATE products SET vendor_id='akhalkalaki-koba',version=version+1
WHERE vendor_id='akhalkalaki-anto'
AND EXISTS(SELECT 1 FROM vendors WHERE id='akhalkalaki-koba');

UPDATE products SET price=6500,cost=5000,version=version+1
WHERE vendor_id='akhalkalaki-koba' AND id='akhalkalaki--anto_basturma' AND (price<>6500 OR cost<>5000);

UPDATE products SET price=4000,cost=2000,
 names='{"ru":"Суджук · 400 г","hy":"Սուջուխ · 400 գ","ka":"სუჯუხი · 400 გ"}',
 profile='{"mode":"EACH","policy_version":1}',version=version+1
WHERE vendor_id='akhalkalaki-koba' AND id='akhalkalaki--anto_sujuk' AND
(price<>4000 OR cost<>2000 OR json_extract(names,'$.ru')<>'Суджук · 400 г' OR json_extract(profile,'$.mode')<>'EACH');

INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active)
SELECT 'akhalkalaki--koba_'||r.sku,'akhalkalaki-koba',r.names,'deli',r.art,
 '{"mode":"WEIGHED","policy_version":1,"minimum_g":500,"order_step_g":100,"tolerance_bps":1000,"tolerance_cap_g":200}',6500,5000,100000,1
FROM (
 SELECT 'beef_sliced' sku,'{"ru":"Бастурма из говяжьей ленивой мышцы, нарезка со специями","hy":"Տավարի փափկամսից բաստուրմա՝ կտրատած, համեմունքներով","ka":"საქონლის სუკის ბასტურმა, დაჭრილი სანელებლებით"}' names,'koba-beef-sliced' art
 UNION ALL SELECT 'pork_sliced','{"ru":"Бастурма из свиной ленивой мышцы, нарезка со специями","hy":"Խոզի փափկամսից բաստուրմա՝ կտրատած, համեմունքներով","ka":"ღორის სუკის ბასტურმა, დაჭრილი სანელებლებით"}','koba-pork-sliced'
) r WHERE EXISTS(SELECT 1 FROM vendors WHERE id='akhalkalaki-koba')
ON CONFLICT(id) DO NOTHING;

INSERT INTO products(id,vendor_id,names,category,art,profile,price,cost,stock,active)
SELECT 'akhalkalaki--ws_'||substr(id,instr(id,'--')+2),vendor_id,names,'opt',art,
 CASE WHEN id='akhalkalaki--anto_sujuk' THEN
 '{"mode":"EACH","policy_version":1,"ws":{"category_id":"sausage","min":4,"step":1,"unit":"each","retail_category":"deli"}}'
 ELSE '{"mode":"WEIGHED","policy_version":1,"minimum_g":5000,"order_step_g":1000,"tolerance_bps":1000,"tolerance_cap_g":200,"ws":{"category_id":"sausage","min":5,"step":1,"unit":"kg","retail_category":"deli"}}' END,
 CASE WHEN id='akhalkalaki--anto_sujuk' THEN 3000 ELSE 5500 END,cost,100000,1
FROM products WHERE vendor_id='akhalkalaki-koba'
 AND id IN ('akhalkalaki--anto_basturma','akhalkalaki--anto_sujuk','akhalkalaki--koba_beef_sliced','akhalkalaki--koba_pork_sliced')
ON CONFLICT(id) DO NOTHING;

INSERT INTO ws_products(product_id,markup_bps,round_tetri,stock_known)
SELECT id,CASE WHEN id='akhalkalaki--ws_anto_sujuk' THEN 5000 ELSE 1000 END,10,0 FROM products
WHERE vendor_id='akhalkalaki-koba' AND id IN ('akhalkalaki--ws_anto_basturma','akhalkalaki--ws_anto_sujuk','akhalkalaki--ws_koba_beef_sliced','akhalkalaki--ws_koba_pork_sliced')
ON CONFLICT(product_id) DO NOTHING;

INSERT INTO app_config(key,value) VALUES('catalog-rev','koba-deli-0191')
ON CONFLICT(key) DO UPDATE SET value=excluded.value;
