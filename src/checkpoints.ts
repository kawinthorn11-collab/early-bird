import {PROGRESS_KEY, STUDY_ROUND} from './freshStart';
import {todayISO} from './dates';
import type {Progress} from './types';

export type Checkpoint={at:number;day:string;beforeImport:boolean;p:Progress};
export function checkpointKey(member:string|null,owner:string|null) {
  if(!member || (member==='guest' ? !!owner : owner!==member))return null;
  return 'restore:'+STUDY_ROUND+':'+(member==='guest'?'local':'member:'+member);
}
export function deviceKey(member:string|null) {
  try{return checkpointKey(member,localStorage.getItem('eb-sync-uid'))}catch{return null}
}
// Keep the latest state of three different study dates, and one undo point for an import.
// A clock change cannot cause an unbounded list. A new round cannot reuse the old data.
export function rotateCheckpoints(previous:Checkpoint[],p:Progress,beforeImport=false,at=Date.now(),day:string=todayISO()) {
  const kept=previous.filter(s=>s?.p?.round===STUDY_ROUND && Number.isFinite(s.at));
  if(p.round!==STUDY_ROUND)return kept;
  const point={p,day,at,beforeImport};
  if(beforeImport)return [point,...kept.filter(s=>!s.beforeImport).slice(0,3)];
  const daily=kept.filter(s=>!s.beforeImport && s.day!==day).slice(0,2);
  return [point,...daily,...kept.filter(s=>s.beforeImport).slice(0,1)];
}
export function checkpointJson(point:Checkpoint){
  return JSON.stringify({app:'bu-english',v:1,at:new Date(point.at).toISOString(),data:{[PROGRESS_KEY]:point.p}});
}
