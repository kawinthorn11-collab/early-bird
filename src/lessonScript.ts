// Road to B2: a 52-week A2→B2 course of narrated, animated episodes (grammar, conversation, TOEIC, IELTS),
// mock tests with answer keys, and an A4 summary sheet per episode (public/sheets/<id>.pdf, made by scripts/make-sheets.mjs).
import type { Voice } from './audio';
import type { MCQ } from './types';
import { addDays, daysBetween, todayISO, type ISODate } from './dates';

import type { Track } from './lessonTracks';
export { TRACKS, type Track } from './lessonTracks';
export type Level = 'A2' | 'B1' | 'B2' | 'C1';

/** One question with its answer key. `a` is the index of the right option. */
export type Q = {
  q: string; o: string[]; a: number; why: string;
  /** Optional teaching material. Scene indices are zero-based. Answers are shown only after a choice. */
  refs?: number[]; hear?: string; coach?: string; traps?: (string | null)[];
};

/** `say`: narration lines (English for intensive lessons); `th`: the Thai subtitle for each line. */
type SceneBase = { head?: string; say: string[]; th?: string[] };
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

export type SceneTopic = 'work'|'life'|'travel'|'study';
type ScriptedRole = {
  head:string;
  cast:[{name:string;v:Voice},{name:string;v:Voice}];
  lines:[string,string,string,string];
};
/** An added conversation is a drill only. With no lines, use the corresponding original dialogue. */
/** The evidence turn is one-based, matching its recording and the number in the player. */
export type SceneQuestion = {question:string; options:[string,string,string]; answer:number; turn:number; note:string; focus:string; meaning:string};
export type Rehearsal = {topic:SceneTopic; goal:string; extra:string; answer:string; listenFor:SceneQuestion} &
  (ScriptedRole | {lines?:never;head?:never;cast?:never});

export type Episode = {
  id: string; week: number; level: Level; track: Track;
  title_th: string; title_en: string; goal_th: string;
  scenes: Scene[];
  rehearsals?: Rehearsal[];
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

// Intensive plan: B1+/B2 before term 1/1 opens (7 Jun 2027), C1 within the year.
export const PHASES: { level: string; from: number; to: number; th: string }[] = [
  { level: 'A2→B1', from: 1, to: 8, th: 'ปูพื้นเร่งรัด 5 บทต่อสัปดาห์' },
  { level: 'B1→B2', from: 9, to: 15, th: 'แกรมมาร์ B2 + เทคนิค TOEIC/IELTS' },
  { level: 'B2 Bootcamp', from: 16, to: 27, th: 'ติวสอบเข้ม ก่อนเปิดภาค 1/1' },
  { level: 'C1', from: 28, to: 52, th: 'ภาษาวิชาการ เขียน-พูดระดับสูง' },
];

/** Course week for today (1-52), counted from the day the course was started. */
export const weekOf = (start: ISODate, today: ISODate = todayISO()) => Math.min(52, Math.max(1, Math.floor(daysBetween(start, today) / 7) + 1));
export const weekStart = (start: ISODate, week: number) => addDays(start, (week - 1) * 7);

export const asMCQ = (q: Q, id: string, skill: string): MCQ => ({
  id, skill, difficulty: 2, stem: q.q, options: q.o, answer: q.a, explanation_th: q.why, why_wrong: q.o.map(() => null),
});

export type PracticeSource = Extract<Scene,{k:'points'|'examples'|'chart'|'dialogue'}>;
export type PracticeNote = {
  sources: PracticeSource[];
  example?: { text: string; src: string };
};
export function lessonQuestion(ep: Episode, index: number): MCQ {
  const q = ep.quiz[index];
  const item = asMCQ(q, ep.id + '-' + index, ep.title_en);
  const sources = (q.refs ?? []).map(i => ep.scenes[i]).filter((s): s is PracticeSource =>
    s?.k === 'points' || s?.k === 'dialogue' || s?.k === 'examples' || s?.k === 'chart');
  return {
    ...item, explanation_th: q.coach || q.why, why_wrong: q.traps ?? item.why_wrong,
    practice: { sources, example: q.hear ? { text: q.hear, src: 'denali/examples/' + ep.id + '-' + (index+1) + '.webm' } : undefined },
  };
}

/* ---------- playback: an episode is a flat list of voice lines ---------- */
export type Step = { scene: number; v: Voice; alt?: Voice; t: string; lang: 'th' | 'en'; sub?: string; who?: number; reveal: number };
const THAI = /[\u0E00-\u0E7F]/;
/** Male voices only: English narration by Liam (young American), examples by Will; lessons not yet rewritten in English keep Thai narration by Ake. */
const narrator = (t: string): [Voice, Voice, 'th' | 'en'] => (THAI.test(t) ? ['ake', 'liam', 'th'] : ['liam', 'will', 'en']);
export const exampleVoice = (s: { v?: Voice }): [Voice, Voice] => [s.v && s.v !== 'will' ? s.v : 'will', 'liam'];

const itemCount = (s: Scene) =>
  s.k === 'points' ? s.items.length : s.k === 'formula' ? s.rows.length : s.k === 'timeline' ? s.marks.length
    : s.k === 'fix' ? s.items.length : s.k === 'compare' ? 2 : 1;

/** Narration lines of a scene; English lines carry their Thai subtitle from `sub`. */
const say = (s: Scene, scene: number, reveal: (i: number) => number): Step[] => s.say.map((t, i) => {
  const [v, alt, lang] = narrator(t);
  return { scene, v, alt, t, lang, sub: s.th?.[i], reveal: reveal(i) };
});

export function stepsOf(ep: Pick<Episode, 'scenes'>): Step[] {
  return ep.scenes.flatMap((s, scene): Step[] => {
    const n = s.say.length;
    if (s.k === 'examples') return [
      ...say(s, scene, () => 0),
      ...s.items.map(([en, th], i) => ({ scene, v: exampleVoice(s)[0], alt: exampleVoice(s)[1], t: en.replace(/\*\*/g, ''), lang: 'en' as const, sub: th, reveal: i + 1 })),
    ];
    if (s.k === 'dialogue') return [
      ...say(s, scene, () => 0),
      ...s.turns.map(([who, en, th], i) => ({ scene, v: s.cast[who].v, t: en, lang: 'en' as const, sub: th, who, reveal: i + 1 })),
    ];
    const items = itemCount(s);
    return say(s, scene, (i) => (s.k === 'exam' ? (i === n - 1 ? 1 : 0) : Math.ceil(((i + 1) / n) * items)));
  });
}

/** Every voice line of a mock test's listening sections, in order. */
export const mockLines = (m: Mock) => m.sections.flatMap((s) => s.audio ?? []);
