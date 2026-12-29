import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import phrases from '../content/story-phrases.json';
import { PICTURE_BOOKS } from '../src/bookCatalog';
import { emptyProgress, STUDY_ROUND } from '../src/freshStart';
import { activitiesOf } from '../src/notionActivity';
import { applyNotionReviews } from '../src/notionReviews';
import { bookMeanings, clozeSentence, exampleKey, reviewWordGrade, savedWords, saveWord, wordKey } from '../src/reading';
import { phrasesOnPage } from '../src/storyPhrases';
import { sentenceAt, spokenTokens } from '../src/storyTiming';
import { cardDefinition, cardRange, cardWord } from '../src/wordAudio';
import type { Edition } from '../src/reading';
import { todayISO, addDays } from '../src/dates';

const found=new Set<string>(), books=new Set<string>(), pages=new Set<string>();
let hits=0;
for (const book of PICTURE_BOOKS) {
  const ed:Edition=JSON.parse(readFileSync('public/books/'+book.id+'/pages.json','utf8'));
  for (const [i,text] of ed.pages.entries()) {
    const words=Array.from(text.matchAll(spokenTokens));
    const matches=phrasesOnPage(text,book.id);
    for (const item of new Set(matches.values())){
      const selected=words.filter(m=>m.index!>=item.start && m.index!<item.end);
      assert.ok(selected.length>=2);
      assert.equal(selected[0].index,item.start);
      assert.equal(selected.at(-1)!.index!+selected.at(-1)![0].length,item.end);
      for(const word of selected)assert.equal(matches.get(word.index!),item);
      const sentence=sentenceAt(text,item.start);
      const entry={word:item.text,meaning:item.meaning,book:book.id,page:i+1,sentence};
      assert.match(entry.meaning,/^[a-zA-Z]/);
      assert.equal(wordKey(clozeSentence(sentence,item.text)!.match),wordKey(item.text));
      assert.ok(cardDefinition(entry));
      assert.ok(cardWord(entry));
      assert.ok(cardRange(entry));
      found.add(wordKey(item.text));
      books.add(book.id);
      pages.add(book.id+'/'+(i+1));
      hits++;
    }
  }
}
assert.equal(found.size,phrases.length);
for (const [t] of phrases) assert.ok(found.has(wordKey(t)),t);
assert.ok(books.size>=180);
assert.equal(phrasesOnPage('She wanted to go home.','9102').size,0);
assert.equal(phrasesOnPage('They gave upsets a name.','9102').size,0);
assert.equal(phrasesOnPage('She plays as well as he does.','0196').get(10)?.text,'as well as');
assert.equal(phrasesOnPage('She plays as well.','0196').get(10)?.text,'as well');
assert.equal(clozeSentence("He said, 'High Five!'","high five")?.match,"High Five");
assert.equal(clozeSentence("Don’t lose each other's tickets.",'each other'),null);
assert.equal(clozeSentence("I'm a cook.",'I'),null);
assert.equal(clozeSentence("I'm a cook.",'m'),null);
const line='“May I have a glass of water?”';
const matches=phrasesOnPage(line,'9101');
const phrase=matches.get(1)!;
const p=emptyProgress();
const entry={book:'9101',page:2,word:phrase.text,meaning:phrase.meaning,sentence:line};
saveWord(p,entry);
saveWord(p,{...entry,word:'may i have'});
saveWord(p,{...entry,word:'May',meaning:'used to ask politely for something'});
assert.equal(savedWords(p).length,2);
const whole=bookMeanings(p,phrase.text,'9101',2,phrase.meaning).current!;
const single=bookMeanings(p,'may','9101',2,'').current!;
assert.equal(whole.word,'May I have');
assert.equal(clozeSentence(whole.sentence,whole.word)?.after,' a glass of water?”');
assert.equal(clozeSentence(single.sentence,single.word)?.after,' I have a glass of water?”');
assert.notEqual(cardWord(whole),cardWord(single));
assert.deepEqual(cardRange(whole),cardRange(single));
reviewWordGrade(p,single,'good');
assert.equal(p.xp,5);
assert.equal(whole.stage,0);
assert.equal(single.stage,1);
const key=exampleKey(whole);
const activity=activitiesOf(p).find(a=>a.key==='word:'+key)!;
assert.equal(activity.path,'/read/9101/2');
assert.equal(activity.title,'May I have');
const now=Date.now()+5000;
applyNotionReviews(p,[{id:'sample',key:STUDY_ROUND+':word:'+key,title:whole.word,
  reviewed:true,note:'',feeling:'',editedAt:new Date(now).toISOString()}],now);
assert.equal(bookMeanings(p,phrase.text,'9101',2,'').current!.due,addDays(todayISO(now),7));
assert.equal(single.stage,1);
assert.equal(p.xp,5);
console.log('Verified',found.size,'English phrases in',hits,'contexts across',books.size,'stories and',pages.size,'pages with separate cards and source audio');
