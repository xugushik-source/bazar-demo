-- Round existing wholesale asking prices up; don't reprice from costs or change retail, markups or order snapshots.
UPDATE products SET price=((price+9)/10)*10,version=version+1
 WHERE price%10<>0 AND (category='opt' OR id IN (SELECT product_id FROM ws_products));
UPDATE ws_products SET round_tetri=10 WHERE round_tetri IS NULL OR round_tetri<>10;
