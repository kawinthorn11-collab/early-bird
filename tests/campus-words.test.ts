import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { outlines } from '../src/courseOutline';
import { courseFile } from '../src/courses';
import { emptyProgress } from '../src/freshStart';
import { termCount, campusWords, termCourses, filterCampusWords, dayWord } from '../src/campusWordIndex';
import { termsOf, meaningChoices, nextUnseen } from '../src/campusLexicon';
import { campusAudio, campusSource, termIndex, campusRecording, termRecording } from '../src/campusAudio';
import { campusDraft, campusLabel, freshCampus, saveCampus, validCampusRuns } from '../src/campusProgress';
import { clozeSentence, exampleKey, savedWords, saveWord, reviewWordGrade } from '../src/reading';
import { cardAudio, cardWord, cardDefinition } from '../src/wordAudio';
import { termSupport } from '../scripts/tts/term-support.mjs';
import { glossRecording, wordRecording } from '../src/campusVoices';
import { fieldNotes } from '../src/lessonMedia';
import { phraseFor, orders } from '../src/diner';
import shifts from '../content/shift-listening.json';
import scenarios from '../content/shift.json';
import voiceIndex from '../content/campus-voices.json';
import { activitiesOf } from '../src/notionActivity';
import { listeningFor } from '../src/campusListening';
import { packSync, unpackSync } from '../src/syncFormat';
import { mergeProgress } from '../src/syncMerge';
import type { Progress, WordExample } from '../src/types';
import vocabulary from '../content/campus-vocabulary.json';
import termCounts from '../content/campus-term-counts.json';

const {index}=termSupport();
assert.deepEqual(index,voiceIndex);
const allWords=new Set<string>(),allMeanings=new Set<string>();
function checkAudio(entry:WordExample){
  const word=cardWord(entry),meaning=cardDefinition(entry),line=cardAudio(entry);
  assert.ok(line && word && meaning,JSON.stringify(entry));
  assert.ok(new Set([word,meaning,line]).size===3);
  allWords.add(word);
  if (entry.scene?.startsWith('bu-')) allMeanings.add(meaning);
  assert.equal(cardDefinition({...entry,meaning:'PRIVATE EDIT'}),undefined);
}
for(const [lesson,n] of Object.entries(fieldNotes)){
  checkAudio({lesson,word:n.focus,meaning:n.meaning,sentence:n.line});
}
for(const order of orders) checkAudio(phraseFor(order));
for(const {id,line} of scenarios){
  const n=shifts[id as keyof typeof shifts];
  checkAudio({scene:id,word:n.focus,meaning:n.meaning,sentence:line});
}
assert.equal(cardAudio({scene:'../other',word:'word',meaning:'note',sentence:'My word.'}),undefined);
assert.equal(cardAudio({lesson:'not-in-catalog',word:'word',meaning:'note',sentence:'My word.'}),undefined);
assert.equal(glossRecording('My own private explanation.'),undefined);
assert.equal(wordRecording('unknown user input'),undefined);
assert.equal(wordRecording('Mind Map'),wordRecording('mind map'));
const p=emptyProgress();
const rows=new Map(campusWords.map(t=>[t.key,t]));
const recordings=new Set<string>();
const entries=new Set<string>();
const counts:Record<string,number>={};
assert.equal(termCount,1397);
assert.equal(rows.size,1993);
assert.equal(rows.size,campusWords.length);
assert.equal(termCourses.length,36);
for (const {code} of outlines) {
  for (const u of courseFile(code)!.units) {
    counts[u.id]=u.vocab.length;
    const prompt=listeningFor(u).entry;
    assert.equal(campusAudio(prompt.scene!,prompt.sentence),campusRecording(prompt.sentence));
    checkAudio(prompt);
    assert.equal(rows.has(exampleKey(prompt)),false);
    const terms=termsOf(u);
    assert.equal(terms.length,u.vocab.length);
    assert.equal(termIndex(u.id,'term-0'),undefined);
    assert.equal(termIndex(u.id,'term-'+(terms.length+1)),undefined);
    for (const [i,t] of terms.entries()) {
      const {entry,label}=t;
      checkAudio(entry);
      const id=exampleKey(entry);
      const mapKey=label.toLowerCase();
      const specific=u.id+':'+mapKey;
      entries.add(Object.hasOwn(vocabulary,specific)?specific:mapKey);
      assert.deepEqual(rows.get(id)?.entry,entry);
      assert.ok(clozeSentence(entry.sentence,entry.word),id+' '+entry.sentence);
      assert.doesNotMatch(entry.meaning+entry.sentence,/[ก-๙~^|]/);
      const choices=meaningChoices(terms,i);
      assert.equal(new Set(choices).size,3);
      assert.ok(choices.includes(entry.meaning));
      const ref=campusSource(entry.scene);
      assert.equal(ref?.code,code);
      assert.equal(ref?.term,i);
      assert.equal(ref?.path,'/course/'+code+'/'+u.id+'/term-'+(i+1));
      const file=termRecording(entry.sentence);
      assert.ok(statSync('public/'+file).size>1800,file);
      recordings.add(file);
      saveWord(p,entry);saveWord(p,entry);
      const card=p.bookWords?.[id];
      assert.ok(card && 'word' in card);
      assert.equal(cardAudio(card),file);
      card.own='PRIVATE DRAFT';
      card.meaning='PRIVATE EDIT';
    }
  }
}
assert.deepEqual(counts,termCounts);
assert.deepEqual([...entries].sort(),Object.keys(vocabulary).sort());
assert.deepEqual(new Set(readdirSync('public/terms').filter(x=>x.endsWith('.webm')).map(x=>'terms/'+x)),recordings);
assert.equal(recordings.size,1429);
assert.deepEqual(allWords,new Set(index.words.map((id:string)=>'pronounce/'+id+'.webm')));
assert.deepEqual(allMeanings,new Set(index.gloss.map((id:string)=>'gloss/'+id+'.webm')));
assert.equal(savedWords(p).length,campusWords.length);
assert.equal(p.xp,0);
assert.equal(campusSource('bu-GE011-U1-term-01'),undefined);
assert.equal(campusSource('bu-GE011-U1-term-0'),undefined);
assert.equal(campusSource('bu-GE011-U1-term-9'),undefined);
assert.equal(campusSource('bu-GE011-U1-term-3/extra'),undefined);
assert.equal(campusSource('bu-unknown-U1-term-1'),undefined);
assert.equal(campusAudio('diner-03','hello'),undefined);
assert.equal(campusAudio('bu-GE011-U1-term-9','hello'),undefined);
const routes=new Set(campusWords.map(t=>t.ref.path));
const events=activitiesOf(p);
assert.equal(events.length,1993);
assert.deepEqual(new Set(events.map(e=>e.path)),routes);
assert.doesNotMatch(JSON.stringify(events),/PRIVATE/);
assert.equal(filterCampusWords(p,'','','new').length,0);
assert.equal(filterCampusWords(p,'','GE011','saved').length,courseFile('GE011')!.units.flatMap(u=>u.vocab).length);
assert.equal(filterCampusWords(p,'แผนผังความคิด','GE011','all')[0]?.ref.path,'/course/GE011/GE011-U1/term-5');
assert.equal(filterCampusWords(p,'Mind MAP ge๐๑๑','','saved')[0]?.label,'mind map');
assert.equal(filterCampusWords(p,'resume','','all')[0]?.label,'CV / résumé');
assert.equal(filterCampusWords(p,'credit','ENL181','all')[0]?.entry.meaning,'a unit used to count work toward a degree');
assert.equal(filterCampusWords(p,'credit','CO301','all')[0]?.entry.meaning,"praise or recognition for a person's work");
assert.equal(filterCampusWords(p,'nonexistentword','','all').length,0);
assert.notEqual(dayWord('2026-12-29',0),dayWord('2026-12-29',1));
assert.equal(dayWord('2026-12-29',1),dayWord('2026-12-30',0));
assert.equal(nextUnseen(3,2,[0,2]),1);
assert.equal(nextUnseen(3,2,[0,1,2]),undefined);
assert.equal(nextUnseen(3,0,[]),1);

const a=emptyProgress();
const first=campusWords[0];
saveWord(a,first.entry);
reviewWordGrade(a,first.entry.word,'good',undefined,first.entry.scene);
const xp=a.xp;
assert.equal(xp,5);
reviewWordGrade(a,first.entry.word,'good',undefined,first.entry.scene);
assert.equal(a.xp,xp);
saveCampus(a,'GE011-U1',undefined,{...freshCampus(),step:2,checked:true,term:4,learned:[4]});
assert.ok(validCampusRuns(a.campusRuns));
const restored=mergeProgress(await unpackSync<Progress>(await packSync(a)),emptyProgress());
assert.equal(campusLabel(campusDraft(restored,'GE011-U1')!),'คำที่ 5');
assert.deepEqual(campusDraft(restored,'GE011-U1')?.learned,[4]);
for(const d of [{learned:[-1]},{term:-1},{term:0.25},{learned:[1,1]},{learned:'x'}]) {
  assert.equal(validCampusRuns({'GE011-U1':{at:1,draft:{...freshCampus(),...d}}}),false);
}
console.log(rows.size+' BU example cards, '+recordings.size+' sentence recordings, meaning checks, radio and Notion paths passed');
