// Owner 12.12: wholesale cheese sold by the head. A head weighs 5–7 kg (usually about 5.5); the buyer picks the weight in 0.1 kg steps,
// below 5 kg the line is gone, above 7 kg it becomes two heads of 5.5 kg, and so on. The bill follows the weight the supplier really finds
// on the scale. Priced per kg (the old per-head price ÷ 5.5), mode WHOLE_BY_WEIGHT, selection {count, range_id:'head', each_g}.
export const headRange={id:'head',min_g:5000,max_g:7000,estimate_g:5500};
export const headProducts=[ // id, old price per head, old cost per head (minor units)
 ['akhalkalaki--ws_jl_zavod_brine',10450,9900],['akhalkalaki--ws_jl_zavod_fresh',11550,11000]];
export const headsSql=()=>headProducts.map(([id,price,cost])=>`UPDATE products SET profile=json_set(profile,'$.mode','WHOLE_BY_WEIGHT','$.ranges',json('[${JSON.stringify(headRange)}]'),'$.ws.head',1),price=${price*2/11},cost=${cost*2/11},version=version+1 WHERE id='${id}' AND json_extract(profile,'$.mode')='EACH';`);
