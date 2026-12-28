import type { CourseUnit } from './courses';
import type { Progress } from './types';

// The BU calendar, readiness badges and quiz hints never need the other subjects' questions.
type Section = Pick<CourseUnit, 'id' | 'title_th' | 'title_en' | 'minutes'>;
type Outline = {code:string; units:Section[]};
export const outlines = Object.values(import.meta.glob<Outline>('../content/courses/*.json',
  {eager:true,query:'?headings',import:'default'}));

const sections = new Map(outlines.flatMap(c=>c.units.map(u=>[u.id,u] as const)));
const ids = new Map(outlines.map(c=>[c.code,c.units.map(u=>u.id)]));
export const unitHeading = (id:string)=>sections.get(id);
export const unitIds = (code:string)=>ids.get(code) ?? [];

/** Share of a course's units finished, or null when it has no pre-study content yet. */
export function readiness(p:Progress, code:string):number|null {
  const units = unitIds(code);
  return units.length ? units.filter(id=>p.units[id]).length / units.length : null;
}
