// Owner 12.12: Кчучи панир (сыр в кувшине) — wholesale 30 ₾/kg (cost 25 + the usual 20 %), retail 35 ₾/kg.
export const tenili={retail:'akhalkalaki--jl_tenili',ws:'akhalkalaki--ws_jl_tenili',retailPrice:3500,wsPrice:3000,wsMarkupBps:2000};
export const teniliSql=()=>[
 `UPDATE products SET price=${tenili.retailPrice},version=version+1 WHERE id='${tenili.retail}' AND price<>${tenili.retailPrice};`,
 `UPDATE products SET price=${tenili.wsPrice},version=version+1 WHERE id='${tenili.ws}' AND price<>${tenili.wsPrice};`,
 `UPDATE ws_products SET markup_bps=${tenili.wsMarkupBps} WHERE product_id='${tenili.ws}';`];
