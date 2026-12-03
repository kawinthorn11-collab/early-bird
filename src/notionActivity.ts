// Everything the learner has finished, as rows for the Notion log. Derived from progress every time, so nothing done
// in the app is missed and each activity has one stable key; progress remembers which keys Notion already has.
import { episodeById, mockById } from './b2';
import { PATH } from './path';
import { clipById, KINDS } from './clips';
import { PET_LEVELS, grownPoints, petLevel } from './petCare';
import type { ISODate } from './dates';
import type { Progress } from './types';

export const ACTIVITY_KINDS = ['บทเรียน', 'ข้อสอบจำลอง', 'คลิปฝึก', 'วัดระดับ', 'TOEIC', 'สัตว์เลี้ยง'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];
export type Activity = { key: string; kind: ActivityKind; title: string; date: ISODate; score?: number; level?: string; day?: number; detail?: string };

export function activitiesOf(p: Progress, animal?: string): Activity[] {
  const out: Activity[] = [];
  for (const [id, r] of Object.entries(p.b2?.eps ?? {})) {
    const ep = episodeById(id), mock = ep ? null : mockById(id), day = PATH.find((s) => s.id === id)?.day;
    if (ep) out.push({ key: `ep:${id}`, kind: 'บทเรียน', title: ep.title_th, date: r.done, score: r.best, level: ep.level, day });
    else if (mock) out.push({ key: `mock:${id}`, kind: 'ข้อสอบจำลอง', title: mock.title_th, date: r.done, score: r.best, day });
  }
  for (const [date, d] of Object.entries(p.days)) for (const k of d.done) {
    if (!k.startsWith('clip-')) continue;
    const c = clipById(k.slice(5));
    if (c) out.push({ key: `clip:${c.id}`, kind: 'คลิปฝึก', title: c.title_th, date, level: c.level, detail: `${KINDS[c.kind].th} · ${c.channel} · ${c.minutes} นาที` });
  }
  (p.placement ?? []).forEach((r, i) => out.push({
    key: `test:${r.date}:${i}`, kind: 'วัดระดับ', title: `แบบทดสอบวัดระดับ ครั้งที่ ${i + 1}`, date: r.date, score: r.score, level: r.level,
    detail: `${r.level} · ${r.score}/100 · ไวยากรณ์ ${r.skills.grammar} คำศัพท์ ${r.skills.vocab} อ่าน ${r.skills.reading} ฟัง ${r.skills.listening}`,
  }));
  (p.toeic ?? []).forEach((r, i) => out.push({
    key: `toeic:${r.test}:${r.date}:${i}`, kind: 'TOEIC', date: r.date,
    title: `TOEIC ${r.test.toUpperCase()} ${r.mode === 'full' ? 'เต็มชุด' : r.mode === 'listening' ? 'Listening' : 'Reading'}`,
    score: r.total != null ? Math.round(r.total / 9.9) : Math.round(((r.listening ?? r.reading ?? 0) / 495) * 100),
    detail: [r.listening != null && `Listening ${r.listening}`, r.reading != null && `Reading ${r.reading}`, r.total != null && `รวม ${r.total}/990`].filter(Boolean).join(' · '),
  }));
  const lv = petLevel(grownPoints(p));
  // only the level reached most recently: its date is the feeding that reached it, which earlier levels no longer have
  if (p.pet?.lastFed && lv.level > 1) out.push({
    key: `pet:L${lv.level}`, kind: 'สัตว์เลี้ยง', date: p.pet.lastFed, title: `${p.pet.name || animal || 'สัตว์เลี้ยง'} ขึ้นเลเวล ${lv.level}`, detail: `${lv.stage} · รางวัล: ${PET_LEVELS[lv.level - 1].reward.th}`,
  });
  // a clip redone on another day is one activity, dated the first time it was finished
  const first = new Map<string, Activity>();
  for (const a of out.sort((x, y) => x.date.localeCompare(y.date) || x.key.localeCompare(y.key))) if (!first.has(a.key)) first.set(a.key, a);
  return [...first.values()];
}

/** What Notion does not have yet, oldest first. */
export const unlogged = (p: Progress, animal?: string) => { const done = new Set(p.notionLogged); return activitiesOf(p, animal).filter((a) => !done.has(a.key)); };
