import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {addDays,todayISO} from '../src/dates';
import {emptyProgress} from '../src/freshStart';
import {practiced,pendingReplies,recommendReply,replyPrompts,replyKey,readyToCompare,categories,saveReply} from '../src/replyPractice';
import {skillSummary} from '../src/skillCheck';
import {noteEvidence,weakest} from '../src/journey';
import {shiftAudio} from '../src/shiftAudio';
import {serviceScene} from '../src/serviceScene';
import {normalize} from '../src/answerTools';
import pictures from '../content/picture-talk.json';
import assignments from '../content/chapter-scenes.json';
import fieldwork from '../content/b2/fieldwork.json';

const assets=readFileSync('content/reply-notes.json','utf8');
assert.equal(replyPrompts.length,60);
assert.equal(categories.length,6);
assert.equal(Object.keys(JSON.parse(assets)).length,replyPrompts.length);
assert.equal(new Set(replyPrompts.map(t=>t.id)).size,replyPrompts.length);
assert.equal(new Set(categories.map(serviceScene)).size,6);
for(const r of replyPrompts){
  assert.ok(r.note.length>=10&&r.start>=0&&r.phrase.length>1,r.id);
  assert.equal(normalize(r.answer.slice(r.start,r.start+r.phrase.length)),normalize(r.phrase));
  assert.ok(statSync('public/'+serviceScene(r.category)).size>4500);
  for(const part of ['line','answer'] as const)assert.ok(statSync('public/'+shiftAudio(r.id,part)).size>500);
  assert.ok(!readyToCompare(r.line.toUpperCase()+'!!',r.line));
  assert.ok(readyToCompare(r.answer,r.line),r.id);
}
const q=replyPrompts[0], day=todayISO(),tomorrow=addDays(day,1),yesterday=addDays(day,-1);
for(const value of ['','  ','123 123','oK ok OK','Yes.','ฉัน 123','a nice request here'.repeat(40)]){
  assert.equal(readyToCompare(value,q.line),false,value);
}
assert.ok(readyToCompare('Certainly, have a seat by the window.',q.line));
const p=emptyProgress();
const next=replyPrompts[3],other=replyPrompts[9];
assert.equal(recommendReply(p),q);
assert.equal(saveReply(p,'fake-item',true),false);
for(const [ix,item]of [other,next].entries()){
  const key=replyKey(item.id);
  noteEvidence(p,{topic:key,id:key+'.'+yesterday,day:yesterday,at:Date.now()-86_400_000+ix,
    skill:'write',help:'self',typed:true,ok:false,kind:'day'});
}
assert.equal(recommendReply(p),other);
assert.equal(recommendReply(p,q.id),q);
assert.deepEqual([...pendingReplies(p)],[replyKey(other.id),replyKey(next.id)]);
assert.ok(saveReply(p,other.id)); // successful retry
assert.equal(saveReply(p,other.id,true),false);
assert.equal(recommendReply(p),next);
assert.ok(saveReply(p,next.id,true)); // not confident yet
assert.equal(saveReply(p,next.id),false);
assert.equal(p.xp,10);
assert.equal(practiced(p).size,2);
assert.equal(pendingReplies(p).size,0);
assert.equal(recommendReply(p),q);
assert.equal(recommendReply(p,undefined,tomorrow),next);
assert.deepEqual([...pendingReplies(p,tomorrow)],[replyKey(next.id)]);
assert.equal(weakest(p),undefined);
const skills=skillSummary(p);
assert.equal(skills.totals.self,4);
assert.equal(skills.totals.success.n,0);
assert.equal(skills.totals.first.n,0);
assert.equal(skills.pending,0);
assert.equal(p.attempts.length,0);
for(const row of replyPrompts)saveReply(p,row.id);
assert.equal(p.xp,5*60);
assert.equal(practiced(p).size,60);
assert.equal(recommendReply(p,undefined,day,replyPrompts.at(-1)),q);
assert.ok(!JSON.stringify(p).includes('Certainly, have a seat'));
assert.deepEqual(Object.keys(assignments).sort(),Object.keys(fieldwork).sort());
assert.deepEqual([...new Set(Object.values(assignments))].sort(),Object.keys(pictures).sort());
for(const [id,{question,answer,alt}]of Object.entries(pictures)){
  assert.ok((question.endsWith('?')||/^Describe .+\.$/.test(question))&&/[ก-๙]/.test(alt)&&answer.length>=12,id);
  assert.ok(statSync('public/camp/chapters/'+id+'.webp').size>5000);
  for(const part of ['question','answer']){
    assert.ok(statSync('public/camp/chapters/'+id+'-'+part+'.webm').size>1000);
  }
}
console.log('✓ Every chapter and picture prompt, spoken restaurant replies, retry order, privacy and credit limits');
