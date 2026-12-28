import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import {
  checkTray, dinerKey, dinerPath, dinerXp, dishes, finishService, groupSize, levels,
  nextTable, orders, phraseFor, table, type Dish,
} from '../src/diner';
import { shiftAudio } from '../src/shiftAudio';
import { emptyProgress } from '../src/freshStart';
import { todayISO } from '../src/dates';
import { activitiesOf } from '../src/notionActivity';
import { reviewWordGrade, exampleKey, saveWord, savedWords, clozeSentence } from '../src/reading';
import { earnedFood } from '../src/petCare';
import { mergeProgress } from '../src/syncMerge';
import { isPracticeRoute } from '../src/studyTimer';

const day=todayISO();
assert.equal(orders.length,42);
assert.equal(dishes.length,9);
assert.equal(new Set(orders.map(x=>x.id)).size,42);
assert.equal(new Set(orders.map(x=>x.focus.toLowerCase())).size,42);
assert.ok(!isPracticeRoute('#/games'));
assert.ok(isPracticeRoute('#'+dinerPath()));
assert.equal(dinerPath('missing'),'/games/orders');
const audio=(path:string)=>{
  const file = readFileSync('public/'+path);
  assert.ok(file.length>2600 && file.includes('A_OPUS'),path);
};
assert.ok(statSync('public/camp/diner-menu.webp').size>30000);
for(const item of dishes) audio('denali/shift/diner-'+item+'.webm');
for (const level of levels) {
  const ids:string[]=[];
  for(let i=0;i<7;i++) {
    const next=table(level,day,i);
    assert.equal(nextTable(level,day,ids),i);
    assert.equal(next.length,groupSize);
    assert.equal(new Set(next.map(x=>x.guest)).size,groupSize);
    assert.ok(next.every(x=>x.level===level));
    ids.push(...next.map(o=>o.id));
  }
  assert.equal(new Set(ids).size,21);
  assert.deepEqual(table(level,day,7),table(level,day));
}
const all=emptyProgress();
for (const order of orders) {
  assert.ok(order.tray.length===2 || order.tray.length===3);
  assert.ok(order.tray.every(i=>dishes.includes(i)));
  assert.ok(order.line.includes(order.focus));
  assert.ok(!/[ก-๙]/.test(order.line+order.meaning+order.answer));
  assert.ok(clozeSentence(order.line,order.focus));
  assert.ok(isPracticeRoute('#'+dinerPath(order.id)));
  assert.equal(table(levels.find(l=>l===order.level)!,day,0,order.id)[0].id,order.id);
  assert.ok(checkTray(order.tray,[...order.tray].reverse()).correct);
  assert.ok(!checkTray(order.tray,order.tray.slice(1)).correct);
  assert.ok(!checkTray(order.tray,[...order.tray,order.tray[0]]).correct);
  for(const part of ['line','answer','meaning'] as const) audio(shiftAudio(order.id,part));
  saveWord(all,phraseFor(order));
}
const wanted:Dish[]=['coffee','coffee','muffin'];
assert.deepEqual(checkTray(wanted,['tea','coffee','muffin']),{
  correct:false,keep:['coffee','muffin'],missing:['coffee'],
});
assert.ok(checkTray(wanted,['coffee','muffin','coffee']).correct);
assert.equal(savedWords(all).length,42);
const word=phraseFor(orders[22]), key=exampleKey(word);
const card=all.bookWords![key];
assert.ok('word' in card);
card.meaning='PRIVATE GLOSS';
reviewWordGrade(all,word.word,'easy',undefined,word.scene);
assert.equal(card.stage,2);
assert.equal(savedWords(all).find(w=>w.scene===word.scene)?.word,'make that');
const notes=activitiesOf(all).filter(a=>a.kind==='คำศัพท์');
assert.equal(notes.length,42);
assert.equal(notes.find(a=>a.key==='word:'+key)?.path,dinerPath('diner-23'));
assert.ok(!JSON.stringify(notes).includes('PRIVATE GLOSS'));
const p=emptyProgress(),q=emptyProgress();
finishService(p,orders.slice(0,2));
finishService(p,[orders[0],orders[0],orders[0]]);
assert.equal(p.xp,0);
finishService(p,orders.slice(0,3));
finishService(p,orders.slice(0,3));
finishService(q,orders.slice(3,6));
const merged=mergeProgress(p,q);
assert.equal(merged.xp,dinerXp);
assert.equal(earnedFood(merged).filter(f=>f.id.startsWith(dinerKey+':')).length,1);
assert.equal(activitiesOf(merged).filter(a=>a.path===dinerPath()).length,1);
assert.equal(merged.days[day].done.filter(s=>s.startsWith('diner-')).length,6);
assert.equal(mergeProgress(merged,p).xp,dinerXp);
console.log('✓ 42 orders, 135 audio assets, tray quantities, weekly rotation, private vocabulary, Notion and daily credit');
