import { SLOTS, type PlanItem, type Term } from './curriculum';
import { latestCampus } from './campusProgress';
import { unitIds } from './courseOutline';
import type { Progress } from './types';

const clean = (s:string) => s.toLowerCase().normalize('NFC')
  .replace(/[๐-๙]/g, n=>String(n.charCodeAt(0)-3664)).replace(/[^\p{L}\p{N}\p{M}]+/gu,'');

function matches(it:PlanItem, terms:string[]) {
  const c=it.course;
  const extra=it.kind==='slot' ? [it.id,it.label,SLOTS[it.slot].th,it.choice,'วิชาเลือก'] : [];
  const text=[c?.code,c?.code_th,c?.name_th,c?.name_en,...extra].filter(Boolean).map(v=>clean(v!));
  return terms.every(key=>text.some(s=>s.includes(key)));
}

export function searchPlan(terms:Term[], year:number, q:string) {
  const words=q.split(/\s+/).map(clean).filter(Boolean);
  return terms.flatMap(term=>{
    if (year && year!==term.year) return [];
    const rows=words.length ? term.items.filter(it=>matches(it,words)) : term.items;
    return rows.length ? [{term,rows}] : [];
  });
}

export function nextInCourse(p:Progress, code:string) {
  const ids=unitIds(code);
  return latestCampus(p,id=>ids.includes(id)) ?? ids.find(id=>!p.units[id]) ?? ids[0];
}
