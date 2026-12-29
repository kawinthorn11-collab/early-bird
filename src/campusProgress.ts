import type { Progress } from './types';

export const CAMPUS_STEPS=['ฟัง','เข้าใจ','คำศัพท์','ฝึก','พูด','ลงมือทำ'] as const;
export type CampusStep=0|1|2|3|4|5;
export type CampusDraft={
  step:CampusStep; checked:boolean; card:number; line:number;
  // Freeze the grammar selection and the current option order. Only indices, never recordings.
  term?:number; learned?:number[];
  ids:string[]; cursor:number; picks:number[]; order:number[];
};
export type CampusRun={at:number;draft:CampusDraft|null};
type State=Pick<Progress,'campusRuns'>;

export const freshCampus=():CampusDraft=>({step:0,checked:false,card:0,line:0,ids:[],cursor:0,picks:[],order:[]});
export const campusDraft=(p:State,id:string)=>p.campusRuns?.[id]?.draft ?? undefined;

export function latestCampus(p:State,accept:(id:string)=>boolean) {
  let latest:string|undefined;
  for (const [id,run] of Object.entries(p.campusRuns??{})) {
    if (run.draft && accept(id) && (!latest || run.at>p.campusRuns![latest].at)) latest=id;
  }
  return latest;
}

export function campusLabel(draft:CampusDraft) {
  switch (draft.step) {
    case 0: return 'ฟังจับใจความ';
    case 1: return 'การ์ด '+(draft.card+1);
    case 2: return 'คำที่ '+((draft.term??0)+1);
    case 3: return 'ข้อ '+(draft.cursor+1)+'/'+draft.ids.length;
    case 4: return 'พูดประโยคที่ '+(draft.line+1);
    default: return CAMPUS_STEPS[draft.step];
  }
}

// One write per interaction. A stale click (including double tapping an answer)
// cannot earn points or overwrite an incoming sync. A null draft closes a run.
export function saveCampus(p:State,id:string,expected:number|undefined,draft:CampusDraft|null,now=Date.now()) {
  const prior=p.campusRuns?.[id]?.at;
  if (prior!==expected) return false;
  (p.campusRuns??={})[id]={at:Math.max(now,(prior??0)+1),draft};
  return true;
}

export function newerCampus(a?:CampusRun,b?:CampusRun) {
  if (!a || !b) return a ?? b;
  if (a.at!==b.at) return a.at>b.at?a:b;
  if (!a.draft || !b.draft) return !a.draft?a:b;
  const diff=a.draft.step-b.draft.step || a.draft.picks.length-b.draft.picks.length || a.draft.cursor-b.draft.cursor;
  if (diff) return diff>0?a:b;
  return JSON.stringify(a)>=JSON.stringify(b)?a:b;
}

const index=(n:unknown,max=99):n is number=>typeof n==='number' && Number.isInteger(n) && n>=0 && n<=max;
export function validCampusRuns(value:unknown) {
  if (!value || typeof value!=='object' || Array.isArray(value)) return false;
  return Object.entries(value).every(([id,run])=>{
    if (!/^[A-Z0-9]{2,15}-U\d{1,3}$/.test(id) || !index(run?.at,Number.MAX_SAFE_INTEGER-1)) return false;
    const d=run.draft as CampusDraft|null;
    if (d===null) return true;
    if (!d || !index(d.step,5) || typeof d.checked!=='boolean' || !index(d.line) || !index(d.card) || !index(d.cursor)) return false;
    if (d.term!==undefined && !index(d.term)) return false;
    if (d.learned!==undefined && (!Array.isArray(d.learned) || d.learned.length>100 ||
        !d.learned.every(i=>index(i)) || new Set(d.learned).size!==d.learned.length)) return false;
    const {ids,picks,order,cursor}=d;
    if (!Array.isArray(ids) || ids.length>100 || !ids.every(x=>typeof x==='string' && !!x && x.length<=128) ||
        new Set(ids).size!==ids.length || !Array.isArray(picks) || !picks.every(i=>index(i,15)) ||
        !Array.isArray(order) || order.length>16 || !order.every(i=>index(i,order.length-1)) ||
        new Set(order).size!==order.length) return false;
    if (d.step<3) return !ids.length && !picks.length && !order.length && !cursor;
    if (cursor>=ids.length || picks.length<cursor || picks.length>cursor+1) return false;
    return d.step===3 || picks.length===ids.length;
  });
}
