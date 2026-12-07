// Owner 07.12: real-photo placeholders for departments (no drawings) and «коньяк» is now «бренди». Generated into migrations/0160_placeholders_brandy.sql.
const W="json_extract(profile,'$.ws.category_id')";
export const placeholderSql=()=>[
 "UPDATE products SET art='ws/ph_perfume' WHERE category='perfume' AND art='ws/placeholder';",
 `UPDATE products SET art='ws/ph_brandy' WHERE category='opt' AND art='ws/placeholder' AND ${W}='cognac';`,
 `UPDATE products SET art='ws/ph_chem' WHERE category='opt' AND art='ws/placeholder' AND ${W}='chem';`,
 `UPDATE products SET art='ws/ph_fish' WHERE category='opt' AND ${W}='fish';`,
 `UPDATE ws_categories SET names='{"ru":"Бренди","hy":"Բրենդի","ka":"ბრენდი"}',version=version+1 WHERE id='cognac';`,
 `UPDATE products SET names=json_set(REPLACE(REPLACE(REPLACE(names,'Коньяк','Бренди'),'Կոնյակ','Բրենդի'),'კონიაკი','ბრენდი'),'$.search','коньяк cognac конь') WHERE names LIKE '%Коньяк%' AND (names LIKE '%«Арарат%' OR names LIKE '%«Ной%' OR names LIKE '%«Шарль Азнавур%' OR (category='opt' AND ${W}='cognac'));`];
