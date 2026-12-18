import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {arturProducts1124} from '../src/artur-1124.mjs';
import {exactWholesaleArt} from '../public/wholesale.js';
import {photoPath} from '../public/photos.js';
const entries=JSON.parse(readFileSync(new URL('../docs/ARTUR_SWEETS_PHOTOS.json',import.meta.url),'utf8'));
test('17 exact supplier-original photos cover missing sweet cards in opt and retail, never the unverified strawberry jelly',()=>{
 assert.equal(entries.length,17);
 for(const e of entries){
  const key=e.sku.replace('akhalkalaki--artur_','');
  assert.ok(arturProducts1124.some(r=>r[0]===key&&r[4]==='sweets'),key);
  assert.equal(e.file,'public/media/'+e.key+'.jpg');
  const file=readFileSync(new URL('../'+e.file,import.meta.url));
  assert.equal(file.subarray(0,2).toString('hex'),'ffd8');
  assert.ok(e.source.startsWith('owner: ')&&e.license);
  assert.equal(createHash('sha256').update(file).digest('hex'),e.sha256);
  assert.equal(exactWholesaleArt({id:e.sku.replace('--','--ws_'),art:e.key}),e.key);
  assert.equal(photoPath(e.key,'sweets'),'./media/'+e.key+'.jpg?v='+e.sha256.slice(0,8));
 }
 assert.equal(exactWholesaleArt({id:'akhalkalaki--ws_artur_jelly_iris_strawberry',art:'artur-jelly-iris-strawberry'}),'');
});
