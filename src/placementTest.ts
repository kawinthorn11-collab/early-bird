// Adaptive placement test: each answer updates an ability estimate (Rasch model, estimated on a grid),
// and the next item is the unused one of the next skill whose difficulty is closest to that estimate.
// The 0-100 score uses the same CEFR bands as the EF SET; the items are our own.
import type { ISODate } from './dates';

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];
export const SKILLS = ['grammar', 'vocab', 'reading', 'listening'] as const;
export type Skill = (typeof SKILLS)[number];
export const SKILL_TH: Record<Skill, string> = { grammar: 'ไวยากรณ์', vocab: 'คำศัพท์', reading: 'การอ่าน', listening: 'การฟัง' };

export type Item = {
  id: string; level: Level; skill: Skill; q: string; options: string[]; answer: number; why_th: string;
  passage?: string; audio?: [string, string][];
};
export type Response = { id: string; ok: boolean };
export type PlacementResult = { date: ISODate; score: number; level: Level; skills: Record<Skill, number>; n: number; minutes: number };

const files = import.meta.glob<Item[]>('../content/b2/placement/*.json', { eager: true, import: 'default' });
export const ITEMS: Item[] = Object.values(files).flat();
const byId = new Map(ITEMS.map((i) => [i.id, i]));

/** Item difficulty on the ability scale: A1 = -2.5 up to C2 = +2.5. */
const difficulty = (l: Level) => LEVELS.indexOf(l) - 2.5;
export const TEST_LENGTH = 40;

const GRID = Array.from({ length: 161 }, (_, k) => -4 + k * 0.05);
/** Expected ability and its spread given the answers, with a wide normal prior centred on B1/B2. */
export function estimate(rs: Response[], items: Map<string, Item> = byId) {
  const w = GRID.map((t) => {
    let lp = (-t * t) / (2 * 1.6 * 1.6);
    for (const r of rs) {
      const b = difficulty(items.get(r.id)!.level);
      const pr = 1 / (1 + Math.exp(-(t - b)));
      lp += Math.log(r.ok ? pr : 1 - pr);
    }
    return lp;
  });
  const top = Math.max(...w), e = w.map((x) => Math.exp(x - top)), sum = e.reduce((a, b) => a + b, 0);
  const theta = GRID.reduce((a, t, k) => a + t * e[k], 0) / sum;
  const se = Math.sqrt(GRID.reduce((a, t, k) => a + (t - theta) ** 2 * e[k], 0) / sum);
  return { theta, se };
}

/** EF SET style bands: 1-30 A1, 31-40 A2, 41-50 B1, 51-60 B2, 61-70 C1, 71-100 C2. Level boundaries sit halfway between item difficulties. */
export const scoreOf = (theta: number) => Math.min(100, Math.max(1, Math.round(50.5 + 10 * theta)));
export const levelOf = (score: number): Level => (score <= 30 ? 'A1' : score <= 40 ? 'A2' : score <= 50 ? 'B1' : score <= 60 ? 'B2' : score <= 70 ? 'C1' : 'C2');

/** The next item: skills take turns; within the skill, the unused item closest to the current estimate. */
export function nextItem(rs: Response[], items: Item[] = ITEMS, rand = Math.random): Item | null {
  if (rs.length >= TEST_LENGTH) return null;
  const used = new Set(rs.map((r) => r.id));
  const skill = SKILLS[rs.length % SKILLS.length];
  const { theta } = estimate(rs, new Map(items.map((i) => [i.id, i])));
  const pool = items.filter((i) => i.skill === skill && !used.has(i.id));
  if (!pool.length) return null;
  const gap = (i: Item) => Math.abs(difficulty(i.level) - theta);
  const best = Math.min(...pool.map(gap));
  const near = pool.filter((i) => gap(i) - best < 0.01);
  return near[Math.floor(rand() * near.length)];
}

export function resultOf(rs: Response[], date: ISODate, minutes: number, items: Item[] = ITEMS): PlacementResult {
  const map = new Map(items.map((i) => [i.id, i]));
  const score = scoreOf(estimate(rs, map).theta);
  const skills = Object.fromEntries(SKILLS.map((s) => [s, scoreOf(estimate(rs.filter((r) => map.get(r.id)!.skill === s), map).theta)])) as Record<Skill, number>;
  return { date, score, level: levelOf(score), skills, n: rs.length, minutes };
}

export const CAN_DO: Record<Level, string> = {
  A1: 'เข้าใจและใช้ประโยคง่าย ๆ ในชีวิตประจำวัน แนะนำตัวและถามตอบเรื่องพื้นฐานได้',
  A2: 'สื่อสารเรื่องคุ้นเคยได้ เช่น ซื้อของ ถามทาง เล่าเรื่องตัวเองแบบสั้น ๆ',
  B1: 'เอาตัวรอดเวลาเดินทาง เล่าประสบการณ์ ให้เหตุผลสั้น ๆ และเข้าใจเรื่องที่คุ้นเคยได้',
  B2: 'คุยกับเจ้าของภาษาได้คล่องพอสมควร อ่านบทความและแสดงความเห็นพร้อมเหตุผลได้',
  C1: 'ใช้ภาษาได้ยืดหยุ่นในงานเรียนและงานอาชีพ เข้าใจความหมายแฝงในข้อความยาวได้',
  C2: 'เข้าใจแทบทุกอย่างที่ได้ยินหรืออ่าน ใช้ภาษาได้แม่นยำและเป็นธรรมชาติเกือบเท่าเจ้าของภาษา',
};
