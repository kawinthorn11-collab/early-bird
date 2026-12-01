import assert from 'node:assert/strict';
import { christmasOn, seasonYear } from '../src/season';

assert.equal(christmasOn('auto', new Date('2026-11-30T16:59:00Z')), false, '30 Nov 23:59 Bangkok is not yet Christmas');
assert.equal(christmasOn('auto', new Date('2026-11-30T17:00:00Z')), true, '1 Dec 00:00 Bangkok starts the season');
assert.equal(christmasOn('auto', new Date('2027-01-06T12:00:00Z')), true, '6 Jan is the last day');
assert.equal(christmasOn('auto', new Date('2027-01-06T17:00:00Z')), false, '7 Jan Bangkok ends it');
assert.equal(christmasOn('off', new Date('2026-12-25T05:00:00Z')), false);
assert.equal(christmasOn('on', new Date('2026-07-01T05:00:00Z')), true);
assert.equal(seasonYear(new Date('2026-12-10T05:00:00Z')), 2026);
assert.equal(seasonYear(new Date('2027-01-03T05:00:00Z')), 2026, 'early January belongs to the season that began in December');
assert.equal(seasonYear(new Date('2026-12-31T20:00:00Z')), 2026, '1 Jan 03:00 Bangkok is still the 2026 season even on a device west of Bangkok');
console.log('season tests passed');
