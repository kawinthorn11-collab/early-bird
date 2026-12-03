import assert from 'node:assert/strict';
import { PATH, todayOf } from '../src/path';
import { episodes, mocks } from '../src/b2';

assert.equal(PATH.length, episodes.length + mocks.length, 'every lesson and mock is on the path once');
assert.equal(new Set(PATH.map((s) => s.id)).size, PATH.length);
assert.deepEqual(PATH.map((s) => s.day), PATH.map((_, i) => i + 1), 'days count 1, 2, 3 without gaps');
assert.equal(PATH[0].id, episodes[0].id, 'day 1 is the first lesson of week 1');

const D = '2027-01-10';
const fresh = todayOf({}, D);
assert.deepEqual([fresh.now.day, fresh.doneToday, fresh.next?.day, fresh.doneCount], [1, false, 2, 0], 'new learner starts at day 1');

const yesterday = todayOf({ b2: { start: D, eps: { [PATH[0].id]: { done: '2027-01-09', best: 80 } } } }, D);
assert.deepEqual([yesterday.now.day, yesterday.doneToday, yesterday.next?.day], [2, false, 3], 'finished yesterday: today is the next day');

const doneNow = todayOf({ b2: { start: D, eps: { [PATH[0].id]: { done: D, best: 80 } } } }, D);
assert.deepEqual([doneNow.now.day, doneNow.doneToday, doneNow.next?.day], [1, true, 2], 'finished today: today stays done, tomorrow is day 2');

const skipped = todayOf({ b2: { start: D, eps: { [PATH[1].id]: { done: '2027-01-09', best: 80 } } } }, D);
assert.equal(skipped.now.day, 1, 'an unfinished earlier day comes first');

const all = Object.fromEntries(PATH.map((s) => [s.id, { done: '2027-01-01', best: 90 }]));
const end = todayOf({ b2: { start: D, eps: all } }, D);
assert.deepEqual([end.doneToday, end.next, end.doneCount], [true, undefined, PATH.length], 'whole path finished');
console.log('path tests passed');
