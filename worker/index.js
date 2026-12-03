// Early Bird ↔ Notion proxy (Cloudflare Worker). Notion's API cannot be called from a browser, so this does
// the OAuth exchange and writes log rows. It stores nothing: the learner's Notion token lives in their own browser.
// The row date is set here from the server clock, and "เสร็จ" is always ticked, so a row can only record a lesson
// finished just now; nothing can be back-dated or ticked for a day that did not happen.
const NOTION = 'https://api.notion.com/v1';
const VERSION = '2022-06-28';

const allowed = (env) => env.APP_ORIGINS.split(',').map((s) => s.trim());
const cors = (env, origin) => (allowed(env).includes(origin)
  ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
  : {});
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const notion = (token, path, init = {}) => fetch(`${NOTION}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Notion-Version': VERSION, 'Content-Type': 'application/json', ...init.headers } });
const bangkokDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const text = (s, n = 1900) => [{ type: 'text', text: { content: String(s ?? '').slice(0, n) } }];
const num = (v, lo, hi) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : null);
const FEELINGS = ['😀 สนุก', '🙂 ดี', '😐 เฉย ๆ', '😣 ยาก'];
const LEVELS = ['A2', 'B1', 'B2', 'C1'];

/** The daily-log database inside the learner's copy of the template, or one found by title. */
async function findLog(token, templateId) {
  if (templateId) {
    const r = await notion(token, `/blocks/${templateId}/children?page_size=100`);
    const db = (await r.json()).results?.find((b) => b.type === 'child_database');
    if (db) return db.id;
  }
  const r = await notion(token, '/search', { method: 'POST', body: JSON.stringify({ query: 'บันทึกรายวัน', filter: { property: 'object', value: 'database' } }) });
  return (await r.json()).results?.[0]?.id ?? null;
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
      go.search = new URLSearchParams({ client_id: env.NOTION_CLIENT_ID, response_type: 'code', owner: 'user', redirect_uri: `${url.origin}/callback`, state: back }).toString();
      return Response.redirect(go.toString(), 302);
    }

    if (url.pathname === '/callback') {
      const back = url.searchParams.get('state') ?? '';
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
      let db = null;
      for (let i = 0; i < 4 && !db; i++) { if (i) await new Promise((ok) => setTimeout(ok, 1500)); db = await findLog(t.access_token, t.duplicated_template_id); }
      const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ t: t.access_token, db, ws: t.workspace_name ?? '' })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return Response.redirect(`${back}#/notion-done/${payload}`, 302);
    }

    const h = cors(env, origin);
    if (req.method !== 'POST' || !h['Access-Control-Allow-Origin']) return json({ error: 'not allowed' }, 403, h);
    const body = await req.json().catch(() => ({}));
    if (!body.token) return json({ error: 'no token' }, 400, h);

    if (url.pathname === '/find') return json({ db: await findLog(body.token, null) }, 200, h);

    if (url.pathname === '/log') {
      if (!body.db) return json({ error: 'no database' }, 400, h);
      const e = body.entry ?? {};
      const props = {
        'บทที่เรียน': { title: text(e.lesson, 200) },
        'วันที่': { date: { start: bangkokDay() } },
        'เสร็จ': { checkbox: true },
        'เวลาที่ใช้ (นาที)': { number: num(e.minutes, 0, 600) },
        'คะแนนควิซ (%)': { number: num(e.score, 0, 100) },
        Streak: { number: num(e.streak, 0, 10000) },
        'วันในเส้นทาง': { number: num(e.day, 1, 1000) },
        ...(LEVELS.includes(e.level) ? { 'ระดับ': { select: { name: e.level } } } : {}),
      };
      const r = await notion(body.token, '/pages', { method: 'POST', body: JSON.stringify({ parent: { database_id: body.db }, icon: { type: 'emoji', emoji: '✅' }, properties: props }) });
      const out = await r.json();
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
