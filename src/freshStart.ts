import {validNest} from './nestProgress';
import { earnedFood } from './petCare';
import type { Progress } from './types';

// Learning rounds are intentionally independent of the calendar, the client
// clock and the date a particular learner first comes back to the app.
export const STUDY_ROUND = 3;
export const PROGRESS_KEY = `progress:${STUDY_ROUND}`;
// Read in order. An older key is only a fallback for a first visit after an upgrade.
export const PROGRESS_KEYS = [
  ...Array.from({ length: STUDY_ROUND-1 }, (_,i) => 'progress:'+(STUDY_ROUND-i)),
  'progress',
];
export const ROUND_PREFIX = `early-bird-study-${STUDY_ROUND}:`;

export const emptyProgress = (): Progress => ({
  round: STUDY_ROUND, createdAt: Date.now(), xp: 0, days: {}, attempts: [], lastSeen: {}, srs: {},
  lessons: {}, units: {}, vocab: [], speak: { sessions: [0, 0, 0, 0, 0], interviews: 0 }, myAnswers: {},
});

// Only the pet crosses the boundary. Food used to be derived from scores.
// Capture the actual dishes with their points before discarding those scores.
// Prefix IDs deterministically so an old phone cannot duplicate a meal, while
// retaking the same lesson in this round can still earn a new one.
export function currentProgress(saved?: Progress): Progress {
  if (!saved) return emptyProgress();
  if (saved.round === STUDY_ROUND) return saved;
  if ((saved.round ?? 1) > STUDY_ROUND) throw new Error('newer-study-round');
  const old = { ...emptyProgress(), ...saved };
  // An inherited meal already has its original round. Do not prefix it twice
  // if a phone passed through an intermediate version before reconnecting.
  const id = (key: string) => /^r[1-9]\d*:/.test(key) ? key : `r${saved.round ?? 1}:${key}`;
  const food = earnedFood(old).map(dish => ({ ...dish, id: id(dish.id) }));
  const next = emptyProgress();
  if(old.nest&&validNest(old.nest))next.nest=structuredClone(old.nest);
  if (old.pet || food.length) {
    next.pet = {
      ...old.pet,
      ate: [...new Set((old.pet?.ate ?? []).map(id))].sort(),
      keepsakes: food,
    };
  }
  return next;
}
