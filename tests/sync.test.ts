import assert from 'node:assert/strict';
import { MAX_ATTEMPTS, fingerprint, mergeProgress, mergeSettings, pickSynced } from '../src/syncMerge';
import { emptyProgress, defaultSettings } from '../src/store';
import type { Progress } from '../src/types';

const base = (): Progress => ({ ...emptyProgress(), createdAt: 1000 });
// The phone studied lesson G01 on Monday; the Mac studied G02 on Tuesday and redid G01 better.
const phone: Progress = { ...base(), xp: 100, days: { '2026-12-01': { xp: 100, done: ['b2-G01'], min: 12 } },
  b2: { start: '2026-12-01', eps: { G01: { done: '2026-12-01', best: 70 } } }, vocab: [{ word: 'Apple', t: 1 }],
  attempts: [{ q: 'q1', s: 'x', ok: true, t: 5 }], pet: { ate: ['ep:G01'], lastFed: '2026-12-01', name: 'โมจิ' },
  placement: [{ date: '2026-12-01', score: 45, level: 'B1', skills: { grammar: 1, vocab: 1, reading: 1, listening: 1 }, n: 40, minutes: 30 }] };
const mac: Progress = { ...base(), createdAt: 900, xp: 80, days: { '2026-12-01': { xp: 10, done: ['clip-x'], min: 3 }, '2026-12-02': { xp: 70, done: ['b2-G02'] } },
  b2: { start: '2026-12-02', eps: { G01: { done: '2026-12-02', best: 95 }, G02: { done: '2026-12-02', best: 80 } } }, vocab: [{ word: 'apple', t: 9 }, { word: 'pear', t: 3 }],
  attempts: [{ q: 'q1', s: 'x', ok: true, t: 5 }, { q: 'q2', s: 'x', ok: false, t: 6 }], pet: { ate: ['ep:G02'], lastFed: '2026-12-02' } };

const m = mergeProgress(phone, mac);
assert.deepEqual(Object.keys(m.b2!.eps).sort(), ['G01', 'G02'], 'lessons from both devices count');
assert.deepEqual(m.b2!.eps.G01, { done: '2026-12-01', best: 95 }, 'the first finish date and the best score');
assert.equal(m.b2!.start, '2026-12-01');
assert.deepEqual(m.days['2026-12-01'], { xp: 100, done: ['b2-G01', 'clip-x'], min: 12 }, 'a day keeps everything done on it on any device');
assert.ok(m.days['2026-12-02'], 'days only one device saw are kept');
assert.equal(m.xp, 170, 'XP covers every day studied');
assert.equal(m.createdAt, 900);
assert.equal(m.attempts.length, 2, 'the same answer is not counted twice');
assert.deepEqual(m.vocab.map((v) => v.word).sort(), ['apple', 'pear'], 'one entry per word');
assert.deepEqual(m.pet, { ate: ['ep:G01', 'ep:G02'], lastFed: '2026-12-02', name: 'โมจิ' }, 'the pet keeps every meal and its name');
assert.equal(m.placement!.length, 1);

assert.equal(fingerprint(mergeProgress(m, m)), fingerprint(m), 'merging a record with itself changes nothing');
assert.equal(fingerprint(mergeProgress(m, phone)), fingerprint(m), 'merging in an older copy changes nothing');
const n = mergeProgress(mac, phone);
for (const k of ['xp', 'days', 'b2', 'pet', 'attempts', 'createdAt'] as const) assert.equal(fingerprint(n[k]), fingerprint(m[k]), `${k} does not depend on which device merges`);
assert.equal(fingerprint(mergeProgress(base(), base())), fingerprint(base()), 'two empty records stay empty');

const many = { ...base(), attempts: Array.from({ length: MAX_ATTEMPTS + 50 }, (_, t) => ({ q: 'q', s: 's', ok: true, t })) };
const trimmed = mergeProgress(many, base());
assert.equal(trimmed.attempts.length, MAX_ATTEMPTS);
assert.equal(trimmed.attempts[0].t, 50, 'the oldest attempts are dropped first');
assert.ok(JSON.stringify(trimmed).length < 900_000, 'a full record fits in one Firestore document');

const s = { ...defaultSettings(), name: 'พีท', avatar: 'husky', theme: 'dark' as const, me: { university: 'BU', major: 'EN', year: '1', goal: 'B2' } };
const synced = pickSynced(s);
assert.equal(synced.name, 'พีท'); assert.equal(synced.avatar, 'husky');
assert.ok(!('me' in synced) && !('theme' in synced) && !('music' in synced), 'private details and device choices stay on the device');
const fresh = defaultSettings();
assert.equal(mergeSettings(fresh, 0, synced, 5).avatar, 'husky', 'a new device takes the account settings');
assert.equal(mergeSettings({ ...s, avatar: 'cat' }, 9, synced, 5).avatar, 'cat', 'a newer change on this device wins');
assert.equal(mergeSettings(fresh, 0, synced, 5).theme, fresh.theme, 'device choices are untouched');
console.log('sync tests passed');
