import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NARRATED_BOOKS, PDF_BOOKS, WORKSHOP_BOOKS } from '../src/bookCatalog';
import { listeningIndex, listeningMatches } from '../src/listeningSearch';
import { activeWord, spokenTokens, storyLines } from '../src/storyTiming';
import { initialPage, wordKey } from '../src/reading';
import { cardAudio, cardDefinition, cardRange, cardWord } from '../src/wordAudio';
import { pictureReading, picturePage, pictureLine } from '../src/pictureReadings';
import { pictureJobs } from '../scripts/tts/picture-jobs.mjs';
import { printDesign } from '../src/libraryPrint';

const read=(f:string)=>JSON.parse(readFileSync(f,'utf8'));
const pictures=WORKSHOP_BOOKS.filter(b=>b.pdf?.document==='picture');
assert.equal(pictures.length,15);
const index=listeningIndex(read('public/books/listening.json'),NARRATED_BOOKS);
assert.equal(new Set(index.map(row=>row.book.id)).size,227);
assert.equal(index.length,6916);
assert.ok(listeningMatches(index,'chop','A1').some(row=>row.book.id==='pdf-supper' && row.page===3 && row.number===1));
const dictionary={...read('public/books/english-plus.json'),...read('public/books/meanings.json')};
const voices=new Set(pictureJobs(PDF_BOOKS).map((j:{out:string})=>j.out));
const vocabulary=new Set<string>();
const meanings=new Set<string>();
const prompts=new Set<string>();
let pages=0,tokens=0,lines=0,senses=0;

for (const book of pictures) {
  const {id,pdf}=book;
  const reading=pictureReading(id)!;
  assert.equal(printDesign(book).sheet,'d');
  assert.equal(initialPage(book,undefined),1);
  assert.equal(initialPage(book,undefined,3),3);
  assert.equal(initialPage(book,{at:1,page:4,read:[]}),4);
  assert.equal(reading.pages.length,book.pages);
  for(const n of [-1,0,1,1.5,book.pages,book.pages+1,Infinity,NaN]) assert.equal(picturePage(id,n),undefined);
  const raw=read('content/picture-readings/'+id+'.json');
  for(const k of ['license','author','illustrator','rights']) assert.equal(raw[k],(pdf as any)[k],id+' '+k);
  assert.equal(raw.original,pdf!.source);
  assert.equal(raw.source,pdf!.url);
  for(let page=2;page<book.pages;page++) {
    pages++;
    const {src,timing,text}=picturePage(id,page)!;
    assert.equal(text,reading.pages[page-1]);
    assert.ok(voices.delete('public/'+src),src);
    assert.ok(readFileSync('public/'+src).subarray(0,800).includes('OpusHead'),src);
    const words=Array.from(text.matchAll(spokenTokens));
    assert.equal(timing.length,words.length*2,src);
    assert.ok(timing.every((v,i)=>Number.isSafeInteger(v) && v>=0 && (!i || v>=timing[i-1])),src);
    const sensesHere=reading.senses?.[page];
    for (const key of Object.keys(sensesHere??{})) {
      assert.ok(words.some(m=>wordKey(m[0])===key),src+' '+key);
      senses++;
    }
    const cues=storyLines(text,timing);
    const records=index.filter(r=>r.book.id===id && r.page===page);
    assert.equal(records.length,cues.length);
    for(const [num,cue] of cues.entries()) {
      lines++;
      assert.equal(records[num].line,cue.line);
      assert.deepEqual(records[num].range,cue.range);
      assert.deepEqual(pictureLine(id,page,cue.line,cue.start)?.range,cue.range);
      const card={book:id,page,word:words[cue.first][0],sentence:cue.line,meaning:''};
      assert.deepEqual(cardRange(card),cues.find(c=>c.line===cue.line)?.range);
      assert.equal(cardAudio(card),src);
      assert.equal(cardAudio({...card,sentence:'My own answer.'}),undefined);
    }
    for(const [i,m] of words.entries()){
      tokens++;
      const key=wordKey(m[0]);
      vocabulary.add(key);
      const meaning=sensesHere?.[key]??(key===pdf?.term?pdf.meaning:dictionary[key]);
      assert.ok(typeof meaning==='string' && meaning.length,src+' '+key);
      const card={book:id,page,sentence:text,word:m[0],meaning};
      const voice=cardWord(card),gloss=cardDefinition(card);
      assert.ok(voice,src+' word '+key);
      assert.ok(gloss,src+' meaning '+key);
      prompts.add(voice!);
      meanings.add(gloss!);
      const [a,z]=timing.slice(i*2,i*2+2);
      assert.ok(z>a && activeWord(timing,(a+z)/200)===i,src+' '+key);
    }
  }
}
assert.equal(pictureReading('__proto__'),undefined);
assert.equal(picturePage('pdf-supper/../pdf-two',3),undefined);
assert.equal(picturePage('pdf-paycheck-math',2),undefined);
assert.equal(voices.size,0);
assert.deepEqual([pages,tokens,vocabulary.size,senses],[128,1217,462,87]);
assert.match(pictureReading('pdf-leaving-home')!.senses![11].change,/money/);
assert.match(pictureReading('pdf-soccer-star')!.senses![8].post,/upright/);
console.log('Picture PDFs:',pages,'pages,',lines,'sentences,',tokens,'cues,',prompts.size,'pronunciations,',meanings.size,'definitions,',senses,'context clues');
