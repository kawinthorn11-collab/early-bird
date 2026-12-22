import firstShift from '../content/b2/first-shift.json';
import { circulation, publisherPdf } from './library.js';

// Early Bird ↔ Notion proxy (Cloudflare Worker). Notion's API cannot be called from a browser, so this does
// the OAuth exchange and writes log rows. The Notion integration stores nothing: the learner's Notion token lives in their own browser.
// A row is dated today by the server clock. The app may also log activity from its own history (done before Notion was
// connected or while offline): those rows keep the day the app recorded, never a future day, and say so in their details.
const NOTION = 'https://api.notion.com/v1';
const VERSION = '2022-06-28';

const allowed = (env) => env.APP_ORIGINS.split(',').map((s) => s.trim());
const cors = (env, origin) => (allowed(env).includes(origin)
  ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, Range', 'Access-Control-Expose-Headers':'Retry-After', Vary: 'Origin' }
  : {});
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const notion = (token, path, init = {}) => fetch(`${NOTION}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Notion-Version': VERSION, 'Content-Type': 'application/json', ...init.headers } });
const bangkokDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const text = (s, n = 1900) => [{ type: 'text', text: { content: String(s ?? '').slice(0, n) } }];
const num = (v, lo, hi) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : null);
const FEELINGS = ['😀 สนุก', '🙂 ดี', '😐 เฉย ๆ', '😣 ยาก'];
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const KINDS = { 'บทเรียน': '✅', 'ข้อสอบจำลอง': '🏁', 'คลิปฝึก': '🎬', 'วัดระดับ': '🏅', TOEIC: '📝', 'สัตว์เลี้ยง': '🐾', 'อ่านหนังสือ': '📖', 'คำศัพท์': '🔖', 'ฝึกใช้ภาษา': '💬', 'ทวนศัพท์': '🗓️', 'ผ่านหน่วย':'🏆' };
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
const isDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;

// Never replace a user's existing properties, select options, notes or manual review ticks.
const coreFields = {
  'ประเภท': { select: { options: Object.keys(KINDS).map(name=>({ name })) } },
  'รายละเอียด': { rich_text: {} },
};
const scheduleFields = {
  'รอบเรียน': { number: { format:'number' } }, 'นัดทวน': { date: {} }, 'ฝึกต่อ': { rich_text: {} },
  'เปิดแบบฝึก': { url: {} }, 'รหัสกิจกรรม': { rich_text: {} }, 'ทวนแล้ว': { checkbox: {} },
};
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const logError = (r,h) => json({ error:'notion' }, r.ok?502:r.status, {
  ...h, ...(r.status===429?{ 'Retry-After':r.headers.get('Retry-After') || '60' }:{}),
});
// Probe the same schema and lookup the logger uses. No sample lesson is
// inserted and no page content or workspace details are sent back to the app.
const findActivity = (token, db, key) => notion(token,'/databases/'+db+'/query',{
  method:'POST', body:JSON.stringify({
    page_size:1, filter:{ property:'รหัสกิจกรรม',rich_text:{equals:key} },
  }),
});
async function logStatus(token, db, h) {
  const schema = await notion(token,'/databases/'+db,{method:'GET'});
  if (!schema.ok) return logError(schema,h);
  const columns = (await schema.json()).properties;
  const required = {
    'บทที่เรียน':'title', 'วันที่':'date', 'เสร็จ':'checkbox', Streak:'number',
    'เวลาที่ใช้ (นาที)':'number', 'คะแนนควิซ (%)':'number', 'วันในเส้นทาง':'number', 'ระดับ':'select',
  };
  if (!columns || Object.entries(required).some(([key,type])=>columns[key]?.type!==type)) {
    return json({ state:'template' },200,h);
  }
  const extra = Object.entries({...coreFields, ...scheduleFields});
  if (extra.some(([key,def])=>columns[key] && !Object.hasOwn(def,columns[key].type))) {
    return json({ state:'template' },200,h);
  }
  if (extra.some(([key])=>!columns[key])) return json({ state:'legacy' },200,h);
  const check = await findActivity(token,db,'system:connection-check');
  if (!check.ok) return logError(check,h);
  if (!Array.isArray((await check.json()).results)) return json({error:'notion query'},502,h);
  return json({ state:'ready' },200,h);
}
async function ensureColumns(token, db, extended) {
  const path = '/databases/' + db;
  const schema = await notion(token,path,{method:'GET'});
  if (!schema.ok) return schema;
  const current = (await schema.json()).properties;
  if (!current?.['บทที่เรียน'] || !current['วันที่'] || !current['เสร็จ'] || !current.Streak) {
    return new Response(null,{status:400});
  }
  const fields = extended ? { ...coreFields,...scheduleFields } : coreFields;
  const properties = Object.fromEntries(Object.entries(fields).filter(([name])=>!Object.hasOwn(current,name)));
  return Object.keys(properties).length
    ? notion(token, path, { method:'PATCH', body:JSON.stringify({properties}) })
    : new Response(null,{status:204});
}

function activityUrl(path) {
  if (typeof path !== 'string' || !/^\/(words(?:\/review)?|read\/(?:\d{4}|pdf-[a-z0-9-]{1,64})(?:\/[1-9]\d{0,3})?|(?:shift|mini)\/[a-z0-9-]{1,48}|(?:unit|guide|check)\/(?:[1-9]|1[0-2])|ep\/[A-Z]\d{2}\/minute|(?:ep|mock|clip)\/[a-zA-Z0-9_-]{1,40}|path(?:\/review|\/roles\/(?:denali\/)?[A-Z]\d{2}-[1-3])?|pet|toeic|journal)$/.test(path)) return null;
  if (path.startsWith('/path/roles/denali/') && !firstShift.some(item=>path==='/path/roles/denali/'+item.key)) return null;
  return 'https://kawinthorn11-collab.github.io/early-bird/#' + path;
}

async function writeLog(token, db, e, h) {
  const today = bangkokDay();
  const date = isDay(e.date) && e.date >= '2026-01-01' && e.date <= today ? e.date : today;
  const kind = Object.hasOwn(KINDS, e.kind) ? e.kind : 'บทเรียน';
  const link = activityUrl(e.path);
  const detail = [date < today && '📥 บันทึกจากประวัติในแอป', e.detail].filter(Boolean).join(' · ');
  const key = e.round===2 && typeof e.key==='string' && /^[a-zA-Z0-9:_/'-]{1,180}$/.test(e.key) ? '2:'+e.key : null;
  if ((e.key || e.round) && !key) return json({ error:'activity key' },400,h);
  const due = isDay(e.due) && e.due>=date && Date.parse(e.due)-Date.parse(date)<=366*86400000 ? e.due : null;
  let extended = !!key, upgraded = false;
  // The same lesson can be sent after a network timeout, a retry or syncing another device.
  // Return the previous page untouched. If a query fails transiently, do not create a second row.
  if (key) {
    const find = () => findActivity(token,db,key);
    let query=await find();
    if (query.status===400) {
      const schema=await ensureColumns(token,db,true);
      if (schema.ok) { upgraded=true; query=await find(); }
      else if (schema.status===403 || schema.status===400) extended=false;
      else return logError(schema,h);
    }
    if (extended) {
      if (!query.ok) return logError(query,h);
      const data=await query.json();
      if (!Array.isArray(data.results)) return json({error:'notion query'},502,h);
      if (data.results[0]?.id) return json({page:data.results[0].id,existing:true},200,h);
    }
  }
  const page = () => {
    const line = [detail,!extended&&e.next,!extended&&due&&'ทวน '+due].filter(Boolean).join(' · ');
    const back = link ? [{type:'text',text:{content:' · กลับไปฝึก ↗',link:{url:link}}}] : [];
    const props = {
      'บทที่เรียน': { title: text(e.lesson, 200) },
      'วันที่': { date: { start: date } },
      'ประเภท': { select: { name: kind } },
      ...(line || link ? { 'รายละเอียด': { rich_text: [...text(line, 640), ...back] } } : {}),
      'เสร็จ': { checkbox: true },
      'เวลาที่ใช้ (นาที)': { number: num(e.minutes, 0, 600) },
      'คะแนนควิซ (%)': { number: num(e.score, 0, 100) },
      Streak: { number: num(e.streak, 0, 10000) },
      'วันในเส้นทาง': { number: num(e.day, 1, 1000) },
      ...(LEVELS.includes(e.level) ? { 'ระดับ': { select: { name: e.level } } } : {}),
      ...(extended ? {
        'รอบเรียน': { number: e.round }, 'รหัสกิจกรรม': { rich_text: text(key,200) },
        'ทวนแล้ว': { checkbox: false },
        ...(link?{ 'เปิดแบบฝึก': { url:link } }:{}),
        ...(due?{ 'นัดทวน': { date:{ start:due } } }:{}),
        ...(e.next?{ 'ฝึกต่อ': { rich_text:text(e.next,380) } }:{}),
      }:{}),
    };
    return notion(token, '/pages', {method:'POST', body:JSON.stringify({parent:{ database_id:db },icon:{type:'emoji',emoji:KINDS[kind]},properties:props})});
  };
  let r=await page();
  if (r.status===400 && !upgraded) {
    const err=await r.json();
    if (/ประเภท|รายละเอียด|property|รอบเรียน|นัดทวน|ทวนแล้ว|ฝึกต่อ|เปิดแบบฝึก/i.test(err.message ?? '')) {
      const schema=await ensureColumns(token,db,extended);
      if (schema.ok) r=await page();
      else if (extended && schema.status===403) { extended=false; r=await page(); }
      else return logError(schema,h);
    }
  }
  if (!r.ok) return logError(r,h);
  const created=await r.json();
  return created.id ? json({page:created.id,extended},200,h) : json({error:'notion page'},502,h);
}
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
    if (url.pathname === '/library') {
      const headers = { ...h, 'Cache-Control': 'private, no-store' };
      const uid = await firebaseUser(req, env);
      if (!uid) return json({ error: 'signin' }, 401, headers);
      const text = await req.text();
      if (text.length > 600) return json({ error: 'size' }, 413, headers);
      try {
        const request = JSON.parse(text);
        if (request?.action === 'pdf') return await publisherPdf(env.LIBRARY, uid, request.book, headers);
        const result = await circulation(env.LIBRARY, uid, request);
        return json(result, result.loans ? (result.error ? 409 : 200) : 400, headers);
      } catch (e) {
        return json({ error: 'library' }, e instanceof SyntaxError ? 400 : 503, headers);
      }
    }
    const body = await req.json().catch(() => ({}));
    if (!body.token) return json({ error: 'no token' }, 400, h);

    if (url.pathname === '/find') return json(await findLog(body.token, /^[0-9a-f-]{32,36}$/i.test(body.templateId ?? '') ? body.templateId : null), 200, h);

    if (url.pathname === '/log' || url.pathname === '/log-status') {
      if (typeof body.db!=='string' || !ID.test(body.db)) return json({ error: 'no database' }, 400, h);
      try {
        if (url.pathname === '/log-status') {
          return await logStatus(body.token, body.db, { ...h, 'Cache-Control':'private, no-store' });
        }
        return await writeLog(body.token,body.db,body.entry ?? {},h);
      }
      catch { return json({error:'notion unavailable'},503,h); }
    }

    if (url.pathname === '/note') {
      if (typeof body.page!=='string' || !ID.test(body.page)) return json({ error: 'no page' }, 400, h);
      const props = { 'หมายเหตุ': { rich_text: text(body.note) }, ...(FEELINGS.includes(body.feeling) ? { 'ความรู้สึก': { select: { name: body.feeling } } } : {}) };
      const r = await notion(body.token, `/pages/${body.page}`, { method: 'PATCH', body: JSON.stringify({ properties: props }) });
      const out = await r.json();
      return r.ok ? json({ ok: true }, 200, h) : json({ error: out.message ?? 'notion error' }, r.status, h);
    }

    return json({ error: 'not found' }, 404, h);
  },
};
