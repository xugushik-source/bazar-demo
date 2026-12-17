-- Mado non-alcoholic wholesale: purchase cost plus 7%, rounded up to one tetri.
-- Allow piece goods from 5 packages/items, in single-piece increments.
-- Keep the existing bottle minimum and pricing, as well as all other suppliers.
UPDATE products
SET profile=CASE WHEN json_extract(profile,'$.mode') IN ('EACH','FIXED_PACK','BUNCH')
                       AND COALESCE(json_extract(profile,'$.ws.unit'),'each')='each'
                 THEN json_set(profile,'$.ws.min',5,'$.ws.step',1) ELSE profile END,
    price=CASE WHEN cost>0 THEN (cost*107+99)/100 ELSE price END,
    version=version+1
WHERE vendor_id='akhalkalaki-mado' AND category='opt' AND active=1
  AND json_extract(profile,'$.ws.category_id') NOT IN ('cognac','vodka','alcohol','strong');

UPDATE ws_products SET markup_bps=700,round_tetri=1,flat_markup_minor=NULL
WHERE product_id IN (
  SELECT id FROM products WHERE vendor_id='akhalkalaki-mado' AND category='opt' AND active=1
    AND json_extract(profile,'$.ws.category_id') NOT IN ('cognac','vodka','alcohol','strong')
);

INSERT INTO app_config(key,value) VALUES('catalog-rev','mado-wholesale-five-0178')
ON CONFLICT(key) DO UPDATE SET value=excluded.value;
