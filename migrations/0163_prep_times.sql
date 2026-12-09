-- Owner 08.12: prep time — pizza/lamajo/khachapuri 25 min, restaurant dishes 40 min. Generated from src/prep-eta.mjs (prepTimesSql).
UPDATE products SET profile=json_set(profile,'$.prep_minutes',25),version=version+1 WHERE vendor_id='akhalkalaki-vypechka' AND category='rf_pizza' AND json_extract(profile,'$.prep_minutes') IS NOT 25;
UPDATE products SET profile=json_set(profile,'$.prep_minutes',40),version=version+1 WHERE vendor_id='akhalkalaki-forel' AND json_extract(profile,'$.prep_minutes')=30;
