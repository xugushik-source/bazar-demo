-- Owner supplied the actual Chechil photo: this product is not braided.
-- Preserve SKU, stock, price, supplier and ordering quantities.
UPDATE products
SET names=json_set(names,'$.ru','Чечил','$.hy','Չեչիլ','$.ka','ჩეჩილი'),version=version+1
WHERE vendor_id='akhalkalaki-javakheti-luga'
  AND id IN ('akhalkalaki--jl_chechil','akhalkalaki--ws_jl_chechil')
  AND json_extract(names,'$.ru')='Чечил (косичка)';
