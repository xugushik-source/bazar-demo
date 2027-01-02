import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {illustrativePhotos,illustrativePhotoLabel,photoPath} from '../public/photos.js';
import {exactWholesaleArt} from '../public/wholesale.js';
import {mediaVersions} from '../public/media-versions.js';
test('each new illustration resolves to its own versioned product image instead of shrimp/cheese category photos',()=>{
 assert.equal(illustrativePhotos.size,18);
 for(const art of illustrativePhotos){
  assert.ok(mediaVersions[art],art);assert.ok(fs.statSync(new URL('../public/media/'+art+'.jpg',import.meta.url)).size>10000,art);
  const u=photoPath(art,'frozen');assert.match(u,new RegExp(art+'\\.jpg\\?v='));assert.equal(exactWholesaleArt({id:'test',art}),art);
 }
 for(const lang of ['ru','hy','ka'])assert.ok(illustrativePhotoLabel(lang));
});
test('both storefront types disclose the product photos are illustrative',()=>{
 for(const file of ['app.js','wholesale.js'])assert.match(fs.readFileSync(new URL('../public/'+file,import.meta.url),'utf8'),/illustrativePhotoLabel/);
});
