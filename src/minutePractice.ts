import source from '../content/b2/minute.json';
import type { Stop } from './path';
import type { Progress } from './types';

type Task = { chunks:string[]; prompt:string; hint:string; reply:string; replyChunks:string[] };
export const minuteLessons:Record<string,Task>=source;
export const minuteVoice = (id:string,part:'prompt'|'reply')=>'denali/minute/'+id+'-'+part+'.webm';

export function nextMinute(stops:Stop[],id:string,p:Pick<Progress,'practice'>,day:string) {
  const i=stops.findIndex(s=>s.id===id);
  if (i<0) return;
  const rest=[...stops.slice(i+1), ...stops.slice(0,i)];
  return rest.find(s=>!p.practice?.['minute-'+s.id+'/'+day]);
}
