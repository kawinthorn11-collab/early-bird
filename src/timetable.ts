// Cohort 1/1's weekly class schedule for term 1/1 (content/timetable.json) and the next class from a given moment.
import timetableJson from '../content/timetable.json';
import { addDays, type ISODate } from './dates';

export type ClassSlot = { code: string; section: string; type: string; day: Day; start: string; end: string; room: string };
type Day = 'SUN' | 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';
export const timetable = timetableJson as Omit<typeof timetableJson, "classes"> & { classes: ClassSlot[] };
const DAYS: Day[] = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
export const DAY_TH: Record<Day, string> = { SUN: 'อา.', MON: 'จ.', TUE: 'อ.', WED: 'พ.', THU: 'พฤ.', FRI: 'ศ.', SAT: 'ส.' };

const weekday = (d: ISODate) => DAYS[new Date(`${d}T00:00:00Z`).getUTCDay()];
export const classesOf = (code: string) => timetable.classes.filter((c) => c.code === code);

/** The first class that has not ended at `date` `time` (HH:MM), within the term's dates. */
export function nextClass(date: ISODate, time: string, term: { start: ISODate; end: ISODate }): { slot: ClassSlot; date: ISODate } | null {
  let d = date < term.start ? term.start : date;
  for (; d <= term.end; d = addDays(d, 1)) {
    const today = timetable.classes
      .filter((c) => c.day === weekday(d) && (d > date || date < term.start || c.end > time))
      .sort((a, b) => a.start.localeCompare(b.start));
    if (today.length) return { slot: today[0], date: d };
  }
  return null;
}
