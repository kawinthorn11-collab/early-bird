// A full TOEIC Listening & Reading practice test: the data (content/toeic/<test>/*.json), the listening audio
// timeline the app plays once like the real exam, and scoring. Items are original; the format follows the real test.
import type { ISODate } from './dates';

type Line = [string, string];
type Option3or4 = string[];
type Graphic = { title?: string; kind: 'table' | 'list'; rows: string[][] } | null;
type SetQ = { q: string; options: string[]; answer: number; why_th: string };
type P1 = { part: 1; n: number; photo: string; statements: Line[]; answer: number; why_th: string };
type P2 = { part: 2; n: number; q: Line; responses: Line[]; answer: number; why_th: string };
type P34 = { part: 3 | 4; set: number; n: number[]; talk?: string; lines: Line[]; graphic: Graphic; questions: SetQ[] };
type P5 = { part: 5; n: number; q: string; options: Option3or4; answer: number; why_th: string };
type P6 = { part: 6; set: number; kind: string; title: string; text: string; questions: { n: number; options: string[]; answer: number; why_th: string }[] };
type P7 = { part: 7; set: number; texts: { kind: string; title: string; body: string }[]; questions: (SetQ & { n: number })[] };
export type Block = P1 | P2 | P34 | P5 | P6 | P7;

/** One numbered question, whatever part it is in. `block` is the photo, conversation or passage it belongs to. */
export type Question = { n: number; part: number; q?: string; options: string[]; answer: number; why_th: string; block: Block };
export type Test = { id: string; title: string; blocks: Block[]; questions: Question[] };

const files = import.meta.glob<Block[]>('../content/toeic/*/*.json', { eager: true, import: 'default' });

export function buildTest(id: string, blocks: Block[]): Test {
  const questions: Question[] = [];
  for (const b of blocks) {
    if (b.part === 1) questions.push({ n: b.n, part: 1, options: ['A', 'B', 'C', 'D'], answer: b.answer, why_th: b.why_th, block: b });
    else if (b.part === 2) questions.push({ n: b.n, part: 2, options: ['A', 'B', 'C'], answer: b.answer, why_th: b.why_th, block: b });
    else if (b.part === 3 || b.part === 4) b.questions.forEach((q, i) => questions.push({ n: b.n[i], part: b.part, q: q.q, options: q.options, answer: q.answer, why_th: q.why_th, block: b }));
    else if (b.part === 5) questions.push({ n: b.n, part: 5, q: b.q, options: b.options, answer: b.answer, why_th: b.why_th, block: b });
    else if (b.part === 6) b.questions.forEach((q) => questions.push({ n: q.n, part: 6, options: q.options, answer: q.answer, why_th: q.why_th, block: b }));
    else if (b.part === 7) b.questions.forEach((q) => questions.push({ n: q.n, part: 7, q: q.q, options: q.options, answer: q.answer, why_th: q.why_th, block: b }));
  }
  questions.sort((a, b) => a.n - b.n);
  return { id, title: `TOEIC Practice Test ${id.replace(/\D/g, '')}`, blocks, questions };
}

export const TESTS: Test[] = Object.entries(
  Object.entries(files).reduce<Record<string, Block[]>>((acc, [path, blocks]) => { const id = path.split('/').at(-2)!; (acc[id] ??= []).push(...blocks); return acc; }, {}),
).map(([id, blocks]) => buildTest(id, blocks)).sort((a, b) => a.id.localeCompare(b.id));
export const testById = (id: string) => TESTS.find((t) => t.id === id);

/* ---------- the listening timeline ---------- */

export const NARRATOR = 'liam';
/** Seconds to answer: 5 after each Part 1 and 2 item, 8 after each Part 3 and 4 question, 12 when it needs the graphic. */
export const PAUSE = { short: 5, question: 8, graphic: 12, between: 2 };

export type Step = { say: Line } | { wait: number } | { show: number } | { part: number };
const LETTERS = ['A', 'B', 'C', 'D'];
const range = (n: number[]) => `Questions ${n[0]} through ${n[n.length - 1]}`;

/** Our own directions (the real test's wording belongs to ETS). */
const DIRECTIONS: Record<number, string> = {
  0: 'This is the Listening test. You will hear a variety of statements, questions, conversations, and talks recorded in English. The listening test will last about forty-five minutes. There are four parts. You must mark your answers on the answer sheet. Do not write your answers in the test book.',
  1: 'Part 1. For each question in this part, you will hear four statements about a picture. Choose the one statement that best describes what you see in the picture, and mark your answer. The statements will be spoken only one time, and they are not printed in your test book.',
  2: 'Part 2. You will hear a question or statement and three responses spoken in English. They will be spoken only one time and will not be printed in your test book. Select the best response to the question or statement, and mark your answer.',
  3: 'Part 3. You will hear some conversations between two or more people. You will be asked to answer three questions about what the speakers say in each conversation. Select the best response to each question, and mark your answer. The conversations will be spoken only one time and will not be printed in your test book.',
  4: 'Part 4. You will hear some talks given by a single speaker. You will be asked to answer three questions about what the speaker says in each talk. Select the best response to each question, and mark your answer. The talks will be spoken only one time and will not be printed in your test book.',
  5: 'This is the end of the Listening test. Turn to Part 5 in your test book.',
};

export function listeningScript(t: Test): Step[] {
  const s: Step[] = [{ say: [NARRATOR, DIRECTIONS[0]] }];
  const listening = t.blocks.filter((b): b is P1 | P2 | P34 => b.part <= 4).sort((a, b) => first(a) - first(b));
  let part = 0;
  for (const b of listening) {
    if (b.part !== part) { part = b.part; s.push({ part }, { say: [NARRATOR, DIRECTIONS[part]] }, { wait: PAUSE.between }); }
    if (b.part === 1 || b.part === 2) {
      s.push({ show: b.n }, { say: [NARRATOR, `Number ${b.n}.`] });
      if (b.part === 2) s.push({ say: b.q });
      const opts = b.part === 1 ? b.statements : b.responses;
      opts.forEach(([v, x], i) => s.push({ say: [v, `${LETTERS[i]}. ${x}`] }));
      s.push({ wait: PAUSE.short });
    } else {
      const who = new Set(b.lines.map(([v]) => v)).size;
      const what = b.part === 3 ? (who > 2 ? 'conversation with three speakers' : 'conversation') : (b.talk ?? 'talk');
      s.push({ show: b.n[0] }, { say: [NARRATOR, `${range(b.n)} refer to the following ${what}${b.graphic ? ' and graphic' : ''}.`] });
      b.lines.forEach((l) => s.push({ say: l }));
      b.questions.forEach((q, i) => s.push({ show: b.n[i] }, { say: [NARRATOR, `${b.n[i]}. ${q.q}`] }, { wait: /graphic/i.test(q.q) ? PAUSE.graphic : PAUSE.question }));
    }
  }
  s.push({ part: 5 }, { say: [NARRATOR, DIRECTIONS[5]] });
  return s;
}
const first = (b: P1 | P2 | P34) => (Array.isArray(b.n) ? b.n[0] : b.n);

/** Every spoken line of every test, for the voicing script. */
export const toeicLines = (): Line[] => TESTS.flatMap((t) => listeningScript(t).flatMap((x) => ('say' in x ? [x.say] : [])));

/* ---------- scoring ---------- */

/** ETS does not publish its raw-to-scaled tables, so these anchors are an estimate in the range test-prep books report. */
const L_TABLE: [number, number][] = [[0, 5], [10, 55], [20, 105], [30, 150], [40, 200], [50, 250], [60, 300], [70, 350], [80, 400], [90, 450], [96, 495], [100, 495]];
const R_TABLE: [number, number][] = [[0, 5], [10, 45], [20, 85], [30, 125], [40, 170], [50, 215], [60, 260], [70, 310], [80, 360], [90, 420], [97, 480], [100, 495]];
function scale(raw: number, table: [number, number][]) {
  const k = table.findIndex(([r]) => r >= raw);
  if (k <= 0) return table[0][1];
  const [r0, s0] = table[k - 1], [r1, s1] = table[k];
  return Math.round((s0 + ((s1 - s0) * (raw - r0)) / (r1 - r0)) / 5) * 5;
}
export const scaledListening = (raw: number) => scale(raw, L_TABLE);
export const scaledReading = (raw: number) => scale(raw, R_TABLE);

export type ToeicResult = {
  test: string; date: ISODate; mode: 'full' | 'listening' | 'reading';
  listening: number | null; reading: number | null; total: number | null;
  parts: Record<number, [number, number]>; minutes: number;
};
export type Answers = Record<number, number>;

export function scoreTest(t: Test, answers: Answers, mode: ToeicResult['mode'], date: ISODate, minutes: number): ToeicResult {
  const parts: Record<number, [number, number]> = {};
  for (const q of t.questions) {
    if ((mode === 'listening' && q.part > 4) || (mode === 'reading' && q.part < 5)) continue;
    const p = (parts[q.part] ??= [0, 0]);
    p[1]++; if (answers[q.n] === q.answer) p[0]++;
  }
  const raw = (lo: number, hi: number) => Object.entries(parts).filter(([k]) => +k >= lo && +k <= hi).reduce((n, [, [c]]) => n + c, 0);
  const listening = mode !== 'reading' ? scaledListening(raw(1, 4)) : null;
  const reading = mode !== 'listening' ? scaledReading(raw(5, 7)) : null;
  return { test: t.id, date, mode, listening, reading, total: listening != null && reading != null ? listening + reading : null, parts, minutes };
}

export const READING_MINUTES = 75;
export const PART_TH: Record<number, string> = {
  1: 'Part 1 รูปภาพ', 2: 'Part 2 คำถาม-คำตอบ', 3: 'Part 3 บทสนทนา', 4: 'Part 4 พูดคนเดียว',
  5: 'Part 5 เติมประโยค', 6: 'Part 6 เติมข้อความ', 7: 'Part 7 อ่านจับใจความ',
};
