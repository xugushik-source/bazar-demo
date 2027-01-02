-- Owner 02.01: Coffee Ka Premium costs 12 GEL per 500 g retail (24 GEL/kg), 105 GEL per 5 kg wholesale pack (21 GEL/kg).
-- Preserve cost, stock, packaging, supplier and quantities. Keep the agreed price when re-calculating individual markups.
UPDATE products SET price=10500,version=version+1
WHERE id='akhalkalaki--ws_ovik_coffee_ka_5kg' AND vendor_id='akhalkalaki-ovik-coffee' AND json_extract(profile,'$.declared_net_g')=5000 AND price<>10500;
UPDATE ws_products SET flat_markup_minor=(SELECT 10500-cost FROM products WHERE id=ws_products.product_id)
WHERE product_id='akhalkalaki--ws_ovik_coffee_ka_5kg'
 AND EXISTS(SELECT 1 FROM products WHERE id=ws_products.product_id AND vendor_id='akhalkalaki-ovik-coffee' AND json_extract(profile,'$.declared_net_g')=5000 AND cost BETWEEN 0 AND 10500);
UPDATE products SET price=1200,version=version+1
WHERE id='akhalkalaki--ovik_coffee_ka_500g' AND vendor_id='akhalkalaki-ovik-coffee' AND json_extract(profile,'$.declared_net_g')=500 AND price<>1200;
