// Road to B2: a 52-week A2→B2 course of narrated, animated episodes (grammar, conversation, TOEIC, IELTS),
// mock tests with answer keys, and an A4 summary sheet per episode (public/sheets/<id>.pdf, made by scripts/make-sheets.mjs).
import type { Voice } from './audio';
import type { MCQ } from './types';
import { addDays, daysBetween, todayISO, type ISODate } from './dates';

export type Track = 'grammar' | 'talk' | 'toeic' | 'ielts' | 'vocab' | 'sound' | 'slang';
export const TRACKS: Record<Track, { th: string; en: string }> = {
  grammar: { th: 'แกรมมาร์', en: 'Grammar' },
  talk: { th: 'พูดคุย', en: 'Conversation' },
  toeic: { th: 'TOEIC', en: 'TOEIC' },
  ielts: { th: 'IELTS', en: 'IELTS' },
  vocab: { th: 'คำศัพท์', en: 'Vocabulary' },
  sound: { th: 'ออกเสียงแบบอเมริกัน', en: 'American Pronunciation' },
  slang: { th: 'ภาษาวัยรุ่นอเมริกัน', en: 'Casual American English' },
};
export type Level = 'A2' | 'B1' | 'B2';

/** One question with its answer key. `a` is the index of the right option. */
export type Q = { q: string; o: string[]; a: number; why: string };

type SceneBase = { head?: string; say: string[] };
export type Scene = SceneBase & (
  | { k: 'title'; big: string; sub?: string }
  | { k: 'points'; items: string[] }
  | { k: 'formula'; rows: [label: string, pattern: string][] }
  /** English sentences read aloud after the narration; `v` picks the reading voice. */
  | { k: 'examples'; items: [en: string, th: string][]; v?: Voice }
  /** Marks on a 0-100 line where 60 is "now". `to` makes a span. */
  | { k: 'timeline'; marks: { label: string; at: number; to?: number }[] }
  | { k: 'compare'; a: { title: string; items: string[] }; b: { title: string; items: string[] } }
  | { k: 'fix'; items: [wrong: string, right: string, why: string][] }
  | { k: 'dialogue'; cast: { name: string; v: Voice }[]; turns: [who: number, en: string, th: string][] }
  | { k: 'chart'; kind: 'bar' | 'line'; labels: string[]; series: { name: string; data: number[] }[]; unit?: string }
  | { k: 'exam'; q: string; o: string[]; a: number; why: string }
  | { k: 'tip'; text: string }
);

export type Episode = {
  id: string; week: number; level: Level; track: Track;
  title_th: string; title_en: string; goal_th: string;
  scenes: Scene[];
  quiz: Q[];
  /** Extra notes printed on the A4 sheet only. */
  notes?: { h: string; items: string[] }[];
};

export type MockSection = {
  title: string; how_th: string;
  passage?: string;
  /** Listening script: [voice, text] lines played in order. */
  audio?: [Voice, string][];
  qs: Q[];
  /** Writing or speaking task: no auto-marking, a model answer and a checklist instead. */
  task?: { prompt: string; model: string; check_th: string[] };
};
export type Mock = { id: string; week: number; exam: 'checkpoint' | 'toeic' | 'ielts' | 'final'; title_th: string; minutes: number; intro_th: string; sections: MockSection[] };

const pick = <T,>(mods: Record<string, unknown>) => Object.keys(mods).sort().map((k) => (mods[k] as { default: T }).default);
// shortcut: every episode is bundled eagerly (~0.4 MB raw, ~0.1 MB gzip); split per route if the course grows much past 52 weeks
// some weeks hold two episodes (a main lesson plus a pronunciation or casual-English one)
export const episodes: Episode[] = pick<Episode>(import.meta.glob('../content/b2/episodes/*.json', { eager: true })).sort((a, b) => a.week - b.week || a.id.localeCompare(b.id));
export const mocks: Mock[] = pick<Mock>(import.meta.glob('../content/b2/mocks/*.json', { eager: true })).sort((a, b) => a.week - b.week);
export const episodeById = (id: string) => episodes.find((e) => e.id === id);
export const mockById = (id: string) => mocks.find((m) => m.id === id);

export const PHASES: { level: Level | 'B1+'; from: number; to: number; th: string }[] = [
  { level: 'A2', from: 1, to: 13, th: 'ปูพื้นให้แน่น' },
  { level: 'B1', from: 14, to: 26, th: 'เล่าเรื่องได้ คุยได้ยาวขึ้น' },
  { level: 'B1+', from: 27, to: 39, th: 'ใช้ในงานและข้อสอบ' },
  { level: 'B2', from: 40, to: 52, th: 'คิดเป็นภาษาอังกฤษ เขียนเรียงความได้' },
];

/** Course week for today (1-52), counted from the day the course was started. */
export const weekOf = (start: ISODate, today: ISODate = todayISO()) => Math.min(52, Math.max(1, Math.floor(daysBetween(start, today) / 7) + 1));
export const weekStart = (start: ISODate, week: number) => addDays(start, (week - 1) * 7);

export const asMCQ = (q: Q, id: string, skill: string): MCQ => ({
  id, skill, difficulty: 2, stem: q.q, options: q.o, answer: q.a, explanation_th: q.why, why_wrong: q.o.map(() => null),
});

/* ---------- playback: an episode is a flat list of voice lines ---------- */
export type Step = { scene: number; v: Voice; alt?: Voice; t: string; lang: 'th' | 'en'; sub?: string; who?: number; reveal: number };
export type Gender = 'male' | 'female';
/** Male pack: Thai narrator Ake + young American Liam. Female pack: Thai narrator Mali + the voice each scene was written for. */
const narrator = (g: Gender): [Voice, Voice] => (g === 'male' ? ['ake', 'guide'] : ['guide', 'ake']);
export const exampleVoice = (s: { v?: Voice }, g: Gender): [Voice, Voice] => (g === 'male' ? ['liam', s.v ?? 'reader'] : [s.v ?? 'reader', 'liam']);

const itemCount = (s: Scene) =>
  s.k === 'points' ? s.items.length : s.k === 'formula' ? s.rows.length : s.k === 'timeline' ? s.marks.length
    : s.k === 'fix' ? s.items.length : s.k === 'compare' ? 2 : 1;

export function stepsOf(ep: Pick<Episode, 'scenes'>, g: Gender = 'male'): Step[] {
  const [nv, nalt] = narrator(g);
  return ep.scenes.flatMap((s, scene): Step[] => {
    const n = s.say.length;
    if (s.k === 'examples') return [
      ...s.say.map((t) => ({ scene, v: nv, alt: nalt, t, lang: 'th' as const, reveal: 0 })),
      ...s.items.map(([en, th], i) => ({ scene, v: exampleVoice(s, g)[0], alt: exampleVoice(s, g)[1], t: en.replace(/\*\*/g, ''), lang: 'en' as const, sub: th, reveal: i + 1 })),
    ];
    if (s.k === 'dialogue') return [
      ...s.say.map((t) => ({ scene, v: nv, alt: nalt, t, lang: 'th' as const, reveal: 0 })),
      ...s.turns.map(([who, en, th], i) => ({ scene, v: s.cast[who].v, t: en, lang: 'en' as const, sub: th, who, reveal: i + 1 })),
    ];
    const items = itemCount(s);
    return s.say.map((t, i) => ({
      scene, v: nv, alt: nalt, t, lang: 'th' as const,
      reveal: s.k === 'exam' ? (i === n - 1 ? 1 : 0) : Math.ceil(((i + 1) / n) * items),
    }));
  });
}

/** Every voice line of a mock test's listening sections, in order. */
export const mockLines = (m: Mock) => m.sections.flatMap((s) => s.audio ?? []);
