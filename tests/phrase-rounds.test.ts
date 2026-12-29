import { completedSets, nextSet, dailyPhraseKey, phraseXP, roundKey } from '../src/phraseSets';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import phrases from '../content/story-phrases.json';
import { PICTURE_BOOKS } from '../src/bookCatalog';
import { addDays, todayISO } from '../src/dates';
import { emptyProgress } from '../src/freshStart';
import { listeningIndex } from '../src/listeningSearch';
import { activitiesOf } from '../src/notionActivity';
import {
  buildPhraseRounds, finishPhraseRound, phraseOptions,
  type Answer,
} from '../src/phraseRounds';
import { hideRepeatedAnswer, savedWords, saveWord, wordKey } from '../src/reading';
import { excerptText } from '../src/storyTiming';
import { mergeProgress } from '../src/syncMerge';
import { cardDefinition, cardRange, cardWord } from '../src/wordAudio';

const raw=JSON.parse(readFileSync('public/books/listening.json','utf8'));
const index=listeningIndex(raw,PICTURE_BOOKS);
const rounds=buildPhraseRounds(index);
assert.equal(rounds.length,46);
assert.equal(rounds.filter(r=>r.cafe).length,20);
assert.equal(new Set(rounds.map(r=>r.id)).size,rounds.length);
assert.throws(()=>buildPhraseRounds(index.filter(s=>s.book.id!=='9101')),/Missing source/);
const p=emptyProgress();
const today=todayISO();
const covered=new Set<string>();
const wrong:Answer={method:'read',phrase:'unrelated'};
let seed=15;
const random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
for(const [i,r] of rounds.entries()) {
  const answers:Answer[]=[];
  assert.equal(nextSet(rounds,completedSets(p)),i);
  const lines=new Set<string>();
  for(const prompt of r.prompts) {
    const {entry,label,source:s}=prompt;
    assert.equal(!!s.book.original,r.cafe,r.title);
    assert.equal(covered.has(wordKey(entry.word)),false,label);
    covered.add(wordKey(entry.word));
    assert.equal(entry.sentence.slice(prompt.start,prompt.end),entry.word);
    assert.equal(wordKey(entry.word),wordKey(label));
    assert.ok(!wordKey(hideRepeatedAnswer(excerptText(entry.sentence),entry.word)).includes(wordKey(entry.word)),entry.sentence);
    assert.ok(!lines.has(s.line),s.line);
    lines.add(s.line);
    assert.deepEqual(cardRange(entry),s.range,label);
    assert.ok(cardWord(entry) && cardDefinition(entry),label);
    for (const ext of ['jpg','webm'])assert.ok(existsSync('public/books/'+s.book.id+'/'+s.page+'.'+ext),label);
    for(let k=0;k<35;k++) {
      const options=phraseOptions(rounds,r,prompt,random);
      assert.equal(new Set(options).size,3);
      assert.deepEqual(options.filter(t=>wordKey(s.line).includes(wordKey(t))),[label],s.line);
    }
    answers.push({phrase:label,method:'heard'});
  }
  const before=p.xp;
  finishPhraseRound(p,r,answers.slice(1));
  finishPhraseRound(p,r,[wrong,...answers.slice(1)]);
  assert.equal(completedSets(p).has(roundKey(r.id)),false);
  assert.equal(p.xp,before);
  finishPhraseRound(p,r,answers);
  finishPhraseRound(p,r,answers);
  assert.ok(completedSets(p).has(roundKey(r.id)));
  assert.equal(p.days[today].xp,phraseXP);
  assert.equal(p.xp,phraseXP);
}
assert.ok(p.days[today].done.includes(dailyPhraseKey));
assert.equal(nextSet(rounds,completedSets(p),rounds.length-1),0);
assert.equal(completedSets(p).size,rounds.length);
assert.deepEqual(covered,new Set(phrases.map(([t])=>wordKey(t))));
const practice=activitiesOf(p).filter(a=>a.key.startsWith('story-set-'));
assert.equal(practice.length,rounds.length);
for(const r of rounds){
  const item=practice.find(a=>a.path==='/books/phrases/'+r.id)!;
  assert.equal(item.due,addDays(today,1));
  assert.equal(item.kind,'ฝึกใช้ภาษา');
  assert.equal(item.score,undefined);
  assert.ok(item.title.includes(r.title));
}
const sample=rounds[0].prompts[2].entry;
saveWord(p,sample);
saveWord(p,{...sample,word:'may i have'});
assert.equal(savedWords(p).length,1);
assert.equal(savedWords(p)[0].sentence,sample.sentence);
const merged=mergeProgress(p,structuredClone(p));
assert.equal(completedSets(merged).size,rounds.length);
assert.equal(merged.xp,phraseXP);
console.log(rounds.length,'listening sets,',covered.size,'illustrated phrase prompts, single daily credit, source clips and Notion return paths passed');
