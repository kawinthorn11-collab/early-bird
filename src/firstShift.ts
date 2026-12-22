import jobs from '../content/b2/first-shift.json';

// A short, self-paced route through existing role plays. The seven jobs share their history.
export const shiftPath = '/path/roles/denali';
export const firstShift = jobs;
export type ShiftJob = typeof jobs[number];
export const shiftIndex = (key:string) => firstShift.findIndex(s=>s.key===key);
export function shiftProgress(done:Set<string>) {
  const remaining=firstShift.filter(s=>!done.has(s.key));
  return {completed:firstShift.length-remaining.length, next:remaining[0]};
}
