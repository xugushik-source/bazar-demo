// Owner 11.12 (evening): Anchor by weight costs 36 ₾/kg from Artur (sale stays 40); frozen chicken fillet is sold by the kilo (from 1 kg, step 1 kg);
// a change made by staff (replacement, weight outside the tolerance) is final at once — the owner agrees it with the buyer himself, no «за/против».
import {anchorBulkId}from './anchor-1211.mjs';
export const STAFF_FINAL_KEY='staff-changes-final';
export const chickenFilletId='akhalkalaki--artur_chicken_fillet';
export function owner1211bSql(){return [
 `UPDATE products SET cost=3600,version=version+1 WHERE id='${anchorBulkId}' AND cost IS NOT 3600;`,
 `UPDATE products SET profile=json_set(profile,'$.minimum_g',1000,'$.order_step_g',1000),version=version+1 WHERE id='${chickenFilletId}' AND json_extract(profile,'$.mode')='WEIGHED' AND (json_extract(profile,'$.minimum_g') IS NOT 1000 OR json_extract(profile,'$.order_step_g') IS NOT 1000);`,
 // live shop only (the test fixture seeds vendors after migrations, so tests keep the buyer's approval unless they switch it on)
 `INSERT INTO app_config(key,value) SELECT '${STAFF_FINAL_KEY}','1' WHERE EXISTS(SELECT 1 FROM vendors WHERE id='akhalkalaki-artur') ON CONFLICT(key) DO UPDATE SET value='1';`]}
