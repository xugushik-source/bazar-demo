UPDATE products SET cost=3600,version=version+1 WHERE id='akhalkalaki--artur_butter_anchor_bulk' AND cost IS NOT 3600;
UPDATE products SET profile=json_set(profile,'$.minimum_g',1000,'$.order_step_g',1000),version=version+1 WHERE id='akhalkalaki--artur_chicken_fillet' AND json_extract(profile,'$.mode')='WEIGHED' AND (json_extract(profile,'$.minimum_g') IS NOT 1000 OR json_extract(profile,'$.order_step_g') IS NOT 1000);
INSERT INTO app_config(key,value) SELECT 'staff-changes-final','1' WHERE EXISTS(SELECT 1 FROM vendors WHERE id='akhalkalaki-artur') ON CONFLICT(key) DO UPDATE SET value='1';
