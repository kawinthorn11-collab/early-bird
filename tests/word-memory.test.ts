import assert from 'node:assert/strict';
import {mergeProgress} from '../src/syncMerge';
import {emptyProgress} from '../src/freshStart';
import {addDays,todayISO} from '../src/dates';
import {validJourney} from '../src/journey';
import {exampleKey,savedWords,saveWord} from '../src/reading';
import {transferCheck,validWordMemory,memoryStep,scheduleWord,estimateRecall,wordPriority,transitionTask} from '../src/wordMemory';
import {finishWord,wordQuestion,starterWords} from '../src/wordRound';
import type {BookWord} from '../src/types';

const start='2026-01-01';
const card:BookWord={word:'tip',meaning:'Extra money for good service.',sentence:'They left a tip.',book:'0001',page:1,stage:0,saved:12,at:12,due:start};
const sense={...card,book:'0002',meaning:'A small piece of advice.',sentence:'Can I offer a tip?'};
assert(transferCheck(card,'The tipping system works.'));
assert(transferCheck(card,'They left a tip!'));
assert(transferCheck(card,'I tip.'));
assert.equal(transferCheck(card,'Can we leave a tip in cash?'),'');
const model=structuredClone(card);
assert.equal(memoryStep(model),0);
let day=start;
for(const [n,action] of (['meaning','context','recall','use','recall'] as const).entries()){
  assert.equal(transitionTask(model,true),action);
  const q=wordQuestion(model,'abc');
  assert.equal(q.method,action);
  if(n<=1){assert.equal(q.choices.length,3);assert(q.choices.includes(q.answer))}
  if(action==='recall')assert(!q.prompt.includes('tip'));
  const next=scheduleWord(model,'good',action,day);
  assert(validWordMemory(next));assert.equal(next.n,n+1);
  model.memory=next;
  assert.equal(scheduleWord(model,'good',action,day),next);
  assert.equal(memoryStep(model),n+1);
  const a=estimateRecall(next,addDays(day,1))!,b=estimateRecall(next,addDays(day,16))!;
  assert(a>=b&&a<=100&&b>=0);
  if(action==='use'){
    const early=scheduleWord(model,'good','recall',addDays(day,6));
    assert.equal(memoryStep({...model,memory:early}),4);
    const helped=scheduleWord(model,'hard','recall',addDays(day,9));
    assert.equal(memoryStep({...model,memory:helped}),4);
  }
  day=addDays(day,action==='use'?8:next.gap);
}
const lapse=scheduleWord(model,'again','recall',day);
assert.equal(lapse.gap,1);assert.equal(lapse.retained,false);assert.equal(memoryStep({...model,memory:lapse}),4);
assert(lapse.s<model.memory!.s);
assert(estimateRecall(lapse,addDays(lapse.last,14))!<estimateRecall(model.memory,addDays(model.memory!.last,14))!);
for(const x of [{s:Infinity},{gap:182},{last:'2026-02-29'},{miss:1e6},{d:-4},{applied:true},{applied:'2022-01-01'}]){
  assert(!validWordMemory({...lapse,...x}));
}
const p=emptyProgress();saveWord(p,card);saveWord(p,sense);
const first=savedWords(p).find(w=>w.book===card.book)!,second=savedWords(p).find(w=>w.book===sense.book)!;
assert.notEqual(exampleKey(first),exampleKey(second));
assert.equal(savedWords(p).length,2);
finishWord(p,first,'meaning',true,false);
const xp=p.xp;assert(xp>0);
finishWord(p,first,'meaning',true,false);assert.equal(p.xp,xp);
assert.equal(first.memory?.n,1);assert.equal(second.memory,undefined);
assert.equal(first.due,addDays(todayISO(),1));
assert.equal(second.due,todayISO());
assert.equal(savedWords(p).sort(wordPriority)[0],second);
const other=emptyProgress();
for(const word of starterWords)saveWord(other,word);
const recall=savedWords(other)[0];
finishWord(other,recall,'recall',true,true);
assert(!recall.memory?.recalled);
const merged=mergeProgress(p,JSON.parse(JSON.stringify(other)));
assert.equal(savedWords(merged).length,5);assert(validJourney(merged.journey));assert.equal(merged.journey?.log?.length,2);
assert(!JSON.stringify(merged.journey).includes(first.sentence));
assert.deepEqual(savedWords(merged).find(w=>w.book===first.book)?.memory,first.memory);
console.log('Word memory • FSRS intervals, six levels, hint separation, lapse recovery, cross-device meaning separation and repeat protection');
