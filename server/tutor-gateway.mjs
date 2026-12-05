// Mr.Pete's door to the internet: serves only POST /tutor, /voice and /hear, and only with the shared TUTOR_TOKEN that the Cloudflare
// Worker adds. Nothing else of 9Router or the dev server is reachable through the tunnel.
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { loadEnv, tutor, tutorVoice, tutorHear } from './api.mjs';

await loadEnv();
const TOKEN = Buffer.from(process.env.TUTOR_TOKEN ?? '');
if (TOKEN.length < 32) { console.error('TUTOR_TOKEN (32+ chars) is missing from .env'); process.exit(1); }
const ok = (t) => { const b = Buffer.from(t ?? ''); return b.length === TOKEN.length && timingSafeEqual(b, TOKEN); };
export const PORT = Number(process.env.TUTOR_PORT || 5191);

http.createServer(async (req, res) => {
  const route = { '/tutor': tutor, '/voice': tutorVoice, '/hear': tutorHear }[req.url];
  if (req.method !== 'POST' || !route || !ok(req.headers['x-tutor-token'])) { res.statusCode = 404; return res.end(); }
  try { await route(req, res); } catch (err) { if (!res.headersSent) { res.statusCode = 500; res.setHeader('content-type', 'application/json'); } res.end(JSON.stringify({ error: String(err.message || err) })); }
}).listen(PORT, '127.0.0.1', () => console.log(`Mr.Pete gateway on http://127.0.0.1:${PORT}`));
