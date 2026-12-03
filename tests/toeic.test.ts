import assert from 'node:assert/strict';
import { TESTS, listeningScript, scoreTest, scaledListening, scaledReading, toeicLines } from '../src/toeicTest';
import { mergeProgress } from '../src/syncMerge';
import { earnedFood } from '../src/petCare';
import { emptyProgress } from '../src/store';

assert.ok(TESTS.length >= 1, 'at least one test');
const t = TESTS[0];
assert.deepEqual(t.questions.map((q) => q.n), Array.from({ length: 200 }, (_, i) => i + 1), 'questions 1-200 in order');
const per = (p: number) => t.questions.filter((q) => q.part === p).length;
assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(per), [6, 25, 39, 30, 30, 16, 54], 'the real test\'s part sizes');

const script = listeningScript(t);
const shown = script.flatMap((s) => ('show' in s ? [s.show] : []));
for (let n = 1; n <= 100; n++) assert.ok(shown.includes(n), `listening shows question ${n}`);
assert.ok(script.every((s) => !('say' in s) || ['liam', 'will', 'brian', 'chris', 'eric', 'george'].includes(s.say[0])), 'male voices only');
const waits = script.flatMap((s) => ('wait' in s ? [s.wait] : [])).reduce((a, b) => a + b, 0);
assert.ok(waits > 600 && waits < 1200, `answer pauses add up to a real-test length (${waits}s)`);
assert.ok(toeicLines().length > 300 && toeicLines().every(([, x]) => x.trim().length > 1), 'every spoken line has text to voice');

const all = Object.fromEntries(t.questions.map((q) => [q.n, q.answer]));
const perfect = scoreTest(t, all, 'full', '2026-12-04', 120);
assert.deepEqual([perfect.listening, perfect.reading, perfect.total], [495, 495, 990], 'all right is 990');
const none = scoreTest(t, {}, 'full', '2026-12-04', 120);
assert.deepEqual([none.listening, none.reading, none.total], [5, 5, 10], 'nothing right is the 10 floor');
const half = Object.fromEntries(t.questions.filter((q) => q.n % 2).map((q) => [q.n, q.answer]));
const h = scoreTest(t, half, 'full', '2026-12-04', 120);
assert.ok(h.total! > 400 && h.total! < 520, `half right is mid-range, got ${h.total}`);
for (let r = 1; r <= 100; r++) { assert.ok(scaledListening(r) >= scaledListening(r - 1)); assert.ok(scaledReading(r) >= scaledReading(r - 1)); }
assert.ok(scaledReading(50) < scaledListening(50), 'reading scales lower than listening, as on the real test');
const l = scoreTest(t, all, 'listening', '2026-12-04', 45);
assert.deepEqual([l.listening, l.reading, l.total], [495, null, null], 'a listening-only run has no reading or total');

const a = { ...emptyProgress(), toeic: [perfect] }, b = { ...emptyProgress(), toeic: [h, perfect] };
assert.equal(mergeProgress(a, b).toeic!.length, 2, 'results from both devices are kept once each');
assert.ok(earnedFood(b).some((f) => f.emoji === '🍱' && f.pts === 10), 'a full mock feeds the pet a big set meal');
console.log('toeic tests passed');
