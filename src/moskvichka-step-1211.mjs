// Owner 11.12: «Москвичка» from 500 g with a 100 g step (so 1 kg can be ordered); the 0169 insert stays as it was.
import {moskvichkaId}from './moskvichka-1211.mjs';
export function moskvichkaStepSql(){return [`UPDATE products SET profile=json_set(profile,'$.order_step_g',100,'$.minimum_g',500),version=version+1 WHERE id='${moskvichkaId}' AND (json_extract(profile,'$.order_step_g') IS NOT 100 OR json_extract(profile,'$.minimum_g') IS NOT 500);`]}
