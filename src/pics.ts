import { illustrationFile } from './sharedIllustrations';
import { asset } from './audio';
import picsJson from '../content/b2/pics.json';
import artJson from '../content/b2/art.json';

export type Pic = { file: string; title: string; creator: string; license: string; page: string };
const PICS = picsJson as unknown as Record<string, (Pic | null)[]>;
const ART = artJson as Record<string, string[]>;
/** Scene images: the Google Flow statue art when it exists, otherwise the free-licensed photos. */
export const picsOf = (id: string): Pic[] => ART[id]?.length
  ? ART[id].map((file) => ({ file:import.meta.env.PROD ? illustrationFile(file).replace(/\.jpg$/,'.webp') : file, title: '', creator: 'Google Flow', license: 'AI', page: '' }))
  : (PICS[id] ?? []).filter((x): x is Pic => !!x).map((x) => ({ ...x, file: 'pics/' + (import.meta.env.PROD ? x.file.replace(/\.jpg$/, '.webp') : x.file) }));
/** Marco, the marble-statue host: one sticker per mood. */
export const marco = (mood: 'talk' | 'think' | 'wow' | 'calm') => asset(`art/marco-${mood}.png`);
