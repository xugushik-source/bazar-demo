// Owner 04.12: «суджук — это не килограмм, а штука; цена, что стоит, — за штуку»; later: «бастурма не поштучно, только суджук». Only Anto's sujuk (27,50 ₾) is sold by the piece; the basturma stays by weight.
// The price stays; only the way of selling changes (profile EACH instead of WEIGHED). Open orders keep their own weighed lines. The first definition
// stays in src/anto.mjs (migration 0083 equals it); this is a separate migration.
export const antoPieceKeys=['anto_sujuk'];
export const antoPiecesSql=()=>antoPieceKeys.map(k=>`UPDATE products SET profile='{"mode":"EACH","policy_version":1}' WHERE id='akhalkalaki--${k}' AND json_extract(profile,'$.mode')='WEIGHED';`);
