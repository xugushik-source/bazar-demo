-- Owner 2026-12-17: Amo supplier list 34/29 GEL per kg, less 10% for purchase cost.
-- Preserve the existing retail rule for these items: cost +20%, rounded up to 10 tetri.
-- Guard prior cost and retail price so a newer price set by the owner is not overwritten.
UPDATE products SET cost=3060, price=3680, version=version+1
 WHERE id='akhalkalaki--beef_boneless' AND vendor_id='akhalkalaki-amo' AND cost=2970 AND price=3570;
UPDATE products SET cost=2610, price=3140, version=version+1
 WHERE id='akhalkalaki--beef_bone_in' AND vendor_id='akhalkalaki-amo' AND cost=2520 AND price=3030;
