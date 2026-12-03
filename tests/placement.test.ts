import assert from 'node:assert/strict';
import { ITEMS, LEVELS, SKILLS, TEST_LENGTH, nextItem, resultOf, levelOf, type Item, type Response } from '../src/placementTest';

assert.equal(ITEMS.length, 96, 'four items for every level and skill');
for (const s of SKILLS) for (const l of LEVELS) assert.equal(ITEMS.filter((i) => i.skill === s && i.level === l).length, 4, `${s} ${l} has 4 items`);
assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length, 'ids are unique');
for (const i of ITEMS) {
  assert.equal(i.options.length, 4, `${i.id} has 4 options`);
  const len = i.options.map((o) => o.length), right = len[i.answer];
  assert.ok(len.some((n, k) => k !== i.answer && n >= right), `${i.id}: the answer is not the longest option`);
  if (i.skill === 'listening') assert.ok(i.audio?.every(([v]) => ['will', 'brian', 'chris', 'eric', 'george'].includes(v)), `${i.id} uses male voices only`);
}

/** Takes the whole test as a learner who answers right exactly the items at or below `top`. */
function take(top: number) {
  const rs: Response[] = [];
  for (let it: Item | null = nextItem(rs, ITEMS, () => 0); it; it = nextItem(rs, ITEMS, () => 0)) rs.push({ id: it.id, ok: LEVELS.indexOf(it.level) <= top });
  return { rs, r: resultOf(rs, '2026-12-03', 30) };
}
const best = take(5), worst = take(-1), b1 = take(2);
assert.equal(best.rs.length, TEST_LENGTH, 'the test asks exactly 40 items');
assert.equal(new Set(best.rs.map((r) => r.id)).size, TEST_LENGTH, 'no item is asked twice');
assert.equal(best.r.level, 'C2', `all right scores C2, got ${best.r.score}`);
assert.equal(worst.r.level, 'A1', `all wrong scores A1, got ${worst.r.score}`);
assert.ok(['B1', 'B2'].includes(b1.r.level), `a learner who knows up to B1 lands at B1 or B2, got ${b1.r.level} ${b1.r.score}`);
const asked = b1.rs.slice(10).map((r) => ITEMS.find((i) => i.id === r.id)!.level);
assert.ok(asked.every((l) => ['A2', 'B1', 'B2', 'C1'].includes(l)), `after 10 items it asks near the learner's level: ${asked.join(' ')}`);
assert.deepEqual([levelOf(30), levelOf(31), levelOf(50), levelOf(51), levelOf(71)], ['A1', 'A2', 'B1', 'B2', 'C2'], 'EF SET style bands');
console.log('placement tests passed');
