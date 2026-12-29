import type { AudioRange } from './audio';

// Include numbers for the narrator. Only alphabetic words open a vocabulary card.
export const spokenTokens = /[a-zA-ZéÉ]+(?:['’][a-zA-ZéÉ]+)*|\d+(?::\d+)?/g;

// A single quote can open dialogue. Keep it inside a token only between letters.
export function wholeToken(text:string,start:number,end:number) {
  const inWord = (i:number) => /[a-z0-9À-ÿ]/i.test(text[i]??'');
  return !inWord(start-1) && !inWord(end) &&
    !(/['’]/.test(text[start-1]??'') && inWord(start-2)) &&
    !(/['’]/.test(text[end]??'') && inWord(end+1));
}

function* sentences(text:string) {
  let start=0;
  for (const match of text.matchAll(/[.!?]+["”’)]*|$/g)) {
    const end=match.index!+match[0].length;
    if (match[0]==='.' && /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr)$/i.test(text.slice(start,end-1))
      && /^\s+[A-Z]/.test(text.slice(end))) continue;
    const line=text.slice(start,end).trim();
    if (line) yield {line,start,end};
    start=end;
  }
}

// A quote can span several sentences. Do not leave a dangling quote on a standalone excerpt.
// Use the source line unchanged for indexing, saved examples and recording lookup.
export function excerptText(line:string) {
  const quotes=line.match(/["“”]/g)?.length??0;
  return quotes%2 ? line.replace(/^["“]|["”]$/,'') : line;
}

export function sentenceAt(text:string, offset:number) {
  for (const {line,start,end} of sentences(text)) if (offset>=start && offset<end) return line;
  return text;
}

export type StoryLine = {line:string; start:number; end:number; range:AudioRange; first:number; last:number};

/** One playback window per sentence. Split short pauses without borrowing adjacent words. */
export function storyLines(text:string, timing?:number[]): StoryLine[] {
  if (!timing?.length) return [];
  const tokens=Array.from(text.matchAll(spokenTokens),m=>m.index!);
  if (tokens.length*2!==timing.length) return [];
  const cues:StoryLine[]=[];
  let i=0;
  for (const sentence of sentences(text)) {
    const first=i;
    while (i<tokens.length && tokens[i]<sentence.end) i++;
    if (i===first) continue;
    const a=2*first,b=2*i-1;
    const before=a>0 ? Math.round((timing[a-1]+timing[a])/2) : 0;
    const after=i<tokens.length ? Math.round((timing[b]+timing[b+1])/2) : Infinity;
    const range:AudioRange=[Math.max(before,timing[a]-18),Math.min(after,timing[b]+18)];
    if (range[1]<=range[0]) return [];
    cues.push({...sentence,first,last:i-1,range});
  }
  return cues;
}

/** Find a token at source time. Keep a brief visual hold between close words. */
export function activeWord(timing:number[]|undefined, seconds:number|null) {
  if (!timing?.length || seconds===null || !Number.isFinite(seconds)) return -1;
  const cs=seconds*100;
  let lo=0,hi=Math.floor(timing.length/2);
  while (lo<hi) {
    const mid=(lo+hi)>>>1;
    if (timing[2*mid]<=cs) lo=mid+1;
    else hi=mid;
  }
  return lo && cs<timing[lo*2-1]+12 ? lo-1 : -1;
}
