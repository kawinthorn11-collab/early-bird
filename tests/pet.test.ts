import assert from 'node:assert/strict';
import { PET_LEVELS, earnedFood, grownPoints, moodOf, pantry, petLevel, petStatus } from '../src/petCare';
import { episodes, mocks } from '../src/b2';

const ep = episodes[0], ep2 = episodes[1], mock = mocks[0];
const p = {
  b2: { start: '2026-12-01', eps: { [ep.id]: { done: '2026-12-01', best: 90 }, [ep2.id]: { done: '2026-12-02', best: 50 }, [mock.id]: { done: '2026-12-02', best: 85 } } },
  days: { '2026-12-02': { xp: 0, done: ['clip-abcdefghijk', 'clip-abcdefghijk', `b2-${ep.id}`] } },
  placement: [{ date: '2026-12-03', score: 47, level: 'B1' as const, skills: { grammar: 1, vocab: 1, reading: 1, listening: 1 }, n: 40, minutes: 30 }],
  pet: { ate: [] as string[] },
};
const food = earnedFood(p);
assert.equal(food.length, 5, 'one dish per finished lesson, mock, clip and test, with no duplicate for a clip done twice');
assert.deepEqual(food.map((f) => f.pts).sort(), [1, 1, 2, 3, 6].sort(), '80%+ earns double, mocks are cakes, tests are pies');
assert.equal(pantry(p).length, 5, 'nothing eaten yet');
assert.equal(grownPoints(p), 0);

const fed = { ...p, pet: { ate: food.map((f) => f.id), lastFed: '2026-12-03' } };
assert.equal(pantry(fed).length, 0, 'eaten dishes leave the pantry');
assert.equal(grownPoints(fed), 13, 'points come from what was eaten');
assert.equal(petLevel(13).level, 3, '13 points reach level 3');
assert.ok(PET_LEVELS.every((l, i) => !i || l.need > PET_LEVELS[i - 1].need), 'each level needs more points');
assert.equal(PET_LEVELS.length, 25);
const all = episodes.length * 2 + mocks.length * 6;
assert.ok(PET_LEVELS.at(-1)!.need < all, `the top level is reachable by finishing the course (${PET_LEVELS.at(-1)!.need} < ${all})`);
assert.equal(petLevel(10_000).next, undefined, 'no level after the last');

assert.equal(moodOf(fed.pet, 0, '2026-12-03'), 'happy');
assert.equal(moodOf(fed.pet, 3, '2026-12-05'), 'ok');
assert.equal(moodOf(fed.pet, 3, '2026-12-09'), 'hungry');
assert.equal(moodOf(undefined, 0, '2026-12-09'), 'ok', 'a brand-new pet with nothing earned is not hungry');

// petStatus: happy when played/fed today, hungry on day-0 fresh or 1 missed day, crying after 2+ days or neglected pantry
assert.equal(petStatus({ ...p, days: { '2026-12-09': { xp: 10, done: ['mini-snack'] } } }, '2026-12-09').mood, 'happy');
assert.equal(petStatus({ ...p, days: {}, pet: { ate: [], lastFed: '2026-12-09' } }, '2026-12-09').mood, 'happy');
const fresh = petStatus({ days: {}, pet: { ate: [] } }, '2026-12-09');
assert.equal(fresh.mood, 'hungry', 'brand-new day-0 user waiting for first meal is gently hungry, not crying');
assert.equal(fresh.daysMissed, 0);
assert.equal(fresh.needsCare, true);
const hungry = petStatus({ ...p, days: { '2026-12-08': { xp: 10, done: ['mini-snack'] } }, pet: { ate: [] } }, '2026-12-09');
assert.equal(hungry.mood, 'hungry');
assert.equal(hungry.daysMissed, 1);
assert.equal(hungry.needsCare, true);
const crying = petStatus({ ...p, days: { '2026-12-05': { xp: 10, done: ['mini-snack'] } }, pet: { ate: [] } }, '2026-12-09');
assert.equal(crying.mood, 'crying');
assert.equal(crying.daysMissed, 4);
assert.equal(crying.needsCare, true);
assert.equal(petStatus({ ...p, days: {}, pet: { ate: [] } }, '2026-12-09').mood, 'crying', 'unfed pantry dishes left waiting triggers crying');
console.log('pet tests passed');
