import { addDays, daysBetween, todayISO, type ISODate } from './dates';
import type { Progress } from './types';

// The reset is shared by guests, members and imported backups. Older activity stays
// in the portfolio. On the first day only study recorded in this release counts.
export const FRESH_START = '2026-12-20';
const RESET_TIME = Date.parse('2026-12-20T04:50:26Z');

export function studyDays(p: Progress) {
  return Object.entries(p.days)
    .filter(([, day]) => day.done.length > 0 || (day.min ?? 0) > 0)
    .map(([date]) => date).sort();
}

export function studyStreak(p: Progress, today: ISODate = todayISO(), finishingToday = false) {
  const dates = studyDays(p).filter(date => date <= today &&
    (date > FRESH_START || (date === FRESH_START && p.days[date].fresh)));
  if (finishingToday && today >= FRESH_START && dates.at(-1) !== today) dates.push(today);
  let best = 0, current = 0;
  for (const [i, date] of dates.entries()) {
    current = i && daysBetween(dates[i - 1], date) === 1 ? current + 1 : 1;
    best = Math.max(best, current);
  }
  if (dates.length && dates.at(-1)! < addDays(today, -1)) current = 0;
  return { current, best };
}

// Friends who have not opened the new app still have an old summary in Firestore.
export function displayedStreak(count: number, updatedAt: number, today = todayISO()) {
  if (!Number.isFinite(updatedAt) || updatedAt < RESET_TIME) return 0;
  const date = todayISO(updatedAt);
  if (date < addDays(today, -1) || count > daysBetween(FRESH_START, date) + 1) return 0;
  return count;
}
