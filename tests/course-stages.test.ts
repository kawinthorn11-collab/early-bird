import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { episodes, asMCQ } from '../src/b2';
import { LESSON_STOPS, stageNumber, PATH, continueAt, COURSE_WEEKS } from '../src/path';
import { WEEK_TITLES } from '../src/courseWeeks';
import { listenAgain } from '../src/lessonExamples';
import { courseVoice, meaningVoice, fieldNotes, youtubeWatch, youtubePlayer, clipTime } from '../src/lessonMedia';
import { answerAt, COURSE_STEPS, courseDraft, freshRun, latestDraft, progressLabel, saveRun, scoreOf, stepTo } from '../src/courseProgress';
import { emptyProgress } from '../src/store';
import { cardKey, reviewWord, saveWord, savedWords } from '../src/reading';
import { activitiesOf } from '../src/notionActivity';
import { isPracticeRoute } from '../src/studyTimer';
import { mergeProgress } from '../src/syncMerge';

assert.equal(isPracticeRoute('#/path/videos'), false);
assert.equal(isPracticeRoute('#/path/videos/G01'), true);
assert.equal(LESSON_STOPS.length, 246);
assert.equal(PATH.filter(s => s.kind === 'mock').length, 10);
assert.equal(COURSE_WEEKS.length, 52);
assert.equal(COURSE_WEEKS.length, WEEK_TITLES.length);
assert.equal(COURSE_STEPS.length, 5);
assert.deepEqual(LESSON_STOPS.map(s=>s.id), episodes.map(e=>e.id));
assert.deepEqual(Object.keys(fieldNotes).sort(), episodes.map(e=>e.id).sort());
assert.equal(new Set(Object.values(fieldNotes).map(x=>x.video.id)).size, 246);
for (const key of ['line','focus','meaning','tip','cue'] as const) {
  assert.equal(new Set(Object.values(fieldNotes).map(x=>x[key])).size, 246, key);
}
assert.equal(clipTime(80),'1:20');
const clips = new Set<string>();
let questionCount = 0;
for (const [n, ep] of episodes.entries()) {
  const note = fieldNotes[ep.id];
  assert.equal(stageNumber(ep.id), n+1);
  assert.ok(note.line.includes(note.focus) && note.focus.trim(), ep.id);
  assert.match(note.question, /\?$/);
  assert.equal(note.line.slice(note.focusAt, note.focusAt+note.focus.length), note.focus, ep.id);
  assert.doesNotMatch(note.line[note.focusAt-1] ?? '', /[A-Za-z]/, ep.id);
  assert.doesNotMatch(note.line[note.focusAt+note.focus.length] ?? '', /[A-Za-z]/, ep.id);
  assert.doesNotMatch(note.meaning, /[ก-๙]/);
  assert.ok(note.meaning.length>12 && note.meaning.length<180);
  assert.ok(note.correct && note.other && note.correct.trim().toLowerCase() !== note.other.trim().toLowerCase(), ep.id);
  assert.doesNotMatch(note.line + note.question + note.correct + note.other, /[ก-๙]/);
  assert.match(note.tip, /[ก-๙]/);
  assert.match(note.cue, /[ก-๙]/);
  const example = listenAgain(ep);
  assert.ok(example.length >= 1 && example.length <= 4, ep.id);
  for (const row of example) assert.ok(row.lang === 'en' && row.t.trim(), ep.id);
  for (const path of [courseVoice(ep.id), meaningVoice(ep.id)]) {
    const file = 'public/' + path;
    assert.ok(statSync(file).size > 1024, file);
    assert.equal(readFileSync(file).subarray(0,4).toString('hex'), '1a45dfa3');
  }
  assert.ok(statSync('public/sheets/'+ep.id+'.pdf').size > 1024);
  const v = note.video;
  assert.match(v.id,/^[\w-]{11}$/);
  assert.ok(v.seconds > 0 && v.title && v.channel);
  assert.equal(youtubeWatch(v), 'https://www.youtube.com/watch?v='+v.id);
  assert.equal(new URL(youtubePlayer(v)).origin, 'https://www.youtube-nocookie.com');
  if (v.file) {
    const f = v.file;
    assert.equal(v.channel, 'VOA Learning English');
    assert.equal(new URL(f.url).origin, 'https://voa-video-ns.akamaized.net');
    assert.equal(new URL(f.page).origin, 'https://learningenglish.voanews.com');
    assert.match(new URL(f.url).pathname,/\.mp4$/);
    assert.match(f.sha256, /^[0-9a-f]{64}$/);
    assert.ok(f.seconds>0 && f.bytes>100000 && !clips.has(f.sha256));
    clips.add(f.sha256);
  }
  const items = ep.quiz.map((q,i) => asMCQ(q, ep.id+'-'+i, ep.title_en));
  questionCount += items.length;
  let draft = stepTo(freshRun(), 4);
  assert.equal(stepTo(draft, 0).reached, 4, 'going back keeps unlocked sections');
  assert.equal(answerAt(draft, 1, 0, items), undefined, 'cannot skip');
  assert.equal(answerAt(draft, 0, 999, items), undefined);
  for (const [i,q] of items.entries()) {
    const next=answerAt(draft,i,q.answer,items)!;
    assert.ok(next);
    assert.equal(next.picks.length,i+1);
    assert.equal(answerAt(next,i,q.answer,items),undefined,'a repeated click or reload cannot score twice');
    draft={...next,cursor:i+1};
  }
  assert.equal(scoreOf(items,draft.picks),items.length);
}
assert.equal(questionCount, 2868);
assert.equal(clips.size,193);
const p=emptyProgress(), phone=emptyProgress();
const first=LESSON_STOPS[0].id, second=LESSON_STOPS[1].id, last=LESSON_STOPS.at(-1)!.id;
saveRun(p, first, stepTo(freshRun(), 1), 100);
saveRun(phone, first, stepTo(freshRun(), 2), 200);
saveRun(p, second, {...stepTo(freshRun(),4),cursor:1,picks:[1]}, 300);
saveRun(phone, last, stepTo(freshRun(), 2), 450);
let both=mergeProgress(p,phone);
assert.equal(courseDraft(both, first)?.step, 2);
assert.equal(progressLabel(courseDraft(both,second)!), 'ข้อ 2');
assert.equal(continueAt(both).id, last);
assert.equal(continueAt(both, s=>s.day<=3).id, second);
assert.equal(latestDraft(both,()=>false), undefined);
saveRun(both,last,null,410);
assert.equal(both.courseRuns![last].at,451);
for (const result of [mergeProgress(both,phone),mergeProgress(phone,both)]) {
  assert.equal(courseDraft(result,last),undefined,'a stale device cannot restore a finished draft');
  assert.equal(continueAt(result).id,second);
}
const simultaneous=emptyProgress();
saveRun(simultaneous,last,null,450);
assert.equal(courseDraft(mergeProgress(simultaneous,phone),last),undefined);
assert.equal(courseDraft(mergeProgress(phone,simultaneous),last),undefined);
const words=emptyProgress();
const sample=fieldNotes.C16;
const example={word:sample.focus,meaning:sample.meaning,sentence:sample.line,lesson:'C16'};
saveWord(words, { word:'lift',meaning:'to move something higher',sentence:'Lift the bag.',book:'0296',page:2 });
saveWord(words,example);
saveWord(words,example);
assert.equal(savedWords(words).length,2);
const courseCard=words.bookWords![cardKey('lift','C16')];
assert.ok('word' in courseCard && courseCard.word==='lift');
reviewWord(words,'lift',true,'C16');
assert.equal(courseCard.stage,1);
assert.equal(savedWords(words).find(x=>x.book==='0296')?.stage,0);
const entry=activitiesOf(words).find(x=>x.path==='/ep/C16');
assert.equal(entry?.title,'lift');
assert.ok(entry?.detail?.includes(sample.line));
assert.equal(savedWords(mergeProgress(words,emptyProgress())).length,2);
console.log('course stages passed',LESSON_STOPS.length, 'lessons,', questionCount, 'questions,',clips.size,'publisher editions');
