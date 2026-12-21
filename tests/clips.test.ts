import assert from 'node:assert/strict';
import { CLIPS, clipsForDay, clipDone, clipKey } from '../src/clips';

assert.ok(CLIPS.length >= 30, `a real library of clips, got ${CLIPS.length}`);
for (const kind of ['shadow', 'teach', 'song'] as const) assert.ok(CLIPS.some((c) => c.kind === kind), `has ${kind} clips`);

for (const c of CLIPS) {
  assert.match(c.id, /^[\w-]{11}$/, `${c.id} is a YouTube id`);
  assert.ok(c.cuts.length >= 3 && c.cuts.every((t, i) => !i || t > c.cuts[i - 1]), `${c.id} pauses are in time order`);
  assert.ok(c.sections.length >= 2 && c.sections.every((s, i) => s.detail_th.length >= 40 && (!i || s.at > c.sections[i - 1].at)), `${c.id} has detailed sections in order`);
  assert.ok(c.sections.at(-1)!.at < c.cuts.at(-1)! + 1, `${c.id} sections stay inside the clip`);
  if (c.kind === 'song') assert.ok(c.phrases.every((p) => p.en.split(/\s+/).length <= 2), `${c.id} quotes no lyric lines`);
}

const day1 = clipsForDay(1), day2 = clipsForDay(2);
assert.deepEqual(day1.map((c) => c.kind), ['shadow', 'teach', 'song'], 'each day gets one clip of each kind');
assert.notEqual(day1[0].id, day2[0].id, 'the next day brings a different shadowing clip');
assert.equal(day1[0].level, 'A2', 'the first day starts with an easy clip');

const p = { days: { '2026-12-03': { xp: 0, done: [clipKey(day1[0].id)] } } };
assert.ok(clipDone(p, day1[0].id, '2026-12-03') && !clipDone(p, day1[0].id, '2026-12-04') && clipDone(p, day1[0].id), 'a finished clip counts on its day and in total');
console.log('clips tests passed');

const { summaries }=await import('../src/clipIndex');
assert.deepEqual(summaries,CLIPS.map(({id,title_th,kind,channel,level,minutes})=>({id,title_th,kind,channel,level,minutes})));
