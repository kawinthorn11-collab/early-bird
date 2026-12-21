import assert from 'node:assert/strict';
import { episodes, lessonQuestion } from '../src/b2';
import { loadEpisode, loadReview, scheduledQuestions } from '../src/lessonBank';
import type { SrsItem } from '../src/types';
import { questionCounts } from '../src/studyOutline';
import { isPracticeRoute } from '../src/studyTimer';

const item=(qid:string,due:number):SrsItem=>({skill:'test',qid,due,stage:0});
const srs: Record<string,SrsItem>={
  other:item('course-U1-1',1), missing:item('Z92-1',0), wrong:item('G01-x',2),
  b:item('G01-1',2), a:item('C01-0',1), c:item('G01-99',3), d:item('G01-0',4),
};
const rows=scheduledQuestions({srs});
assert.deepEqual(rows.map(r=>r.key),['a','b','d']);
assert.deepEqual(scheduledQuestions({srs},id=>id==='C01').map(r=>r.key),['a']);
const replay=await loadReview(rows);
assert.deepEqual(replay.keys,['a','b','d']);
assert.deepEqual(replay.items.map(q=>q.id),['C01-0','G01-1','G01-0']);
assert.equal(isPracticeRoute('#/path/review'),true);
assert.equal(isPracticeRoute('#/path/find/3'),false);
await assert.rejects(loadEpisode('G000'));
let total=0;
for (const ep of episodes) {
  assert.equal(questionCounts.get(ep.id),ep.quiz.length);
  assert.deepEqual(await loadEpisode(ep.id),ep);
  const rows=ep.quiz.map((_,index)=>({key:String(index),episode:ep.id,index,due:100}));
  const {keys,items}=await loadReview(rows);
  assert.deepEqual(keys,rows.map(r=>r.key));
  assert.deepEqual(items,ep.quiz.map((_,i)=>lessonQuestion(ep,i)));
  total+=items.length;
}
assert.equal(total,2868);
console.log(`Loaded ${episodes.length} individual scripts with ${total} questions and the same study material in review`);

const { emptyProgress, markDone } = await import('../src/store');
const { activitiesOf } = await import('../src/notionActivity');
const p=emptyProgress();
markDone(p,'course-review');
markDone(p,'course-review');
const events=activitiesOf(p).filter(a=>a.key.startsWith('course-review:'));
assert.equal(events.length,1,'one review activity per day');
assert.equal(events[0].path,'/path/review');
assert.equal(events[0].score,undefined);
assert.equal(events[0].detail,undefined);
