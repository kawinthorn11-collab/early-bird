import { wordKey } from './reading';
export type Gloss=Record<string,string>;
/** Lemmatize basic English inflections when an exact dictionary headword isn't found. */
export function lookupGloss(raw: string, sources: (Gloss | null | undefined)[]): string {
  const key = wordKey(raw).replace(/'s$/, '');
  const candidates = [...new Set([wordKey(raw), key])];
  if (key.endsWith('ies') && key.length > 4) candidates.push(key.slice(0, -3) + 'y');
  if (key.endsWith('ied') && key.length > 4) candidates.push(key.slice(0, -3) + 'y');
  if (key.endsWith('es') && key.length > 3) candidates.push(key.slice(0, -2), key.slice(0, -1));
  if (key.endsWith('s') && key.length > 3 && !key.endsWith('ss')) candidates.push(key.slice(0, -1));
  if (key.endsWith('ed') && key.length > 4) {
    const stem = key.slice(0, -2);
    candidates.push(stem, stem + 'e');
    if (stem.length > 2 && stem.at(-1) === stem.at(-2)) candidates.push(stem.slice(0, -1));
  }
  if (key.endsWith('ing') && key.length > 5) {
    const stem = key.slice(0, -3);
    candidates.push(stem, stem + 'e');
    if (stem.length > 2 && stem.at(-1) === stem.at(-2)) candidates.push(stem.slice(0, -1));
  }
  if (key.endsWith('ly') && key.length > 4) candidates.push(key.slice(0, -2));
  for (const cand of candidates) {
    for (const src of sources) {
      if (src && Object.hasOwn(src, cand) && typeof src[cand] === 'string') return src[cand];
    }
  }
  return '';
}
