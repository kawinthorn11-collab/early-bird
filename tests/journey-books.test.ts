import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BOOKS, JOURNEY_BOOKS as additions, JOURNEY_TOPICS, findBook} from '../src/bookCatalog';
import {searchBooks,defaults} from '../src/bookSearch';
import {packable,packUrls,openBookUrl,editionIntegrity} from '../src/readingCache';
import {emptyProgress} from '../src/freshStart';
import {readingWords,coverage,wordProfile} from '../src/bookMatch';
import {saveWord,savedWords} from '../src/reading';
import {openEdition,openPdfPath} from '../src/openEdition';
import host from '../content/open-host.json';
const index=JSON.parse(readFileSync('public/books/reading-index.json','utf8'));
const sources=['meanings','english-plus'].map(name=>JSON.parse(readFileSync('public/books/'+name+'.json','utf8')));
const p=emptyProgress();
for(const b of BOOKS){
  const sample=index[b.id];
  assert(sample,b.id);
  if(sample.kind==='sample')assert.equal(sample.digest,b.pdf?.sha256,b.id);
  assert.equal(readingWords(p,b,sample,sources).length,5,b.id);
}
const genres={illustrated:50,english:50,service:30,fiction:60,money:40,academic:35,travel:30,habits:35,psychology:40,business:30};
const journey={...defaults,shelf:'journey' as const};
assert.deepEqual(Object.fromEntries(JOURNEY_TOPICS.map(t=>[t.key,t.count])),genres);
assert.equal(new Set(additions).size,400);
assert.equal(new Set(additions.slice(0,10).map(b=>b.category)).size,10);
assert.equal(searchBooks(journey,p.books).length,400);
for(const [genre,n] of Object.entries(genres)){
  assert.equal(searchBooks({...journey,genre},p.books).length,n);
}
for(const [exam,n]of [['toeic',4],['toeic-bridge',4],['ielts',3],['exams',11]] as const){
  const books=searchBooks({...journey,exam},p.books);
  assert.equal(books.length,n);
  for(const b of books)assert(b.pdf?.directOnly&&!packable(b)&&!openBookUrl(b)&&!b.cover);
}
const ready=additions.filter(packable);
assert.equal(ready.length,201);
assert.equal(host.count,ready.length);
assert.equal(host.bytes,ready.reduce((s,b)=>s+b.pdf!.bytes,0));
for(const b of additions){
  const f=b.pdf!;
  assert(f.source?.startsWith('https://')&&f.rights&&f.lesson,b.id);
  assert.equal(index[b.id]?.digest,f.sha256,b.id);
  assert.equal(index[b.id].kind,'sample');
  if(f.plate)assert(f.plate>0&&f.plate<=b.pages&&f.year!<1926&&b.cover);
  const start=readingWords(p,b,index[b.id],sources);
  assert.equal(start[0].meaning,f.meaning,b.id);
  assert.equal(start[0].word,f.term,b.id);
  assert.equal(start.length,5,b.id);
  assert.equal(openEdition(b),!!f.collection,b.id);
  if(!f.collection)continue;
  const integrity='sha256-'+Buffer.from(f.sha256,'hex').toString('base64');
  assert.equal(editionIntegrity(b),integrity);
  const path=openPdfPath(b.id);
  assert.deepEqual(packUrls(b.id,{[path]:[f.bytes,integrity]},f=>f),[{url:openBookUrl(b),integrity}]);
  assert.equal(openBookUrl(b),host.origin+'/'+path);
  if(b.cover)assert.equal(packUrls(b.id,{['books/'+b.cover]:[13,integrity]},f=>f).length,1);
  for(const patch of [{url:'https://example.org/cover.pdf'},{url:f.url+'?q=123'},{source:''},{rights:''},{directOnly:true},{bytes:26*1024*1024}]){
    assert(!packable({...b,pdf:{...f,...patch}}),b.id);
  }
  for(const k of ['editions/pdf-other.pdf','books/covers/id.webp','../'+path,path+'#ref']){
    assert.throws(()=>packUrls(b.id,{[k]:[f.bytes,integrity]},f=>f));
  }
}
const one=findBook('pdf-talk-er1-216')!,two=findBook('pdf-art-ia32')!;
for(const b of [one,two]){
  const cue=readingWords(p,b,undefined,sources)[0];
  assert.equal(cue.word,'spell');
  assert.equal(cue.seen,false);
  const sample={kind:'sample' as const,words:{spell:1}};
  assert.equal(coverage(wordProfile(p),sample,b)?.seen,0);
  saveWord(p,cue);
  assert.equal(coverage(wordProfile(p),sample,b)?.seen,1);
}
assert.equal(new Set(savedWords(p).map(w=>w.meaning)).size,2);
console.log('Journey books • 400 verified reading samples, 10 interests, 11 exam resources, 201 eligible editions, multiple meanings');
