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

for (const [path,expected] of [
  ['/books/phrases/cafe-01',true],['/books/phrases/tale-26',true],
  ['/books/phrases/cafe-21',false],['/books/phrases/tale-01/private',false],['/books/phrases/cafe-01?note=x',false],
  ['/games/orders',true],['/games/orders/diner-23',true],['/games/orders/diner-42',true],
  ['/games/orders/diner-43',false],['/games/orders/diner-00',false],['/games/orders/extra',false]]) {
  const result=await post('/log',{token:'t',db:'db1',entry:{lesson:'Diner',kind:'ฝึกใช้ภาษา',detail:'Listen again',path}});
  assert.equal(result.status,200);
  assert.equal(sent.at(-1).init.body.includes(APP+'/early-bird/#'+path),expected,path);
}

const yesterday = new Date(Date.now() + 7 * 3600e3 - 86400e3).toISOString().slice(0, 10);
r = await post('/log', { token: 't', db: 'db1', entry: { lesson: 'แบบทดสอบวัดระดับ', kind: 'วัดระดับ', date: yesterday, detail: 'B1 · 47/100' } });
let lb = JSON.parse(sent.at(-1).init.body);
assert.equal(lb.properties['วันที่'].date.start, yesterday, 'activity from the app history keeps its own day');
assert.equal(lb.properties['รายละเอียด'].rich_text[0].text.content, '📥 บันทึกจากประวัติในแอป · B1 · 47/100', 'and says it came from history');
assert.equal(lb.properties['ประเภท'].select.name, 'วัดระดับ'); assert.equal(lb.icon.emoji, '🏅');
r = await post('/log', { token: 't', db: 'db1', entry: { lesson: 'x', kind: 'hack', date: '2999-01-01' } });
lb = JSON.parse(sent.at(-1).init.body);
assert.equal(lb.properties['วันที่'].date.start, today, 'a future day is never written');
assert.equal(lb.properties['ประเภท'].select.name, 'บทเรียน', 'unknown kinds fall back to a lesson');
{
  const calls = [];
  const prev = globalThis.fetch;
  let first = true;
  globalThis.fetch = async (u: unknown, init?: RequestInit) => {
    calls.push(`${init?.method} ${String(u).replace('https://api.notion.com/v1', '')}`);
    if (init?.method==='GET') return Response.json({properties:{'บทที่เรียน':{},'วันที่':{},'เสร็จ':{},Streak:{}}});
    if (String(u).endsWith('/pages') && first) { first = false; return new Response(JSON.stringify({ message: 'ประเภท is not a property that exists.' }), { status: 400 }); }
    return new Response(JSON.stringify({ id: 'page-2' }), { status: 200 });
  };
  r = await post('/log', { token: 't', db: 'old-db', entry: { lesson: 'x', kind: 'TOEIC' } });
  assert.equal(r.status, 200, 'an older table is upgraded and the row still lands');
  assert.deepEqual(calls, ['POST /pages', 'GET /databases/old-db', 'PATCH /databases/old-db', 'POST /pages']);
  globalThis.fetch = prev;
}
r = await post('/log', { token: 't', db: 'db1', entry: {} }, 'https://evil.example');
assert.equal(r.status, 403, 'other websites refused');
r = await post('/note', { token: 't', page: 'p1', feeling: 'hack', note: 'สนุกมาก' });
const nb = JSON.parse(sent.at(-1).init.body);
assert.equal(nb.properties['ความรู้สึก'], undefined, 'unknown feeling ignored');
assert.equal(nb.properties['หมายเหตุ'].rich_text[0].text.content, 'สนุกมาก');
r = await post('/notion/weekly', { token:'t', db:'db1', report:{ minutes:840, readiness:55,
  mistakes:[{pattern:'Article',fix:'Could I have a refill?',wrong:'PRIVATE',count:1}], words:[], plan:['Listen.'] } });
assert.equal(r.status,200);
const weekly = JSON.parse(sent.at(-1).init.body);
assert.equal(weekly.properties['เวลาที่ใช้ (นาที)'].number,840);
assert.doesNotMatch(JSON.stringify(weekly),/PRIVATE/);
assert.match(JSON.stringify(weekly.children),/Could I have a refill/);
{
  const prev = globalThis.fetch;
  globalThis.fetch = async () => Response.json({results:['3:word:en-refill','3:practice:sample'].map((key,i)=>({
    id:'page-'+i, properties:{'รหัสกิจกรรม':{rich_text:[{plain_text:key}]},'ทวนแล้ว':{checkbox:false}},
  }))});
  r = await post('/notion/pull',{token:'t',db:'db1'});
  assert.equal(r.status,200);
  const {items}=await r.json();
  assert.deepEqual(items.map(item=>[item.key,item.reviewed]),[['3:word:en-refill',false]]);
  globalThis.fetch = prev;
}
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
