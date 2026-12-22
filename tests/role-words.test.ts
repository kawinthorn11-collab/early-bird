import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { episodes } from '../src/b2';
import { roleId, rolePath, roleRounds, jobVoice } from '../src/dialoguePractice';
import { firstShift, shiftIndex, shiftProgress } from '../src/firstShift';
import { practicePath } from '../src/microPractice';
import { defaultFilter, findRoles, completedJobs, rehearsed } from '../src/roleCatalogue';
import { roleDefinition, roleRecording, roleWord, usageVoice } from '../src/roleWord';
import { emptyProgress } from '../src/store';
import { exampleKey, savedWords, saveWord, reviewWord, recordPractice } from '../src/reading';
import { mergeProgress } from '../src/syncMerge';
import { isPracticeRoute } from '../src/studyTimer';
import { activitiesOf } from '../src/notionActivity';
import { asLog } from '../src/notion';
import { todayISO } from '../src/dates';

const phraseBook=emptyProgress();
const terms=new Set<string>();
const files=new Set<string>();
function sound(file?: string) {
  assert(file && !files.has(file),file);
  assert(statSync('public/'+file).size>1024,file);
  files.add(file);
}
const paths=new Set<string>();
for (const ep of episodes) for (const round of roleRounds(ep)) {
  const {key,brief,scene}=round, q=brief.listenFor;
  const guided=shiftIndex(key)>=0;
  const entry=roleWord(round,guided);
  const line=scene.turns[q.turn-1][1];
  const at=line.toLowerCase().indexOf(entry.word.toLowerCase());
  assert.equal(entry.sentence,line,key);
  assert(at>=0 && !/[a-z]/i.test(line.charAt(at-1)+line.charAt(at+entry.word.length)),key);
  assert.equal(entry.word,q.focus);
  assert.equal(entry.meaning,q.meaning);
  assert.doesNotMatch(entry.word+entry.meaning,/[ก-๙]/);
  assert.match(entry.meaning,/[a-z].*\.$/i);
  terms.add(entry.word.toLowerCase());
  const matches=findRoles({...defaultFilter,q:entry.word.replaceAll("'","’")},new Set(),3);
  assert(matches.some(s=>s.key===key),key);
  assert.equal(exampleKey(entry),'en-role-'+key);
  paths.add(rolePath(key,guided));
  assert.equal(roleRecording(entry),entry.recording);
  assert.equal(roleRecording({...entry,recording:'audio/invalid.ogg'}),undefined);
  assert(statSync('public/'+entry.recording).size>1024,entry.recording);
  assert.equal(roleDefinition(entry),usageVoice(key,'meaning'));
  sound(usageVoice(key,'focus'));
  sound(roleDefinition(entry));
  assert.equal(roleDefinition({...entry,meaning:'My personal explanation.'}),undefined);
  saveWord(phraseBook,entry);
  saveWord(phraseBook,roleWord(round));
  const card=phraseBook.bookWords![exampleKey(entry)];
  assert(card && 'word' in card);
  assert.equal(card.stage,0);
  assert.equal(card.due,todayISO());
  const before=phraseBook.xp;
  reviewWord(phraseBook,card.word,true,undefined,undefined,card.role);
  assert.equal(card.stage,1);
  assert(card.due>todayISO());
  reviewWord(phraseBook,card.word,false,undefined,undefined,card.role);
  assert.equal(phraseBook.xp,before+5);
  assert.equal(card.stage,1);
  card.meaning='Private definition, please ignore';
  card.own='Private sentence, please ignore';
}
assert.equal(terms.size,250);
assert.equal(savedWords(phraseBook).length,250);
assert.equal(usageVoice('typo','meaning'),undefined);
const phrases=activitiesOf(phraseBook).filter(row=>row.kind==='คำศัพท์');
assert.equal(phrases.length,250);
assert(phrases.every(row=>row.path && paths.has(row.path)));
assert.doesNotMatch(JSON.stringify(phrases.map(row=>asLog(row,1))),/private (definition|sentence)/i);

const work=emptyProgress(), regular=emptyProgress(), mixed=emptyProgress();
for (const [i,job] of firstShift.entries()) {
  const {key}=job;
  for (const part of ['prompt','answer','variation','model'] as const) {
    sound(jobVoice(key,part));
    assert.doesNotMatch(job[part],/[ก-๙]/);
  }
  assert.notEqual(job.prompt,job.variation);
  assert.notEqual(job.answer,job.model);
  assert(job.tip && job.why && job.change && job.starter);
  assert.equal(shiftProgress(completedJobs(work)).next,job);
  for (const guided of [i%2===1,i%2===0]) {
    const id=roleId(key,guided);
    const path=rolePath(key,guided);
    assert.equal(practicePath(id+'/'+todayISO()),path);
    assert(isPracticeRoute('#'+path));
    for (const p of [guided ? work : regular, mixed]) {
      recordPractice(p,id,'Private label','Private '+id,false);
      recordPractice(p,id,'Private label','Private retry '+id,true);
    }
  }
  assert.equal(mixed.xp,(i+1)*10);
}
assert.equal(isPracticeRoute('#/path/roles/denali/C01-1'),false);
assert.equal(practicePath('minute-C01/'+todayISO()),'/ep/C01/minute');
assert.equal(shiftProgress(completedJobs(regular)).completed,0);
for (const copy of [work,regular,mixed]) {
  assert.equal(rehearsed(copy).size,7);
  assert.equal(copy.xp,70);
}
for (const copy of [mixed,mergeProgress(work,regular),mergeProgress(regular,work),mergeProgress(mixed,mixed)]) {
  assert.equal(copy.xp,70);
  assert.equal(copy.days[todayISO()].xp,70);
  assert.equal(shiftProgress(completedJobs(copy)).completed,7);
  assert.equal(Object.keys(copy.practice!).length,14);
  const logs=activitiesOf(copy).filter(a=>a.kind==='ฝึกใช้ภาษา');
  assert.equal(logs.length,14);
  assert.doesNotMatch(JSON.stringify(logs.map(row=>asLog(row,1))),/private/i);
  for (const job of firstShift) {
    const row=logs.find(a=>a.path===rolePath(job.key,true));
    assert(row && row.title.includes(job.title));
    assert(logs.some(a=>a.path===rolePath(job.key)));
  }
}
assert.equal(files.size,528);
assert.equal(readdirSync('public/denali/usage').filter(n=>n.endsWith('.mp3')).length,files.size);
assert(statSync('public/sheets/first-shift.pdf').size>100000);
console.log('250 contextual word cards, 528 recordings, edited definitions, seven Denali shift jobs, private logs and shared daily XP passed');
