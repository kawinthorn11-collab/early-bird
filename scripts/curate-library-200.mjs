// Curates the Early Bird Library 2.0: 30 best illustrated A1-A2 picture books + ~170 real illustrated B1-B2 PDFs
// (+ keeps existing >250p BU Reference textbooks separately in editions.json).
// Usage:
//   node scripts/curate-library-200.mjs --apply   (prunes old folders, verifies & adds new PDFs, rebuilds CSVs/meanings)
//   node scripts/curate-library-200.mjs --check   (fast offline integrity check)
import { readFile, writeFile, rm, stat, mkdir } from 'node:fs/promises';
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

const TARGET_PICTURE_COUNT = 30;
const TARGET_NON_TEXTBOOK_PDFS = 170; // 30 picture + 170 illustrated/practical PDFs = 200 core books!
const MAX_BYTES = 35 * 1024 * 1024;
const MUST_KEEP_PICS = new Set(['0296', '0019', '0124', '0101', '0021']);

const INK_TOKENS = /[A-Za-z]+(?:['’][A-Za-z]+)?/g;
const wordKey = (w) => w.toLowerCase().replace(/’/g, "'").replace(/^'+|'+$/g, '');
const csvCell = (v) => {
  const s = String(v ?? '').replace(/\r?\n/g, ' ').trim();
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const GENRES_TH = {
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
  const nonTextbook = ed.filter(b => b.pages <= 250);
  let missingCovers = 0, stampedCovers = 0;
  for (const b of ed) {
    if (b.cover) {
      stampedCovers++;
      const ok = await stat(path.join(COVERS_DIR, `${b.id}.webp`)).then(s => s.size > 1024).catch(() => false);
      if (!ok) missingCovers++;
    }
  }
  console.log(JSON.stringify({
    pictureBooks: lib.length,
    totalPdfBooks: ed.length,
    coreIllustratedPdfBooks: nonTextbook.length,
    coreTotal: lib.length + nonTextbook.length,
    buRefTextbooks: ed.length - nonTextbook.length,
    stampedCovers,
    missingCovers,
    englishPlusWords: Object.keys(plus).length,
  }, null, 2));
  if (lib.length !== TARGET_PICTURE_COUNT) throw new Error(`Expected ${TARGET_PICTURE_COUNT} picture books, got ${lib.length}`);
  if (lib.length + nonTextbook.length < 199) throw new Error(`Expected >= 199 core books, got ${lib.length + nonTextbook.length}`);
  if (missingCovers > 0) throw new Error(`Missing ${missingCovers} stamped PDF cover.webp files`);
  if (stampedCovers < 140) throw new Error(`Expected >= 140 real covers, got ${stampedCovers}`);
  if (Object.keys(plus).length < 20000) throw new Error(`Expected >= 20000 english-plus words`);
  console.log('✓ curate-library-200 --check passed');
  process.exit(0);
}

if (!process.argv.includes('--apply')) {
  console.log('Pass --apply or --check');
  process.exit(1);
}

await mkdir(PDF_CACHE, { recursive: true });
await mkdir(COVERS_DIR, { recursive: true });

const allLib = JSON.parse(await readFile(LIB_PATH, 'utf8'));
const allEd = JSON.parse(await readFile(ED_PATH, 'utf8'));
const oldMeanings = JSON.parse(await readFile(MEANINGS_PATH, 'utf8'));
const plus = JSON.parse(await readFile(PLUS_PATH, 'utf8'));

// 1. Select 30 best illustrated picture books (idempotent if already pruned!)
const keptIds = new Set();
const keptPics = [];
if (allLib.length <= TARGET_PICTURE_COUNT) {
  for (const b of allLib) { keptIds.add(b.id); keptPics.push(b); }
  console.log(`Picture books already pruned: keeping all ${keptPics.length}.`);
} else {
  const addPic = (b) => {
    if (!b || keptIds.has(b.id) || keptPics.length >= TARGET_PICTURE_COUNT) return;
    keptIds.add(b.id);
    keptPics.push(b);
  };
  for (const id of MUST_KEEP_PICS) addPic(allLib.find(b => b.id === id));
  const byQuality = [...allLib].sort((a, b) => {
    const score = (x) => (x.words >= 150 && x.words <= 900 ? 500 : 0) + (x.pages >= 8 && x.pages <= 20 ? 100 : 0) + Math.min(x.words, 1000) / 5;
    return score(b) - score(a);
  });
  for (const lvl of ['A1', 'A2', 'B1', 'B2']) addPic(byQuality.find(b => b.level === lvl && !keptIds.has(b.id)));
  for (const cat of Object.keys(allLib.reduce((a, b) => ((a[b.category] = 1), a), {}))) addPic(byQuality.find(b => b.category === cat && !keptIds.has(b.id)));
  for (const sty of Object.keys(allLib.reduce((a, b) => ((a[b.style] = 1), a), {}))) addPic(byQuality.find(b => b.style === sty && !keptIds.has(b.id)));
  for (const b of byQuality) { if (keptPics.length >= TARGET_PICTURE_COUNT) break; addPic(b); }
  let removedCount = 0;
  for (const b of allLib) {
    if (!keptIds.has(b.id)) {
      await rm(path.join(BOOKS_DIR, b.id), { recursive: true, force: true });
      removedCount++;
    }
  }
  console.log(`Removed ${removedCount} unused picture book folders from public/books/.`);
}

// Rebuild clean meanings.json matching ONLY tokens inside the 30 kept picture books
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
// 2. Expand editions.json from 97 non-textbooks -> 170 real illustrated B1-B2 PDFs
// ---------------------------------------------------------------------------
const existingUrls = new Set(allEd.map(e => e.pdf.url));
const existingHashes = new Set(allEd.map(e => e.pdf.sha256));
const existingTitles = new Set([...keptPics, ...allEd].map(b => b.title.toLowerCase()));
const existingIds = new Set([...keptPics, ...allEd].map(b => b.id));
const currentNonTb = allEd.filter(e => e.pages <= 250).length;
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

function cleanTitle(raw, url) {
  let t = (raw || '')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\.pdf$/i, '')
    .replace(/\b(508|web|final|v\d+|rev\d*|eng|english|accessible|compliant|compressed|print|single)\b/gi, ' ')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length < 6 || /^[0-9 -]+$/.test(t)) {
    t = path.basename(new URL(url).pathname, '.pdf').replace(/[_-]+/g, ' ').replace(/\b508\b/gi, '').trim();
  }
  // Title-case if ALL CAPS or all lowercase
  if (t === t.toLowerCase() || t === t.toUpperCase()) {
    t = t.toLowerCase().replace(/\b([a-z])/g, (_, ch) => ch.toUpperCase());
  }
  return t.slice(0, 72).trim();
}

function pickTerm(text) {
  const counts = new Map();
  for (const m of text.toLowerCase().matchAll(/\b[a-z]{5,14}\b/g)) {
    const w = m[0];
    if (!plus[w] || plus[w].length < 10) continue;
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const preferred = sorted.find(([w]) => w.length >= 6 && w.length <= 12 && !/^(about|there|their|which|where|these|those|other|would|could|should|while|using|every|first|after|before|between|through|under|above|being|because)$/.test(w));
  const best = preferred?.[0] ?? sorted[0]?.[0] ?? 'explore';
  return { term: best, meaning: plus[best] || sortedMeanings[best] || 'to travel through and learn about a place or topic' };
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

      const title = cleanTitle(c.title, c.url);
      if (!title || existingTitles.has(title.toLowerCase())) return rej('dup-title');

      const styleKey = STYLES_TH[c.style] ? c.style : 'magazine';
      const styleWord = styleKey === 'workbook' ? 'workbook' : styleKey === 'guide' ? 'guide' : styleKey === 'narrative' ? 'story' : 'magazine';
      const { term, meaning } = pickTerm(cleanedText);
      const sentences = cleanedText.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length >= 28 && s.length <= 155);
      const avgLen = sentences.length ? sentences.reduce((a, s) => a + s.split(/\s+/).length, 0) / sentences.length : 13;
      const level = calibrateLevel(avgLen, estWords);
      const hook = `This illustrated ${styleWord} explores ${term} with clear pictures and everyday English.`;
      const answer = `It explains key facts about ${term} in ${pages} illustrated pages.`;
      const question = `What does ${term} mean in this ${styleWord}?`;

      const id = slugId(title);
      await writeFile(path.join(PDF_CACHE, `${id}.pdf`), buf);
      existingHashes.add(sha256);
      existingTitles.add(title.toLowerCase());
      existingIds.add(id);
      existingUrls.add(c.url);

      return {
        id,
        title,
        level,
        category: GENRES_TH[c.category] ? c.category : 'earth',
        style: styleKey,
        hook,
        question,
        answer,
        words: estWords,
        pages,
        sentence: Math.round(avgLen * 10) / 10,
        pdf: {
          url: c.url,
          publisher: c.publisher,
          license: 'Public domain (U.S. Government)',
          rights: 'Public domain work published by ' + c.publisher + '.',
          source: c.url,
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
      added.push(r);
      console.log(`+ [${added.length}/${need}] ${r.id} (${r.level}/${r.category}/${r.pages}p/${Math.round(r.pdf.bytes/1024)}KB) — ${r.title}`);
    }
  }
  if ((i + BATCH) % 18 === 0) console.log(`  scanned ${Math.min(i + BATCH, prioritized.length)}/${prioritized.length}, rejects:`, JSON.stringify(rejects));
}
console.log('Final reject stats:', JSON.stringify(rejects));

const nextEditions = [...allEd, ...added];
await writeFile(ED_PATH, JSON.stringify(nextEditions, null, 2) + '\n');

// ---------------------------------------------------------------------------
// 3. Rebuild public/books/catalog.csv & public/books/catalog-all.csv
// ---------------------------------------------------------------------------
const BOM = '\uFEFF';
const picRows = [
  'ลำดับ,ชื่อหนังสือ,ระดับโดยประมาณ,หมวดหนังสือ,สไตล์การเขียน,หน้าเนื้อเรื่อง,จำนวนคำ,คำต่อประโยคโดยเฉลี่ย,ตัวอย่างเนื้อหา,เปิดอ่านพร้อมเสียง,ดาวน์โหลด PDF,ผู้เขียน,ผู้วาดภาพประกอบ,ที่มาของเรื่อง,สัญญาอนุญาต',
];
for (const [idx, b] of keptPics.entries()) {
  const ed = JSON.parse(await readFile(path.join(BOOKS_DIR, b.id, 'pages.json'), 'utf8'));
  picRows.push([
    idx + 1, b.title, b.level, GENRES_TH[b.category] ?? b.category, STYLES_TH[b.style] ?? b.style,
    b.pages, b.words, b.sentence, b.hook, `${BASE_SITE}/#/read/${b.id}`, `${BASE_SITE}/books/${b.id}/${b.id}.pdf`,
    ed.author, ed.illustrator, ed.source ?? '', ed.rights ?? '',
  ].map(csvCell).join(','));
}
await writeFile(CATALOG_CSV, BOM + picRows.join('\n') + '\n');

const allRows = [
  'ลำดับ,ชื่อหนังสือ,ระดับโดยประมาณ,หมวดหนังสือ,สไตล์การเขียน,จำนวนหน้า,จำนวนคำโดยประมาณ,คำต่อประโยคโดยเฉลี่ย,ตัวอย่างเนื้อหา,เปิดใน Early Bird,PDF จากผู้จัดทำ,ผู้เขียน,ผู้วาดภาพประกอบ,ที่มาของเรื่อง,สัญญาอนุญาต',
  ...picRows.slice(1),
];
for (const [idx, b] of nextEditions.entries()) {
  allRows.push([
    keptPics.length + idx + 1, b.title, b.level, GENRES_TH[b.category] ?? b.category, STYLES_TH[b.style] ?? b.style,
    b.pages, b.words, b.sentence, b.hook, `${BASE_SITE}/#/read/${b.id}`, b.pdf.url,
    b.pdf.publisher, '', b.pdf.source ?? b.pdf.url, b.pdf.license ?? b.pdf.rights ?? '',
  ].map(csvCell).join(','));
}
await writeFile(CATALOG_ALL_CSV, BOM + allRows.join('\n') + '\n');

console.log(`\nDONE! Kept ${keptPics.length} picture books, added ${added.length} new verified PDFs (total editions: ${nextEditions.length}, core illustrated: ${keptPics.length + nextEditions.filter(e=>e.pages<=250).length}).`);
