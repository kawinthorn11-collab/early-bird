import assert from 'node:assert/strict';
import { episodes } from '../src/b2';
import { roleRounds } from '../src/dialoguePractice';
import { firstShift, shiftIndex, shiftPath, shiftProgress } from '../src/firstShift';
import { isPracticeRoute } from '../src/studyTimer';
import { catalogue } from '../src/roleCatalogue';
import { findItems } from '../src/searchIndex';

const turns=episodes.flatMap(ep=>roleRounds(ep));
const questions=new Set<string>();
const positions=[0,0,0];
for(const {key,brief,scene} of turns){
  const check=brief.listenFor;
  assert(check,key);
  assert.match(check.question,/\?$/);
  assert.equal(check.options.length,3);
  assert.equal(new Set(check.options.map(s=>s.trim().toLowerCase())).size,3,key);
  assert(Number.isInteger(check.answer) && !!check.options[check.answer],key);
  assert(Number.isInteger(check.turn) && scene.turns[check.turn-1]?.[1],key);
  assert.match(check.note,/[ก-๙]/);
  assert.doesNotMatch([check.question,...check.options].join(''),/[ก-๙]/);
  assert.notEqual(check.question,brief.extra);
  assert(!questions.has(check.question),key);
  questions.add(check.question);
  positions[check.answer]++;
}
assert.equal(questions.size,250);
assert(Math.max(...positions)-Math.min(...positions)<=1);
assert.equal(catalogue.some(s=>'listenFor' in s),false);
assert.equal(isPracticeRoute('#'+shiftPath),false);
assert.equal(new Set(firstShift.map(j=>j.key)).size,7);
const practiced=new Set(['I46-2']);
for (const [i,job] of firstShift.entries()){
  const step=shiftProgress(practiced);
  const c=catalogue.find(s=>s.key===job.key)!;
  assert.equal(c.topic,'work');
  assert(c.names.includes(job.role));
  assert(['A2','B1'].includes(c.level));
  assert.equal(shiftIndex(job.key),i);
  assert.equal(step.next,job);
  assert.equal(step.completed,i);
  practiced.add(job.key);
}
assert.deepEqual(shiftProgress(practiced),{next:undefined,completed:7});
assert.equal(shiftIndex('I46-2'),-1);
assert.equal(shiftProgress(new Set([firstShift[2].key])).next,firstShift[0]);
assert.equal(findItems('กะแรกที่เดนาลี')[0]?.to,shiftPath);
console.log('Checked',questions.size,'unique listen-for questions, evidence lines, answer position balance and seven linked jobs');
