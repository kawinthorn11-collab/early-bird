import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transferVoices} from '../scripts/tts/transfer-voices.mjs';
import {transferAudio} from '../src/shiftAudio';
import {clozeSentence,saveWord,exampleKey} from '../src/reading';
import {emptyProgress} from '../src/freshStart';
import {encounter,encounters,transferOptions,transferOrder,transferResult,transferSummary} from '../src/transferRound';
import {transferRecordings} from '../src/guestPack';
import {normalize} from '../src/answerTools';
import {guestWords,restaurantPhrases} from '../src/guestWords';

const p=emptyProgress(),initial=structuredClone(p);
const date='2026-12-31';
const ids=restaurantPhrases.map(x=>x.scene);
const jobs=transferVoices() as {text:string;out:string;voice:string}[];
assert.equal(encounters.length,60);
assert.equal(new Set(encounters.map(e=>normalize(e.line))).size,60);
assert.equal(jobs.length,180);
assert.equal(new Set(jobs.map(j=>j.voice)).size,3);
assert.deepEqual(new Set(jobs.map(j=>j.out.slice(7))),new Set(transferRecordings));
const prompts=new Set<string>();
const results=[];
for(const {source,line,reply,other,why} of encounters){
  const pair=encounter(source.scene)!;
  assert(clozeSentence(line,source.word),source.scene+' lacks target');
  assert.notEqual(normalize(line),normalize(source.sentence));
  assert.notEqual(normalize(reply),normalize(other));
  assert([line,reply,other,why].every(s=>s.length>8&&s.trim()===s&&!/[ก-๙]/u.test(s)));
  for(const part of ['line','reply','another'] as const){
    const path='public/'+transferAudio(source.scene,part);
    const job=jobs.find(j=>j.out===path)!;
    assert.equal((part==='another'?pair.coach.another:pair[part]).replaceAll('’',"'"),job.text);
    assert(readFileSync(path).length>2400);
    assert(!prompts.has(job.text));
    prompts.add(job.text);
  }
  const positions=new Set<number>();
  for(let n=0;n<20;n++){
    const opts=transferOptions(pair,String(n));
    assert.deepEqual(new Set(opts),new Set([reply,other]));
    positions.add(opts.indexOf(reply));
  }
  assert.equal(positions.size,2);
  assert.equal(transferResult(pair,other,1,false),'again');
  assert.equal(transferResult(pair,reply,0,true),'help');
  assert.equal(transferResult(pair,reply,1,true),'help');
  assert.equal(transferResult(pair,reply,2,false),'help');
  assert.equal(transferResult(pair,reply,1,false),'first');
  results.push(transferResult(pair,reply,1,false));
  const order=transferOrder(p,source.scene,date);
  assert.equal(order[0],source.scene);
  assert.equal(order.length,60);
  assert.deepEqual(new Set(order),new Set(ids));
}
assert.deepEqual(transferSummary(results),{first:60,help:0,self:0,guided:0,again:0});
assert.deepEqual(transferSummary(['again','help','first']),{first:1,help:1,self:0,guided:0,again:1});
assert.deepEqual(p,initial);
const cards=encounters.slice(7,13).map(e=>e.source);
for(const card of cards)saveWord(p,card);
const before=structuredClone(p);
const order=transferOrder(p,undefined,date);
assert.deepEqual(new Set(order.slice(0,6)),new Set(cards.map(c=>c.scene)));
assert.deepEqual(order,transferOrder(p,undefined,date));
assert.notDeepEqual(order,transferOrder(p,undefined,'2027-01-01'));
for(const unsafe of ['__proto__','../view','constructor','/','lost?token=b']){
  assert.equal(encounter(unsafe),undefined);
  assert.deepEqual(transferOrder(p,unsafe,date),order);
}
assert.deepEqual(p,before);
for(const card of cards)saveWord(p,card);
assert.deepEqual(p,before);
p.bookWords![exampleKey(cards[0])]={removed:true,at:Date.now()};
assert.equal(guestWords(p).all.length,5);
assert.deepEqual(new Set(transferOrder(p,undefined,date).slice(0,5)),new Set(cards.slice(1).map(c=>c.scene)));
console.log('Phrase transfer • 60 new contexts, 180 recordings, 1200 option orders, saved-word priority, opt-in saving and retry counts');
