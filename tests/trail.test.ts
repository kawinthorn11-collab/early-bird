import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { addDays, todayISO } from '../src/dates';
import { markDone, emptyProgress } from '../src/store';
import { recordPractice } from '../src/reading';
import { pantry } from '../src/petCare';
import { activitiesOf, markLogged, receipt, unlogged } from '../src/notionActivity';
import { checkPath, dueStages, earned, finalId, finishMicro, finishedCount, nextInUnit, practicePath, puzzle, recommendedUnit, rounds, sessionId, units, unlocked } from '../src/microPractice';
import { mergeProgress } from '../src/syncMerge';
import { isPracticeRoute } from '../src/studyTimer';
import scenes from '../content/shift.json';

assert.equal(units.length,12);
assert.deepEqual(rounds.map(s=>s.id).sort(),scenes.map(s=>s.id).sort());
const day=todayISO();
const state=emptyProgress();
let n=0;
assert.ok(isPracticeRoute('#/check/12'));
for(const url of ['#/unit/1','#/journal','#/path'])assert.equal(isPracticeRoute(url),false);
for(const unit of units) {
  assert.equal(unit.id,n/6+1);
  assert.equal(unit.stages.length,5);
  assert.equal(recommendedUnit(state).id,unit.id);
  assert.equal(unit.chunks.join(' '),unit.answer);
  assert.equal(new Set(unit.chunks).size,unit.chunks.length);
  assert.ok(!unit.stages.some(r=>r.line===unit.line || r.answer===unit.answer),'New context');
  assert.ok(unit.line && unit.title && unit.english && unit.hint && unit.mark && unit.goal);
  for(let i=0;i<52;i++) {
    const mix=puzzle(unit,addDays(day,7*i));
    assert.notDeepEqual(mix,unit.chunks);
    assert.deepEqual(mix.sort(),unit.chunks.slice().sort());
  }
  const final=finalId(unit.id);
  for(const part of ['line','answer']) assert.ok(statSync('public/denali/shift/'+final+'-'+part+'.webm').size>1000);
  for (const [i,scene] of unit.stages.entries()) {
    assert.equal(scene.unit,unit.id);
    assert.equal(finishedCount(state,unit),i);
    assert.equal(earned(state,unit),false);
    assert.equal(unlocked(state,unit),false);
    assert.equal(nextInUnit(state,unit),scene.id);
    recordPractice(state,sessionId(scene.id),scene.goal,'private learner reply',false);
    finishMicro(state,scene.id); n++;
    assert.equal(state.practice![sessionId(scene.id)+'/'+day].due,addDays(day,3));
    assert.equal(state.xp,n*10);
  }
  assert.equal(unlocked(state,unit),true);
  assert.equal(earned(state,unit),false);
  assert.equal(recommendedUnit(state).id,unit.id);
  assert.equal(nextInUnit(state,unit),final);
  if (unit.id===3) markDone(state,'miss-'+final);
  for (let i=0;i<2;i++) {
    recordPractice(state,final,unit.title,'private learner reply',false);
    finishMicro(state,final);
    assert.equal(earned(state,unit),true);
    assert.equal(state.xp,(n+1)*10);
  }
  n++;
  assert.equal(practicePath(final+'/'+day),checkPath(unit.id));
}
assert.equal(n,72);
assert.equal(state.xp,720);
assert.equal(pantry(state).length,1);
assert.equal(dueStages(state,day).length,0);
assert.equal(dueStages(state,addDays(day,3)).length,72);
assert.equal(dueStages(state,addDays(day,1))[0].id,'final-3');
assert.equal(recommendedUnit(state,addDays(day,1)).id,3);
const phone=mergeProgress(emptyProgress(),state);
assert.equal(earned(phone,units[11]),true);
assert.equal(units.filter(u=>earned(phone,u)).length,12);
const list=activitiesOf(phone);
assert.equal(list.filter(a=>a.kind==='ผ่านหน่วย').length,12);
assert.equal(list.filter(a=>a.kind==='ฝึกใช้ภาษา').length,60);
assert.equal(list.find(a=>a.path==='/check/3')?.due,addDays(day,1));
assert.equal(list.find(a=>a.path==='/mini/welcome')?.due,addDays(day,3));
assert.equal(list.find(a=>a.path==='/check/3')?.detail?.includes(units[2].line),true);
assert.ok(list.every(a=>a.next && a.due && a.path));
assert.doesNotMatch(JSON.stringify(list),/private learner reply/);
assert.equal(practicePath('shift-welcome/'+day),'/shift/welcome');
assert.equal(practicePath('retell-pdf-denali/'+day),'/read/pdf-denali');
for(const a of list) {
  markLogged(phone,a.key,'d-b1');
  markLogged(phone,a.key,'db1');
}
assert.equal(phone.notionLogged?.length,72);
assert.equal(unlogged(phone,'','db1').length,0);
assert.equal(unlogged(phone,'','db2').length,72);
assert.equal(receipt(list[0].key,'db1'),receipt(list[0].key,'D-B1'));
assert.equal(receipt(list[0].key,'db1'),phone.notionLogged?.find(x=>x.endsWith('|'+list[0].key)));
console.log('12 Denali units, transfer puzzles, medals, spaced review and cross-device log receipts passed');

const guideDemo=emptyProgress();
for (const u of units) {
  const guide=u.guide;
  assert.equal(guide.id,u.id);
  assert.ok(guide.tip&&guide.title&&guide.goal&&guide.hint&&guide.phrase&&guide.meaning);
  const key='guide-'+u.id;
  assert.equal(practicePath(key+'/'+day),'/guide/'+u.id);
  assert.equal(isPracticeRoute('#/guide/'+u.id),true);
  for (const part of ['first','second','answer','line'] as const) {
    assert.ok(guide[part].length>8);
    assert.ok(statSync('public/denali/shift/'+key+'-'+part+'.webm').size>1000);
  }
  markDone(guideDemo,'miss-'+key);
  recordPractice(guideDemo,key,guide.title,'private exercise text',false);
  finishMicro(guideDemo,key);
  assert.equal(guideDemo.recall![key].due,addDays(day,1));
  assert.equal(unlocked(guideDemo,u),false);
  assert.equal(nextInUnit(guideDemo,u,addDays(day,1)),u.lessons[0]);
}
assert.equal(guideDemo.xp,120);
assert.equal(pantry(guideDemo).length,1);
assert.equal(dueStages(guideDemo,addDays(day,1)).length,12);
assert.ok(activitiesOf(guideDemo).every(a=>a.path?.startsWith('/guide/') && a.detail && a.due===addDays(day,1)));
assert.doesNotMatch(JSON.stringify(activitiesOf(guideDemo)), /private exercise text/);
console.log('12 optional phrase lessons, audio models, daily reward and private review links passed');


const left=emptyProgress(),right=emptyProgress();
for (const p of [left,right]) {
  recordPractice(p,'mini-welcome','Welcome','Good evening.',false);
  finishMicro(p,'welcome');
}
recordPractice(left,'mini-ice','Ice','One iced tea.',false);
finishMicro(left,'ice');
recordPractice(right,'guide-1','Offer','Would you like water?',false);
finishMicro(right,'guide-1');
const both=mergeProgress(left,right);
assert.equal(both.xp,30);
assert.equal(mergeProgress(both,left).xp,30);
assert.equal(mergeProgress(right,both).days[day].xp,30);
assert.equal(pantry(both).length,1);
assert.equal(left.xp,20);
assert.equal(right.xp,20);
console.log('Same-day offline exercise sets keep distinct XP while counting the same task once');
