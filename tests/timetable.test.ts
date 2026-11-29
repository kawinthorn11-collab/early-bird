import assert from 'node:assert/strict';
import { nextClass, classesOf } from '../src/timetable';

const term = { start: '2027-06-07', end: '2027-07-31' };
// before the term: the first class is ENL181 on Tue 8 Jun 2027 (Mon 7 Jun has none)
assert.deepEqual(Object.values(pick(nextClass('2026-11-29', '10:00', term))), ['ENL181', '2027-06-08', '14:30']);
// Thursday 10 Jun 2027 at 12:00: the morning GE011 class is over, the afternoon one is next
assert.deepEqual(Object.values(pick(nextClass('2027-06-10', '12:00', term))), ['GE011', '2027-06-10', '14:30']);
// a class still running counts as next
assert.deepEqual(Object.values(pick(nextClass('2027-06-08', '15:00', term))), ['ENL181', '2027-06-08', '14:30']);
// after the last class of the term there is none
assert.equal(nextClass('2027-07-30', '18:00', term), null);
assert.equal(classesOf('GE011').length, 2);

function pick(x: ReturnType<typeof nextClass>) {
  assert.ok(x);
  return { code: x.slot.code, date: x.date, start: x.slot.start };
}
console.log('timetable tests passed');
