import assert from 'node:assert/strict';
import { episodes, mocks, stepsOf, weekOf, asMCQ } from '../src/b2';

// weeks run from 1 without gaps (the intensive plan packs about five items a week)
const weeks = [...new Set([...episodes.map((e) => e.week), ...mocks.map((m) => m.week)])].sort((a, b) => a - b);
assert.deepEqual(weeks, Array.from({ length: weeks.length }, (_, i) => i + 1), 'no empty week');

// playback steps: narration reveals nothing on example/dialogue scenes; each English read reveals one more item
const ep = episodes.find((e) => e.id === 'G01')!;
const steps = stepsOf(ep);
const ex = ep.scenes.findIndex((s) => s.k === 'examples');
const exSteps = steps.filter((s) => s.scene === ex);
assert.equal(exSteps[0].lang, 'en');
assert.equal(exSteps[0].reveal, 0, 'narration before examples shows none yet');
const reads = exSteps.filter((s) => s.reveal > 0);
assert.deepEqual(reads.map((s) => s.reveal), reads.map((_, i) => i + 1), 'each English read reveals one more example');
// male voices only: Thai narration (lessons not yet rewritten) by Ake, English narration by Liam with its Thai subtitle, examples by Will
assert.equal(exSteps[0].v, 'liam');
assert.ok(exSteps[0].sub, 'English narration has a Thai subtitle');
assert.equal(reads[0].v, 'will');
const thai = stepsOf({ scenes: [{ k: 'tip', text: 'x', say: ['ภาษาไทยล้วน'] }] });
assert.deepEqual([thai[0].v, thai[0].lang], ['ake', 'th']);
const en = stepsOf({ scenes: [{ k: 'tip', text: 'x', say: ['Stop guessing. Look at the time words.'], th: ['เลิกเดา ดูคำบอกเวลา'] }] });
assert.deepEqual([en[0].v, en[0].lang, en[0].sub], ['liam', 'en', 'เลิกเดา ดูคำบอกเวลา']);
assert.ok(!exSteps.some((s) => s.t.includes('**')), 'markdown is stripped before speaking');
// exam scenes reveal the answer only on the last narration line
for (const e of episodes) e.scenes.forEach((s, i) => {
  if (s.k !== 'exam') return;
  const r = stepsOf(e).filter((x) => x.scene === i).map((x) => x.reveal);
  assert.ok(r.slice(0, -1).every((x) => x === 0) && r.at(-1) === 1, `${e.id} exam reveals at the end`);
});

assert.equal(weekOf('2026-12-01', '2026-12-01'), 1);
assert.equal(weekOf('2026-12-01', '2026-12-08'), 2);
assert.equal(weekOf('2026-12-01', '2028-06-01'), 52, 'capped at 52');
const m = asMCQ({ q: 'a ___', o: ['x', 'y'], a: 1, why: 'because' }, 'id', 'skill');
assert.equal(m.options[m.answer], 'y');
console.log('b2 tests passed');
