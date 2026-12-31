import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {guestVoices,guestClip,guestReport,guestSequence,isGuestVoice} from '../src/guestPractice';
import {rounds} from '../src/microPractice';
import {emptyProgress} from '../src/freshStart';
import {defaultProfile} from '../src/profileDefaults';
import {addDays,todayISO} from '../src/dates';
import {activeRun,joinJourney,noteEvidence,reachNext,validJourney,type Evidence,durations} from '../src/journey';
import {daySignals,planPrompt,planFor,reasonFor,suggestedAim} from '../src/dayPlan';
import {activity,submitStep} from '../src/dayActivity';
import {mergeProgress} from '../src/syncMerge';

const at=new Date(2026,11,30,12).getTime(),day=todayISO(at),yesterday=addDays(day,-1);
const p=emptyProgress(),profile=defaultProfile();
assert.equal(isGuestVoice('constructor'),false);
assert.equal(isGuestVoice('brisk'),true);
const audio=new Set<string>();
for(const {id,line} of rounds){
  for(const guest of guestVoices){
    const task={kind:'scene',ref:id,skill:'listen',guest} as const;
    const a=activity(p,task,id)!;
    const src=guestClip(id,guest);
    assert.equal(a.src,src);
    assert.equal(a.passage,line);
    assert(a.choices!.includes(a.answer));
    const file=readFileSync('public/'+src);
    assert(file.length>1400&&file.subarray(0,1024).includes('OpusHead'),src);
    audio.add(src);
  }
}
assert.equal(audio.size,180);
const empty=guestReport([],day);
assert.deepEqual(guestSequence(empty,4),['us','uk','brisk','us']);
assert.equal(empty.focus,undefined);
for(const aim of ['service','sound'] as const)for(const time of durations)for(const voice of [undefined,...guestVoices]){
  const plan=planFor(p,profile,aim,time,false,undefined,at,voice);
  assert(validJourney({plan}));
  assert.equal(plan.tasks[0].guest,voice??'us');
  assert(plan.tasks.filter(t=>t.guest).every(t=>t.kind==='scene'&&t.skill==='listen'&&(!voice||voice===t.guest)));
}
const legacy=planFor(p,profile,'service',3,false,undefined,at);
legacy.tasks.forEach(t=>delete t.guest);
assert(validJourney({plan:legacy}));
assert(!validJourney({plan:{...legacy,tasks:[{...legacy.tasks[0],guest:'invalid'}]}}));
assert(!validJourney({plan:{...legacy,tasks:[{...legacy.tasks[0],skill:'write',guest:'uk'}]}}));
assert(!validJourney({short:legacy}));
const long=planFor(p,profile,'service',10,false,'listen',at);
for(const aim of ['service','sound','exams','class','library'] as const){
  const parked=emptyProgress();
  const main=planFor(parked,profile,aim,10,true,undefined,at);
  parked.journey={plan:main};
  const quick=planFor(parked,profile,aim,.5,true,undefined,at+5);
  assert(validJourney({plan:main,short:quick}));
  assert(!main.tasks.some(t=>t.kind===quick.tasks[0].kind&&t.ref===quick.tasks[0].ref),aim+' should avoid the main plan');
}
const short=planFor(p,profile,'sound',.5,false,undefined,at+10,'uk');
const pref={at,aim:'service',duration:10} as const;
p.journey={plan:long,pref,short};
assert(validJourney(p.journey));
assert.equal(activeRun(p,short),short);
assert(submitStep(p,long,true,'first',undefined,at,false,true));
assert(reachNext(p,long,at+10));
long.played=1;long.assisted=true;
const before=structuredClone(long);
const other=structuredClone(p);
delete other.journey!.short;
assert(submitStep(p,short,false,'first',undefined,at+20,false,true));
assert(!submitStep(p,short,true,'first',undefined,at+25,false,true));
assert(reachNext(p,short,at+30));
assert(!reachNext(p,short,at+30));
assert.deepEqual(p.journey.plan,before);
assert.deepEqual(p.journey.pref,pref);
assert.equal(p.journey.short?.closed,true);
assert.equal(p.journey.log!.length,2);
assert.equal(p.journey.log![1].guest,'uk');
assert(validJourney(p.journey));
assert.deepEqual(joinJourney(other.journey,p.journey),joinJourney(p.journey,other.journey));
assert.deepEqual(mergeProgress(other,p).journey,p.journey);
assert.equal(guestReport(p.journey.log!,day).n,1,'one result per day and scene');
const noAudio=emptyProgress(),textPlan=planFor(noAudio,profile,'sound',.5,false);
noAudio.journey={plan:textPlan};
assert(submitStep(noAudio,textPlan,true,'hint',undefined,at));
assert(!noAudio.journey.log![0].guest);
assert.equal(guestReport(noAudio.journey.log!,day).n,0);
const prior=emptyProgress(),history:Evidence[]=[];
for(const guest of guestVoices){
  for(let i=0;i<4;i++){
    const id=history.length,ref=rounds[id].id;
    const e:Evidence={id:'t'+id,at:at-86400000+id,day:yesterday,topic:'scene:'+ref,kind:'day',skill:'listen',
      guest,help:guest==='uk'&&i===1?'replay':'first',ok:guest!=='uk'||i<2};
    history.push(e);noteEvidence(prior,e);
  }
}
assert(!validJourney({log:[{...history[0],guest:'toString'}]}));
assert(!validJourney({log:[{...history[0],topic:'voice:other'}]}));
const info=daySignals(prior,day,at),report=info.guests;
assert.equal(report.focus,'uk');
assert.equal(report.open,3);
assert.equal(report.retry,rounds[5].id);
assert.equal(suggestedAim(info),'sound');
assert.match(reasonFor(info,'sound'),/ฟังซ้ำ/);
assert.deepEqual(guestReport(history.slice().reverse(),day),report);
assert.equal(guestReport(history.slice(1),day).focus,undefined);
assert.equal(guestReport(history,yesterday).retry,undefined);
assert.equal(guestReport(history.slice(0,2).map(e=>({...e,help:'skip'})),day).n,0);
assert.equal(guestReport(history.map(e=>({...e,ok:true,help:'first'})),day).focus,undefined);
assert.equal(guestReport(history.map(e=>({...e,topic:'scene:welcome'})),day).n,1);
assert.equal(daySignals(prior,addDays(day,28),at+28*86400000).guests.n,0);
const next=planFor(prior,profile,'sound',3,false,undefined,at);
assert.equal(next.tasks[0].ref,report.retry);
assert.equal(next.tasks[0].guest,'uk');
const prompt=planPrompt(info,'sound',3);
assert(prompt.includes('guestListening'));
const data=JSON.parse(prompt.slice(prompt.lastIndexOf('{"minutes"')));
assert(!Object.hasOwn(data,'retry'));
assert(!JSON.stringify(data).includes(JSON.stringify(report.retry)));
assert.deepEqual(data.guestListening,report.stats.map(({voice,n,right,used})=>({voice,heard:n,first:right,assisted:used})));
assert(!prompt.includes(yesterday));
assert(!prompt.includes('scene:'));
const resolved={...history[5],day,at,id:'resolved',ok:true,help:'first' as const};
assert.notEqual(guestReport([...history,resolved],day).retry,report.retry);
console.log('Guest practice • 180 takes, three styles, first encounters, optional 30-second detours, merge and numeric planner context');
