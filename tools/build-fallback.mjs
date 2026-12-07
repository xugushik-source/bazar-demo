// Emergency read-only catalogue (07.12): when the database is unavailable the Worker still serves public/catalogue.json,
// and the storefront falls back to it (static mode) instead of a blank screen. Orders still need the database.
// Rebuilt with `node tools/build-fallback.mjs`; it mirrors production the way tools/build-pages.mjs does.
import fs from 'node:fs';import {LocalD1}from './sqlite.mjs';import {migrate}from './migrate.mjs';import {seed}from './seed.mjs';import {handle}from '../src/worker.mjs';
const db=new LocalD1();migrate(db);await seed(db);
{const {pauseSql,reopenAlcoholSql,removeFarmSql,strongDrinksSql,wineDrinksSql,removeGardenSql}=await import('../src/closed.mjs');for(const x of [...pauseSql(),...reopenAlcoholSql(),...removeFarmSql(),...strongDrinksSql(),...wineDrinksSql(),...removeGardenSql()])db.exec(x)}
/* a fresh database lacks the vendors that the later data migrations insert for: run them again now that the seed has created them */
for(const f of fs.readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>/^01(4[1-9]|[5-9]\d)_/.test(f)).sort())for(const st of fs.readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8').split(/;\s*\n/)){try{db.exec(st+';')}catch{}}
const bootstrap=await(await handle(new Request('https://test/api/bootstrap'),{DB:db})).json(),catalogues={};
for(const c of bootstrap.cities)catalogues[c.id]=await(await handle(new Request('https://test/api/catalog?city='+c.id),{DB:db})).json();
fs.writeFileSync(new URL('../public/catalogue.json',import.meta.url),JSON.stringify({bootstrap,catalogues}));db.close();
console.log('public/catalogue.json:',Object.entries(catalogues).map(([k,v])=>k+' '+v.products.length+' products').join(', '));
