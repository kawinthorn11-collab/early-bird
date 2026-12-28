import { todayISO } from './dates';
import type { Progress } from './types';
import { addXp, markDone } from './store';

export const EAR_REWARD = 'game-ear';
export function finishEar(p: Progress, lesson: string) {
  if (!p.days[todayISO()]?.done.includes(EAR_REWARD)) {
    markDone(p, EAR_REWARD);
    addXp(p, 10);
  }
  markDone(p, 'ear:' + lesson);
}
