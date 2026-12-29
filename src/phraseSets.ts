import sets from '../content/story-rounds.json';
import type { Progress } from './types';

export { sets };
export const phraseXP=10;
export const dailyPhraseKey='story-phrases';
export const roundKey=(id:string)=>'story-set-'+id;

export function completedSets(p:Progress) {
  return new Set(Object.values(p.days).flatMap(day=>day.done.filter(id=>id.startsWith('story-set-'))));
}

export function nextSet(rounds:{id:string}[],done:Set<string>,after=-1) {
  for (let n=1;n<=rounds.length;n++){
    const i=(after+n)%rounds.length;
    if (!done.has(roundKey(rounds[i].id))) return i;
  }
  return (after+1)%rounds.length;
}
