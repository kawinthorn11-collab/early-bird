import { roleKey } from './dialoguePractice';
import { LESSON_STOPS, stageNumber } from './path';
import { TRACKS, episodeById } from './studyOutline';
import type { SceneTopic } from './lessonScript';
import type { Progress } from './types';

type Summary={head:string;goal:string;focus:string;names:string[];count:number;topic:SceneTopic};
type RecordSet={id:string;items:Summary[]};

export const roleTopics={work:'งานและบริการ',travel:'เดินทาง',life:'ชีวิตประจำวัน',study:'เรียนและสอบ'};
const index=new Map(Object.values(import.meta.glob<RecordSet>('../content/b2/episodes/*.json',
  {eager:true,query:'?roles',import:'default'})).map(r=>[r.id,r.items]));

export const catalogue=LESSON_STOPS.flatMap(stop=>{
  const ep=episodeById(stop.id)!;
  const stage=stageNumber(stop.id);
  return (index.get(ep.id)??[]).map((s,i)=>{
    const key=stop.id+'-'+(i+1);
    const search=[s.head,s.goal,s.focus,...s.names,ep.id,ep.title_th,ep.title_en,TRACKS[ep.track].th,TRACKS[ep.track].en,
      roleTopics[s.topic],ep.level,key].join(' ').toLowerCase();
    return {...s,key,stop,stage,level:ep.level,search};
  });
});
export type Card=typeof catalogue[number];
export const defaultFilter={q:'',topic:'',level:'',status:'',limit:12};
export function rehearsed(p:Pick<Progress,'practice'>) {
  return new Set(Object.keys(p.practice??{}).flatMap(k=>roleKey(k)??[]));
}
export function completedJobs(p:Pick<Progress,'practice'>) {
  return new Set(Object.keys(p.practice??{}).filter(k=>k.startsWith('job-')).flatMap(k=>roleKey(k)??[]));
}
export function findRoles(f:typeof defaultFilter,completed:Set<string>,lastFreeDay:number){
  const q=f.q.trim().replaceAll('’',"'").toLowerCase();
  return catalogue.filter(s=>{
    if(f.level && s.level!==f.level)return false;
    if(f.topic && s.topic!==f.topic)return false;
    if(f.status==='new' && completed.has(s.key))return false;
    if(f.status==='done' && !completed.has(s.key))return false;
    if(f.status==='free' && s.stop.day>lastFreeDay)return false;
    if(/^\d+$/.test(q))return s.stage===Number(q);
    if(/^[a-z]\d\d(?:-[1-3])?$/.test(q))return [s.stop.id,s.key].includes(q.toUpperCase());
    return q.split(/\s+/).every(w=>s.search.includes(w));
  });
}
