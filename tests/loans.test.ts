import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { circulation, publisherPdf } from '../worker/library.js';
import worker from '../worker/index.js';
import { BOOKS, PDF_BOOKS } from '../src/bookCatalog';
import { activeLoans, remaining } from '../src/loans';

const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync('worker/library.sql', 'utf8'));
const db = {
  prepare(sql: string) {
    const statement = sqlite.prepare(sql);
    return { bind: (...args: Array<string | number>) => Object.assign(
      () => ({ results: statement.all(...args) }), { first: () => statement.get(...args) }) };
  },
  batch(items: (()=>unknown)[]) {
    sqlite.exec('BEGIN');
    try { const results = items.map(run => run()); sqlite.exec('COMMIT'); return results; }
    catch (e) { sqlite.exec('ROLLBACK'); throw e; }
  }
};
const time = Date.UTC(2026,11,20,16,58,25,457);
const week = 7 * 24 * 60 * 60 * 1000;
const ids = BOOKS.slice(0,6).map(b => b.id);
const borrow = (i:number, user='p', at=time) => circulation(db, user, { action:'borrow',book:ids[i], now:0, due:0, uid:'q' },at);
const list = (at=time, user='p') => circulation(db, user, {action:'list'},at);
assert.deepEqual((await list()).loans, []);
assert.equal((await circulation(db,'p',{action:'borrow',book:'bad'},time)).error,'unknown-book');
assert.equal((await circulation(db,'p',null,time)).error,'action');
const first = (await borrow(0)).loans[0];
assert.equal(first.borrowed,time);
assert.equal(first.due,time+week);
assert.equal((await borrow(0,'p',time+20)).loans[0].receipt,first.receipt);
assert.equal((await borrow(0,'q')).loans.length,1);
const requests = await Promise.all([1,2,3,4,5].map(i=>borrow(i,'p',time+200)));
assert.equal(requests.filter(r=>r.error === 'full').length,3);
assert.equal((await list(time+week-1)).loans.length,3);
assert.equal((await list(time+week)).loans.length,2);
assert.equal((await borrow(0,'p',time+week)).loans.length,3);
const giveBack = (receipt: string, user='p') => circulation(db, user, { action:'return', book:ids[0], receipt }, time+week+1);
const late = await giveBack(first.receipt);
assert.equal(late.error,'reborrowed');
assert.equal(late.loans.length,3);
const current = late.loans.find((row:any)=>row.book===ids[0]);
assert.notEqual(current.receipt,first.receipt);
await giveBack(current.receipt,'q');
assert.equal((await giveBack(current.receipt)).loans.length,2);
assert.equal((await giveBack(current.receipt)).loans.length,2);
assert.equal((await borrow(3,'p',time+week+10)).loans.length,3);
assert.equal((await list(time+week+200)).loans.length,1);
assert.equal((await circulation(db,'p',{action:'clear'},time+week+210)).loans.length,0);
assert.equal((await list(time+week+500,'q')).loans.length,0);
assert.equal(sqlite.prepare('SELECT count(*) AS n FROM loans').get()?.n,0);
const pdf=PDF_BOOKS[0];
const headers={'Cache-Control':'private, no-store'};
assert.equal((await publisherPdf(db,'alice','https://example.org/invalid.pdf',headers)).status,404);
const stamp=Date.now();
const item = await circulation(db,'alice',{action:'borrow', book:pdf.id},stamp);
assert.equal(activeLoans(item.loans, stamp+week).length,0);
assert.equal(activeLoans(item.loans, stamp+week-1).length,1);
assert.equal(remaining(stamp+week,stamp),'เหลือ 7 วัน');
assert.equal(remaining(stamp+week,stamp+week-1),'เหลือ 1 นาที');
assert.equal(remaining(stamp+week,stamp+week),'ครบกำหนดแล้ว');
const originalFetch=globalThis.fetch;
try {
  globalThis.fetch=async (url,opts) => {
    assert.equal(url,pdf.pdf!.url);
    assert.deepEqual(opts?.headers,{Accept:'application/pdf'});
    return new Response('%PDF-demo',{headers:{'content-type':'application/pdf'}});
  };
  const stream=await publisherPdf(db,'alice',pdf.id,headers);
  assert.equal(stream.status,200);
  assert.equal(await stream.text(),'%PDF-demo');
  assert.equal(stream.headers.get('cache-control'),'private, no-store');
  assert.equal((await publisherPdf(db,'bob',pdf.id,headers)).status,200, 'allowlisted public PDFs stream for any reader without loan lockout');
  globalThis.fetch=async () => new Response('<html>not a PDF</html>',{headers:{'content-type':'text/html'}});
  assert.equal((await publisherPdf(db,'alice',pdf.id,headers)).status,502);
} finally { globalThis.fetch=originalFetch; }
await circulation(db,'alice',{action:'return',book:pdf.id,receipt:item.loans[0].receipt});
assert.equal((await publisherPdf(db,'alice','non-existent-book',headers)).status,404, 'unknown books are rejected');
for (const book of PDF_BOOKS.filter(b=>b.pdf?.directOnly||b.pdf?.collection)) {
  assert.equal((await publisherPdf(db,'anna',book.id,headers)).status,404, book.id + ' must open with the publisher');
}
const direct = PDF_BOOKS.find(b => b.id === 'pdf-attention')!;
const example = await circulation(db,'anna',{action:'borrow',book:direct.id});
assert.equal(example.loans[0].book, direct.id);
assert.equal((await publisherPdf(db,'anna',direct.id,headers)).status,404, 'personal workbooks never pass through our server');
const textbook = PDF_BOOKS.find(b => b.id === 'pdf-home-school')!;
const origFetch2 = globalThis.fetch;
try {
  globalThis.fetch = async () => new Response('%PDF-open', { headers: { 'content-type': 'application/pdf' } });
  assert.equal((await publisherPdf(db,'anna',textbook.id,headers)).status,200, 'allowlisted public textbooks stream immediately without loan lockout');
} finally { globalThis.fetch = origFetch2; }
const newcomers=PDF_BOOKS.filter(b=>b.series==='journey');
const chosen=['pdf-art-ia24','pdf-guest-ee10','pdf-study-examt1'];
for(const book of chosen){
  const result=await circulation(db,'new-reader',{action:'borrow',book},time);
  assert.equal(result.loans.find((x:{book:string})=>x.book===book).due,time+week);
}
assert.equal((await circulation(db,'new-reader',{action:'borrow',book:newcomers[0].id},time)).error,'full');
assert.equal((await list(time+week,'new-reader')).loans.length,0);
sqlite.close();

const origin = 'https://kawinthorn11-collab.github.io';
const api = (from:string) => worker.fetch(new Request('https://proxy.test/library', {
  method:'POST',headers:{Origin:from,'content-type':'application/json'}, body:JSON.stringify({ action:'list',uid:'p' })
}), {APP_ORIGINS:origin,FIREBASE_PROJECT_ID:'demo'});
assert.equal((await api('https://elsewhere.example')).status,403);
const unauthorized = await api(origin);
assert.equal(unauthorized.status,401);
assert.match(unauthorized.headers.get('Cache-Control')!,/no-store/);
console.log('library SQL and origin checks passed: 3 unique slots, server time, expiry, stale receipt, returns, account isolation');
