import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import scenes from '../content/shift.json';
import cues from '../content/shift-listening.json';
import { shiftAudio, rounds } from '../src/microPractice';
import { exampleKey, reviewWord, savedWords, saveWord } from '../src/reading';
import { mergeProgress } from '../src/syncMerge';
import { activitiesOf } from '../src/notionActivity';
import { emptyProgress } from '../src/store';
import { addDays, todayISO } from '../src/dates';

assert.equal(scenes.length,60);
assert.deepEqual(Object.keys(cues).sort(),rounds.map(s=>s.id).sort());
for (const field of ['focus','question','meaning'] as const) {
  assert.equal(new Set(Object.values(cues).map(c=>c[field])).size,60);
}
const p=emptyProgress();
for (const {id,line} of scenes) {
  const row=cues[id as keyof typeof cues];
  assert.ok(line.includes(row.focus),id);
  assert.match(row.question,/\?$/);
  assert.match(row.meaning,/[a-z]\.$/i);
  assert.doesNotMatch([row.meaning,row.question].join(' '),/[ก-๙]/);
  for(const part of ['line','answer','meaning'] as const) {
    const bytes=readFileSync('public/'+shiftAudio(id,part));
    assert.ok(bytes.length>2000 && bytes.includes('OpusHead'), id+' '+part);
  }
  const card={scene:id,word:row.focus,meaning:row.meaning,sentence:line};
  saveWord(p,card);
  saveWord(p,card);
  const actual=p.bookWords![exampleKey(card)];
  assert.ok('word' in actual && actual.word===row.focus);
  // A personal correction must never replace the original sentence in Notion.
  actual.own='PRIVATE example';
  actual.meaning='PRIVATE note';
}
assert.equal(savedWords(p).length,60);
const activities=activitiesOf(p);
assert.equal(activities.filter(a=>a.kind==='คำศัพท์').length,60);
assert.equal(new Set(activities.map(a=>a.key)).size,activities.length);
assert.doesNotMatch(JSON.stringify(activities),/PRIVATE/);
for(const s of scenes) {
  const row=activities.find(a=>a.path==='/shift/'+s.id);
  assert.ok(row && row.detail?.includes(s.line) && row.level===s.level);
}
const {focus:word,meaning}=cues.welcome;
for(const ref of [{lesson:'C01'},{book:'0296',page:1}])saveWord(p,{...ref,word,meaning,sentence:'Just for two.'});
const other=mergeProgress(emptyProgress(),p);
assert.equal(savedWords(other).length,62);
reviewWord(other,word,true,undefined,'welcome');
const reviewed=savedWords(other).find(w=>w.scene==='welcome')!;
assert.equal(reviewed.stage,1);
assert.equal(reviewed.due,addDays(todayISO(),1));
assert.ok(savedWords(other).filter(w=>!w.scene).every(w=>w.stage===0));
const xp=other.xp;
reviewWord(other,word,false,undefined,'welcome');
assert.equal(other.xp,xp);
assert.ok(activitiesOf(other).some(a=>a.path==='/words/review'&&a.due===reviewed.due));
console.log('60 restaurant scenes, 180 recordings, distinct cards, English prompts, private notes and review dates passed');
