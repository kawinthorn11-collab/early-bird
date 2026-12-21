import pictureBooks from '../content/library.json';
import pdfBooks from '../content/editions.json';

const catalog = new Set([...pictureBooks, ...pdfBooks].map(b => b.id));
const WEEK = 7 * 24 * 60 * 60 * 1000;

// Use the same server timestamp for the whole transaction. D1 batch is atomic.
// INSERT…SELECT picks one free slot, the two unique keys also make retries safe.
export async function circulation(db, uid, request, now = Date.now()) {
  const { action, book, receipt } = request ?? {};
  if (!['list', 'borrow', 'return', 'clear'].includes(action)) return { error: 'action' };
  if (action === 'borrow' && !catalog.has(book)) return { error: 'unknown-book' };
  if (action === 'return' && (typeof book !== 'string' || typeof receipt !== 'string' || receipt.length !== 36)) {
    return { error: 'receipt' };
  }
  const statements = [db.prepare('DELETE FROM loans WHERE due <= ?').bind(now)];
  if (action === 'borrow') {
    statements.push(db.prepare(`
      INSERT OR IGNORE INTO loans (member, slot, book, receipt, borrowed, due)
      SELECT ?, available, ?, ?, ?, ?
      FROM (SELECT 1 AS available UNION ALL SELECT 2 UNION ALL SELECT 3)
      WHERE NOT EXISTS (SELECT 1 FROM loans WHERE member = ? AND slot = available)
      ORDER BY available LIMIT 1
    `).bind(uid, book, crypto.randomUUID(), now, now + WEEK, uid));
  } else if (action === 'return') {
    statements.push(db.prepare('DELETE FROM loans WHERE member = ? AND book = ? AND receipt = ?').bind(uid, book, receipt));
  } else if (action === 'clear') {
    statements.push(db.prepare('DELETE FROM loans WHERE member = ?').bind(uid));
  }
  statements.push(db.prepare('SELECT book, receipt, borrowed, due FROM loans WHERE member = ? AND due > ? ORDER BY due, slot').bind(uid, now));
  const rows = await db.batch(statements);
  const loans = rows.at(-1).results;
  const active = loans.find(row => row.book === book);
  const error = action === 'borrow' && !active ? 'full' : action === 'return' && active ? 'reborrowed' : undefined;
  return { now, loans, ...(error && { error }) };
}

// Some public education hosts serve PDFs without CORS. Only the exact
// publisher URL for a checked-out title can be streamed. Forward no headers,
// user data, tokens, cookies, or query parameters from the incoming request.
// CCI workbooks are for personal use and open directly from their publisher.
const sources = new Map(pdfBooks.filter(b => new URL(b.pdf.url).hostname !== 'www.cci.health.wa.gov.au')
  .map(b => [b.id, b.pdf.url]));
export async function publisherPdf(db, uid, book, headers) {
  const status = code => new Response(null, { status: code, headers });
  const url = sources.get(book);
  if (!url) return status(404);
  const row = await db.prepare('SELECT 1 AS ok FROM loans WHERE member = ? AND book = ? AND due > ?')
    .bind(uid, book, Date.now()).first();
  if (!row) return status(403);
  const response = await fetch(url, { headers: { Accept: 'application/pdf' }, redirect: 'follow' });
  if (!response.ok || !/application\/(?:pdf|octet-stream)/i.test(response.headers.get('Content-Type') ?? '')) return status(502);
  return new Response(response.body, { headers: { ...headers, 'Content-Type': 'application/pdf',
    'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
}
