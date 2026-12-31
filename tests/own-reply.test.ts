import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import coach from '../content/shift-reply-coach.json';
import {canCompare,encounters,retryReply,selfCheck,transferResult,transferSummary} from '../src/transferRound';
import {transferVoices} from '../scripts/tts/transfer-voices.mjs';
import {transferAudio} from '../src/shiftAudio';
import {normalize} from '../src/answerTools';

const jobs=transferVoices() as {text:string;out:string;voice:string}[];
assert.deepEqual(new Set(Object.keys(coach)),new Set(encounters.map(({source})=>source.scene)));
const checks=new Set<string>(), lines=new Set<string>();
for(const item of encounters){
  const {source,line,reply,other}=item;
  const {start,check,another}=item.coach;
  for(const field of [start,check,another]){
    assert.equal(field.trim(),field,source.scene);
    assert.match(field,/^[A-Z]/);
    assert(!/[\u0E00-\u0E7F<>]/.test(field));
  }
  assert(start.length<=32&&start.split(' ').length>=2,source.scene);
  assert(check.length>20&&check.length<=100&&check.includes('?'),source.scene);
  assert(![line,reply,other,another].some(t=>normalize(t)===normalize(start)),source.scene);
  assert(![line,reply,other].some(t=>normalize(t)===normalize(another)),source.scene);
  assert(!checks.has(check)&&!lines.has(another));
  checks.add(check);lines.add(another);
  const parts=(['line','reply','another'] as const).map(p=>jobs.find(j=>j.out==='public/'+transferAudio(source.scene,p))!);
  assert.equal(new Set(parts.map(x=>x.voice)).size,3);
  assert.equal(parts[2].text,another);
  assert(readFileSync(parts[2].out).length>2400);
  assert.equal(transferResult(item,reply,1,true),'help');
  assert.equal(transferResult(item,other,1,true),'again');
}
for(const draft of ['','\n\r','0','❄️','123','ไทย'])assert(!canCompare('type',draft,true));
for(const draft of ["I'll check.",' Yes, two. ', '2 tickets'])assert(canCompare('type',draft,false));
assert(canCompare('speak','',false));
assert(!canCompare('record','my draft',false));
assert(canCompare('record','',true));
for(const plays of [0,1,2,4]){
  for(const assisted of [false,true]){
    assert.equal(selfCheck(false,plays,assisted),'again');
    assert.equal(selfCheck(true,plays,assisted),plays===1&&!assisted?'self':'guided');
  }
}
const results=['first','self','again','guided','help','self'] as const;
assert.deepEqual(results.filter(retryReply),['again','guided','help']);
assert.deepEqual(transferSummary([...results]),{first:1,help:1,self:2,guided:1,again:1});
console.log('Own replies • 60 prompts, 60 alternate recordings, 60 meaning checks, self-assessment, hint separation and retry');
