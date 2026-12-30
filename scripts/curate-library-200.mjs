// Update the catalogue without ever pruning existing books or their stable loan IDs.
// --check validates the collection. --catalog only rebuilds CSVs. --apply also imports PDF candidates.
import { readFile, writeFile, stat, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB_PATH = path.join(ROOT, 'content/library.json');
const ED_PATH = path.join(ROOT, 'content/editions.json');
const BOOKS_DIR = path.join(ROOT, 'public/books');
const MEANINGS_PATH = path.join(BOOKS_DIR, 'meanings.json');
const PLUS_PATH = path.join(BOOKS_DIR, 'english-plus.json');
const CATALOG_CSV = path.join(BOOKS_DIR, 'catalog.csv');
const CATALOG_ALL_CSV = path.join(BOOKS_DIR, 'catalog-all.csv');
const COVERS_DIR = path.join(BOOKS_DIR, 'covers');
const PDF_CACHE = '/tmp/eb-pdfs';
const CANDIDATES_PATH = '/tmp/eb-pdf-candidates.json';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';
const BASE_SITE = 'https://kawinthorn11-collab.github.io/early-bird';

const MIN_PICTURE_COUNT = 200;
const TARGET_NON_TEXTBOOK_PDFS = 170;
const MAX_BYTES = 32_000_000; // Keep in sync with src/pdfStream.ts

const INK_TOKENS = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;
const wordKey = (w) => w.toLowerCase().replace(/’/g, "'").replace(/^'+|'+$/g, '');
const csvCell = (v) => {
  const s = String(v ?? '').replace(/\r?\n/g, ' ').trim();
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const GENRES_TH = {
  illustrated: 'นิทานภาพ', fiction: 'นิยายและเรื่องสั้น', habits: 'พัฒนาตนเองและนิสัย',
  business: 'ธุรกิจและการตลาด', academic: 'ภาษาอังกฤษเชิงวิชาการ',
  english: 'เรียนภาษาอังกฤษ', psychology: 'จิตวิทยา', career: 'ภาษาอังกฤษในที่ทำงาน', writing: 'การเขียน', learning: 'ทักษะการเรียน',
  service: 'งานบริการและโรงแรม', alaska: 'อะแลสกา', kitchen: 'อาหารและครัว', culture: 'วัฒนธรรมและประวัติศาสตร์',
  flight: 'การบิน', money: 'เงินและการออม', space: 'อวกาศ', earth: 'โลกและภูมิประเทศ', weather: 'อากาศและฤดูกาล', ocean: 'น้ำและมหาสมุทร',
  food: 'อาหารและตลาด', travel: 'การเดินทาง', people: 'ชีวิตและอาชีพ', home: 'ชีวิตประจำวัน',
  nature: 'ธรรมชาติ', play: 'โรงเรียนและกีฬา', animals: 'เรื่องเล่าสัตว์', folklore: 'นิทานพื้นบ้าน',
};
const STYLES_TH = {
  dialogue: 'บทสนทนา', narrative: 'เรื่องเล่า', pattern: 'ประโยคซ้ำ', first: 'เล่าจากมุมฉัน',
  textbook: 'ตำราเรียน', guide: 'คู่มือ', recipe: 'ตำราอาหาร', magazine: 'นิตยสารภาพ', workbook: 'หนังสือกิจกรรม', report: 'รายงาน',
  facts: 'สารคดีสั้น', life: 'ชีวประวัติ', verse: 'บทกวี',
};

if (process.argv.includes('--check')) {
  const lib = JSON.parse(await readFile(LIB_PATH, 'utf8'));
  const ed = JSON.parse(await readFile(ED_PATH, 'utf8'));
  const plus = JSON.parse(await readFile(PLUS_PATH, 'utf8'));
  const titles = ed.filter(b => !b.alternateOf);
  const nonTextbook = titles.filter(b => b.pages <= 250);
  let missingCovers = 0, stampedCovers = 0;
  for (const b of ed) {
    if (b.cover) {
      stampedCovers++;
      const ok = await stat(path.join(COVERS_DIR, `${b.id}.webp`)).then(s => s.size > 1024).catch(() => false);
      if (!ok) missingCovers++;
    }
  }
  console.log(JSON.stringify({
    uniqueTitles: lib.length + titles.length,
    pictureBooks: lib.length,
    totalPdfBooks: titles.length,
    alternateEditions: ed.length - titles.length,
    shorterPdfs: nonTextbook.length,
    coreTotal: lib.length + nonTextbook.length,
    referenceBooks: titles.length - nonTextbook.length,
    stampedCovers,
    missingCovers,
    englishPlusWords: Object.keys(plus).length,
  }, null, 2));
  if (lib.length < MIN_PICTURE_COUNT) throw new Error(`Expected at least ${MIN_PICTURE_COUNT} picture books, got ${lib.length}`);
  if (lib.length + titles.length < 500) throw new Error('Expected at least 500 distinct books');
  if (missingCovers > 0) throw new Error(`Missing ${missingCovers} stamped PDF cover.webp files`);
  if (stampedCovers < 140) throw new Error(`Expected >= 140 real covers, got ${stampedCovers}`);
  if (Object.keys(plus).length < 20000) throw new Error(`Expected >= 20000 english-plus words`);
  console.log('✓ curate-library-200 --check passed');
  process.exit(0);
}

if (!process.argv.includes('--apply') && !process.argv.includes('--catalog')) {
  console.log('Pass --apply, --catalog or --check');
  process.exit(1);
}

await mkdir(PDF_CACHE, { recursive: true });
await mkdir(COVERS_DIR, { recursive: true });

const allLib = JSON.parse(await readFile(LIB_PATH, 'utf8'));
const allEd = JSON.parse(await readFile(ED_PATH, 'utf8'));
const oldMeanings = JSON.parse(await readFile(MEANINGS_PATH, 'utf8'));
const plus = JSON.parse(await readFile(PLUS_PATH, 'utf8'));

const keptPics = allLib;
if (process.argv.includes('--catalog')) {
  await buildCatalog(allEd);
  process.exit(0);
}

// Rebuild clean meanings.json matching ONLY tokens inside the picture books
const cleanMeanings = {};
for (const book of keptPics) {
  const ed = JSON.parse(await readFile(path.join(BOOKS_DIR, book.id, 'pages.json'), 'utf8'));
  for (const text of ed.pages) {
    for (const m of text.matchAll(INK_TOKENS)) {
      const k = wordKey(m[0]);
      if (cleanMeanings[k]) continue;
      if (oldMeanings[k]) cleanMeanings[k] = oldMeanings[k];
      else if (plus[k]) cleanMeanings[k] = plus[k];
    }
  }
}
const sortedMeanings = Object.fromEntries(Object.keys(cleanMeanings).sort().map(k => [k, cleanMeanings[k]]));
await writeFile(MEANINGS_PATH, JSON.stringify(sortedMeanings) + '\n');
await writeFile(LIB_PATH, JSON.stringify(keptPics, null, 2) + '\n');
console.log(`Rebuilt meanings.json: ${Object.keys(sortedMeanings).length} clean tokens across ${keptPics.length} books.`);

// ---------------------------------------------------------------------------
// 2. Only admit individually reviewed titles. Do not infer rights or lessons from a domain.
// ---------------------------------------------------------------------------
const existingUrls = new Set(allEd.map(e => e.pdf.url));
const existingHashes = new Set(allEd.map(e => e.pdf.sha256));
const existingTitles = new Set([...keptPics, ...allEd].map(b => b.title.toLowerCase()));
const existingIds = new Set([...keptPics, ...allEd].map(b => b.id));
const currentNonTb = allEd.filter(e => !e.alternateOf && e.pages <= 250).length;
const need = Math.max(0, TARGET_NON_TEXTBOOK_PDFS - currentNonTb);
console.log(`Existing editions: ${allEd.length} (${currentNonTb} <=250p). Need ${need} more illustrated PDFs to reach ${TARGET_NON_TEXTBOOK_PDFS}.`);

const rawCandidates = JSON.parse(await readFile(CANDIDATES_PATH, 'utf8'));

// Prioritize balanced mix: alaska/nature/weather/ocean/earth/kitchen/flight/psychology first, then NASA space
const catPriority = ['alaska', 'kitchen', 'psychology', 'career', 'ocean', 'weather', 'earth', 'nature', 'flight', 'people', 'space'];
const prioritized = [];
const usedU = new Set();
for (let round = 0; round < 40; round++) {
  for (const cat of catPriority) {
    const match = rawCandidates.find(c =>
      c.category === cat
      && !usedU.has(c.url)
      && !existingUrls.has(c.url)
      && !/wordsearch|coloring.?page|postcard|bookmark|logo|sticker|blank|flyer|poster_only|certificate/i.test(c.url + ' ' + c.title)
    );
    if (match) { usedU.add(match.url); prioritized.push(match); }
  }
}
// Append any remaining unique candidates as fallback
for (const c of rawCandidates) {
  if (!usedU.has(c.url) && !existingUrls.has(c.url) && !/wordsearch|coloring.?page|logo|sticker/i.test(c.url + ' ' + c.title)) {
    usedU.add(c.url);
    prioritized.push(c);
  }
}

function slugId(title) {
  const s = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28);
  let id = `pdf-${s || 'guide'}`;
  let n = 2;
  while (existingIds.has(id)) id = `pdf-${s || 'guide'}-${n++}`;
  return id;
}

function calibrateLevel(avgSentenceLen, wordCount) {
  if (avgSentenceLen >= 18 || wordCount > 8000) return 'B2';
  if (avgSentenceLen >= 11 || wordCount > 1800) return 'B1';
  return 'A2';
}

const added = [];
const rejects = {};
const rej = (why) => { rejects[why] = (rejects[why] || 0) + 1; return null; };
const withTimeout = (p, ms, label) => Promise.race([p, new Promise((_, fail) => setTimeout(() => fail(new Error(label)), ms))]);
const BATCH = 6;
for (let i = 0; i < prioritized.length && added.length < need; i += BATCH) {
  const slice = prioritized.slice(i, i + BATCH);
  const results = await Promise.all(slice.map(async (c) => {
    try {
      if (!['title','term','meaning','hook','question','answer','publisher','url'].every(key => typeof c[key] === 'string' && c[key].trim())
          || !c.question.endsWith('?') || c.answer.length <= 10 || c.meaning.length < 7
          || c.term !== wordKey(c.term) || !c.hook.toLowerCase().includes(c.term)
          || !Object.hasOwn(GENRES_TH,c.category) || !Object.hasOwn(STYLES_TH,c.style)
          || !(c.rights || c.license)) return rej('needs-editing');
      if (plus[c.term] && plus[c.term] !== c.meaning) return rej('review-definition');
      if ([c.hook,c.question,c.answer].join(' ').match(INK_TOKENS)?.some(w => {
        const k=wordKey(w);
        return k!==c.term && !plus[k] && !cleanMeanings[k];
      })) return rej('missing-gloss');
      const source = new URL(c.url);
      if (source.protocol !== 'https:' || !(source.hostname.endsWith('.gov') ||
          ['openlibrary-repo.ecampusontario.ca','www.cci.health.wa.gov.au'].includes(source.hostname))) return rej('publisher');
      const res = await fetch(c.url, { headers: { 'User-Agent': UA, Accept: 'application/pdf' }, signal: AbortSignal.timeout(18000) });
      if (!res.ok) return rej(`http-${res.status}`);
      const ct = res.headers.get('content-type') || '';
      if (!/pdf|octet-stream/i.test(ct)) return rej('not-pdf-ct');
      const cl = Number(res.headers.get('content-length') || 0);
      if (cl > MAX_BYTES) { void res.body?.cancel().catch(() => {}); return rej('too-big-cl'); }
      const buf = Buffer.from(await withTimeout(res.arrayBuffer(), 20000, 'read-timeout'));
      if (buf.length < 25000 || buf.length > MAX_BYTES) return rej('bad-size');
      if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') return rej('bad-magic');
      const sha256 = createHash('sha256').update(buf).digest('hex');
      if (existingHashes.has(sha256)) return rej('dup-sha');

      const doc = await withTimeout(
        pdfjsLib.getDocument({ data: new Uint8Array(buf), verbosity: 0, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise,
        12000,
        'pdfjs-open-timeout',
      );
      const pages = doc.numPages;
      if (pages < 3 || pages > 140) { await doc.destroy?.().catch?.(() => {}); return rej(`pages-${pages < 3 ? 'few' : 'many'}`); }

      let sampleText = '';
      const sampleCount = Math.min(pages, 5);
      for (let p = 1; p <= sampleCount; p++) {
        try {
          const pg = await withTimeout(doc.getPage(p), 4000, 'page-timeout');
          const tc = await withTimeout(pg.getTextContent(), 4000, 'text-timeout');
          sampleText += ' ' + tc.items.map(it => it.str || '').join(' ');
        } catch {}
      }
      await doc.destroy?.().catch?.(() => {});
      const cleanedText = sampleText.replace(/\s+/g, ' ').trim();
      const sampleWords = cleanedText.match(/[A-Za-z]+/g)?.length || 0;
      if (sampleWords < 80) return rej('too-few-words');
      const estWords = Math.max(sampleWords, Math.round((sampleWords / sampleCount) * pages * 0.85));

      const title = c.title.trim();
      if (!title || existingTitles.has(title.toLowerCase()) || existingHashes.has(sha256)) return rej('duplicate');

      const { term, meaning, hook, answer, question } = c;
      const sentences = cleanedText.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length >= 28 && s.length <= 155);
      const avgLen = sentences.length ? sentences.reduce((a, s) => a + s.split(/\s+/).length, 0) / sentences.length : 13;
      const level = calibrateLevel(avgLen, estWords);
      const id = slugId(title);
      existingHashes.add(sha256);
      existingTitles.add(title.toLowerCase());
      existingIds.add(id);
      existingUrls.add(c.url);
      await writeFile(path.join(PDF_CACHE, `${id}.pdf`), buf);

      return {
        id,
        title,
        level,
        category: c.category,
        style: c.style,
        hook,
        question,
        answer,
        words: estWords,
        pages,
        sentence: Math.round(avgLen * 10) / 10,
        pdf: {
          url: c.url,
          publisher: c.publisher,
          license: c.license,
          rights: c.rights,
          source: c.source || c.url,
          directOnly: c.directOnly !== false || source.hostname === 'www.cci.health.wa.gov.au',
          prefersRelay: c.prefersRelay === true && c.directOnly === false && source.hostname !== 'www.cci.health.wa.gov.au',
          bytes: buf.length,
          sha256,
          term,
          meaning,
        },
      };
    } catch (err) {
      return rej((err?.message || 'err').slice(0, 24));
    }
  }));

  for (const r of results) {
    if (r && added.length < need) {
      if (plus[r.pdf.term] && plus[r.pdf.term] !== r.pdf.meaning) { rej('review-definition'); continue; }
      plus[r.pdf.term] = r.pdf.meaning;
      added.push(r);
      console.log(`+ [${added.length}/${need}] ${r.id} (${r.level}/${r.category}/${r.pages}p/${Math.round(r.pdf.bytes/1024)}KB) — ${r.title}`);
    }
  }
  if ((i + BATCH) % 18 === 0) console.log(`  scanned ${Math.min(i + BATCH, prioritized.length)}/${prioritized.length}, rejects:`, JSON.stringify(rejects));
}
console.log('Final reject stats:', JSON.stringify(rejects));

const nextEditions = [...allEd, ...added];
if (added.length) await writeFile(PLUS_PATH, JSON.stringify(plus) + '\n');
await writeFile(ED_PATH, JSON.stringify(nextEditions, null, 2) + '\n');

// ---------------------------------------------------------------------------
// 3. Rebuild public/books/catalog.csv & public/books/catalog-all.csv
// ---------------------------------------------------------------------------
await buildCatalog(nextEditions);
async function buildCatalog(nextEditions) {
const BOM = '\uFEFF';
const picRows = [
  'ลำดับ,ชื่อหนังสือ,ระดับโดยประมาณ,หมวดหนังสือ,สไตล์การเขียน,หน้าเนื้อเรื่อง,จำนวนคำ,คำต่อประโยคโดยเฉลี่ย,ตัวอย่างเนื้อหา,เปิดอ่านพร้อมเสียง,ดาวน์โหลด PDF,ผู้เขียน,ผู้วาดภาพประกอบ,ที่มาของเรื่อง,สัญญาอนุญาต',
];
for (const [idx, b] of keptPics.entries()) {
  const ed = JSON.parse(await readFile(path.join(BOOKS_DIR, b.id, 'pages.json'), 'utf8'));
  picRows.push([
    idx + 1, b.title, b.level, GENRES_TH[b.category] ?? b.category, STYLES_TH[b.style] ?? b.style,
    b.pages, b.words, b.sentence, b.hook, `${BASE_SITE}/#/read/${b.id}`, `${BASE_SITE}/books/${b.id}/${b.id}.pdf`,
    ed.author, ed.illustrator,
    ed.source ?? ('https://github.com/global-asp/asp-source/blob/master/en/' + encodeURIComponent(ed.file)),
    ed.license ?? 'https://creativecommons.org/licenses/by/3.0/',
  ].map(csvCell).join(','));
}
await writeFile(CATALOG_CSV, BOM + picRows.join('\n') + '\n');

const allRows = [
  'ลำดับ,ชื่อหนังสือ,ระดับโดยประมาณ,หมวดหนังสือ,สไตล์การเขียน,จำนวนหน้า,จำนวนคำโดยประมาณ,คำต่อประโยคโดยเฉลี่ย,ตัวอย่างเนื้อหา,เปิดใน Early Bird,PDF จากผู้จัดทำ,ผู้เขียน,ผู้วาดภาพประกอบ,ที่มาของเรื่อง,สัญญาอนุญาต,ประเภทสื่อ,ผู้จัดทำ,หน้าเริ่มอ่าน,คำถามฝึกพูด',
  ...picRows.slice(1).map((row,index) => {
    const book=keptPics[index];
    return row+','+['หนังสือภาพพร้อมเสียง',book.original?'Early Bird':'African Storybook',1,book.question].map(csvCell).join(',');
  }),
];
for (const [idx, b] of nextEditions.filter(b => !b.alternateOf).entries()) {
  allRows.push([
    keptPics.length + idx + 1, b.title, b.level, GENRES_TH[b.category] ?? b.category, STYLES_TH[b.style] ?? b.style,
    b.pages, b.words, b.sentence, b.hook, `${BASE_SITE}/#/read/${b.id}`, b.pdf.url,
    b.pdf.author ?? '', b.pdf.illustrator ?? '', b.pdf.source ?? b.pdf.url, b.pdf.license ?? b.pdf.rights ?? '',
    b.pdf.exam ?? (b.series==='journey'? 'PDF · '+(STYLES_TH[b.style]??b.style) : b.series==='workshop'?'PDF มาใหม่':'PDF'), b.pdf.publisher, b.pdf.start ?? 1, b.question,
  ].map(csvCell).join(','));
}
await writeFile(CATALOG_ALL_CSV, BOM + allRows.join('\n') + '\n');
}

console.log(`\nDONE! Kept ${keptPics.length} picture books, added ${added.length} new verified PDFs (total editions: ${nextEditions.length}, core illustrated: ${keptPics.length + nextEditions.filter(e=>e.pages<=250).length}).`);
