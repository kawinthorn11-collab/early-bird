import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// the browser bits finishNotion touches
const store: Record<string, string> = {};
Object.assign(globalThis, {
  sessionStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } },
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  history: { replaceState: () => {} }, location: { pathname: '/' }, dispatchEvent: () => true,
});
const { finishNotion } = await import('../src/notion');
const payload = Buffer.from(JSON.stringify({ t: 'attacker-token', db: 'db', ws: 'Evil' })).toString('base64url');
assert.equal(finishNotion(payload), 'error', 'a return link without this tab\'s nonce is refused');
store['eb-notion-nonce'] = 'mine_ABCDEFGHIJKLMNOP';
assert.equal(finishNotion(`someoneelse_ABCDEFGHIJ~${payload}`), 'error', 'another nonce is refused');
assert.equal(store['eb-notion-nonce'], undefined, 'a nonce is used once');
store['eb-notion-nonce'] = 'mine_ABCDEFGHIJKLMNOP';
assert.equal(finishNotion(`mine_ABCDEFGHIJKLMNOP~${payload}`), 'ok', 'this tab\'s own connect is accepted');

const rules = readFileSync('firestore.rules', 'utf8');
const members = rules.slice(rules.indexOf('match /members/{uid}'), rules.indexOf('function signedIn'));
assert.match(members, /allow delete: if request\.auth != null && request\.auth\.uid == uid;/, 'learners can erase their own member record');
assert.match(rules, /match \/sync\/\{uid\} \{\s*allow read, delete: if signedIn\(\) && request\.auth\.uid == uid;/, 'and their own sync record');

const html = readFileSync('vite.config.ts', 'utf8');
assert.match(html, /object-src 'none'/); assert.match(html, /default-src 'self'/);
console.log('security tests passed');
