import assert from 'node:assert/strict';
import { statSync, readFileSync, readdirSync } from 'node:fs';
import { episodes, lessonQuestion, stepsOf } from '../src/b2';
import { audioKey } from '../src/audio';
import { shuffled } from '../src/shuffle';
import { isDialogue, lineStarter, turnAt } from '../src/dialoguePractice';
import { picsOf } from '../src/pics';
import tracks from '../content/b2/intonation.json';
import { planPublicFiles } from '../scripts/site-media.mjs';

const { manifest, omit } = planPublicFiles();
const voices=new Set<string>(), examples=new Set<string>(), talks=new Set<string>();
let questions=0, coaching=0, docs=0, alternatives=0, conversations=0, turns=0, lines=0, blanks=0;
assert.equal(episodes.length,246);

for (const ep of episodes) {
  for(const {file} of picsOf(ep.id)) {
    assert(!omit.has(file),ep.id+' still uses '+file);
    assert(statSync('public/'+file).size>0);
  }
  for(const line of stepsOf(ep)) {
    const key=audioKey(line.v,line.t);
    const name=manifest[key];
    assert(name,ep.id+' missing '+key);
    voices.add(name);
    lines++;
  }
  for (const scene of ep.scenes.filter(isDialogue)) {
    conversations++;
    talks.add(ep.id);
    for (const [i,[speaker,text]] of scene.turns.entries()) {
      turns++;
      assert(scene.cast[speaker]);
      const hint=lineStarter(text);
      assert(hint.endsWith('…') && hint!==text && text.startsWith(hint.slice(0,-1)),ep.id+' '+text);
      assert.deepEqual(turnAt(scene,null,i),{kind:'listen',index:i});
      for(const role of scene.cast.keys()) {
        assert.deepEqual(turnAt(scene,role,i),{kind:role===speaker?'speak':'listen',index:i});
      }
    }
    assert.equal(turnAt(scene,0,scene.turns.length).kind,'finished');
  }
  for (const [i,q] of ep.quiz.entries()) {
    questions++;
    const item=lessonQuestion(ep,i);
    const id=ep.id+'-'+(i+1);
    const extra=item.practice!;
    assert.equal(item.answer,q.a);
    assert.equal(item.explanation_th,q.coach||q.why);
    assert(!/^W\d+$/.test(item.explanation_th),id);
    assert.equal(extra.sources.length,q.refs?.length??0,id);
    if (extra.sources.length) {
      docs++;
      assert.deepEqual(extra.sources,q.refs!.map(n=>ep.scenes[n]));
      assert(extra.sources.every(s=>['examples','points','chart','dialogue'].includes(s.k)));
    }
    if (q.q.includes('__')) {
      assert(extra.example,id+' must model the complete phrase after the answer');
      blanks++;
    }
    if(i===0 || ep.week===1) {
      assert(extra.example && q.coach,id+' missing starter coaching');
    }
    if (q.coach) {
      assert(/[ก-๙]/.test(q.coach) && q.coach.length>=20,id);
      coaching++;
    }
    if (q.traps) {
      assert.equal(q.traps[q.a],null);
      assert.equal(q.traps.filter(Boolean).length,q.o.length-1);
      for (let trial=0;trial<8;trial++){
        const alt=shuffled(item);
        assert.equal(alt.options[alt.answer],q.o[q.a]);
        assert.deepEqual(alt.why_wrong,alt.options.map(o=>q.traps![q.o.indexOf(o)]));
      }
      alternatives++;
    }
    if (q.hear) {
      const example=extra.example!;
      assert.equal(example.text,q.hear);
      assert(!/[ก-๙_]/.test(example.text));
      assert.equal(example.src,'denali/examples/'+id+'.webm');
      const buf=readFileSync('public/'+example.src);
      assert(buf.length>1000 && buf.includes('OpusHead'),id);
      examples.add(id);
    } else assert.equal(extra.example,undefined);
  }
}
for(const file of Object.values(manifest)) {
  assert(!omit.has('audio/'+file));
  assert(statSync('public/audio/'+file).size>1024);
}
for(const [id,{points}] of Object.entries(tracks)) {
  assert(examples.has(id));
  assert(points.length>5 && points.every(([ms,hz],i)=>ms>0 && hz>65 && hz<220 && (!i || ms>points[i-1][0])));
  const delta=points.at(-1)![1]-points.at(-5)![1];
  if (['P01-2','P01-3'].includes(id)) assert(delta>24);
  if (['P01-1','P01-5','P01-7'].includes(id)) assert(delta< -15);
}
assert.equal(examples.size,readdirSync('public/denali/examples').filter(f=>f.endsWith('.webm')).length);
assert.deepEqual([questions,blanks,docs,lines,voices.size],[2868,969,26,4688,4672]);
assert.deepEqual([talks.size,conversations,turns],[60,64,373]);
assert(coaching>=443 && examples.size>=1271 && alternatives>=8);
console.log(coaching,'expanded notes,',examples.size,'recordings,',docs,'linked reading/listening tasks,',turns,'role-play turns');
