import vocabulary from '../content/campus-vocabulary.json';
import type { CourseUnit } from './courses';
import { termScene } from './campusAudio';
import { shuffle } from './shuffle';
import type { WordExample } from './types';

// More than one course can use the same word with a different meaning.
const entries:Record<string,string[]>=vocabulary;
export function termOf(id:string,index:number,[label,thai]:[string,string]) {
  const key=label.toLowerCase();
  const [meaning,sentence,word=label]=entries[id+':'+key]??entries[key];
  const entry:WordExample={word,meaning,sentence,scene:termScene(id,index)};
  return {label,thai,entry};
}
export const termsOf=(u:Pick<CourseUnit,'id'|'vocab'>)=>u.vocab.map((pair,i)=>termOf(u.id,i,pair));
export type CampusTerm=ReturnType<typeof termOf>;

export function meaningChoices(terms:CampusTerm[],index:number) {
  const correct=terms[index].entry.meaning;
  const others=terms.map(t=>t.entry.meaning).filter(m=>m!==correct);
  return shuffle([correct,...shuffle(others).slice(0,2)]);
}

export function nextUnseen(count:number,current:number,learned:number[]) {
  for(let j=1;j<=count;j++){
    const i=(current+j)%count;
    if (!learned.includes(i)) return i;
  }
}
