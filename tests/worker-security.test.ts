import assert from 'node:assert/strict';
// @ts-expect-error plain JS worker
const { default: w } = await import('../worker/index.js');
const APP = 'https://kawinthorn11-collab.github.io';
const env = { APP_ORIGINS: APP, NOTION_CLIENT_ID: 'cid', NOTION_CLIENT_SECRET: 'sec' };
const prev = globalThis.fetch;
globalThis.fetch = async (u: unknown) => new Response(JSON.stringify(String(u).includes('oauth/token') ? { access_token: 'tok', workspace_name: 'W' } : { results: [{ id: 'db1' }] }), { status: 200 });

const nonce = 'n0nce_ABCDEFGHIJKLmnop';
let r = await w.fetch(new Request(`https://proxy.test/start?return=${encodeURIComponent(APP + '/early-bird/')}&nonce=${nonce}`), env);
const state = new URL(r.headers.get('Location')!).searchParams.get('state')!;
assert.equal(state, `${nonce}.${APP}/early-bird/`, 'the nonce rides in the OAuth state');
r = await w.fetch(new Request(`https://proxy.test/callback?code=c&state=${encodeURIComponent(state)}`), env);
assert.match(r.headers.get('Location')!, new RegExp(`^${APP}/early-bird/#/notion-done/${nonce}~[A-Za-z0-9_-]+$`), 'and comes back in front of the payload');
r = await w.fetch(new Request(`https://proxy.test/callback?code=c&state=${encodeURIComponent('https://evil.example/')}`), env);
assert.equal(r.status, 400, 'a foreign return address is still refused');
r = await w.fetch(new Request(`https://proxy.test/start?return=${encodeURIComponent(APP + '/early-bird/')}&nonce=bad.nonce`), env);
assert.equal(new URL(r.headers.get('Location')!).searchParams.get('state'), `${APP}/early-bird/`, 'a malformed nonce is dropped');

const hit = (ip: string) => w.fetch(new Request('https://proxy.test/find', { method: 'POST', headers: { Origin: APP, 'CF-Connecting-IP': ip, 'Content-Type': 'application/json' }, body: JSON.stringify({ token: 't' }) }), env);
const codes: number[] = [];
for (let i = 0; i < 61; i++) codes.push((await hit('203.0.113.9')).status);
assert.ok(codes.slice(0, 60).every((c) => c === 200), 'sixty requests a minute are fine');
assert.equal(codes[60], 429, 'the sixty-first from one address is refused');
assert.equal((await hit('198.51.100.4')).status, 200, 'other addresses are not affected');
let bound = 0;
r = await w.fetch(new Request('https://proxy.test/find', { method: 'POST', headers: { Origin: APP, 'CF-Connecting-IP': '1.1.1.1', 'Content-Type': 'application/json' }, body: JSON.stringify({ token: 't' }) }), { ...env, LIMITER: { limit: async () => ({ success: ++bound < 2 }) } });
assert.equal(r.status, 200);
r = await w.fetch(new Request('https://proxy.test/find', { method: 'POST', headers: { Origin: APP, 'CF-Connecting-IP': '1.1.1.1', 'Content-Type': 'application/json' }, body: JSON.stringify({ token: 't' }) }), { ...env, LIMITER: { limit: async () => ({ success: ++bound < 2 }) } });
assert.equal(r.status, 429, 'Cloudflare\'s rate-limit binding is used when present');

const ask = (e: object, origin = APP) => w.fetch(new Request('https://proxy.test/tutor', { method: 'POST', headers: { Origin: origin, 'CF-Connecting-IP': '192.0.2.7', 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }) }), e);
r = await ask(env);
assert.equal(r.status, 503, 'Mr.Pete is asleep when no tunnel is set');
let sent: Headers | null = null;
globalThis.fetch = async (_u: unknown, init?: RequestInit) => { sent = new Headers(init?.headers); return new Response('Hello', { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } }); };
r = await ask({ ...env, TUTOR_URL: 'https://t.example/', TUTOR_TOKEN: 'x'.repeat(40) });
assert.equal(await r.text(), 'Hello', 'the answer streams back');
assert.equal(r.headers.get('Access-Control-Allow-Origin'), APP);
assert.equal(sent!.get('x-tutor-token'), 'x'.repeat(40), 'the gateway token is added by the Worker');
assert.equal((await ask({ ...env, TUTOR_URL: 'https://t.example/', TUTOR_TOKEN: 'x'.repeat(40) }, 'https://evil.example')).status, 403, 'other sites cannot use Mr.Pete');
globalThis.fetch = async () => new Response('<html>tunnel gone</html>', { status: 530, headers: { 'content-type': 'text/html' } });
assert.equal((await ask({ ...env, TUTOR_URL: 'https://t.example/', TUTOR_TOKEN: 'x'.repeat(40) })).status, 503, 'a dead tunnel reads as asleep');
globalThis.fetch = prev;
console.log('worker security tests passed');
