// Vite strips the scripts, exams and printable sheets from these imports.
import type { Episode, Mock } from './lessonScript';
export { TRACKS, type Track } from './lessonTracks';

type Summary = Omit<Episode, 'scenes' | 'notes' | 'quiz' | 'rehearsals'>;
type Exam = Omit<Mock, 'sections'>;
const summaries = Object.values(import.meta.glob<Summary & {questionCount:number}>('../content/b2/episodes/*.json',
  { eager: true, query: '?outline', import: 'default' })).sort((a, b) => a.week - b.week || a.id.localeCompare(b.id));
export const questionCounts = new Map(summaries.map(ep=>[ep.id, ep.questionCount]));
export const episodes = summaries.map(({questionCount, ...ep})=>ep);
export const mocks = Object.values(import.meta.glob<Exam>('../content/b2/mocks/*.json',
  { eager: true, query: '?outline', import: 'default' })).sort((a, b) => a.week - b.week);
export const episodeById = (id: string) => episodes.find(e => e.id === id);
export const mockById = (id: string) => mocks.find(m => m.id === id);
