import assert from 'node:assert/strict';
// importing parses every score, which throws on any bar of the wrong length
const { TRACKS } = await import('../src/music');

assert.deepEqual(Object.keys(TRACKS), ['xmas', 'snow', 'fireside', 'hearth'], 'only the music-box and fireside set');
const composed = Object.entries(TRACKS).filter(([, t]) => t.bpm);
assert.ok(composed.length >= 2, 'at least two composed pieces');
for (const [id, t] of composed) {
  assert.ok(t.bpm! >= 50 && t.bpm! <= 70, `${id} is slow: 50-70 BPM, got ${t.bpm}`);
  assert.match(t.note_th, /แต่งใหม่/, `${id} says its melody is newly composed`);
}
for (const [id, t] of Object.entries(TRACKS)) {
  assert.doesNotMatch(t.note_th, /สมอง|รักษา|วิตกกังวล|สมาธิสั้น|ADHD|งานวิจัย|IQ/, `${id} makes no brain or health claim`);
  assert.match(t.note_th, /ผ่อนคลาย|โฟกัส|สงบ|กลบเสียง/, `${id} is described as relaxing or focusing only`);
}
console.log('music tests passed');
