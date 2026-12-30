import assert from 'node:assert/strict';
import { focusRecordings } from '../scripts/practice-media.mjs';
import { savedQueue, savedTrack, echoSeconds, DRILL_MODES } from '../src/drillRadio';
import { LESSON_STOPS } from '../src/path';
import { drillFiles } from '../src/drillMedia';
import { FREE_DAYS } from '../src/membership';
import { courseVoice, fieldNotes, meaningVoice } from '../src/lessonMedia';
import { minuteLessons, minuteVoice } from '../src/minutePractice';
import { recordingCues } from '../src/wordCues';

const lessons=LESSON_STOPS.map(l=>l.id);
const queued=savedQueue(['bad',...lessons.slice().reverse(),lessons[0]],lessons[81],Infinity);
assert.deepEqual(queued.map(t=>t.id),[...lessons.slice(81), ...lessons.slice(0,81)]);
const free=LESSON_STOPS.filter(s=>s.day<=FREE_DAYS).map(t=>t.id);
assert.deepEqual(savedQueue(lessons,lessons[81],FREE_DAYS).map(t=>t.id),free);
assert.deepEqual(savedQueue(lessons.slice(free.length),undefined,FREE_DAYS),[]);
assert.deepEqual(savedQueue([],undefined,Infinity),[]);
const recorded=focusRecordings();
for (const entry of queued) {
  const {id}=entry;
  const pack=drillFiles(id);
  assert.ok(entry.tag.includes('ด่าน '));
  for (const [mode] of DRILL_MODES) {
    const track=savedTrack(entry,mode);
    assert.equal(track.id,id);
    assert.ok(pack.includes(track.cueSrc) && pack.includes(track.modelSrc),id);
    const note=fieldNotes[id];
    const task=minuteLessons[id];
    if (mode==='recall') {
      assert.ok('word' in track && track.word===note.focus);
      assert.ok(track.wordSrc && recorded.has(track.wordSrc) && pack.includes(track.wordSrc));
    }
    assert.equal(track.cue,mode==='answer'?task.prompt:note.line);
    assert.equal(track.cueSrc,mode==='answer'?minuteVoice(id,'prompt'):courseVoice(id));
    assert.equal(track.model,mode==='answer'?task.reply:mode==='echo'?note.line:note.meaning);
    assert.equal(track.modelSrc,mode==='answer'?minuteVoice(id,'reply'):mode==='echo'?courseVoice(id):meaningVoice(id));
  }
  for (const rate of [0.76,0.9,1,1.15]) {
    const duration=recordingCues(courseVoice(id))!.duration/rate;
    const pause=echoSeconds(id,rate,3);
    assert.equal(pause,Math.max(3,Math.ceil(duration)));
    assert.ok(echoSeconds(id,rate,10)>=10);
  }
}
console.log('✓ Saved radio: all '+queued.length+' lessons in three modes, signed-out filter and speaking time');
