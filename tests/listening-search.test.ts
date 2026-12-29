import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PICTURE_BOOKS } from '../src/bookCatalog';
import { listeningIndex, listeningMatches } from '../src/listeningSearch';
import { excerptText, storyLines } from '../src/storyTiming';

assert.equal(excerptText('Just water, please.”'),'Just water, please.');
assert.equal(excerptText('Can I play with you?"'),'Can I play with you?');
assert.equal(excerptText('“May I have a glass of water?”'),'“May I have a glass of water?”');
assert.equal(excerptText('“Hello, ” he said.'),'“Hello, ” he said.');
const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
const raw=read('public/books/listening.json');
const rows=listeningIndex(raw,PICTURE_BOOKS);
assert.equal(new Set(rows.map(m=>m.book.id)).size,212);
assert.equal(rows.length,raw.reduce((n:number,b:any)=>n+b.pages.flat().length,0));
const pages=new Map(PICTURE_BOOKS.map(book=>{
  const ed=read('public/books/'+book.id+'/pages.json');
  return [book.id,ed.pages.map((text:string,i:number)=>storyLines(text,ed.timing[i]))];
}));
for (const row of rows) {
  const {book,edition,page,line,range,number}=row;
  const cue=pages.get(book.id)[page-1][number-1];
  assert.equal(cue.line,line);
  assert.deepEqual(cue.range,range);
  assert.ok(edition.file && edition.author && edition.rights);
}
const matches=listeningMatches(rows,'GLASS');
assert.ok(matches.length>=3);
assert.equal(matches[0].book.id,'9101');
assert.equal(matches[0].page,2);
assert.equal(matches[0].number,2);
assert.equal(matches[0].line.slice(matches[0].from,matches[0].to),'glass');
assert.ok(listeningMatches(rows,'  May   i Have ').some(m=>m.book.id==='9101' && m.page===2));
assert.ok(listeningMatches(rows,'would YOU like?').some(m=>m.line==='“Would you like ice?”'));
assert.ok(listeningMatches(rows,'cafe').some(m=>m.line.includes('café')));
assert.deepEqual(listeningMatches(rows,"don't").map(m=>m.line),listeningMatches(rows,'don’t').map(m=>m.line));
const offers=listeningMatches(rows,'can i');
assert.equal(offers.length,17);
assert.equal(new Set(offers.slice(0,6).map(m=>m.book.id)).size,6);
assert.ok(offers.filter(m=>m.line==='Who can I read to?').length>1);
const ice=listeningMatches(rows,'ice');
assert.ok(ice.length && ice.every(m=>/\bice\b/i.test(m.line)));
assert.ok(listeningMatches(rows,'work','A2').every(m=>m.book.level==='A2'));
for (const noMatch of ['','  ','???','ไม่','glassตา','(*.)+$','constructor prototype', 'may i have a glass of potato'])
  assert.deepEqual(listeningMatches(rows,noMatch),[]);
assert.throws(()=>listeningIndex([],PICTURE_BOOKS));
const badIndex=structuredClone(raw);
badIndex[0].pages[0][0][1]=-1;
assert.throws(()=>listeningIndex(badIndex,PICTURE_BOOKS));
console.log('Listening search checked',rows.length,'excerpts, author credits, page and sentence handoff, filters and safe literal matches');
