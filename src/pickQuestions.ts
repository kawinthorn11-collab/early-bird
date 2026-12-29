import { DAY } from './store';
import { shuffle } from './shuffle';
import type { MCQ, Progress } from './types';

const fresh = (p: Progress, q: MCQ) => !p.lastSeen[q.id] || Date.now() - p.lastSeen[q.id] > 7 * DAY || !!p.srs[q.id];

/** Pick n questions for a skill from a pool, unseen-in-7-days first, never the excluded ids. */
export function pickFromPool(p: Progress, skill: string, n: number, exclude: string[], pool: MCQ[]) {
  const all = pool.filter((q) => q.skill === skill && !exclude.includes(q.id));
  const a = shuffle(all.filter((q) => fresh(p, q)));
  const b = shuffle(all.filter((q) => !fresh(p, q))).sort((x, y) => (p.lastSeen[x.id] ?? 0) - (p.lastSeen[y.id] ?? 0));
  return [...a, ...b].slice(0, n);
}
