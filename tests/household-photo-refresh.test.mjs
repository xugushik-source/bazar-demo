import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {photoPath} from '../public/photos.js';
import {mediaVersions} from '../public/media-versions.js';
const batch = [8,9,10,12,13,23,26,28,29,38,43,50,54,57,64,66,72,92,142,143,168,204,207,214,233,237,294,301,304,305,306,310,314,317,321,332,333,346,347,348,363,368,369];
test('43 new household photographs have exact independent files, provenance and cache keys; unmatched art keeps neutral placeholder',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../docs/PHOTO_SOURCES.json',import.meta.url),'utf8'));
 const seen=new Set();
 for(const n of batch){const key='artur-hh-'+String(n).padStart(3,'0');
  const matches=manifest.filter(x=>x.key===key);assert.equal(matches.length,1,key);
  const m=matches[0],file=new URL('../'+m.file,import.meta.url);
  assert.ok(existsSync(file));const bytes=readFileSync(file);
  assert.ok(bytes.length>3000);assert.equal(bytes[0],255);assert.equal(bytes[1],216);
  const digest=createHash('sha256').update(bytes).digest('hex');assert.equal(m.sha256,digest);assert.ok(!seen.has(digest),key);seen.add(digest);
  assert.ok(m.source&&m.author&&m.license&&m.note);
  assert.equal(mediaVersions[key],digest.slice(0,8));assert.match(photoPath(key,'household'),new RegExp(key+'\\.jpg\\?v='));
 }
 assert.equal(photoPath('artur-hh-360','household'),'./household-no-photo.svg');
});
