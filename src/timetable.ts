// Cohort 1/1's weekly class schedule for term 1/1 (content/timetable.json) and the next class from a given moment.
import timetableJson from '../content/timetable.json';
import { addDays, daysBetween, type ISODate } from './dates';

export type ClassSlot = { code: string; section: string; type: string; day: Day; start: string; end: string; room: string };
type Day = 'SUN' | 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';
export const timetable = timetableJson as Omit<typeof timetableJson, "classes"> & { classes: ClassSlot[] };
const DAYS: Day[] = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
export const DAY_TH: Record<Day, string> = { SUN: 'อา.', MON: 'จ.', TUE: 'อ.', WED: 'พ.', THU: 'พฤ.', FRI: 'ศ.', SAT: 'ส.' };

const weekday = (d: ISODate) => DAYS[new Date(`${d}T00:00:00Z`).getUTCDay()];
export const classesOf = (code: string) => timetable.classes.filter((c) => c.code === code);

const slotsOn = (d: ISODate) => timetable.classes.filter(c=>c.day===weekday(d))
  .sort((a,b)=>a.start.localeCompare(b.start));

/** The first class that has not ended at `date` `time` (HH:MM), within the term's dates. */
export function nextClass(date: ISODate, time: string, term: { start: ISODate; end: ISODate }): { slot: ClassSlot; date: ISODate } | null {
  let d = date < term.start ? term.start : date;
  for (; d <= term.end; d = addDays(d, 1)) {
    const slot=slotsOn(d).find(c=>d>date || c.end>time);
    if (slot) return { slot, date:d };
  }
  return null;
}

/** Only the imported section of the June term has room data. */
export const hasTimetable = (cohort: string) => cohort === '1/1';

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Bangkok', hourCycle:'h23', hour:'2-digit', minute:'2-digit',
  year:'numeric', month:'2-digit', day:'2-digit',
});
export function campusClock(now = new Date()) {
  const p = Object.fromEntries(clock.formatToParts(now).map(part=>[part.type,part.value]));
  return {date:[p.year,p.month,p.day].join('-'), time:p.hour+':'+p.minute};
}

export type Session = {date: ISODate; slot: ClassSlot};
type Range = {start:ISODate; end:ISODate};

const monday = (day: ISODate) => addDays(day, -((DAYS.indexOf(weekday(day))+6)%7));

/** Keep the first/last week clipped to the selected term, including a user-edited term. */
export function classWeek(term: Range, anchor: ISODate) {
  const first = monday(term.start), last = monday(term.end);
  const start = monday(anchor < term.start ? term.start : anchor > term.end ? term.end : anchor);
  const end = addDays(start,6);
  const sessions: Session[] = [];
  for (let i=0; i<7; i++) {
    const date=addDays(start,i);
    if (date<term.start || date>term.end) continue;
    for (const slot of slotsOn(date)) sessions.push({date,slot});
  }
  return {
    start, from:start<term.start ? term.start : start, to:end>term.end ? term.end : end,
    n:1+daysBetween(first,start)/7, count:1+daysBetween(first,last)/7, sessions,
  };
}
