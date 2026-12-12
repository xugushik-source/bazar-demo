-- Owner 12.12: Кчучи панир — ОПТ 30 ₾/кг, розница 35 ₾/кг. Generated from src/tenili-price.mjs (teniliSql).
UPDATE products SET price=3500,version=version+1 WHERE id='akhalkalaki--jl_tenili' AND price<>3500;
UPDATE products SET price=3000,version=version+1 WHERE id='akhalkalaki--ws_jl_tenili' AND price<>3000;
UPDATE ws_products SET markup_bps=2000 WHERE product_id='akhalkalaki--ws_jl_tenili';
