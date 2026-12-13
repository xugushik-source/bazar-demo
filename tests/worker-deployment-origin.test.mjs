import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import entry from '../src/cloudflare.mjs';

test('live Worker makes the storefront use same-origin API on both public hostnames', async () => {
  for (const host of ['bazarka.ge', 'bazar.xugushik.workers.dev', 'bazar-demo.xugushik.workers.dev']) {
    const url = 'https://' + host + '/deployment.json';
    const response = await entry.fetch(new Request(url), {});
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), {apiBase:''});
    const head = await entry.fetch(new Request(url,{method:'HEAD'}),{});
    assert.equal(head.status,200);
    assert.equal(await head.text(),'');
  }
});

test('static storefront still points to its configured remote API', async () => {
  const config=JSON.parse(await readFile(new URL('../public/deployment.json', import.meta.url)));
  assert.equal(config.apiBase,'https://bazar-demo.xugushik.workers.dev');
});
