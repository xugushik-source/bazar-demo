UPDATE products SET active=0,version=version+1
WHERE id='akhalkalaki--ws_mado_vana_khash' AND vendor_id='akhalkalaki-mado' AND category='opt' AND active=1
  AND (SELECT count(*) FROM products WHERE id IN('akhalkalaki--bayazet_012','akhalkalaki--ws_bayazet_012') AND vendor_id='akhalkalaki-artur-paspandyan' AND art='bayazet-012' AND active=1 AND price>0)=2;
UPDATE products SET names=json_set(names,'$.ru','Баязет · Хаш, 1 кг (пластиковый стакан)','$.hy','Բայազետ · Խաշ, 1 կգ (պլաստիկ տարա)','$.ka','ბაიაზეტი · ხაში, 1 კგ (პლასტმასის ჭურჭელი)'),version=version+1
WHERE id IN('akhalkalaki--bayazet_012','akhalkalaki--ws_bayazet_012') AND vendor_id='akhalkalaki-artur-paspandyan' AND art='bayazet-012' AND instr(names,'пластиковый стакан')=0;
UPDATE products SET names=replace(names,'≈5,5','6'),profile=json_set(profile,'$.ws.min',1,'$.ws.step',1,'$.ws.head_weight_g',6000),cost=(cost*12+5)/11,price=((price*12+109)/110)*10,version=version+1
WHERE id IN('akhalkalaki--ws_jl_zavod_fresh','akhalkalaki--ws_jl_zavod_brine') AND vendor_id='akhalkalaki-javakheti-luga' AND category='opt'
  AND instr(names,'≈5,5')>0 AND json_extract(profile,'$.ws.category_id')='cheese' AND json_extract(profile,'$.ws.head_weight_g') IS NULL;
INSERT INTO app_config(key,value) VALUES('catalog-rev','khash-cheese-0184') ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE value<>excluded.value;
