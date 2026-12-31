import assert from 'node:assert/strict';
import {matchRecording,mappedExcerpt} from '../src/voiceMatch';

const rate=16000;
function signal(notes:number[],start:number,gain:number){
  // Short neutral test tones with deliberately different spectra and gaps.
  const out=new Float32Array(start+notes.length*4000+4000);
  for(const [i,hz] of notes.entries())for(let k=0;k<3600;k++){
    const w=2*Math.PI*k*hz/rate;
    out[start+i*4000+k]=gain*(Math.sin(w)+.4*Math.sin(w*1.9))*Math.sin(Math.PI*k/3600);
  }
  return out;
}
const input=[250,1890,710,3560,470,2590];
const a=signal(input,1600,.24),b=signal(input,9600,.11);
const map=matchRecording(a,b);
assert(map);
const window=mappedExcerpt(map,[63,78]);
assert(window&&Math.abs(window.from-106)<=2&&Math.abs(window.end-135)<=2);
assert.equal(mappedExcerpt(map,[-1,40]),null);
assert.equal(mappedExcerpt(map,[24.2,40]),null);
assert.equal(mappedExcerpt(map,[80,74]),null);
assert.equal(mappedExcerpt(map,[500,520]),null);
assert.equal(mappedExcerpt(null,[12,44]),null);
assert.equal(mappedExcerpt({...map,active:map.active.map(()=>false)},[10,36]),null);
assert.equal(matchRecording(a,signal(input.slice().reverse(),1600,.15)),null);
assert.equal(matchRecording(a,a.subarray(0,1800)),null);
assert.equal(matchRecording(a,new Float32Array(2*rate)),null);
assert.equal(matchRecording(a,new Float32Array(rate*47)),null);
assert.equal(matchRecording(a,new Float32Array(rate*2).fill(.3)),null);
assert.equal(matchRecording(a,signal(input,1600,.0001)),null);
assert.equal(matchRecording(a,signal(input.slice(0,2),1600,.22)),null);
const long=signal(Array.from({length:80},(_,i)=>input[i%input.length]),3200,.1);
assert.equal(matchRecording(long,long),null,'bound trace allocation before DTW');
console.log('Voice search • leading silence, amplitude changes, unrelated audio, bounds, quiet regions and long recordings');
