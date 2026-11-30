import assert from 'node:assert/strict';
import { episodes, mocks, stepsOf, weekOf, asMCQ } from '../src/b2';

// 52 weeks: one episode or mock each, in order
const weeks = [...episodes.map((e) => e.week), ...mocks.map((m) => m.week)].sort((a, b) => a - b);
assert.deepEqual(weeks, Array.from({ length: 52 }, (_, i) => i + 1), 'every week 1-52 has exactly one item');

// playback steps: narration reveals nothing on example/dialogue scenes; each English read reveals one more item
const ep = episodes.find((e) => e.id === 'G01')!;
const steps = stepsOf(ep);
const ex = ep.scenes.findIndex((s) => s.k === 'examples');
const exSteps = steps.filter((s) => s.scene === ex);
assert.equal(exSteps[0].lang, 'th');
assert.equal(exSteps[0].reveal, 0, 'narration before examples shows none yet');
assert.deepEqual(exSteps.filter((s) => s.lang === 'en').map((s) => s.reveal), [1, 2, 3, 4]);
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
