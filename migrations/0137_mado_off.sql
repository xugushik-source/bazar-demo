-- Owner 04.12: «Отключи поставщика Мадо на неопределенное время, пока не включу». The supplier is switched off: its goods leave the site,
-- no order can take them, the bot sends it no morning list. Goods, prices and settlements stay; to switch back on:
-- UPDATE vendors SET active=1 WHERE id='akhalkalaki-mado';
UPDATE vendors SET active=0 WHERE id='akhalkalaki-mado';
