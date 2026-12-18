-- КАРО: 5 kg for fruit and vegetables; 2 kg for nuts and seeds. Keep piece/pack and other categories unchanged.
UPDATE products
SET profile=json_set(profile,'$.ws.min',CASE json_extract(profile,'$.ws.category_id') WHEN 'karo-nuts' THEN 2 ELSE 5 END,
  '$.minimum_g',CASE json_extract(profile,'$.ws.category_id') WHEN 'karo-nuts' THEN 2000 ELSE 5000 END),version=version+1
WHERE vendor_id='akhalkalaki-karo' AND category='opt'
  AND json_extract(profile,'$.mode')='WEIGHED' AND json_extract(profile,'$.ws.unit')='kg'
  AND json_extract(profile,'$.ws.category_id') IN ('karo-fruit','karo-veg','karo-nuts')
  AND (json_extract(profile,'$.ws.min') IS NOT CASE json_extract(profile,'$.ws.category_id') WHEN 'karo-nuts' THEN 2 ELSE 5 END
       OR json_extract(profile,'$.minimum_g') IS NOT CASE json_extract(profile,'$.ws.category_id') WHEN 'karo-nuts' THEN 2000 ELSE 5000 END);
INSERT INTO app_config(key,value) VALUES('catalog-rev','karo-min-5-2-0182')
ON CONFLICT(key) DO UPDATE SET value=excluded.value;
