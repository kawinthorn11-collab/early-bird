import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {listeningPlan,taskCount} from '../src/dayPlan';
import {guestFiles,guestReadings,guestCore,coreReady,conversations,otherReplies,transferRecordings,guestExtras,labSamples,keepGuestAudio,packSize,storedGuests,removableGuests} from '../src/guestPack';
import {guestVoices,guestClip} from '../src/guestPractice';
import {guestSupport} from '../scripts/practice-media.mjs';
import {emptyProgress} from '../src/freshStart';
import {durations,validJourney} from '../src/journey';
import {clozeSentence,saveWord,savedWords} from '../src/reading';
import {rounds,shiftAudio} from '../src/microPractice';
import {activity,submitStep} from '../src/dayActivity';

const at=new Date(2026,11,31,14).getTime();
const hashes:Record<string,string>={};
let size=0;
for(const f of guestFiles){
  assert.match(f,/^denali\/(?:guests|shift|sounds|transfer)\/[a-z0-9-]+\.webm$/);
  const bytes=readFileSync('public/'+f);size+=bytes.length;
  hashes[f]='sha256-'+createHash('sha256').update(bytes).digest('base64');
}
assert.equal(new Set(guestFiles).size,558);
assert.equal(packSize,558);
assert.equal(transferRecordings.length,180);
assert.equal(conversations.length,120);
assert.equal(otherReplies.length,60);
assert(otherReplies.every(name=>name.endsWith('-another.webm')));
assert.equal(guestCore.length,378);
const oldPack=new Set(guestCore);
assert(coreReady(oldPack));
assert.equal(storedGuests(oldPack).length,378);
assert(!coreReady(new Set([...guestCore.slice(1),...transferRecordings])));

assert.equal(guestReadings.length,180);
assert.deepEqual(new Set(guestExtras),new Set(guestSupport()));
assert.equal(storedGuests(new Set(labSamples)).length,0);
const withCourse=new Set([...guestFiles,'denali/course/C01.webm']);
for(const file of removableGuests(withCourse,true))withCourse.delete(file);
assert.deepEqual(withCourse,new Set([...labSamples,'denali/course/C01.webm']));
assert.equal(removableGuests(new Set(guestFiles),false).length,558);
assert(size<6_200_000);
const shelf=emptyProgress();
for(const scene of rounds){
  const task={kind:'scene' as const,skill:'listen' as const,guest:'uk' as const,ref:scene.id};
  const card=activity(shelf,task,'lesson');
  assert(card?.example?.scene===scene.id&&card.reply===scene.answer);
  assert.equal(card.example.sentence,scene.line);
  assert(clozeSentence(scene.line,card.example.word),scene.id);
  assert(!/[ก-๙]/.test(card.example.meaning));
  assert.equal(card.prompt,scene.category==='ทำงานเป็นทีม'?'What does the coworker mean?':'What does the guest mean?');
  for(const part of ['line','meaning','answer'] as const)assert(guestFiles.includes(shiftAudio(scene.id,part)));
  saveWord(shelf,card.example);saveWord(shelf,card.example);
}
assert.equal(savedWords(shelf).length,60);
for(const duration of durations)for(const prefer of [undefined,...guestVoices]){
  const p=emptyProgress();
  const plan=listeningPlan(p,duration,prefer,at);
  assert.equal(plan.duration,duration);
  assert.equal(plan.tasks.length,taskCount(duration));
  assert(validJourney({plan}));
  const seen=new Set<string>();
  for(const [i,t] of plan.tasks.entries()){
    assert(t.guest&&t.skill==='listen'&&t.kind==='scene');
    assert(!seen.has(t.ref));
    seen.add(t.ref);
    if(prefer)assert.equal(t.guest,prefer);
    else if(i)assert.notEqual(t.guest,plan.tasks[i-1].guest);
    const card=activity(p,t,'test');
    assert(card?.src&&guestFiles.includes(card.src));
    for(const alt of guestVoices)assert(guestFiles.includes(guestClip(t.ref,alt)));
  }
  p.journey={plan};
  const detour=listeningPlan(p,.5,undefined,at+1);
  if(duration!==.5)assert(!seen.has(detour.tasks[0].ref));
  assert(submitStep(p,plan,false,'first',undefined,at+2,false,true));
  assert.notEqual(listeningPlan(p,3,undefined,at+3).tasks[0].ref,plan.tasks[0].ref);
}

const url=(s:string)=>'https://example.org/early-bird/'+s;
const saved=new Set(['denali/course/C01.webm','denali/guests/not-an-exercise.webm']);
let fail=false;
const cache={async addAll(input:RequestInfo[]|Iterable<RequestInfo>){
  const batch=Array.from(input) as Request[];
  assert(batch.length>0&&batch.length<=12);
  if(fail)throw Error('offline');
  for(const request of batch){
    const f=request.url.slice(url('').length);
    assert.equal(request.integrity,hashes[f]);
    assert.equal(request.credentials,'omit');
    assert.equal(request.cache,'reload');
    assert(!saved.has(f));
    saved.add(f);
  }
}};
const upgrades:string[]=[];
await keepGuestAudio({async addAll(requests){
  for(const item of Array.from(requests) as Request[])upgrades.push(item.url.slice(url('').length));
}},oldPack,hashes,()=>{},new AbortController().signal,url);
assert.deepEqual(upgrades,transferRecordings);
const previous=new Set([...guestCore,...conversations]);
assert.equal(storedGuests(previous).length,498);
assert(coreReady(previous));
const delta:string[]=[];
await keepGuestAudio({async addAll(requests){
  for(const item of Array.from(requests) as Request[])delta.push(item.url.slice(url('').length));
}},previous,hashes,()=>{},new AbortController().signal,url);
assert.deepEqual(delta,otherReplies);
const controller=new AbortController();
await keepGuestAudio(cache,saved,hashes,n=>{if(n>=24)controller.abort()},controller.signal,url);
assert.equal(storedGuests(saved).length,24);
fail=true;
const signal=new AbortController().signal;
await assert.rejects(keepGuestAudio(cache,saved,hashes,()=>{},signal,url),/offline/);
fail=false;
assert.equal(storedGuests(saved).length,24);
const progress:number[]=[];
await keepGuestAudio(cache,saved,hashes,n=>progress.push(n),signal,url);
assert.equal(progress[0],24);
assert.equal(progress.at(-1),packSize);
assert.equal(storedGuests(saved).length,packSize);
for(const f of storedGuests(saved))saved.delete(f);
assert.deepEqual([...saved],['denali/course/C01.webm','denali/guests/not-an-exercise.webm']);
await assert.rejects(keepGuestAudio(cache,saved,{},()=>{},signal,url),/Missing practice/);
console.log('Denali listening room • 20 time and voice combinations, '+size+' bytes, pause, retry, verified resume and scoped removal');
