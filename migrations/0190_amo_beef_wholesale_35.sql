-- Owner 2026-12-22: Amo beef boneless list price is 35 GEL/kg (was 34), less 10% = purchase cost 31.50.
-- Retail (cost 3150, price 3780) is already applied. Wholesale moves in the same proportion 35/34:
-- cost 3060 -> 3150, price 3280 -> 3380 (3280*35/34 = 3376.5, rounded up to 10 tetri).
-- Guard on the prior cost and price so a newer price set by the owner is not overwritten.
UPDATE products SET cost=3150, price=3380, version=version+1
 WHERE id='akhalkalaki--ws_amo_beef_boneless' AND vendor_id='akhalkalaki-amo' AND cost=3060 AND price=3280;
