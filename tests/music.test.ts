import assert from 'node:assert/strict';
// importing parses every score, which throws on any bar of the wrong length
const { TRACKS } = await import('../src/music');

const xmas = Object.entries(TRACKS).filter(([, t]) => t.xmas);
assert.ok(xmas.filter(([, t]) => t.bpm).length >= 2, 'at least two composed Christmas pieces');
for (const [id, t] of xmas) if (t.bpm) {
  assert.ok(t.bpm >= 50 && t.bpm <= 70, `${id} is slow: 50-70 BPM, got ${t.bpm}`);
  assert.match(t.note_th, /แต่งใหม่/, `${id} says its melody is newly composed`);
}
for (const [id, t] of Object.entries(TRACKS)) {
  assert.doesNotMatch(t.note_th, /สมอง|รักษา|วิตกกังวล|สมาธิสั้น|ADHD|งานวิจัย|IQ/, `${id} makes no brain or health claim`);
  assert.match(t.note_th, /ผ่อนคลาย|โฟกัส|สงบ|กลบเสียง/, `${id} is described as relaxing or focusing only`);
  if (t.headphones) assert.match(t.note_th, /หูฟัง/, `${id} says it needs headphones`);
}
assert.ok(TRACKS.alpha.headphones && TRACKS.theta.headphones, 'alpha 10 Hz and theta 6 Hz binaural modes exist');
console.log('music tests passed');
