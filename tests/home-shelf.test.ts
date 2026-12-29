import assert from 'node:assert/strict';
import { printDesign } from '../src/libraryPrint';
import { emptyProgress } from '../src/freshStart';
import { ALTERNATE_EDITIONS, BOOKS, findBook } from '../src/bookCatalog';
import { borrowedSpines, homeShelf, resumeBook, shelfTopics, spines, TITLE_COUNT } from '../src/homeShelf';
import type { Loan } from '../src/loans';

const day='2026-12-28';
const p=emptyProgress();
assert.equal(TITLE_COUNT,BOOKS.length);
assert.equal(spines.length,BOOKS.length+ALTERNATE_EDITIONS.length);
assert.equal(new Set(spines.map(b=>b.id)).size,spines.length);
for(const b of spines) {
  const item=findBook(b.id)!;
  assert.deepEqual([b.title,b.level,b.category,b.pages,b.alt,b.relay],
    [item.title,item.level,item.category,item.pages,item.alternateOf || '',Number(!!item.pdf?.prefersRelay)]);
  if (b.kind==='cover') assert.equal(item.cover,'covers/'+b.id+'.webp');
  else if (b.kind==='story') assert.ok(item.original);
  else if (b.kind==='picture') assert.ok(!item.pdf);
  else assert.ok(item.pdf && !item.cover);
  assert.deepEqual(b.design, b.kind==='type'||item.jacket?printDesign(item):undefined);
}
assert.deepEqual(homeShelf(p,'stories',day).map(b=>b.id),['9101','9102','9103','9104']);
for(const [topic] of shelfTopics) {
  const list = homeShelf(p,topic,day);
  assert.deepEqual(homeShelf(p,topic,day),list);
  for(const n of [2,3,4]) {
    const set=Array.from({length:3},(_,i)=>homeShelf(p,topic,day,i,n)).flat();
    assert.equal(set.length,3*n);
    assert.equal(new Set(set.map(b=>b.id)).size,3*n);
    assert.ok(!set.some(b=>b.alt));
    if (topic==='psychology'||topic==='money') assert.ok(set.every(b=>b.category===topic));
    const blocked=set.slice(0,3).map(b=>b.id);
    assert.ok(!homeShelf(p,topic,day,0,n,blocked).some(b=>blocked.includes(b.id)));
  }
}
assert.equal(resumeBook(p,[]),undefined);
const alternate=ALTERNATE_EDITIONS[0];
const loans:Loan[]=['9101','9102',alternate.id].map((book,i)=>({book,borrowed:1,receipt:'loan-'+i,due:[500,300,400][i]}));
assert.deepEqual(borrowedSpines(loans).map(({loan})=>loan.book),['9102',alternate.id,'9101']);
assert.equal(resumeBook(p,loans)?.book.id,'9102');
assert.equal(resumeBook(p,loans)?.page,undefined);
p.books={
  '9101':{at:0,page:1,read:[],favorite:true},
  '9102':{at:60,page:3,read:[],finished:day},
  'removed':{at:200,page:7,read:[]},
  '9103':{at:40,page:2,read:[1]},
  [alternate.id]:{at:50,page:99999,read:[]},
};
assert.equal(resumeBook(p,loans)?.book.id,alternate.id);
assert.equal(resumeBook(p,loans)?.page,alternate.pages);
assert.equal(resumeBook(p,loans)?.loan?.receipt,'loan-2');
p.books[alternate.id].finished=day;
assert.equal(resumeBook(p,loans)?.book.id,'9103');
assert.equal(resumeBook(p,loans)?.page,2);
assert.ok(!homeShelf(p,'stories',day).some(b=>b.id==='9102'));
p.placement=[{level:'B1',date:day,score:54,skills:{grammar:1,vocab:1,listening:1,reading:1},n:4,minutes:5}];
assert.ok(homeShelf(p,'psychology',day).every(item=>item.level==='B1'));
console.log('✓ compact catalog, responsive shelves, levels and active loans');
