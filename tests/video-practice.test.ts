import assert from 'node:assert/strict';
import { clipWindow, clipRange } from '../src/videoPractice';
import { fieldNotes } from '../src/lessonMedia';

const videos=Object.values(fieldNotes).map(n=>n.video);
assert.equal(videos.filter(v=>v.file).length,193);
for (const {file} of videos) if (file) {
  for (const n of [3,5,10]) {
    for (const time of [-4,0,0.2,4.9,9,16.6,file.seconds-2,file.seconds,file.seconds+5]) {
      const {from,to,anchor}=clipWindow(time,file.seconds,n)!;
      assert.ok(from>=0 && to<=file.seconds);
      assert.ok(Math.abs(to-from-n)<1e-6);
      assert.ok(anchor>=from && anchor<=to);
    }
  }
}
assert.equal(clipWindow(1,Number.NaN,5),undefined);
assert.equal(clipWindow(0,0,5),undefined);
assert.equal(clipWindow(4,100,0),undefined);
assert.deepEqual(clipWindow(0.7,100,5),{from:0,to:5,anchor:0.7});
assert.deepEqual(clipWindow(3.5,4,10),{from:0,to:4,anchor:3.5});
const initial=clipWindow(8.2,100,10)!;
assert.equal(clipRange(initial),'0:00–0:10');
assert.equal(clipRange(clipWindow(initial.anchor,100,3)!),'0:05–0:08');
assert.equal(clipRange(clipWindow(60.36,121,5)!),'0:55–1:00');
console.log('193 publisher videos, three replay lengths and near-boundary shadowing passed');
