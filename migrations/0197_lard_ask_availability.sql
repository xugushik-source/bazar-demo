-- Owner 02.01: availability of all three lard products must be confirmed first. Preserve original price, stock, and restorable weight profile.
UPDATE products
SET profile=json_object('mode','REQUEST','policy_version',COALESCE(json_extract(profile,'$.policy_version'),1),'ask_availability',1,'restore',json(profile)),version=version+1
WHERE id IN ('akhalkalaki--lard_thin','akhalkalaki--lard_thick','akhalkalaki--lard_smoked')
  AND vendor_id='akhalkalaki-amo' AND json_extract(profile,'$.mode')='WEIGHED';
