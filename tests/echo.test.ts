import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { activeWord, spokenTokens } from '../src/storyTiming';
import { cueParts, echoParts, recordingCues, wavePath, type Accent } from '../src/wordCues';
import { echoFile, echoSequence, speakingTime } from '../src/echoPractice';
import { minuteLessons } from '../src/minutePractice';
import { courseVoice, fieldNotes } from '../src/lessonMedia';
import { shiftAudio } from '../src/shiftAudio';
import { followup, nextVoice } from '../src/shiftSession';
import { rounds } from '../src/microPractice';
import { orders } from '../src/diner';
import { echoJobs } from '../scripts/tts/echo-jobs.mjs';
import shiftFocus from '../content/shift-listening.json';
import course from '../content/b2/course-timing.json';
import shift from '../content/b2/shift-timing.json';
import headings from '../content/b2/short-titles.json';

assert.deepEqual(Object.keys(headings).sort(),Object.keys(fieldNotes).sort());
assert.equal(new Set(Object.values(headings)).size,Object.keys(headings).length);
for (const [id,label] of Object.entries(headings)) assert.ok(label.trim() && label.length<=34,id);

const hash=(bytes:string|Buffer)=>createHash('sha256').update(bytes).digest('hex');
const original={course:[] as string[][],shift:[] as string[][]};
const join=(arr:ReturnType<typeof cueParts>)=>arr.map(part=>part.text).join('');
let tokens=0, groups=0;
const jobs=echoJobs();
const clips=new Set<string>();
function check(kind:keyof typeof original,id:string,src:string,line:string,accent?:Accent) {
  const timing=recordingCues(src);
  assert.ok(timing,src);
  const {marks,bars,duration}=timing;
  const size=Array.from(line.matchAll(spokenTokens)).length;
  assert.equal(marks.length,size*2,id);
  assert.equal(marks[0]>=0 && marks.at(-1)!<=Math.round(duration*100),true,id);
  assert.deepEqual(marks,[...marks].sort((a,b)=>a-b));
  assert.match(bars,/^[3-9a-z]{43}$/);
  assert.match(bars,/z/);
  assert.equal(wavePath(bars).match(/M/g)?.length,43);
  const parts=cueParts(line,accent);
  assert.equal(join(parts),line);
  assert.equal(join(parts.filter(p=>p.marked)),accent?.focus??'',src);
  for(let i=0;i<size;i++) {
    const lo=marks[i*2], hi=marks[i*2+1];
    assert.ok(Number.isInteger(lo)&&Number.isInteger(hi)&&lo<hi,src);
    assert.equal(activeWord(marks,(lo+hi)/200),i,src);
    assert.equal(join(parts.filter(p=>p.index===i)),Array.from(line.matchAll(spokenTokens))[i][0]);
  }
  original[kind].push([id,line,hash(readFileSync('public/'+src))]);
  tokens+=size;
}
for(const [id,note] of Object.entries(fieldNotes)) {
  check('course',id,courseVoice(id),note.line,note);
  const phrases=echoParts(note.line,minuteLessons[id].chunks,note);
  assert.equal(phrases.map(p=>p.text).join(' '),note.line,id);
  const marked=phrases.map(p=>p.emphasis?.focus).filter(Boolean).join(' ');
  assert.equal(marked,note.focus,id);
  let previous=-1;
  for(const p of phrases) {
    assert.equal(p.first,previous+1);
    assert.ok(p.last>=p.first);
    const parts=cueParts(p.text,p.emphasis,p.first);
    assert.equal(join(parts),p.text);
    assert.equal(join(parts.filter(x=>x.marked)),p.emphasis?.focus??'');
    assert.equal(Math.max(...parts.map(x=>x.index)),p.last);
    previous=p.last;
    const file=echoFile(p.text);
    const job=jobs.get(file.slice(5,-5));
    assert.equal(job?.phrase,p.text,file);
    assert.equal(job?.out,'public/'+file);
    clips.add(file);
    groups++;
  }
  assert.equal(previous+1,course.marks[id as keyof typeof course.marks].length/2);
}
for(const scene of rounds) {
  check('shift',scene.id,shiftAudio(scene.id,'line'),scene.line,shiftFocus[scene.id as keyof typeof shiftFocus]);
  check('shift',scene.id+'-next',nextVoice(scene.id,'line'),followup(scene).line);
}
for(const order of orders) check('shift',order.id,shiftAudio(order.id,'line'),order.line,order);
for(const [kind,index] of [['course',course],['shift',shift]] as const) {
  const rows=original[kind].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  assert.equal(hash(JSON.stringify(rows)),index.source,'Changed lines or recordings. Regenerate the time index for '+kind);
  assert.deepEqual(Object.keys(index.marks).sort(),rows.map(([id])=>id));
  assert.deepEqual(Object.keys(index.waves).sort(),Object.keys(index.marks).sort());
}
assert.equal(original.course.length,246);
assert.equal(original.shift.length,162);
assert.equal(groups,1010);
assert.equal(clips.size,jobs.size);
assert.equal(recordingCues('denali/shift/welcome-answer.webm'),undefined);
assert.equal(recordingCues('denali/shift/nonexistent-line.webm'),undefined);
assert.equal(recordingCues('audio/C01.webm'),undefined);
assert.deepEqual(echoParts('One two',['One','three'],{focus:'One'}),[]);

const signal=new AbortController().signal;
const session:string[]=[];
await echoSequence(signal,3,async i=>{session.push('hear'+i);return i+1;},
  (i,ms)=>session.push('say'+i+'-'+ms),async()=>{});
assert.deepEqual(session,['hear0','say0-1600','hear1','say1-2700','hear2','say2-3900']);
assert.equal(speakingTime(Infinity),2340);
assert.equal(speakingTime(78),5200);
for(const when of ['initial','audio','gap']) {
  const control=new AbortController();
  const played:number[]=[], spoken:number[]=[];
  if(when==='initial') control.abort();
  await echoSequence(control.signal,4,async i=>{
    played.push(i);
    if(when==='audio') control.abort();
    return 2;
  },i=>{spoken.push(i);setTimeout(()=>control.abort(),2);});
  assert.deepEqual(played,when==='initial'?[]:[0]);
  assert.deepEqual(spoken,when==='gap'?[0]:[]);
}
await assert.rejects(echoSequence(signal,1,async()=>{throw Error('missing')},()=>assert.fail()),/missing/);
console.log('Checked',tokens,'timed words in',original.course.length+original.shift.length,'recordings,',groups,'phrase cues, source files and cancellation');
for(const file of clips) {
  const audio=readFileSync('public/'+file);
  assert.ok(audio.length>1400 && audio.subarray(0,1200).includes('OpusHead'),file);
}
assert.deepEqual(new Set(readdirSync('public/echo').filter(f=>f.endsWith('.webm')).map(n=>'echo/'+n)),clips);
console.log(clips.size,'isolated takes match every phrase and every lesson');
