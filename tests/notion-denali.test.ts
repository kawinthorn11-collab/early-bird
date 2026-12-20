import assert from 'node:assert/strict';
import worker from '../worker/index.js';
const fetchBefore = globalThis.fetch;
const origin = 'https://example.test';
const env = { APP_ORIGINS: origin };
const post = (url: string, body: object) => worker.fetch(new Request('https://worker.test' + url, {
  method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ token: 'example', ...body }),
}), env);
try {
  const db = (id: string) => ({ id, title:[{plain_text:'บันทึกรายวัน'}], properties: { 'บทที่เรียน': {}, 'วันที่': {}, 'เสร็จ': {}, Streak:{} } });
  const calls: Record<string, any>[] = [];
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/search')) return Response.json({ results: [db('db-one'), db('db-two'), { ...db('unrelated'), properties:{ 'วันที่': {} } }] });
    calls.push(JSON.parse(String(options!.body)));
    return Response.json({ id: 'result' });
  };
  const result = await (await post('/find',{})).json();
  assert.equal(result.db, null);
  assert.deepEqual(result.choices.map((x:{id:string}) => x.id), ['db-one','db-two']);
  assert.equal(calls.length, 0);
  for (const kind of ['อ่านหนังสือ','คำศัพท์','ฝึกใช้ภาษา','ทวนศัพท์']) {
    const r = await post('/log', { db: 'db-two', entry: { kind, lesson: 'Tray', detail: 'Book and page', path: '/read/0296/1' } });
    assert.equal(r.status, 200);
    const row = calls.at(-1)!;
    assert.equal(row.parent.database_id, 'db-two');
    assert.equal(row.properties['ประเภท'].select.name, kind);
    assert.equal(row.properties['รายละเอียด'].rich_text[1].text.link.url, 'https://kawinthorn11-collab.github.io/early-bird/#/read/0296/1');
  }
  await post('/log',{ db:'db-one',entry:{lesson:'xx',kind:'คำศัพท์',detail:'example',path:'https://other.invalid/'} });
  assert.equal(calls.at(-1)!.properties['รายละเอียด'].rich_text.length, 1);
} finally { globalThis.fetch = fetchBefore; }
console.log('Notion destination choice and learning links tests passed');
