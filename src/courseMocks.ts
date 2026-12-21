import type { Mock } from './lessonScript';

export const mocks = Object.values(import.meta.glob<Mock>('../content/b2/mocks/*.json',
  { eager:true, import:'default' })).sort((a,b)=>a.week-b.week);
export const mockById = (id:string) => mocks.find(m=>m.id===id);
