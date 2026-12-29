import assert from 'node:assert/strict';
import { courseFile, lessonsOf } from '../src/courses';
import { outlines } from '../src/courseOutline';
import { emptyProgress,PROGRESS_KEY } from '../src/freshStart';
import { backupEntries } from '../src/db';
import { recordAnswer, finishUnit } from '../src/store';
import { nextInCourse } from '../src/campusPlan';
import { latestCampus, freshCampus, saveCampus, campusDraft, campusLabel, validCampusRuns } from '../src/campusProgress';
import { answerCampus, beginCampusQuiz, advanceCampusQuiz, resumeCampusQuiz } from '../src/campusQuestions';
import { scoreOf } from '../src/courseProgress';
import { mergeProgress } from '../src/syncMerge';
import { packSync, unpackSync } from '../src/syncFormat';
import type { Progress } from '../src/types';

const id='GE011-U2',p=emptyProgress(),start=freshCampus();
const questions=courseFile('GE011')!.units[1].questions;
const cards={...start,checked:true,step:1 as const,card:2};
assert.equal(campusDraft(p,id),undefined);
assert.ok(saveCampus(p,id,undefined,cards,20));
assert.equal(campusLabel(campusDraft(p,id)!),'การ์ด 3');
assert.equal(nextInCourse(p,'GE011'),id);
assert.equal(latestCampus(p,()=>false),undefined);
const previous=structuredClone(p);
const d=beginCampusQuiz(cards,questions);
assert.ok(saveCampus(p,id,20,d,20));
const q=questions[0];
const i=d.order.indexOf(q.answer);
assert.equal(advanceCampusQuiz(d,questions),undefined);
assert.equal(answerCampus(d,q,99),undefined);
assert.equal(answerCampus(d,questions[1],i),undefined);
const after=answerCampus(d,q,i)!;
for (let click=0;click<2;click++) {
  if (saveCampus(p,id,21,after,21)) recordAnswer(p,q,true);
}
assert.equal(p.xp,10);
assert.equal(p.attempts.length,1);
assert.equal(answerCampus(after,q,i),undefined);
assert.equal(scoreOf(questions,after.picks),1);
const reload=await unpackSync<Progress>(await packSync(p));
assert.deepEqual(campusDraft(reload,id),after);
assert.equal(campusLabel(after),'ข้อ 1/'+questions.length);
assert.equal(campusDraft(mergeProgress(reload,previous),id)?.picks[0],q.answer);
const entries=(data:unknown)=>backupEntries(JSON.stringify({app:'bu-english',data:{[PROGRESS_KEY]:data}}));
assert.deepEqual((await entries(reload))[0],[PROGRESS_KEY,p]);
for (const invalid of [null,[],{[id]:{at:10,draft:{}}},{[id]:{at:20,draft:{...after,cursor:8}}},
  {[id]:{at:21,draft:{...after,order:[2,2]}}},{[id]:{at:21,draft:{...after,picks:[-1]}}},
  {[id]:{at:20,draft:{...after,step:5}}},{bad:{at:22,draft:after}}]) {
  await assert.rejects(entries({...p,campusRuns:invalid}));
}

const moved=advanceCampusQuiz(after,questions)!;
assert.equal(moved.cursor,1);
assert.ok(saveCampus(reload,id,22,moved,22));
const tie=structuredClone(reload);
tie.campusRuns![id].draft=after;
assert.deepEqual(mergeProgress(tie,reload).campusRuns,reload.campusRuns);
assert.deepEqual(mergeProgress(reload,tie).campusRuns,reload.campusRuns);
const finished=structuredClone(reload);
assert.ok(saveCampus(finished,id,23,null,23));
finishUnit(finished,id,64);
const first=finished.xp;
finishUnit(finished,id,89);
assert.equal(first,70);
assert.equal(finished.xp,first);
assert.equal(finished.units[id].best,89);
assert.equal(campusDraft(mergeProgress(finished,reload),id),undefined);
assert.equal(campusDraft(mergeProgress(reload,finished),id),undefined);
reload.campusRuns![id].at=finished.campusRuns![id].at;
assert.deepEqual(mergeProgress(reload,finished).campusRuns,finished.campusRuns);
assert.deepEqual(mergeProgress(finished,reload).campusRuns,finished.campusRuns);
assert.equal(nextInCourse(finished,'GE011'),'GE011-U1');
assert.ok(saveCampus(finished,'GE011-U3',undefined,cards,25));
assert.ok(saveCampus(finished,'ENL181-U1',undefined,cards,26));
assert.equal(nextInCourse(finished,'GE011'),'GE011-U3');
assert.equal(latestCampus(finished,()=>true),'ENL181-U1');
assert.ok(validCampusRuns(mergeProgress(finished,reload).campusRuns));

// A retired question must not transfer its saved pick to its replacement.
const bank=new Map(questions.map(q=>[q.id,q]));
bank.delete(q.id);
const reduced=resumeCampusQuiz(moved,bank,questions);
assert.equal(reduced.changed,true);
assert.equal(reduced.draft.cursor,0);
assert.deepEqual(reduced.draft.picks,[]);
assert.equal(reduced.items[0],questions[1]);
assert.deepEqual(reduced.draft.order,moved.order);
const gone=resumeCampusQuiz(moved,new Map(),questions.slice(1));
assert.equal(gone.draft.ids[0],questions[1].id);
assert.equal(gone.draft.cursor,0);
assert.equal(gone.items.length,questions.length-1);

let count=0,linked=0;
for (const {code} of outlines) for (const u of courseFile(code)!.units) {
  const refs=lessonsOf(u);
  const all=new Map([...u.questions,...refs.flatMap(l=>l.questions)].reverse().map(q=>[q.id,q]));
  const selected=[...u.questions,...refs.flatMap(l=>l.questions.filter(q=>(q.stage??1)===1).slice(-3))];
  const state=emptyProgress();
  let current=beginCampusQuiz(cards,selected);
  for (const [i,item] of selected.entries()) {
    const restored=resumeCampusQuiz(structuredClone(current),all,u.questions);
    assert.deepEqual(restored.draft,current);
    assert.deepEqual(restored.items.map(q=>q.id),current.ids);
    assert.equal(restored.changed,false);
    assert.equal(current.cursor,i);
    assert.equal(restored.items[i],item);
    const pick=answerCampus(current,item,current.order.indexOf(item.answer))!;
    assert.equal(pick.picks[i],item.answer);
    assert.equal(answerCampus(pick,item,0),undefined);
    assert.ok(saveCampus(state,u.id,state.campusRuns?.[u.id]?.at,pick));
    assert.ok(validCampusRuns(state.campusRuns),u.id);
    current=advanceCampusQuiz(pick,selected)!;
  }
  assert.equal(scoreOf(selected,current.picks),selected.length);
  assert.equal(current.step,4);
  assert.ok(saveCampus(state,u.id,state.campusRuns![u.id].at,{...current,line:1}));
  assert.ok(validCampusRuns(state.campusRuns));
  assert.equal(campusLabel(campusDraft(state,u.id)!),'พูดประโยคที่ 2');
  if (refs.length) linked++;
  count++;
}
assert.equal(count,244);
assert.ok(linked>0);
console.log(count+' BU units, '+linked+' mixed quizzes, resume, backup and completion merge passed');
