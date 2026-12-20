import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { emptyProgress, markDone } from '../src/store';
import { addDays, todayISO } from '../src/dates';
import { checkpoint, completeToday, finishMicro, nextMicro, optionsFor, rounds, sessionId } from '../src/microPractice';
import { activitiesOf } from '../src/notionActivity';
import { pantry } from '../src/petCare';
import { recordPractice } from '../src/reading';
import { mergeProgress } from '../src/syncMerge';
import { isPracticeRoute } from '../src/studyTimer';
import prompts from '../content/micro.json';

const today = todayISO();
assert.equal(rounds.length,60);
assert.equal(prompts.length,rounds.length);
assert.equal(new Set(rounds.map(s=>s.id)).size,rounds.length);
for (const scene of rounds) {
  const { quiz, id, answer } = scene;
  assert.equal(quiz.id,id);
  assert.ok(quiz.explain && quiz.listenHint && quiz.intent && quiz.answer);
  assert.equal(answer.split(quiz.answer).length,2, id);
  for (const choices of [[quiz.intent,...quiz.others], [quiz.answer,...quiz.distractors]]) {
    assert.equal(choices.length,3);
    assert.equal(new Set(choices.map(s=>s.toLowerCase().trim())).size,3);
    const ordered = optionsFor(id,choices,today);
    assert.deepEqual(ordered,optionsFor(id,choices,today));
    assert.deepEqual(ordered.slice().sort(),choices.slice().sort());
  }
  for (const file of ['line','answer']) assert.ok(statSync('public/denali/shift/'+id+'-'+file+'.webm').size > 1000);
}
const p = emptyProgress();
const a=rounds[0], b=rounds[1], c=rounds[2];
assert.equal(nextMicro(p).id,a.id);
assert.equal(nextMicro(p,today,a.id).id,b.id);
assert.equal(checkpoint(p,b.id),0);
markDone(p,'miss-'+b.id);
assert.equal(nextMicro(p).id,b.id);
markDone(p,'form-'+b.id);
assert.equal(checkpoint(p,b.id),1);
markDone(p,'say-'+b.id);
assert.equal(checkpoint(p,b.id),2);
const complete=(scene:typeof a) => {
  recordPractice(p, sessionId(scene.id), scene.goal, 'private learner answer', false);
  finishMicro(p, scene.id);
};
complete(b);
assert.equal(completeToday(p,b.id),true);
assert.equal(checkpoint(p,b.id),3);
assert.equal(nextMicro(p).id,a.id);
assert.equal(p.xp,10);
assert.equal(p.recall![b.id].due,addDays(today,1));
assert.equal(nextMicro(p,addDays(today,1)).id,b.id);
const at=p.recall![b.id].at;
complete(b);
assert.equal(p.recall![b.id].at,at);
assert.equal(p.xp,10);
assert.equal(pantry(p).length,1);
complete(a);
assert.equal(p.xp,20);
assert.equal(pantry(p).length,1);
assert.equal(pantry(p)[0].pts,2);
assert.equal(p.recall![a.id].due,addDays(today,3));
assert.equal(nextMicro(p).id,c.id);
const logs = activitiesOf(p).filter(row=>row.path?.startsWith('/mini/'));
assert.equal(logs.length,2);
assert.ok(!JSON.stringify(logs).includes('private learner answer'));
const onPhone=mergeProgress(emptyProgress(),p);
assert.deepEqual(onPhone.recall,p.recall);
assert.equal(pantry(mergeProgress(onPhone,p)).length,1);
for (const interval of [3,7,14,30,30]) {
  const due=onPhone.recall![b.id].due;
  finishMicro(onPhone,b.id,due);
  assert.equal(onPhone.recall![b.id].due,addDays(due,interval));
}
assert.equal(pantry(onPhone).length,6);
const early=emptyProgress();
recordPractice(early,sessionId(c.id),c.goal,'Another example',false);
finishMicro(early,c.id,today,true);
assert.equal(early.recall![c.id].due,addDays(today,1),'a learner can ask for an earlier review despite correct answers');
assert.equal(early.days[today].done.includes('miss-'+c.id),false);
assert.equal(activitiesOf(early).find(x=>x.path==='/mini/'+c.id)?.due,addDays(today,1));
finishMicro(early,c.id,today,false);
assert.equal(early.recall![c.id].due,addDays(today,1),'another attempt today leaves the original plan alone');
assert.ok(isPracticeRoute('#/mini/'+a.id));
assert.equal(isPracticeRoute('#/books'),false);
console.log('60 listening and speaking rounds, resume, retakes, daily pet reward, spaced recall and private Notion activity passed');
