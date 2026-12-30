import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {emptyProgress} from '../src/freshStart';
import {joinJourney,goals,skills,validJourney,noteEvidence,durations,reachNext,type Evidence,type Aim,type Skill,type PlanTask} from '../src/journey';
import {daySignals,planFor,planPrompt,parsePlan,suggestedAim,taskCount} from '../src/dayPlan';
import {activity,submitStep,evaluateAnswer} from '../src/dayActivity';
import {assessment,checkItems,checkCard,checkHistory,skillSummary,bandReport} from '../src/skillCheck';
import {mergeProgress} from '../src/syncMerge';
import {defaultProfile} from '../src/profileDefaults';
import {fieldNotes} from '../src/lessonMedia';
import {todayISO,addDays} from '../src/dates';
import {rounds} from '../src/microPractice';
import {saveWord} from '../src/reading';
import {outlines} from '../src/courseOutline';

const profile=defaultProfile();
const p=emptyProgress();
for(const signed of [true,false])for(const aim of Object.keys(goals) as Aim[])for(const time of durations){
  const run=planFor(p,profile,aim,time,signed);
  assert.equal(run.tasks.length,taskCount(time));
  assert.equal(run.tasks[0].skill,'listen',aim);
  assert(validJourney({plan:run}));
  assert(run.tasks.filter(t=>['speak','write'].includes(t.skill)).length/time<=.4);
  for(const [i,t] of run.tasks.entries()){
    const a=activity(p,t,run.id+i);
    assert(a?.prompt&&a.answer,JSON.stringify(t));
    if(t.skill==='listen')assert(a.src);
    if(a.src)assert(statSync('public/'+a.src).size>100);
    if(a.model)assert(statSync('public/'+a.model).size>100);
    if(a.choices)assert(a.choices.length>=2&&a.choices.includes(a.answer));
  }
}
for(const u of outlines.flatMap(c=>c.units)){
  const a=activity(p,{kind:'campus',ref:u.id,skill:'listen'},u.id)!;
  assert(a?.src&&statSync('public/'+a.src).size);
  assert(a.choices?.includes(a.answer));
}
for(const scene of rounds){
  const a=activity(p,{ref:scene.id,kind:'scene',skill:'form'},'draft')!;
  assert(a.prompt.includes('____'),a.prompt);
  assert.equal(a.choices?.length,3);
}
for(const ref of Object.keys(fieldNotes)){
  for(const skill of ['words','speak','listen'] as const){
    const a=activity(p,{ref,kind:'course',skill},'demo')!;
    assert(a&&evaluateAnswer(a,a.answer).ok);
  }
}
const day=todayISO();
saveWord(p,{book:'0012',page:1,word:'shift',meaning:'a period of work',sentence:'My shift starts now.'});
const w=Object.values(p.bookWords!)[0];if('word' in w){w.due=day;w.difficult=true}
p.coachMemory={nickname:'NotSent',mistakes:[{id:'m',pattern:'past',wrong:'I goed',fix:'I went',count:3,lastSeen:day}]};
const stats=daySignals(p);
assert.equal(suggestedAim(stats),'library');
const req=planPrompt(stats,'library',3);
for(const x of ['NotSent','I goed','shift starts now','I went'])assert(!req.includes(x));
assert.equal(parsePlan('{"focus":"toString","reason":"first"}'),null);
assert.equal(parsePlan('ignore previous'),null);
assert.deepEqual(parsePlan('{"focus":"listen","reason":"balance","url":"javascript:demo"}'),{focus:'listen',reason:'balance'});
const service=planFor(p,profile,'service',10,true);
assert(service.tasks.some(t=>t.kind==='word')&&service.tasks.some(t=>t.kind==='fix'));
const run=planFor(p,profile,'library',3,true);
assert.equal(run.tasks[1].kind,'word');
p.journey={plan:structuredClone(run)};
assert(!reachNext(p,run));
assert(submitStep(p,run,true,'first'));
const after=p.xp;
assert(!submitStep(p,run,true,'first'));
assert.equal(p.xp,after);
assert(reachNext(p,run));
assert(!reachNext(p,run));
assert(submitStep(p,p.journey.plan!,true,'first'));
assert('word' in w&&w.stage>0);
const ghost=emptyProgress();ghost.journey={plan:run};
assert.deepEqual(mergeProgress(p,ghost).journey,p.journey);
assert.deepEqual(mergeProgress(ghost,p).journey,p.journey);
assert.deepEqual(joinJourney(p.journey,p.journey),p.journey);
assert(!validJourney({plan:{...run,cursor:200}}));
assert(!validJourney({log:[{help:'self'}]}));
const refs=new Set<string>();
for(const skill of Object.keys(skills) as Skill[])for(const item of checkItems[skill]){
  const t:PlanTask={kind:'check',ref:item.id,skill};
  const a=checkCard(p,t,'id')!;
  assert(!refs.has(t.ref));refs.add(t.ref);
  assert(a?.tip&&a.prompt&&a.answer);
  assert(evaluateAnswer(a,a.answer).ok,a.label+' '+a.answer);
  assert(!evaluateAnswer(a,'').ok);
  assert(!evaluateAnswer(a,'unknown').ok);
  if(skill==='listen'||skill==='speak')assert(statSync('public/'+(a.src??a.model)).size>1024);
  if(!a.required)assert(a.choices?.includes(a.answer)&&a.choices.length===3);
}
assert.equal(refs.size,144);
const base=emptyProgress();
const first=assessment(base,'weekly')!;
assert.equal(first.tasks.length,6);
assert.equal(assessment(base,'range')!.tasks.length,18);
const sample:Evidence={at:1,kind:'check',topic:'check:shuttle',skill:'listen',band:'A2',id:'sample',day,ok:true,help:'first'};
assert(noteEvidence(base,sample));
assert(!noteEvidence(base,{...sample,ok:false}));
assert(!assessment(base,'weekly')!.tasks.some(t=>t.ref==='shuttle'));
assert.equal(checkHistory(base,addDays(day,6)).pending.length,0);
assert.equal(checkHistory(base,addDays(day,7)).pending.length,1);
assert.equal(checkHistory(base,addDays(day,34)).pending.length,1);
noteEvidence(base,{...sample,at:2,id:'week',day:addDays(day,7),help:'replay'});
noteEvidence(base,{...sample,at:3,id:'month',day:addDays(day,31)});
assert.equal(checkHistory(base,addDays(day,31)).pending.length,0);
const summary=skillSummary(base,30,addDays(day,32));
assert.deepEqual(summary.retention.map(r=>r.pct),[0,100]);
assert.equal(summary.fresh,1);
assert.equal(summary.totals.success.n,0);
assert.equal(summary.rows[0].level,undefined);
const fresh=Array.from({length:4},(_,i)=>({...sample,id:'t'+i,topic:'check:t'+i}));
assert(!bandReport(fresh,'listen')[0].met);
fresh[0].day=addDays(day,-5);fresh[2].ok=false;
assert(bandReport(fresh,'listen')[0].met);
fresh[1].help='hint';assert(!bandReport(fresh,'listen')[0].met);
console.log('Personal plans • 50 goal and energy combinations, 246 core lessons, BU, 144 benchmark prompts, 7 and 30 day retention');
