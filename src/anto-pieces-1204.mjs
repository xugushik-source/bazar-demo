// Owner 04.12: «бастурма, суджук — это не килограмм, а штука; цена, что стоит, — за штуку». Anto's basturma (66 ₾) and sujuk (27,50 ₾) are sold by the piece.
// The price stays; only the way of selling changes (profile EACH instead of WEIGHED). Open orders keep their own weighed lines. The first definition
// stays in src/anto.mjs (migration 0083 equals it); this is a separate migration.
export const antoPieceKeys=['anto_basturma','anto_sujuk'];
export const antoPiecesSql=()=>antoPieceKeys.map(k=>`UPDATE products SET profile='{"mode":"EACH","policy_version":1}' WHERE id='akhalkalaki--${k}' AND json_extract(profile,'$.mode')='WEIGHED';`);
