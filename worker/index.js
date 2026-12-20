// Early Bird ↔ Notion proxy (Cloudflare Worker). Notion's API cannot be called from a browser, so this does
// the OAuth exchange and writes log rows. It stores nothing: the learner's Notion token lives in their own browser.
// A row is dated today by the server clock. The app may also log activity from its own history (done before Notion was
// connected or while offline): those rows keep the day the app recorded, never a future day, and say so in their details.
const NOTION = 'https://api.notion.com/v1';
const VERSION = '2022-06-28';

const allowed = (env) => env.APP_ORIGINS.split(',').map((s) => s.trim());
const cors = (env, origin) => (allowed(env).includes(origin)
  ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, Range', Vary: 'Origin' }
  : {});
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const notion = (token, path, init = {}) => fetch(`${NOTION}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Notion-Version': VERSION, 'Content-Type': 'application/json', ...init.headers } });
const bangkokDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const text = (s, n = 1900) => [{ type: 'text', text: { content: String(s ?? '').slice(0, n) } }];
const num = (v, lo, hi) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : null);
const FEELINGS = ['😀 สนุก', '🙂 ดี', '😐 เฉย ๆ', '😣 ยาก'];
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const KINDS = { 'บทเรียน': '✅', 'ข้อสอบจำลอง': '🏁', 'คลิปฝึก': '🎬', 'วัดระดับ': '🏅', TOEIC: '📝', 'สัตว์เลี้ยง': '🐾', 'อ่านหนังสือ': '📖', 'คำศัพท์': '🔖', 'ฝึกใช้ภาษา': '💬', 'ทวนศัพท์': '🗓️' };
const NONCE = /^[A-Za-z0-9_-]{16,64}$/;
/** The OAuth state carries the app's one-time nonce and its return address, so the app can refuse a Notion link it did not start. */
const packState = (nonce, back) => (NONCE.test(nonce ?? '') ? `${nonce}.${back}` : back);
const unpackState = (s) => { const i = s.indexOf('.'); const n = s.slice(0, i); return i > 0 && NONCE.test(n) && s.slice(i + 1).startsWith('http') ? { nonce: n, back: s.slice(i + 1) } : { nonce: '', back: s }; };

/** At most LIMIT data requests a minute from one address. Uses Cloudflare's rate-limit binding when the Worker has one,
 * otherwise a counter in this isolate, which still stops a single script hammering the proxy. */
const LIMIT = 60, seen = new Map();
async function tooMany(env, ip) {
  if (env.LIMITER) return !(await env.LIMITER.limit({ key: ip })).success;
  const now = Date.now(), w = seen.get(ip);
  if (!w || now - w.t > 60000) { seen.set(ip, { t: now, n: 1 }); if (seen.size > 5000) seen.clear(); return false; }
  return ++w.n > LIMIT;
}
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

/** Tables copied before activity types existed get the two newer columns added once. */
const ensureColumns = (token, db) => notion(token, `/databases/${db}`, { method: 'PATCH', body: JSON.stringify({ properties: {
  'ประเภท': { select: { options: Object.keys(KINDS).map((name) => ({ name })) } }, 'รายละเอียด': { rich_text: {} },
} }) });

// Match the template that was just duplicated. A title search alone could find somebody's other log.
async function findLog(token, templateId) {
  if (templateId) {
    const r = await notion(token, `/blocks/${encodeURIComponent(templateId)}/children?page_size=100`);
    const db = (await r.json()).results?.find(b => b.type === 'child_database' && b.child_database?.title === 'บันทึกรายวัน');
    return { db: db?.id ?? null, ...(db ? {} : { templateId }) };
  }
  const r = await notion(token, '/search', { method: 'POST', body: JSON.stringify({ query: 'บันทึกรายวัน', filter: { property: 'object', value: 'database' } }) });
  const records = (await r.json()).results ?? [];
  const matches = records.filter(db => {
    const title = db.title?.map(t => t.plain_text).join('');
    const fields = db.properties;
    return (!title || title.trim() === 'บันทึกรายวัน') && (!fields || (fields['บทที่เรียน'] && fields['วันที่'] && fields['เสร็จ'] && fields.Streak));
  });
  const choices = matches.map(db => ({ id: db.id, date: db.last_edited_time?.slice(0, 10) }));
  return choices.length === 1 ? { db: choices[0].id } : { db: null, choices };
}

function backToApp(path) {
  if (typeof path !== 'string' || !/^\/(words|read\/\d{4}(\/\d{1,3})?|shift\/[a-z-]{1,32})$/.test(path)) return [];
  return [{ type: 'text', text: { content: ' · กลับไปฝึก ↗', link: { url: 'https://kawinthorn11-collab.github.io/early-bird/#' + path } } }];
}

/** Mr.Pete: passes the question to the tutor gateway on the owner's Mac (through its tunnel) and streams the answer back.
 * The gateway checks TUTOR_TOKEN, so the tunnel address alone is not enough to use it. */
const ASLEEP = 'Mr.Pete พักอยู่ตอนนี้ (Mac ที่รัน 9Router ปิดอยู่) ลองใหม่ทีหลังนะครับ';
/** Who is asking: the Firebase user id from a valid ID token (Authorization: Bearer …), or null.
 * Checked against Google's published keys, this project, and the token's expiry, with WebCrypto only. */
const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let jwks = { keys: [], at: 0 };
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
async function firebaseUser(req, env) {
  const m = (req.headers.get('Authorization') ?? '').match(/^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/);
  const project = env.FIREBASE_PROJECT_ID;
  if (!m || !project) return null;
  let head, claims;
  try { [head, claims] = [m[1], m[2]].map((x) => JSON.parse(new TextDecoder().decode(b64(x)))); } catch { return null; }
  if (head.alg !== 'RS256') return null;
  let jwk = jwks.keys.find((k) => k.kid === head.kid);
  if (!jwk && Date.now() - jwks.at > 60000) {
    jwks = { keys: (await (await fetch(JWKS)).json()).keys ?? [], at: Date.now() };
    jwk = jwks.keys.find((k) => k.kid === head.kid);
  }
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const signed = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(m[3]), new TextEncoder().encode(`${m[1]}.${m[2]}`));
  const now = Date.now() / 1000;
  const fresh = claims.exp > now && claims.iat <= now + 300 && (claims.auth_time ?? 0) <= now + 300;
  return signed && fresh && claims.aud === project && claims.iss === `https://securetoken.google.com/${project}` && typeof claims.sub === 'string' && claims.sub ? claims.sub : null;
}

/** Only signed-in learners reach Mr.Pete; the gateway gets their user id to apply a daily limit per account. */
async function tutor(req, env, h) {
  if (!env.TUTOR_URL || !env.TUTOR_TOKEN) return json({ error: ASLEEP }, 503, h);
  const uid = await firebaseUser(req, env);
  if (!uid) return json({ error: 'เข้าสู่ระบบก่อนนะครับ แล้วค่อยคุยกับ Mr.Pete', signin: true }, 401, h);
  const body = await req.arrayBuffer();
  if (body.byteLength > 60000) return json({ error: 'too long' }, 413, h);
  let r;
  try {
    r = await fetch(`${env.TUTOR_URL.replace(/\/$/, '')}/tutor`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-tutor-token': env.TUTOR_TOKEN, 'x-tutor-uid': uid }, body });
  } catch { return json({ error: ASLEEP }, 503, h); }
  if (r.status >= 500 && !(r.headers.get('content-type') ?? '').includes('json')) return json({ error: ASLEEP }, 503, h);
  return new Response(r.body, { status: r.status, headers: { 'Content-Type': r.headers.get('content-type') ?? 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...h } });
}

// One fixed audio file, streamed in byte ranges. The browser never supplies a file ID or a URL.
async function focusAudio(req, env, h) {
  if (!env.FOCUS_FILE) return json({ error: 'unavailable' }, 503, h);
  const range = req.headers.get('Range');
  if (range && !/^bytes=\d{1,11}-\d{0,11}$/.test(range)) return json({ error: 'bad range' }, 416, h);
  const src = new URL('https://drive.usercontent.google.com/download');
  src.search = new URLSearchParams({ id: env.FOCUS_FILE, export: 'download', confirm: 't' });
  try {
    const audio = await fetch(src, { headers: range ? { Range: range } : {} });
    if (![200, 206].includes(audio.status) || !/^(audio\/(mpeg|mp3)|application\/octet-stream)/i.test(audio.headers.get('content-type') || '')) {
      await audio.body?.cancel();
      return json({ error: 'audio unavailable' }, audio.status === 416 ? 416 : 502, h);
    }
    const headers = new Headers({ ...h, 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes',
      'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Range, Content-Length', 'Cache-Control': 'private, max-age=3600' });
    for (const k of ['Content-Range', 'Content-Length']) if (audio.headers.has(k)) headers.set(k, audio.headers.get(k));
    return new Response(audio.body, { status: audio.status, headers });
  } catch { return json({ error: 'audio unavailable' }, 502, h); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') ?? '';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env, origin) });

    if (url.pathname === '/start') {
      const back = url.searchParams.get('return') ?? '';
      if (!allowed(env).some((o) => back.startsWith(o + '/'))) return new Response('unknown app address', { status: 400 });
      const go = new URL('https://api.notion.com/v1/oauth/authorize');
      go.search = new URLSearchParams({ client_id: env.NOTION_CLIENT_ID, response_type: 'code', owner: 'user', redirect_uri: `${url.origin}/callback`, state: packState(url.searchParams.get('nonce'), back) }).toString();
      return Response.redirect(go.toString(), 302);
    }

    if (url.pathname === '/callback') {
      const { nonce, back } = unpackState(url.searchParams.get('state') ?? '');
      if (!allowed(env).some((o) => back.startsWith(o + '/'))) return new Response('unknown app address', { status: 400 });
      const code = url.searchParams.get('code');
      if (!code) return Response.redirect(`${back}#/notion-done/cancel`, 302);
      const r = await fetch(`${NOTION}/oauth/token`, {
        method: 'POST',
        headers: { Authorization: `Basic ${btoa(`${env.NOTION_CLIENT_ID}:${env.NOTION_CLIENT_SECRET}`)}`, 'Content-Type': 'application/json', 'Notion-Version': VERSION },
        body: JSON.stringify({ grant_type: 'authorization_code', code, redirect_uri: `${url.origin}/callback` }),
      });
      const t = await r.json();
      if (!r.ok) return Response.redirect(`${back}#/notion-done/error`, 302);
      // Notion copies the template in the background, so the table may appear a few seconds after consent
      let found = {};
      for (let i = 0; i < 4 && !found.db; i++) {
        if (i) await new Promise(ok => setTimeout(ok, 1500));
        found = await findLog(t.access_token, t.duplicated_template_id);
        if (!t.duplicated_template_id && found.choices?.length) break;
      }
      const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ t: t.access_token, ...found, ws: t.workspace_name ?? '' })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return Response.redirect(`${back}#/notion-done/${nonce ? `${nonce}~` : ''}${payload}`, 302);
    }

    const h = cors(env, origin);
    const stream = req.method === 'GET' && url.pathname === '/focus';
    if ((!stream && req.method !== 'POST') || !h['Access-Control-Allow-Origin']) return json({ error: 'not allowed' }, 403, h);
    if (await tooMany(env, req.headers.get('CF-Connecting-IP') ?? 'unknown')) return json({ error: 'too many requests' }, 429, { ...h, 'Retry-After': '60' });
    if (stream) return focusAudio(req, env, h);
    if (url.pathname === '/tutor') return tutor(req, env, h);
    const body = await req.json().catch(() => ({}));
    if (!body.token) return json({ error: 'no token' }, 400, h);

    if (url.pathname === '/find') return json(await findLog(body.token, /^[0-9a-f-]{32,36}$/i.test(body.templateId ?? '') ? body.templateId : null), 200, h);

    if (url.pathname === '/log') {
      if (!body.db) return json({ error: 'no database' }, 400, h);
      const e = body.entry ?? {};
      const today = bangkokDay();
      const date = isDay(e.date) && e.date >= '2026-01-01' && e.date <= today ? e.date : today;
      const kind = Object.hasOwn(KINDS, e.kind) ? e.kind : 'บทเรียน';
      const detail = [date < today && '📥 บันทึกจากประวัติในแอป', e.detail].filter(Boolean).join(' · ');
      const props = {
        'บทที่เรียน': { title: text(e.lesson, 200) },
        'วันที่': { date: { start: date } },
        'ประเภท': { select: { name: kind } },
        ...(detail ? { 'รายละเอียด': { rich_text: [...text(detail, 400), ...backToApp(e.path)] } } : {}),
        'เสร็จ': { checkbox: true },
        'เวลาที่ใช้ (นาที)': { number: num(e.minutes, 0, 600) },
        'คะแนนควิซ (%)': { number: num(e.score, 0, 100) },
        Streak: { number: num(e.streak, 0, 10000) },
        'วันในเส้นทาง': { number: num(e.day, 1, 1000) },
        ...(LEVELS.includes(e.level) ? { 'ระดับ': { select: { name: e.level } } } : {}),
      };
      const page = () => notion(body.token, '/pages', { method: 'POST', body: JSON.stringify({ parent: { database_id: body.db }, icon: { type: 'emoji', emoji: KINDS[kind] }, properties: props }) });
      let r = await page();
      let out = await r.json();
      if (r.status === 400 && /ประเภท|รายละเอียด|property/i.test(out.message ?? '')) { await ensureColumns(body.token, body.db); r = await page(); out = await r.json(); }
      return r.ok ? json({ page: out.id }, 200, h) : json({ error: out.message ?? 'notion error' }, r.status, h);
    }

    if (url.pathname === '/note') {
      if (!body.page) return json({ error: 'no page' }, 400, h);
      const props = { 'หมายเหตุ': { rich_text: text(body.note) }, ...(FEELINGS.includes(body.feeling) ? { 'ความรู้สึก': { select: { name: body.feeling } } } : {}) };
      const r = await notion(body.token, `/pages/${body.page}`, { method: 'PATCH', body: JSON.stringify({ properties: props }) });
      const out = await r.json();
      return r.ok ? json({ ok: true }, 200, h) : json({ error: out.message ?? 'notion error' }, r.status, h);
    }

    return json({ error: 'not found' }, 404, h);
  },
};
