// Complete corpus for checks and content tools. The web player requests one script at a time.
import type { Episode } from './lessonScript';
export * from './lessonScript';
export { mocks, mockById } from './courseMocks';

export const episodes = Object.values(import.meta.glob<Episode>('../content/b2/episodes/*.json',
  { eager:true, import:'default' })).sort((a,b)=>a.week-b.week || a.id.localeCompare(b.id));
export const episodeById = (id:string) => episodes.find(e=>e.id===id);
