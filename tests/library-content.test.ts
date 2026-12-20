import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { BOOKS } from '../src/bookCatalog';
import { GENRES, STYLES, inkTokens, wordKey, type Edition } from '../src/reading';
import scenes from '../content/shift.json';
const glossary = JSON.parse(readFileSync('public/books/meanings.json', 'utf8'));
const words = new Set<string>(), stories = new Set<string>();
const catalog = readFileSync('public/books/catalog.csv', 'utf8').trim().split('\n').slice(1);
assert.equal(catalog.length, BOOKS.length);
let pages = 0, overrides = 0;
assert.equal(BOOKS.length, 200);
assert.equal(new Set(BOOKS.map(b => b.id)).size, BOOKS.length);
assert.equal(new Set(BOOKS.map(b => b.title.toLowerCase())).size, BOOKS.length);
assert.deepEqual([...new Set(BOOKS.map(b => b.level))].sort(), ['A1','A2','B1','B2']);
assert.equal(new Set(BOOKS.map(b => b.category)).size, Object.keys(GENRES).length);
assert.equal(new Set(BOOKS.map(b => b.style)).size, Object.keys(STYLES).length);
const asset = (file: string) => assert.ok(statSync(file).size > 512, file);
for (const book of BOOKS) {
  const row = catalog.find(row => row.includes('/#/read/' + book.id + ','));
  assert.ok(row?.includes('/books/' + book.id + '/' + book.id + '.pdf'));
  assert.ok(row.includes(GENRES[book.category]) && row.includes(STYLES[book.style]));
  const folder = 'public/books/' + book.id + '/';
  const edition = JSON.parse(readFileSync(folder + 'pages.json', 'utf8')) as Edition;
  assert.equal(edition.id, book.id);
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
assert.equal(scenes.length, 31);
assert.equal(scenes.length, new Set(scenes.map(s => s.id)).size);
for (const scene of scenes) {
  for (const key of ['line','answer']) asset('public/denali/shift/' + scene.id + '-' + key + '.webm');
}
console.log('library tests passed', stories.size, 'books', pages, 'pages', words.size, 'words', overrides, 'contextual meanings', scenes.length, 'scenarios');
