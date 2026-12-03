// Member counts for the admin page. Works on the server records only: join time and active days, nothing personal.
import { addDays, type ISODate } from './dates';

export type MemberRow = { joined: ISODate; lastActive: ISODate; activeDays: number };
export type Stats = { total: number; active7: number; newToday: number; byDay: { day: ISODate; n: number }[] };

/** Bangkok calendar day of a moment, so "today" matches what Thai learners see. */
export const bangkokDay = (ms: number): ISODate => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10) as ISODate;

export function memberStats(rows: MemberRow[], today: ISODate, days = 30): Stats {
  const from = addDays(today, -(days - 1));
  const counts = new Map<string, number>();
  for (const r of rows) if (r.joined >= from && r.joined <= today) counts.set(r.joined, (counts.get(r.joined) ?? 0) + 1);
  const byDay = Array.from({ length: days }, (_, i) => { const day = addDays(from, i); return { day, n: counts.get(day) ?? 0 }; });
  const weekStart = addDays(today, -6);
  return { total: rows.length, active7: rows.filter((r) => r.lastActive >= weekStart).length, newToday: counts.get(today) ?? 0, byDay };
}
