import data from './clips.json';
import type { Clip } from './clipIndex';
export { KINDS, clipKey, clipsForDay, clipDone, type Clip, type ClipKind } from './clipIndex';

export const CLIPS = data as Clip[];
export const clipById = (id: string) => CLIPS.find((c) => c.id === id);
export const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
