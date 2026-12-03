import assert from 'node:assert/strict';
import { activitiesOf, unlogged } from '../src/notionActivity';
import { mergeProgress } from '../src/syncMerge';
import { emptyProgress } from '../src/store';
import { episodes, mocks } from '../src/b2';
import { CLIPS } from '../src/clips';
import type { Progress } from '../src/types';

const ep = episodes[0], mock = mocks[0], clip = CLIPS[0];
const p: Progress = {
  ...emptyProgress(),
  b2: { start: '2026-11-30', eps: { [ep.id]: { done: '2026-11-30', best: 90 }, [mock.id]: { done: '2026-12-02', best: 70 } } },
  days: { '2026-12-01': { xp: 0, done: [`clip-${clip.id}`] }, '2026-12-03': { xp: 0, done: [`clip-${clip.id}`] } },
  placement: [{ date: '2026-12-03', score: 47, level: 'B1', skills: { grammar: 40, vocab: 50, reading: 45, listening: 52 }, n: 40, minutes: 31 }],
  toeic: [{ test: 't1', date: '2026-12-04', mode: 'full', listening: 350, reading: 300, total: 650, parts: {}, minutes: 118 }],
};
const all = activitiesOf(p, 'ไซบีเรียน');
assert.deepEqual(all.map((a) => a.kind), ['บทเรียน', 'คลิปฝึก', 'ข้อสอบจำลอง', 'วัดระดับ', 'TOEIC'], 'every kind of finished work, oldest first');
assert.equal(all.filter((a) => a.kind === 'คลิปฝึก').length, 1, 'a clip redone on another day is one activity');
assert.equal(all[0].date, '2026-11-30', 'each activity keeps the day it was done');
assert.match(all.find((a) => a.kind === 'TOEIC')!.detail!, /Listening 350 · Reading 300 · รวม 650\/990/);
assert.equal(new Set(all.map((a) => a.key)).size, all.length, 'keys are unique');

assert.equal(unlogged({ ...p, notionLogged: all.slice(0, 2).map((a) => a.key) }).length, all.length - 2, 'logged activities are skipped');
const phone = { ...p, notionLogged: [all[0].key] }, mac = { ...p, notionLogged: [all[1].key] };
assert.equal(unlogged(mergeProgress(phone, mac)).length, all.length - 2, 'what either device logged is skipped after syncing');
console.log('notion activity tests passed');
