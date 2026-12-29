// Question selection and spaced review over any pool of MCQs.
import { allMcqs } from './courses';
import { skillStats } from './store';
import type { MCQ, Progress } from './types';
import { pickFromPool } from './pickQuestions';
export { shuffle, shuffled } from './shuffle';

export function pickForSkill(p: Progress, skill: string, n: number, exclude: string[] = [], pool: MCQ[] = allMcqs) {
  return pickFromPool(p,skill,n,exclude,pool);
}

/** Due review: each missed item comes back as a *different* question on the same skill when one exists. */
export function reviewQueue(p: Progress, max = 10, pool: MCQ[] = allMcqs): { q: MCQ; key: string }[] {
  const now = Date.now();
  const due = Object.entries(p.srs).filter(([, v]) => v.due <= now).sort((a, b) => a[1].due - b[1].due).slice(0, max);
  const used: string[] = [];
  return due.flatMap(([key, v]) => {
    const q = pickForSkill(p, v.skill, 1, [v.qid, ...used], pool)[0] ?? pool.find((x) => x.id === v.qid);
    if (!q) return [];
    used.push(q.id);
    return [{ q, key }];
  });
}

/** Skills ordered weakest first, by recent accuracy (with a +1/+2 prior so one miss does not dominate). */
export function weakest(p: Progress, among: string[]): string[] {
  const st = skillStats(p);
  return among.filter((id) => st[id]).map((id) => ({ id, acc: (st[id].ok + 1) / (st[id].n + 2) })).sort((a, b) => a.acc - b.acc).map((x) => x.id);
}
