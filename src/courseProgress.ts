import type { Progress, MCQ } from './types';

export const COURSE_STEPS = ['ฟังเรื่อง', 'จับจุด', 'ดูคลิป', 'เข้าใจไหม', 'ฝึกใช้'] as const;
export type CourseStep = 0 | 1 | 2 | 3 | 4;
export type CourseDraft = {
  step: CourseStep;
  reached: CourseStep;
  checked: boolean;
  cursor: number;
  // Store original option indices so shuffling on a new device cannot change the result.
  picks: number[];
};
export type CourseRun = { at: number; draft: CourseDraft | null };
export type CourseState = Pick<Progress, 'courseRuns'>;

export const freshRun = (): CourseDraft => ({ step:0, reached:0, checked:false, cursor:0, picks:[] });
export const courseDraft = (p: CourseState, id: string) => p.courseRuns?.[id]?.draft ?? undefined;

export function saveRun(p: CourseState, id: string, draft: CourseDraft | null, now = Date.now()) {
  const runs = p.courseRuns ??= {};
  runs[id] = { at: Math.max(now, (runs[id]?.at ?? 0) + 1), draft };
}

export function stepTo(draft: CourseDraft, step: CourseStep): CourseDraft {
  return { ...draft, step, reached: Math.max(draft.reached, step) as CourseStep };
}

export function answerAt(draft: CourseDraft, index: number, picked: number, items: MCQ[]) {
  if (draft.step !== 4 || draft.cursor !== index || draft.picks.length !== index ||
    !Number.isInteger(picked) || items[index]?.options[picked] == null) return;
  return { ...draft, picks: [...draft.picks, picked] };
}

export const scoreOf = (items: MCQ[], picks: number[]) =>
  picks.reduce((sum, picked, i) => sum + (items[i]?.answer === picked ? 1 : 0), 0);

export function latestDraft(p: CourseState, allowed: (id: string) => boolean) {
  return Object.entries(p.courseRuns ?? {}).filter(([id,run]) => run.draft && allowed(id))
    .sort(([, a], [, b]) => b.at - a.at)[0]?.[0];
}

export const progressLabel = (draft: CourseDraft) => draft.step === 4
  ? `ข้อ ${draft.cursor+1}` : `ขั้น ${draft.step+1} · ${COURSE_STEPS[draft.step]}`;
