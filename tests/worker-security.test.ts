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

// Mr.Pete: only a valid Firebase sign-in for this project gets through, and the gateway learns who asked
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const pub = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
const enc = (o: object | Uint8Array) => btoa(String.fromCharCode(...(o instanceof Uint8Array ? o : new TextEncoder().encode(JSON.stringify(o))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const now = Math.floor(Date.now() / 1000);
const jwt = async (claims: object, kid = 'k1', key = kp.privateKey) => {
  const head = enc({ alg: 'RS256', kid }), body = enc({ aud: 'earlybu', iss: 'https://securetoken.google.com/earlybu', sub: 'user-1', iat: now - 10, exp: now + 3600, ...claims });
  return `${head}.${body}.${enc(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${body}`))))}`;
};
let quotaCalls=0;
const allowance={
  prepare:()=>({bind:()=>({})}),
  batch:async()=>[{}, {results:++quotaCalls<=80?[{used:quotaCalls}]:[]}],
};
const tEnv = { ...env, LIBRARY:allowance, FIREBASE_PROJECT_ID: 'earlybu', TUTOR_URL: 'https://t.example/', TUTOR_TOKEN: 'x'.repeat(40) };
let sent: Headers | null = null;
globalThis.fetch = async (u: unknown, init?: RequestInit) => {
  if (String(u).includes('securetoken@system')) return new Response(JSON.stringify({ keys: [pub] }));
  sent = new Headers(init?.headers); return new Response('Hello', { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
const ask = (e: object, token?: string, origin = APP, task = 'coach') => w.fetch(new Request('https://proxy.test/tutor', { method: 'POST', headers: { Origin: origin, 'CF-Connecting-IP': '192.0.2.7', 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ task, messages: [{ role: 'user', content: 'hi' }] }) }), e);
assert.equal((await ask(env, await jwt({}))).status, 503, 'Mr.Pete is asleep when no tunnel is set');
assert.equal((await ask(tEnv)).status, 401, 'no sign-in, no Mr.Pete');
const other = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
assert.equal((await ask(tEnv, await jwt({}, 'k1', other.privateKey))).status, 401, 'a token signed by someone else is refused');
assert.equal((await ask(tEnv, await jwt({ exp: now - 5 }))).status, 401, 'an expired token is refused');
assert.equal((await ask(tEnv, await jwt({ aud: 'another-project', iss: 'https://securetoken.google.com/another-project' }))).status, 401, 'another Firebase project is refused');
assert.equal((await ask(tEnv, await jwt({ sub: '' }))).status, 401, 'a token without a user is refused');
r = await ask(tEnv, await jwt({}));
assert.equal(quotaCalls,1,'only a valid question consumes a turn');
assert.equal(r.headers.get('X-Tutor-Remaining'),'79');
assert.equal(await r.text(), 'Hello', 'a signed-in learner gets the answer streamed back');
assert.equal(r.headers.get('Access-Control-Allow-Origin'), APP);
assert.equal(sent!.get('x-tutor-token'), 'x'.repeat(40), 'the gateway token is added by the Worker');
assert.equal(sent!.get('x-tutor-uid'), 'user-1', 'and the gateway learns which account asked');
assert.equal((await ask(tEnv, await jwt({}), 'https://evil.example')).status, 403, 'other sites cannot use Mr.Pete');
assert.equal((await w.fetch(new Request('https://proxy.test/tutor/voice', { method: 'POST', headers: { Origin: APP, 'CF-Connecting-IP': '192.0.2.8', Authorization: `Bearer ${await jwt({})}` }, body: '{}' }), tEnv)).status, 400, 'the voice routes are gone');
globalThis.fetch = async (u: unknown) => (String(u).includes('securetoken@system') ? new Response(JSON.stringify({ keys: [pub] })) : new Response('<html>tunnel gone</html>', { status: 530, headers: { 'content-type': 'text/html' } }));
assert.equal((await ask(tEnv, await jwt({}))).status, 503, 'a dead tunnel reads as asleep');
const configured={...tEnv,NVIDIA_API_KEY:'only-a-test-value'};
let forwarded=0;
globalThis.fetch=async(u:unknown)=>{
  if(String(u).includes('securetoken@system'))return new Response(JSON.stringify({keys:[pub]}));
  forwarded++;
  if(String(u).startsWith('https://t.example'))return new Response('{}',{status:503,headers:{'content-type':'application/json'}});
  return new Response('data: {"choices":[{"delta":{"content":"Ready."}}]}\n\ndata: [DONE]\n\n');
};
const beforeFallback=quotaCalls;
const backup=await ask(configured,await jwt({}));
assert.equal(await backup.text(),'Ready.');
assert.equal(quotaCalls,beforeFallback+1);
assert.equal(forwarded,2);
assert.equal(backup.headers.get('x-tutor-source'),'nvidia-nim-cloud');
const beforeBad=quotaCalls;
const malformed=await w.fetch(new Request('https://proxy.test/tutor',{method:'POST',headers:{
  Origin:APP,'CF-Connecting-IP':'192.0.2.7',Authorization:'Bearer '+await jwt({}),
},body:'{"messages":[]}'}),configured);
assert.equal(malformed.status,400);
assert.equal(quotaCalls,beforeBad);
assert.equal((await ask({...configured,LIBRARY:undefined},await jwt({}))).status,503);
assert.equal(forwarded,2);
quotaCalls=79;
const last=await ask({...configured,TUTOR_URL:''},await jwt({}),APP,'fast');
assert.equal(last.headers.get('x-tutor-model'),'nvidia/nemotron-3.5-lightning-30b-a3b');
assert.equal(last.status,200);
assert.equal(last.headers.get('x-tutor-remaining'),'0');
assert.equal(await last.text(),'Ready.');
const empty=await ask(configured,await jwt({}));
assert.equal(empty.status,429);
assert.equal(empty.headers.get('x-tutor-remaining'),'0');
assert.ok(Number(empty.headers.get('retry-after'))>=1&&Number(empty.headers.get('retry-after'))<=86400);
assert.equal(forwarded,3);
globalThis.fetch = prev;
console.log('worker security tests passed');
