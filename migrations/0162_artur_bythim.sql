-- Owner 08.12: new supplier «Артур Бытхимия» (09:00–18:00); his household goods leave «Артур Фарманян». Generated from src/artur-bythim.mjs (bythimSql).
INSERT INTO vendors(id,city_id,names) SELECT 'akhalkalaki-bythim','akhalkalaki','{"ru":"Артур Бытхимия","hy":"Արթուր Բիթխիմիա","ka":"არტურ ბითხიმია"}' WHERE EXISTS(SELECT 1 FROM cities WHERE id='akhalkalaki') ON CONFLICT(id) DO NOTHING;
UPDATE vendors SET open_minute=540,close_minute=1080 WHERE id='akhalkalaki-bythim' AND (open_minute IS NOT 540 OR close_minute IS NOT 1080);
UPDATE products SET vendor_id='akhalkalaki-bythim',version=version+1 WHERE category='household' AND id LIKE 'akhalkalaki--artur_hh_%' AND vendor_id='akhalkalaki-artur' AND EXISTS(SELECT 1 FROM vendors WHERE id='akhalkalaki-bythim');
