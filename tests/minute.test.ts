import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSON_STOPS, minutePath } from '../src/path';
import { chunkDeck } from '../src/shuffle';
import { minuteLessons, minuteVoice, nextMinute } from '../src/minutePractice';
import { fieldNotes } from '../src/lessonMedia';
import { emptyProgress } from '../src/store';
import { recordPractice } from '../src/reading';
import { courseDraft, freshRun, saveRun, stepTo } from '../src/courseProgress';
import { activitiesOf } from '../src/notionActivity';
import { asLog } from '../src/notion';
import { isPracticeRoute } from '../src/studyTimer';
import { todayISO } from '../src/dates';
import { mergeProgress } from '../src/syncMerge';
import { findItems } from '../src/searchIndex';

const ids=LESSON_STOPS.map(s=>s.id);
assert.deepEqual(Object.keys(minuteLessons).sort(),[...ids].sort());
for (const key of ['prompt','reply'] as const) {
  assert.equal(new Set(Object.values(minuteLessons).map(r=>r[key])).size,ids.length);
}
assert.equal(findItems('ฝึก 1 นาที')[0].to,minutePath(ids[0]));
const p=emptyProgress();
const day=todayISO();
for (const {id,title,to} of LESSON_STOPS) {
  const task=minuteLessons[id];
  assert.equal(minutePath(id),to+'/minute');
  assert.equal(isPracticeRoute('#'+minutePath(id)),true);
  assert.equal(task.chunks.join(' '),fieldNotes[id].line,id);
  assert.equal(new Set(task.chunks).size,task.chunks.length,id);
  assert.ok(task.chunks.length>=3 && task.chunks.length<=6 && task.chunks.every(t=>t.trim()===t&&!!t));
  assert.doesNotMatch(task.prompt+task.hint+task.reply,/[ก-๙]/);
  assert.ok(task.hint.includes('…') && task.reply.length>6 && task.prompt.length>15,id);
  const deck=chunkDeck(task.chunks);
  assert.notDeepEqual(deck,task.chunks,id);
  assert.deepEqual(deck.sort(),[...task.chunks].sort());
  for(const kind of ['prompt','reply'] as const) {
    const voice=readFileSync('public/'+minuteVoice(id,kind));
    assert.ok(voice.length>1700 && voice.includes('OpusHead'),id);
  }
  const held={...stepTo(freshRun(),4),cursor:2,picks:[0,2]};
  saveRun(p,id,held);
  const xp=p.xp;
  recordPractice(p,'minute-'+id,title,'private answer',false);
  recordPractice(p,'minute-'+id,title,'private correction',true);
  assert.equal(p.xp,xp+10);
  assert.deepEqual(courseDraft(p,id),held);
  assert.equal(p.b2?.eps[id],undefined);
}
const all=activitiesOf(p);
assert.equal(all.length,ids.length);
assert.equal(new Set(all.map(a=>a.path)).size,ids.length);
assert.ok(all.every(a=>a.kind==='ฝึกใช้ภาษา' && a.date===day && a.path?.endsWith('/minute')));
assert.doesNotMatch(JSON.stringify(all.map(a=>asLog(a,1))),/private/);
assert.equal(nextMinute(LESSON_STOPS,ids[0],p,day),undefined);
const fresh=emptyProgress();
const visitor=LESSON_STOPS.slice(0,3);
assert.equal(nextMinute(visitor,ids[0],fresh,day)?.id,ids[1]);
assert.equal(nextMinute(visitor,ids[2],fresh,day)?.id,ids[0]);
recordPractice(fresh,'minute-'+ids[1],'demo','private',false);
assert.equal(nextMinute(visitor,ids[0],fresh,day)?.id,ids[2]);
assert.equal(mergeProgress(p,fresh).xp,p.xp);
console.log('Minute practice passed',ids.length,'listening tasks, private replies, logs, drafts, guest choices and daily XP');
