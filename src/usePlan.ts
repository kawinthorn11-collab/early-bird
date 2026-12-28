// Joins the stored profile and progress to the pure plan and scheduler, once per render.
import { useMemo } from 'react';
import { useStore, dateKey } from './store';
import { myPlan } from './curriculum';
import { preStudy } from './schedule';
import { unitIds } from './courseOutline';
export { readiness } from './courseOutline';
import type { Progress } from './types';

const doneDays = (p: Progress) => Object.fromEntries(Object.entries(p.units).map(([id, u]) => [id, u.done]));

export function usePlan() {
  const { p, s } = useStore();
  const today = dateKey();
  const terms = useMemo(() => myPlan(s.profile), [s.profile]);
  const sched = useMemo(() => preStudy(today, terms, unitIds, doneDays(p)), [today, terms, p.units]);
  return { terms, sched, today };
}
