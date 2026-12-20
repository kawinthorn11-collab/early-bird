import assert from 'node:assert/strict';
import { FOCUS_GAIN } from '../src/music';
import worker from '../worker/index.js';
const origin = 'https://example.test';
const env = { APP_ORIGINS: origin, FOCUS_FILE: 'fixed' };
const fetchBefore = globalThis.fetch;
const clip = (range = 'bytes=0-2', from = origin, cfg = env) => worker.fetch(new Request('https://worker.test/focus?url=ignore', {
  headers: { Origin: from, Range: range, Authorization: 'never forwarded' },
}), cfg);
try {
  let hits = 0;
  globalThis.fetch = async (url, opts) => {
    hits++;
    const src = new URL(String(url));
    assert.equal(src.hostname, 'drive.usercontent.google.com');
    assert.equal(src.searchParams.get('id'), 'fixed');
    assert.equal(new Headers(opts!.headers).get('range'), 'bytes=0-2');
    assert.equal(new Headers(opts!.headers).get('authorization'), null);
    return new Response('abc', { status: 206, headers: { 'content-type': 'audio/mpeg', 'content-range': 'bytes 0-2/10', 'content-length': '3' } });
  };
  assert.equal((await clip(undefined, 'https://other.test')).status, 403);
  assert.equal((await clip('bytes=1-3,4-9')).status, 416);
  assert.equal((await clip(undefined, origin, { ...env, FOCUS_FILE: '' })).status, 503);
  assert.equal(hits, 0);
  const r = await clip();
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('Content-Range'), 'bytes 0-2/10');
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal(await r.text(), 'abc');
  globalThis.fetch = async () => new Response('<html>sign in</html>', { headers: { 'content-type': 'text/html' } });
  assert.equal((await clip()).status, 502);
  assert.ok(0 < FOCUS_GAIN && FOCUS_GAIN * 0.5 < 0.04);
} finally { globalThis.fetch = fetchBefore; }
console.log('focus stream tests passed');
