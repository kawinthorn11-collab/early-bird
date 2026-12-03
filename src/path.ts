// One fixed learning path: every lesson and mock test in course order, one stop per study day.
import { episodes, mocks, TRACKS } from './b2';
import { todayISO, type ISODate } from './dates';
import type { Progress } from './types';

export type Stop = { day: number; id: string; kind: 'ep' | 'mock'; title: string; note: string; to: string };

export const PATH: Stop[] = [
  ...episodes.map((e) => ({ week: e.week, at: 0, id: e.id, kind: 'ep' as const, title: e.title_th, note: `${TRACKS[e.track].th} · ${e.level}`, to: `/ep/${e.id}` })),
  ...mocks.map((m) => ({ week: m.week, at: 1, id: m.id, kind: 'mock' as const, title: m.title_th, note: `ข้อสอบจำลอง · ${m.minutes} นาที`, to: `/mock/${m.id}` })),
]
  .sort((a, b) => a.week - b.week || a.at - b.at || a.id.localeCompare(b.id))
  .map(({ id, kind, title, note, to }, i) => ({ day: i + 1, id, kind, title, note, to }));

export type Today = { now: Stop; doneToday: boolean; next?: Stop; doneCount: number };

/** Today's stop is the first one not yet finished; once a stop is finished today, today is done and the next one waits for tomorrow. */
export function todayOf(p: Pick<Progress, 'b2'>, date: ISODate = todayISO()): Today {
  const done = p.b2?.eps ?? {};
  const open = PATH.filter((s) => !done[s.id]);
  const finished = PATH.filter((s) => done[s.id]?.done === date);
  const doneCount = PATH.length - open.length;
  if (finished.length) return { now: finished[finished.length - 1], doneToday: true, next: open[0], doneCount };
  if (!open.length) return { now: PATH[PATH.length - 1], doneToday: true, doneCount };
  return { now: open[0], doneToday: false, next: open[1], doneCount };
}
