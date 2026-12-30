import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BOOKS,NARRATED_BOOKS,findBook} from '../src/bookCatalog';
import {coverage,dueHighlight,pickBooks,readingWords,wordProfile} from '../src/bookMatch';
import {saveWord,savedWords} from '../src/reading';
import {wordQuestion} from '../src/wordRound';
import {emptyProgress} from '../src/freshStart';
import {heardPage,joinShelf,setQueue,validShelf} from '../src/shelfProgress';
import {packable,packUrls} from '../src/readingCache';
import {mergeProgress} from '../src/syncMerge';
const data=JSON.parse(readFileSync('public/books/reading-index.json','utf8'));
const meanings=JSON.parse(readFileSync('public/books/meanings.json','utf8'));
const p=emptyProgress(),q=emptyProgress();
const sample=data['9101'],book=findBook('9101')!;
assert.equal(sample.kind,'story');
assert.equal(Object.keys(sample.words).length,37);
assert.equal(coverage(wordProfile(p),sample)?.percent,null);
const ed=JSON.parse(readFileSync('public/books/9101/pages.json','utf8'));
const items=readingWords(p,book,sample,[meanings],ed);
assert.equal(items.length,5);
assert.match(items.find(x=>x.word==='scoop')!.meaning,/ice/);
for(const word of items){
  assert(ed.pages[word.page!-1].includes(word.sentence));
  assert(word.meaning.length>3);
  saveWord(p,word);
}
const cards=savedWords(p);
assert.equal(wordQuestion(cards[0],'quiz').method,'meaning');
const day='2026-03-11';
cards[1].stage=3;cards[1].due='2026-04-11';
cards[2].stage=2;cards[2].due=day;
assert.equal(dueHighlight(cards[1],day),false);
assert.equal(dueHighlight(cards[2],day),true);
const profile=wordProfile(p,day);
assert.deepEqual(coverage(profile,sample),{known:1,seen:5,total:37,percent:3,unknown:32,revise:1});
const picks=pickBooks(BOOKS,p,data,'A2',day);
assert.equal(picks.length,6);
assert.equal(new Set(picks.map(x=>x.book.category)).size,6);
assert(picks.some(x=>x.book.pdf?.document==='picture'));
assert(picks.some(x=>x.book.pdf?.document!=='picture'&&x.book.pdf));
const file='sha256-'+'a'.repeat(43)+'=';
const record:[number,string]=[1000,file];
for(const b of NARRATED_BOOKS) {
  assert(packable(b));
  assert(data[b.id]&&data[b.id].kind==='story');
  assert(Object.keys(data[b.id].words).length);
}
assert.equal(BOOKS.filter(packable).length,NARRATED_BOOKS.length+201);
assert.equal(packUrls('9101',{'books/9101/2.webm':record,'books/9101/9101.pdf':record},f=>f).length,2);
assert.equal(packUrls('pdf-supper',{'books/pictures/pdf-supper.pdf':record},f=>f).length,1);
for(const path of ['books/9102/2.webm','https://example.net/1.webm','../user.webm','userclip:9101','books/9101/../1.webm','audio/me.mp3']){
  assert.throws(()=>packUrls('9101',{[path]:record},f=>f));
}
for(const [id,entry]of Object.entries<any>(data)){
  const b=findBook(id)!;
  assert(b);
  for(const n of Object.values<number>(entry.words))assert(Number.isInteger(n)&&n>0&&n<=b.pages);
  if(entry.kind==='sample')assert.equal(entry.digest,b.pdf?.sha256);
}
setQueue(p,['9101','pdf-supper','9101'],0,1,22);heardPage(p,'9101',1,45);
setQueue(q,['9101','9102'],0,2,35);heardPage(q,'9101',2,44);
heardPage(q,'9102',1,52);
assert(validShelf(p.shelf));assert(!validShelf({queue:{ids:['../data'],at:0,index:0,page:1}}));
assert(!validShelf({heard:{'9101':{pages:[-1],day,at:1}}}));
const joined=mergeProgress(p,q).shelf!;
assert.deepEqual(joined,joinShelf(q.shelf,p.shelf));
assert.deepEqual(joined.heard?.['9101'].pages,[1,2]);
assert.equal(joined.heard?.['9102'],undefined);
assert.equal(joined.queue?.page,2);
assert.equal(p.books?.['9101']?.finished,undefined);
console.log('Reader • story and sampled word matching, due state, permission-based packs, playback-only queue and progress merging');
