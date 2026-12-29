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

import { campusClock, classWeek, hasTimetable } from '../src/timetable';
import { weekCalendar } from '../src/weekCalendar';

assert.deepEqual(campusClock(new Date('2027-06-07T17:00Z')),{date:'2027-06-08',time:'00:00'});
assert.deepEqual(campusClock(new Date('2027-06-08T07:30Z')),{date:'2027-06-08',time:'14:30'});
assert.deepEqual(['1/1','1/2','2'].filter(hasTimetable),['1/1']);
const startWeek=classWeek(term,'2026-12-29');
assert.deepEqual([startWeek.n,startWeek.count,startWeek.from,startWeek.to],[1,8,'2027-06-07','2027-06-13']);
assert.deepEqual(startWeek.sessions.map(x=>x.slot.room),['RA4-303','RA4-307','RA4-406','RA4-406']);
assert.deepEqual(classWeek(term,'2027-06-13'),startWeek);
assert.equal(classWeek(term,'2027-06-14').n,2);
assert.equal(classWeek(term,'2028-06-08').n,8);
assert.equal(classWeek(term,'2028-06-08').to,'2027-07-31');
const edit={start:'2027-06-09',end:'2027-06-10'};
assert.deepEqual(classWeek(edit,'2027-06-08').sessions.map(x=>x.date),['2027-06-09','2027-06-10','2027-06-10']);
assert.equal(classWeek({start:'2027-06-07',end:'2027-06-07'},'2027-06-08').sessions.length,0);
assert.equal(nextClass('2027-06-10','11:00',term)?.slot.start,'14:30');
assert.equal(nextClass('2027-06-10','16:50',term)?.date,'2027-06-15');
const file=weekCalendar(startWeek.sessions,()=>'เทคนิคการเรียนรู้เพื่อชีวิต, English; class\n2',new Date('2026-12-29T12:00:00Z'));
assert.ok(file.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
const unfolded=file.replace(/\r\n /g,'');
assert.ok(unfolded.includes('DTSTART:20270608T073000Z\r\nDTEND:20270608T095000Z'));
assert.ok(unfolded.includes('DTSTART:20270610T014000Z\r\nDTEND:20270610T040000Z'));
assert.equal(new Set(unfolded.match(/UID:.+/g)).size,4);
assert.equal(unfolded.match(/STATUS:TENTATIVE/g)?.length,4);
assert.ok(unfolded.includes('เทคนิคการเรียนรู้เพื่อชีวิต\\, English\\; class\\n2'));
assert.equal(file.endsWith('END:VCALENDAR\r\n'),true);
console.log('timetable tests passed');
