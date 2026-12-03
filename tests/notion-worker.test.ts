import assert from 'node:assert/strict';
// @ts-expect-error plain JS worker
const { default: w } = await import('../worker/index.js');
const env = { APP_ORIGINS: 'https://kawinthorn11-collab.github.io,http://127.0.0.1:5190', NOTION_CLIENT_ID: 'cid', NOTION_CLIENT_SECRET: 'sec' };
const sent = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (u: unknown, init?: RequestInit) => { sent.push({ u: String(u), init }); return new Response(JSON.stringify({ id: 'page-1' }), { status: 200 }); };
const APP = 'https://kawinthorn11-collab.github.io';
const post = (path, body, origin = APP) => w.fetch(new Request(`https://proxy.test${path}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), env);

let r = await w.fetch(new Request(`https://proxy.test/start?return=${encodeURIComponent(APP + '/early-bird/')}`), env);
assert.equal(r.status, 302); assert.match(r.headers.get('Location'), /api\.notion\.com\/v1\/oauth\/authorize.*client_id=cid.*redirect_uri=https%3A%2F%2Fproxy\.test%2Fcallback/);
r = await w.fetch(new Request(`https://proxy.test/start?return=${encodeURIComponent('https://evil.example/')}`), env);
assert.equal(r.status, 400, 'unknown return address refused');

r = await post('/log', { token: 't', db: 'db1', entry: { lesson: 'Past Simple', minutes: 7, score: 88, streak: 3, day: 5, level: 'A2', date: '2020-01-01', done: false } });
assert.equal(r.status, 200);
const body = JSON.parse(sent.at(-1).init.body);
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
assert.equal(body.properties['วันที่'].date.start, today, 'date comes from the server clock, not the client');
assert.equal(body.properties['เสร็จ'].checkbox, true, 'done is always ticked');
assert.equal(body.parent.database_id, 'db1');
assert.equal(body.properties['คะแนนควิซ (%)'].number, 88);

r = await post('/log', { token: 't', db: 'db1', entry: {} }, 'https://evil.example');
assert.equal(r.status, 403, 'other websites refused');
r = await post('/note', { token: 't', page: 'p1', feeling: 'hack', note: 'สนุกมาก' });
const nb = JSON.parse(sent.at(-1).init.body);
assert.equal(nb.properties['ความรู้สึก'], undefined, 'unknown feeling ignored');
assert.equal(nb.properties['หมายเหตุ'].rich_text[0].text.content, 'สนุกมาก');
console.log('worker tests passed');
globalThis.fetch = realFetch;
{
  const { default: w2 } = await import('../worker/index.js');
  const prev = globalThis.fetch;
  globalThis.fetch = async (u: unknown) => new Response(JSON.stringify(String(u).includes('/search') ? { results: [{ id: 'db-found' }] } : {}), { status: 200 });
  const r = await w2.fetch(new Request('https://proxy.test/find', { method: 'POST', headers: { Origin: 'https://kawinthorn11-collab.github.io', 'Content-Type': 'application/json' }, body: JSON.stringify({ token: 't' }) }), { APP_ORIGINS: 'https://kawinthorn11-collab.github.io', NOTION_CLIENT_ID: 'c', NOTION_CLIENT_SECRET: 's' });
  assert.equal((await r.json()).db, 'db-found', '/find locates the copied table later');
  globalThis.fetch = prev;
  console.log('worker find test passed');
}
