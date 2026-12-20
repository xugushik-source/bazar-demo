UPDATE products
SET profile=json_set(profile,'$.order_step_g',100),version=version+1
WHERE id='akhalkalaki--jl_lori'
  AND vendor_id='akhalkalaki-javakheti-luga'
  AND category='dairy'
  AND json_extract(profile,'$.mode')='WEIGHED'
  AND json_extract(profile,'$.order_step_g')=500;
INSERT INTO app_config(key,value) VALUES('catalog-rev','lori-retail-100g-0186')
ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE value<>excluded.value;
