import assert from 'node:assert/strict';
import {practiceRhythm} from '../src/practiceRhythm';
import {todayISO,addDays} from '../src/dates';
import {type Evidence} from '../src/journey';
import {daySignals,planPrompt} from '../src/dayPlan';
import {emptyProgress} from '../src/freshStart';
import {makeReport} from '../src/journeyReport';
import {validDeck} from '../src/notionDeck';

const now=new Date(2026,11,31,23,59,58).getTime(),day=todayISO(now);
function make(age:number,hour:number,min:number,n=1,space=44,tag='sample'){
  const d=addDays(day,-age);
  const t=new Date(d+'T00:00:00');t.setHours(hour,min);
  return Array.from({length:n},(_,i):Evidence=>({id:tag+age+'.'+i,skill:'listen',kind:'day',ok:true,
    guest:'uk',topic:'scene:welcome',day:d,at:t.getTime()+space*i*1000,help:'first'}));
}
const base=[...make(0,18,22,3),...make(1,19,33,3),...make(2,18,23,3),...make(3,8,1,10)];
const result=practiceRhythm(base,day,now);
assert.equal(result.window?.from,'18:00');
assert.equal(result.window?.time,'18:20');
assert.equal(result.window?.days,3);
assert.deepEqual(result.pace,{questions:3,duration:3,days:4,met:4});
assert.deepEqual(practiceRhythm(base.slice().reverse(),day,now),result);
assert.equal(practiceRhythm(base.slice(3),day,now).window,undefined);
assert.equal(practiceRhythm([...base,...make(4,7,50),...make(5,8,5)],day,now).window,undefined);
assert.deepEqual(practiceRhythm([...base,...make(28,9,9,20),...make(-2,9,3),...make(4,7,1,9).map(e=>({...e,help:'skip' as const}))],day,now),result);
assert.equal(practiceRhythm(base.map(e=>({...e,kind:'voice'})),day,now).pace,undefined);
const longGaps=[1,2,3,4].flatMap(age=>make(age,7,31,5,301));
assert.equal(practiceRhythm(longGaps,day,now).pace?.duration,.5);
const a=[1,2,3,4].flatMap(age=>[...make(age,10,20,2),...make(age,10,22,2,31,'another')]);
assert.equal(practiceRhythm(a,day,now).pace?.questions,2);
const p=emptyProgress();
p.journey={log:base};
const data=daySignals(p,day,now);
const prompt=planPrompt(data,'service',10);
for(const token of ['18:20','18:00','rhythm','sample0',day])assert(!prompt.includes(token));
const report=makeReport(p,day);
assert(validDeck({sections:report.sections,date:day}));
assert(report.sections.find(s=>s.id==='road')!.items.some(i=>i.path==='/session/voices'));
assert(!JSON.stringify(report.sections).includes('18:20'));
console.log('Study rhythm • balanced by day, ties, skips, gaps, session boundaries, dates and no hourly details in prompts or exports');
