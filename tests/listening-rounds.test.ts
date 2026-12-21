import assert from 'node:assert/strict';
import { listenThreeTimes, type ListeningRound } from '../src/listeningRounds';

const steps:ListeningRound[]=[];
await listenThreeTimes(new AbortController().signal, async round=>{steps.push(round);});
assert.deepEqual(steps.map(r=>[r.hidden,r.slow]), [[true,false],[false,true],[false,false]]);
assert.match(steps[2].text,/พูดตาม/);

for (const when of ['before','during','gap']) {
  const control=new AbortController();
  let calls=0;
  if (when==='before') control.abort();
  await listenThreeTimes(control.signal,async()=>{
    calls++;
    if (when==='gap') setTimeout(()=>control.abort(),1);
    else control.abort();
  });
  assert.equal(calls,when==='before'?0:1, when);
}
let tries=0;
await assert.rejects(listenThreeTimes(new AbortController().signal,async()=>{tries++; throw Error('unavailable');}),/unavailable/);
assert.equal(tries,1);
console.log('Guided playback passes for a normal run, interruption, cancellation in the silent gap and missing audio');
