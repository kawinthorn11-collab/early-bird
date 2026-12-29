import { campusUnit } from './campusAudio';
import { termsOf } from './campusLexicon';
import { exampleKey } from './reading';
import type { CourseUnit } from './courses';
import type { Progress } from './types';

type WordList={code:string;units:Pick<CourseUnit,'id'|'vocab'>[]};
const files=import.meta.glob<WordList>('../content/courses/*.json',{eager:true,query:'?terms',import:'default'});

const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[๐-๙]/g,x=>String(x.charCodeAt(0)-3664)).replace(/[’‘]/g,"'").trim();

export const termCourses=Object.values(files).map(x=>x.code).sort();
export const campusWords=Object.values(files).flatMap(f=>f.units.flatMap(u=>
  termsOf(u).map(({label,entry,thai},i)=>{
    const ref=campusUnit(u.id,i)!;
    return {label,entry,thai,ref,key:exampleKey(entry),name:norm(label),search:norm(
      [label,thai,entry.meaning,entry.sentence,ref.title,ref.unit.id,ref.unit.title_en].join(' '))};
  })
)).sort((a,b)=>a.label.localeCompare(b.label,'en')||a.ref.path.localeCompare(b.ref.path));
export const termCount=new Set(campusWords.map(w=>w.name)).size;

export type WordFilter='all'|'saved'|'new';
export function filterCampusWords(p:Pick<Progress,'bookWords'>,q:string,code:string,status:WordFilter) {
  const query=norm(q);
  const words=query.split(/\s+/).filter(Boolean);
  const hits=campusWords.filter(w=>{
    if (code && w.ref.code!==code) return false;
    const card=p.bookWords?.[w.key];
    if (status!=='all' && (!!card && 'word' in card)!==(status==='saved')) return false;
    return words.every(word=>w.search.includes(word));
  });
  if (!query) return hits;
  const rank=(name:string)=>name===query?0:name.startsWith(query)?1:name.includes(query)?2:3;
  return hits.sort((a,b)=>rank(a.name)-rank(b.name));
}

const travelSet=new Set(['customer','guest','order','receipt','change','menu','teamwork','greeting','deadline',
  'interviewer','comfortable','interview','introduce','apply for','full-time','shuttle bus','flight',
  'ingredient','supervisor','follow up','helpful','feedback','rent','break','orientation','career','cooperation',
  'reservation','appointment','neighbourhood','budget','expense','personal space','routine','adjustment','hometown']);
const favorites=campusWords.filter(w=>travelSet.has(w.name));
export function dayWord(date:string,offset:number) {
  const day=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);
  return favorites[(day+offset)%favorites.length];
}
