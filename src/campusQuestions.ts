import { shuffle } from './shuffle';
import type { CampusDraft } from './campusProgress';
import type { MCQ } from './types';

const natural=(q:MCQ)=>q.options.map((_,i)=>i);
const orderFor=(q:MCQ)=>q.options.some(o=>/^not given$/i.test(o))?natural(q):shuffle(natural(q));

export function beginCampusQuiz(d:CampusDraft,items:MCQ[]):CampusDraft {
  return {...d,step:3,ids:items.map(q=>q.id),cursor:0,picks:[],order:orderFor(items[0])};
}

// A publisher update may retire a question between visits. Keep the surviving
// ids and picks paired, without silently switching to today's grammar selection.
export function resumeCampusQuiz(d:CampusDraft,bank:Map<string,MCQ>,fallback:MCQ[]) {
  const items:MCQ[]=[],picks:number[]=[];
  for (const [i,id] of d.ids.entries()) {
    const q=bank.get(id);
    if (!q || (i<d.picks.length && q.options[d.picks[i]]===undefined)) continue;
    items.push(q);
    if (i<d.picks.length) picks.push(d.picks[i]);
  }
  if (!items.length && d.step===3) return {items:fallback,draft:beginCampusQuiz(d,fallback),changed:true};
  if (d.step!==3) return {items,draft:d,changed:false};
  const found=items.findIndex(q=>q.id===d.ids[d.cursor]);
  const cursor=found>=0?found:Math.min(items.length-1,picks.length);
  const q=items[cursor];
  const same=q.id===d.ids[d.cursor] && d.order.length===q.options.length;
  if (items.length===d.ids.length && same) return {items,draft:d,changed:false};
  const draft={...d,cursor,ids:items.map(q=>q.id),picks,order:same?d.order:natural(q)};
  return {items,draft,changed:true};
}

export function answerCampus(d:CampusDraft,q:MCQ,choice:number) {
  const picked=d.order[choice];
  if (d.step!==3 || d.cursor!==d.picks.length || d.ids[d.cursor]!==q.id || q.options[picked]===undefined) return;
  return {...d,picks:[...d.picks,picked]};
}

export function advanceCampusQuiz(d:CampusDraft,items:MCQ[]):CampusDraft|undefined {
  if (d.step!==3 || d.picks.length!==d.cursor+1 || items[d.cursor]?.id!==d.ids[d.cursor]) return;
  const next=items[d.cursor+1];
  if (!next) return {...d,step:4,order:[]};
  return {...d,cursor:d.cursor+1,order:orderFor(next)};
}
