import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {fruitPhotoCredit} from '../public/fruit-photo-credit.js';
import {photoPath} from '../public/photos.js';
test('exact Amul cultivar photos have source, accurate license, live local assets and attribution in all languages',()=>{
 const source=JSON.parse(fs.readFileSync(new URL('../docs/PHOTO_SOURCES.json',import.meta.url),'utf8'));
 const page=fs.readFileSync(new URL('../public/fruit-photo-credits.html',import.meta.url),'utf8');
 for(const [key,author,license] of [['murcott','Jpbrigand','https://creativecommons.org/licenses/by/4.0/'],['clementine','Rhododendrites','https://creativecommons.org/licenses/by-sa/4.0/'],['thompson','Glane23','https://creativecommons.org/licenses/by-sa/3.0/']]){
  const art='amul-fruit-'+key,m=source.find(s=>s.key===art);
  assert.equal(m.author,author);assert.equal(m.license,license);assert.match(m.source,/commons\.wikimedia\.org\/wiki\/File/);
  const bytes=fs.readFileSync(new URL('../'+m.file,import.meta.url));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),m.sha256);
  assert.match(photoPath(art,'fruit'),new RegExp('/media/'+art+'\\.jpg(?:\\?|$)'));
  assert.match(photoPath(art,'opt'),new RegExp('/media/'+art+'\\.jpg(?:\\?|$)'));
  for(const l of ['ru','hy','ka'])assert.match(fruitPhotoCredit(art,l),new RegExp('fruit-photo-credits\\.html#'+art));
  assert.ok(page.includes(m.source)&&page.includes(m.license)&&page.includes(author));
 }
 assert.equal(fruitPhotoCredit('orange'),'');
});
