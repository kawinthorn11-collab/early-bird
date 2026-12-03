import assert from 'node:assert/strict';
import { memberStats, bangkokDay } from '../src/adminStats';

const T = '2026-12-10';
const s = memberStats([
  { joined: '2026-12-10', lastActive: '2026-12-10', activeDays: 1 },
  { joined: '2026-12-10', lastActive: '2026-12-04', activeDays: 3 },
  { joined: '2026-12-01', lastActive: '2026-12-03', activeDays: 2 },
  { joined: '2026-10-01', lastActive: '2026-12-09', activeDays: 40 },
], T);
assert.equal(s.total, 4, 'every member counts');
assert.equal(s.newToday, 2);
assert.equal(s.active7, 3, 'active in the last 7 days means on or after 4 Dec');
assert.equal(s.byDay.length, 30);
assert.equal(s.byDay.at(-1)!.day, T);
assert.equal(s.byDay.find((d) => d.day === '2026-12-01')!.n, 1);
assert.equal(s.byDay.reduce((a, d) => a + d.n, 0), 3, 'joins older than 30 days are outside the chart');
assert.equal(bangkokDay(Date.UTC(2026, 11, 9, 18)), '2026-12-10', '01:00 in Bangkok is already the next day');
console.log('admin stats tests passed');
