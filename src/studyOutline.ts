// Vite strips the scripts, exams and printable sheets from these imports.
import type { Episode, Mock } from './b2';
export { TRACKS, type Track } from './lessonTracks';

type Summary = Omit<Episode, 'scenes' | 'notes' | 'quiz'>;
type Exam = Omit<Mock, 'sections'>;
export const episodes = Object.values(import.meta.glob<Summary>('../content/b2/episodes/*.json',
  { eager: true, query: '?outline', import: 'default' })).sort((a, b) => a.week - b.week || a.id.localeCompare(b.id));
export const mocks = Object.values(import.meta.glob<Exam>('../content/b2/mocks/*.json',
  { eager: true, query: '?outline', import: 'default' })).sort((a, b) => a.week - b.week);
export const episodeById = (id: string) => episodes.find(e => e.id === id);
export const mockById = (id: string) => mocks.find(m => m.id === id);
