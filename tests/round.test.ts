import assert from 'node:assert/strict';
import { currentProgress, emptyProgress, STUDY_ROUND, ROUND_PREFIX } from '../src/freshStart';
import { mergeProgress, mergeSettings } from '../src/syncMerge';
import { level, markDone, addXp, defaultSettings } from '../src/store';
import { petLevel, grownPoints, pantry, earnedFood } from '../src/petCare';
import { studyStreak } from '../src/streak';
import { ROUND_LAUNCH, visibleProfile } from '../src/friendsApi';
import { packSync, unpackSync } from '../src/syncFormat';
import type { Progress } from '../src/types';

const old: Progress = {
  ...emptyProgress(), xp: 3456, createdAt: 10, days: { '2026-12-10': { done: ['clip-hello', 'game-match'], xp: 50, min: 10 } },
  attempts: [{ q: 'q', s: 'quiz', t: 1, ok: false }], vocab: [{ word: 'hello', t: 1 }],
  b2: { start: '2026-12-09', eps: { G01: { done: '2026-12-09', best: 98 }, G02: { done: '2026-12-10', best: 90 } } },
  books: { '0450': { read: [1], page: 2, at: 1 } }, games: { match: { plays: 2, best: 5 } },
  practice: { shift: { date: '2026-12-10', response: 'ok', spoken: true, label: 'a', at: 40 } },
  speak: { sessions: [1,2,3,4,5], interviews: 10 },
  pet: { name: 'Sage', lastFed: '2026-12-10', ate: ['ep:G01', 'ep:G02', 'clip:hello'] }
};
delete old.round;
const clean = currentProgress(old);
const fromRound2 = currentProgress({ ...old, round: 2 });
assert.equal(fromRound2.round, STUDY_ROUND);
assert.equal(fromRound2.xp, 0);
assert.equal(Object.keys(fromRound2.days).length, 0);
assert.equal(fromRound2.pet?.name, old.pet?.name);
assert.equal(grownPoints(fromRound2), grownPoints(old));
assert.equal(mergeSettings(defaultSettings(),0,{avatar:'cat'},0).avatar,'cat');
assert.equal(mergeSettings({...defaultSettings(), avatar:'husky'},7,{avatar:'cat'},5).avatar,'husky');
assert.equal(clean.round, STUDY_ROUND);
assert.deepEqual({ ...clean, pet: undefined, createdAt: 0 }, { ...emptyProgress(), pet: undefined, createdAt: 0 });
assert.equal(level(clean.xp), 1);
assert.equal(studyStreak(clean).current, 0);
assert.equal(clean.pet?.name, old.pet?.name);
assert.equal(clean.pet?.lastFed, old.pet?.lastFed);
assert.ok(grownPoints(old) >= 5);
assert.deepEqual(petLevel(grownPoints(clean)), petLevel(grownPoints(old)));
const inventory = (p: Progress) => pantry(p).map(({id, ...f}) => f);
assert.deepEqual(inventory(clean), inventory(old));
assert.equal(currentProgress(clean), clean);
assert.equal(earnedFood(currentProgress({...old,pet:undefined})).length, earnedFood(old).length);
const local = structuredClone(clean);
markDone(local,'first');
addXp(local, 10);
local.b2 = { start:'2026-12-20', eps:{ G01: {done:'2026-12-20',best:87} } };
for (const merged of [mergeProgress(old, local), mergeProgress(local, old), mergeProgress(local, local)]) {
  assert.equal(merged.xp,10);
  assert.equal(merged.attempts.length,0);
  assert.equal(grownPoints(merged),5);
  assert.equal(earnedFood(merged).length,earnedFood(old).length + 1);
  assert.ok(pantry(merged).some(d => d.id === 'ep:G01'));
  assert.deepEqual(Object.keys(merged.b2!.eps),['G01']);
}
const phone = structuredClone(old);
phone.b2!.eps.G01.best = 61;
phone.pet!.ate = ['game-match:2026-12-10'];
assert.equal(grownPoints(mergeProgress(phone, old)), 6);
assert.equal(pantry(mergeProgress(old,phone)).length, 0);
const profile = { xp:99, week:3, streak:2, cefr:'B1', petName:'Sage', petLevel:7, code:'MAGPIE', name:'A', avatar:'cat' };
assert.deepEqual(visibleProfile(profile, ROUND_LAUNCH-1), { ...profile, xp:0, week:0, streak:0, cefr:'' });
assert.equal(visibleProfile(profile, ROUND_LAUNCH+1).xp,99);
const stored = ROUND_PREFIX + await packSync({p: local});
await assert.rejects(() => unpackSync(stored)); // a pre-reset app build must not re-merge old scores
assert.deepEqual(await unpackSync(stored.slice(ROUND_PREFIX.length)), {p:local});
console.log('one-time study reset, pet meals, old devices, friend scores and backup round trips passed');
