import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { ALTERNATE_EDITIONS, findBook, relatedEditions, PICTURE_BOOKS as BOOKS, BOOKS as ALL_BOOKS, PDF_BOOKS, SHELF_ORDER, TOPIC_SHORTCUTS } from '../src/bookCatalog';
import { GENRES, STYLES, inkTokens, wordKey, type Edition } from '../src/reading';
import { LESSON_STOPS } from '../src/path';
import { MAX_PDF_BYTES } from '../src/pdfStream';
import scenes from '../content/shift.json';
const glossary = JSON.parse(readFileSync('public/books/meanings.json', 'utf8'));
const words = new Set<string>(), stories = new Set<string>();
const catalog = readFileSync('public/books/catalog.csv', 'utf8').trim().split('\n').slice(1);
assert.equal(catalog.length, BOOKS.length);
let pages = 0, overrides = 0;
assert.ok(BOOKS.length >= 212);
assert.ok(ALL_BOOKS.length >= 1000);
assert.equal(BOOKS.filter(b => b.original).length, 12);
assert.equal(PDF_BOOKS.filter(b => b.series === 'field').length, 96);
assert.equal(new Set(BOOKS.map(b => b.id)).size, BOOKS.length);
assert.equal(new Set(BOOKS.map(b => b.title.toLowerCase())).size, BOOKS.length);
assert.deepEqual([...new Set(BOOKS.map(b => b.level))].sort(), ['A1','A2','B1','B2']);
assert.equal(new Set(BOOKS.filter(b => !b.original).map(b => b.category)).size, 8);
assert.equal(new Set(ALL_BOOKS.map(b => b.category)).size, Object.keys(GENRES).length);
assert.equal(new Set(BOOKS.map(b => b.style)).size, 7);
assert.equal(new Set(ALL_BOOKS.map(b => b.style)).size, Object.keys(STYLES).length);
assert.ok(PDF_BOOKS.length  >= 788, `Expected  >= 788 PDF books, got ${PDF_BOOKS.length}`);
assert.ok(BOOKS.length + PDF_BOOKS.filter(b => b.pages <= 250).length >= 199, 'Expected ~200 core illustrated books');
assert.equal(SHELF_ORDER.length, ALL_BOOKS.length);
assert.deepEqual(new Set(SHELF_ORDER),new Set(ALL_BOOKS));
assert.equal(TOPIC_SHORTCUTS.length, 3);
const guided = PDF_BOOKS.filter(b => b.pdf?.start);
assert.equal(guided.filter(b=>b.series!=='journey').length, 195);
assert.equal(guided.filter(b=>b.series==='journey').length, 318);
assert.equal(ALTERNATE_EDITIONS.length, 5);
for (const alternate of ALTERNATE_EDITIONS) {
  const main = findBook(alternate.alternateOf!)!;
  assert.ok(ALL_BOOKS.includes(main) && !ALL_BOOKS.includes(alternate));
  assert.equal(findBook(alternate.id),alternate);
  assert.ok(relatedEditions(main).includes(alternate));
  assert.ok(relatedEditions(alternate).includes(main));
}
for (const b of guided) {
  assert.ok(b.pdf!.start! > 1 && b.pdf!.start! <= b.pages);
  assert.ok(LESSON_STOPS.some(s => s.id === b.pdf!.lesson));
  assert.match(b.level,/^(A[12]|B[12]|C1)$/);
}
assert.equal(new Set(ALL_BOOKS.map(b=>b.id)).size, ALL_BOOKS.length);
assert.equal(new Set(ALL_BOOKS.map(b=>b.title.toLowerCase())).size, ALL_BOOKS.length);
assert.equal(new Set(PDF_BOOKS.map(b=>b.pdf!.url)).size, PDF_BOOKS.length);
assert.equal(new Set(PDF_BOOKS.map(b=>b.pdf!.sha256)).size, PDF_BOOKS.length);
for (const b of [...PDF_BOOKS,...ALTERNATE_EDITIONS]) {
  const f = b.pdf!;
  assert.ok(!b.hook.includes('with clear pictures and everyday English') && !b.answer.includes('explains key facts'), b.id);
  if (f.lesson) assert.ok(LESSON_STOPS.some(s=>s.id===f.lesson), b.id);
  assert.ok(f.bytes <= MAX_PDF_BYTES, b.id + ' is larger than the reader limit');
  assert.ok(GENRES[b.category] && STYLES[b.style]);
  assert.ok(b.question.endsWith('?') && b.answer.length > 10 && b.hook.toLowerCase().includes(f.term));
  assert.match(f.sha256, /^[0-9a-f]{64}$/);
  assert.ok(f.bytes > 10000 && b.words > (f.document==='picture'?15:80) && b.pages > 2 && f.meaning.length > 6 && f.publisher);
  const { hostname, protocol, pathname, searchParams } = new URL(f.url);
  assert.equal(protocol, 'https:');
  assert.ok(hostname.endsWith('.gov') || ['openlibrary-repo.ecampusontario.ca','www.cci.health.wa.gov.au','storybookscanada.ca','www.ets.org','ielts.org','cdn.ielts.org','archive.org','thewestcoastreader.com','saisia.ca'].includes(hostname));
  assert.ok(pathname.toLowerCase().endsWith('.pdf') ||
    (hostname === 'irma.nps.gov' && searchParams.get('filename')?.toLowerCase().endsWith('.pdf')), b.id);
}
const asset = (file: string) => assert.ok(statSync(file).size > 512, file);
for (const book of BOOKS) {
  const row = catalog.find(row => row.includes('/#/read/' + book.id + ','));
  assert.ok(row?.includes('/books/' + book.id + '/' + book.id + '.pdf'));
  assert.ok(row.includes(GENRES[book.category]) && row.includes(STYLES[book.style]));
  const folder = 'public/books/' + book.id + '/';
  const edition = JSON.parse(readFileSync(folder + 'pages.json', 'utf8')) as Edition;
  assert.equal(edition.id, book.id);
  if (book.original) {
    assert.equal(edition.author, 'Early Bird');
    assert.equal(edition.pages.length, 6);
    assert.ok(edition.phrase && edition.meaning && edition.practice);
    assert.ok(!edition.asp);
    for (const file of ['phrase','question','answer']) {
      assert.ok(readFileSync(folder + file + '.webm').subarray(0, 1200).includes('OpusHead'));
    }
    for (let n = 1; n <= book.pages; n++) {
      assert.ok(readFileSync(folder + n + '.webm').subarray(0, 1200).includes('OpusHead'));
    }
  }
  assert.ok(edition.author && edition.illustrator && edition.rights && edition.file);
  assert.ok(GENRES[book.category] && STYLES[book.style]);
  assert.ok(book.hook && book.question && book.answer);
  assert.equal(edition.pages.length, book.pages);
  assert.ok(readFileSync(folder + book.id + '.pdf').subarray(0,5).equals(Buffer.from('%PDF-')));
  asset(folder + '0.jpg');
  const fulltext = edition.pages.join(' ').toLowerCase().replace(/[^a-z]/g, '');
  assert.ok(!stories.has(fulltext), book.title);
  stories.add(fulltext);
  for (const [n,text] of edition.pages.entries()) {
    assert.ok(text.trim().length);
    asset(folder + (n+1) + '.jpg');
    asset(folder + (n+1) + '.webm');
    const tokens = [...text.matchAll(inkTokens)].map(m => wordKey(m[0]));
    for (const key of tokens) {
      const value = glossary[key];
      assert.ok(typeof value === 'string' && /[a-z]/i.test(value) && !/[\u0E00-\u0E7F]/.test(value), book.id + ' ' + key);
      words.add(key);
    }
    for (const [key,value] of Object.entries(edition.senses?.[n+1] ?? {})) {
      assert.ok(tokens.includes(key));
      assert.ok(/[a-z]/i.test(value) && !/[\u0E00-\u0E7F]/.test(value));
      overrides++;
    }
    pages++;
  }
}
assert.equal(Object.keys(glossary).length, words.size);
asset('public/denali/Pete-Punch-Phone.png');
asset('public/denali/interior.webp');
asset('public/denali/pete-punch.webp');
assert.equal(scenes.length, 60);
assert.equal(scenes.length, new Set(scenes.map(s => s.id)).size);
for (const scene of scenes) {
  for (const key of ['line','answer']) asset('public/denali/shift/' + scene.id + '-' + key + '.webm');
}
console.log('library tests passed', stories.size, 'books', pages, 'pages', words.size, 'words', overrides, 'contextual meanings', scenes.length, 'scenarios');

const more = JSON.parse(readFileSync('public/books/english-plus.json', 'utf8'));
const fullCatalog = readFileSync('public/books/catalog-all.csv', 'utf8');
const [head,...rows]=fullCatalog.trim().split('\n');
assert.equal(rows.length,ALL_BOOKS.length);
assert.ok(head.endsWith('ประเภทสื่อ,ผู้จัดทำ,หน้าเริ่มอ่าน,คำถามฝึกพูด'));
const escapeCell = (v:string) => /[",]/.test(v)?'"'+v.replaceAll('"','""')+'"':v;
for(const b of ALL_BOOKS){
  const row=rows.find(line=>line.includes('/#/read/'+b.id+','));
  assert.ok(row?.endsWith(','+(b.pdf?.start??1)+','+escapeCell(b.question)),b.id+' reading prompt');
  if(b.pdf?.author) assert.ok(row?.includes(','+escapeCell(b.pdf.author)+','+escapeCell(b.pdf.illustrator??'')+','),b.id+' author');
}
assert.ok(Object.keys(more).length >= 20000, `Expected >= 20,000 english-plus entries, got ${Object.keys(more).length}`);
for (const probe of ['procrastination','burnout','anxiety','overwhelmed','tipping','colleague','mortgage','hospitality','itinerary','glacier','resilient','sustainable']) {
  assert.ok(more[probe], `Missing B1-B2 probe word: ${probe}`);
}
let coversVerified = 0;
for (const book of PDF_BOOKS) {
  assert.ok(fullCatalog.includes(book.pdf!.url), `catalog-all.csv missing ${book.id}`);
  if(book.series==='journey')assert.ok(more[book.pdf!.term]&&book.pdf!.meaning,book.id);
  else assert.equal(more[book.pdf!.term], book.pdf!.meaning, `meaning mismatch for ${book.id}:${book.pdf!.term}`);
  if (book.cover) {
    assert.ok(statSync('public/books/' + book.cover).size > 1024, `cover missing/tiny: ${book.cover}`);
    coversVerified++;
  }
  for (const m of [book.hook,book.question,book.answer].join(' ').matchAll(inkTokens)) {
    const w = wordKey(m[0]);
    assert.ok(more[w] || glossary[w], `${book.id} missing word: ${w}`);
  }
}
assert.ok(coversVerified >= 250, `Expected >= 250 real PDF covers, got ${coversVerified}/${PDF_BOOKS.length}`);
asset('public/denali/reading-pals.webp');
console.log('Library 2.0 passed:', PDF_BOOKS.length, 'PDFs,', coversVerified, 'real covers,', Object.keys(more).length, 'Eng->Eng words');
