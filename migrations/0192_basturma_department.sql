-- Owner 22.12: all retail and wholesale basturma/sujuk, regardless of supplier,
-- in a dedicated department; the restaurant platter stays on the restaurant menu.
INSERT INTO categories(id,names,sort) VALUES(
  'basturma','{"ru":"Бастурма и суджук","hy":"Բաստուրմա և սուջուխ","ka":"ბასტურმა და სუჯუხი"}',13)
ON CONFLICT(id) DO NOTHING;
UPDATE categories SET names='{"ru":"Колбасы и деликатесы","hy":"Երշիկ և մսային դելիկատեսներ","ka":"ძეხვეული და დელიკატესები"}' WHERE id='deli';
INSERT INTO ws_categories(id,names,sort,parent_id) VALUES(
  'basturma','{"ru":"Бастурма и суджук","hy":"Բաստուրմա և սուջուխ","ka":"ბასტურმა და სუჯუხი"}',7,'meatprod')
ON CONFLICT(id) DO NOTHING;
UPDATE products SET category='basturma',version=version+1
WHERE category='deli' AND id IN ('akhalkalaki--anto_basturma','akhalkalaki--anto_sujuk','akhalkalaki--koba_beef_sliced','akhalkalaki--koba_pork_sliced','akhalkalaki--bayazet_033','akhalkalaki--bayazet_034','akhalkalaki--mado_6611','akhalkalaki--mado_4112');
UPDATE products SET profile=json_set(profile,'$.ws.category_id','basturma'),version=version+1
WHERE category='opt' AND json_extract(profile,'$.ws.category_id')<>'basturma' AND id IN
('akhalkalaki--ws_anto_basturma','akhalkalaki--ws_anto_sujuk','akhalkalaki--ws_koba_beef_sliced','akhalkalaki--ws_koba_pork_sliced','akhalkalaki--ws_bayazet_033','akhalkalaki--ws_bayazet_034','akhalkalaki--ws_mado_6611','akhalkalaki--ws_mado_4112');
-- Persist the corrected minimum order amounts already approved and updated on production.
UPDATE products SET profile=json_set(profile,'$.minimum_g',1000),version=version+1
WHERE vendor_id='akhalkalaki-koba' AND category='basturma' AND json_extract(profile,'$.mode')='WEIGHED' AND json_extract(profile,'$.minimum_g')<>1000;
UPDATE products SET profile=json_set(profile,'$.minimum_g',3000,'$.ws.min',3),version=version+1
WHERE vendor_id='akhalkalaki-koba' AND category='opt' AND json_extract(profile,'$.ws.category_id')='basturma' AND json_extract(profile,'$.mode')='WEIGHED' AND (json_extract(profile,'$.minimum_g')<>3000 OR json_extract(profile,'$.ws.min')<>3);
UPDATE products SET profile=json_set(profile,'$.ws.min',3),version=version+1
WHERE vendor_id='akhalkalaki-koba' AND id='akhalkalaki--ws_anto_sujuk' AND json_extract(profile,'$.ws.min')<>3;
INSERT INTO app_config(key,value) VALUES('catalog-rev','basturma-department-0192')
ON CONFLICT(key) DO UPDATE SET value=excluded.value;
