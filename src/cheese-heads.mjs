// Owner 12.12: wholesale cheese sold by the head. A real head weighs 5–7 kg (usually 5.5). The buyer starts at 5.0 kg and adds 0.1 kg at a time up to
// 6.5 kg (pick_max_g); at 6.6 it becomes two heads of 5.5 kg (11.0), each of them again up to 6.5, then three, and so on; below 5.0 the line is gone.
// The supplier weighs the real head and the bill follows the real weight (5.0 asked, 5.5 found → 5.5 is paid). Priced per kg (the old per-head price ÷ 5.5), mode WHOLE_BY_WEIGHT, selection {count, range_id:'head', each_g}.
export const headRange={id:'head',min_g:5000,max_g:7000,estimate_g:5500,pick_max_g:6500};
export const headProducts=[ // id, old price per head, old cost per head (minor units)
 ['akhalkalaki--ws_jl_zavod_brine',10450,9900],['akhalkalaki--ws_jl_zavod_fresh',11550,11000]];
export const headsSql=()=>headProducts.map(([id,price,cost])=>`UPDATE products SET profile=json_set(profile,'$.mode','WHOLE_BY_WEIGHT','$.ranges',json('[${JSON.stringify(headRange)}]'),'$.ws.head',1),price=${price*2/11},cost=${cost*2/11},version=version+1 WHERE id='${id}' AND json_extract(profile,'$.mode')='EACH';`);
