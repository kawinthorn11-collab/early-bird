// Mr.Pete's door to the internet: serves only POST /tutor, and only with the shared TUTOR_TOKEN that the Cloudflare
// Worker adds after checking the learner's Firebase sign-in. Nothing else of 9Router or the dev server is reachable.
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { loadEnv, tutor } from './api.mjs';

await loadEnv();
const TOKEN = Buffer.from(process.env.TUTOR_TOKEN ?? '');
if (TOKEN.length < 32) { console.error('TUTOR_TOKEN (32+ chars) is missing from .env'); process.exit(1); }
const ok = (t) => { const b = Buffer.from(t ?? ''); return b.length === TOKEN.length && timingSafeEqual(b, TOKEN); };
export const PORT = Number(process.env.TUTOR_PORT || 5191);

/** Questions per account per Bangkok day. Uses an in-memory rolling map; configurable via TUTOR_DAILY_LIMIT. */
const LIMIT = Number(process.env.TUTOR_DAILY_LIMIT || 80);
const asked = new Map();
const bangkokDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
function overLimit(uid) {
  const day = bangkokDay(), k = `${day}|${uid}`;
  for (const key of asked.keys()) if (!key.startsWith(day)) asked.delete(key);
  const n = (asked.get(k) ?? 0) + 1;
  asked.set(k, n);
  return n > LIMIT;
}

http.createServer(async (req, res) => {
  const uid = String(req.headers['x-tutor-uid'] ?? '');
  if (req.method === 'GET' && req.url === '/health' && ok(req.headers['x-tutor-token'])) {
    res.statusCode = 200; res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify({ ok: true, limit: LIMIT }));
  }
  if (req.method !== 'POST' || req.url !== '/tutor' || !ok(req.headers['x-tutor-token']) || !uid) { res.statusCode = 404; return res.end(); }
  if (overLimit(uid)) {
    res.statusCode = 429; res.setHeader('content-type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: `วันนี้ถาม Mr.Pete ครบ ${LIMIT} ข้อแล้ว พรุ่งนี้มาคุยกันใหม่นะครับ` }));
  }
  try { await tutor(req, res); } catch (err) { if (!res.headersSent) { res.statusCode = 500; res.setHeader('content-type', 'application/json'); } res.end(JSON.stringify({ error: String(err.message || err) })); }
}).listen(PORT, '127.0.0.1', () => console.log(`Mr.Pete gateway on http://127.0.0.1:${PORT} (limit ${LIMIT} a day per account)`));
