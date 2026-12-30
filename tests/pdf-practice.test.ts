import assert from 'node:assert/strict';
import { ALTERNATE_EDITIONS, PDF_BOOKS, WORKSHOP_BOOKS } from '../src/bookCatalog';
import { printDesign } from '../src/libraryPrint';
import { initialPage } from '../src/reading';
import { cardAudio, cardDefinition, cardRange, cardWord, practiceRecording } from '../src/wordAudio';
import { readerJobs } from '../scripts/tts/reader-jobs.mjs';

const workshop=WORKSHOP_BOOKS.map(b=>b.pdf!);
assert.deepEqual(['text','activity','module','picture','guide'].map(t=>workshop.filter(f=>f.document===t).length),[37,27,19,15,2]);
assert.equal(WORKSHOP_BOOKS.reduce((s,b)=>s+b.pages,0),9695);
assert.equal(new Set(workshop.map(f=>f.source)).size,78);
for(const b of WORKSHOP_BOOKS) {
  const f=b.pdf!;
  assert.equal(initialPage(b,undefined),f.document==='picture'?1:f.start);
  assert.equal(initialPage(b,{at:1,read:[],page:2}),2);
  assert.match(f.source!,/^https:\/\//);
  assert.ok(f.rights?.length,b.id);
  if(f.document==='text' || f.document==='picture'){
    assert.match(f.license!,/^https:\/\/creativecommons\.org\/licenses\//);
    assert.ok(f.author,b.id);
  }
  assert.ok(readerJobs([b]).length===4,b.id);
}

const collection=[...PDF_BOOKS,...ALTERNATE_EDITIONS];
const prints=PDF_BOOKS.filter(b=>!b.cover || b.jacket).map(printDesign);
assert.equal(PDF_BOOKS.filter(b=>b.series!=='journey'&&(!b.cover||b.jacket)).length,277);
assert.equal(prints.length,277+290);
for(const {sheet,tint,position} of prints) {
  assert.match(sheet,/^[abcd]$/);
  assert.ok(tint>=0 && tint<=2);
  assert.ok(position.split(' ').every(p=>parseFloat(p)>=0 && parseFloat(p)<=100));
}
const indexed=new Set(readerJobs(collection).map((j:{out:string})=>j.out.slice('public/'.length)));
for(const b of collection){
  const f=b.pdf!;
  const term={word:f.term,meaning:f.meaning,book:b.id,page:f.start??1,sentence:b.hook};
  assert.ok(cardWord(term),b.id+' word');
  assert.ok(cardDefinition(term),b.id+' definition');
  assert.equal(cardRange(term),undefined);
  for(const sentence of [b.hook,b.question,b.answer]){
    const file=practiceRecording(b.id,sentence);
    assert.ok(file && indexed.has(file),b.id);
    assert.equal(cardAudio({...term,sentence}),file);
  }
  assert.equal(cardAudio({...term,sentence:'My own note about this book.'}),undefined);
}
assert.equal(practiceRecording('private',WORKSHOP_BOOKS[0].hook),undefined);
console.log('✓ PDF practice: '+collection.length+' editions, lesson prompts, notebook recordings and publisher links');
