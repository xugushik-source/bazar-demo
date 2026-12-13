-- Owner 13.12: Tenili (Кчучи панир) 35 GEL/kg retail, 30 GEL/kg wholesale.
-- Keep the existing quantities, purchase cost, order minimums and historical order snapshots.
UPDATE products SET price=3500, version=version+1
 WHERE id='akhalkalaki--jl_tenili' AND price<>3500;
UPDATE products SET price=3000, version=version+1
 WHERE id='akhalkalaki--ws_jl_tenili' AND price<>3000;
-- The recorded wholesale cost is 25 GEL/kg. Preserve the same price on future re-pricing.
UPDATE ws_products SET markup_bps=2000
 WHERE product_id='akhalkalaki--ws_jl_tenili'
   AND EXISTS (SELECT 1 FROM products WHERE id=ws_products.product_id AND cost=2500);
