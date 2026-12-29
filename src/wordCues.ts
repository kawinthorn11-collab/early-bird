import course from '../content/b2/course-timing.json';
import shift from '../content/b2/shift-timing.json';
import { spokenTokens } from './storyTiming';

type Timing = {marks: Record<string,number[]>; waves:Record<string,(string|number)[]>};
const sources: Record<string, Timing> = {course,shift};

/** Offsets are in centiseconds on the original recording, independent of playback speed. */
export function recordingCues(src:string) {
  const take=/^denali\/(course|shift)\/([\w-]+)\.webm$/.exec(src);
  if (!take) return;
  const [,group,name]=take;
  if (group==='shift' && !name.endsWith('-line')) return;
  const id=group==='course' ? name : name.slice(0,-5);
  const marks=sources[group].marks[id], wave=sources[group].waves[id];
  if (!Array.isArray(marks) || !Array.isArray(wave)) return;
  return {marks, duration:Number(wave[0])/100, bars:String(wave[1])};
}

export function wavePath(bars:string) {
  return [...bars].map((digit,i)=>{
    const height=Number.parseInt(digit,36);
    return 'M'+(i*6+3)+' '+(20-height/2)+'v'+height;
  }).join('');
}

export type Accent = { focus: string; focusAt?: number };

/** Character offsets keep apostrophes, the lesson focus and punctuation intact. */
export function cueParts(line:string, accent?:Accent, startToken=0) {
  const at = accent ? accent.focusAt ?? line.indexOf(accent.focus) : -1;
  const end = at + (accent?.focus.length ?? 0);
  let cursor = 0;
  let token = startToken;
  const pieces: { text:string; index:number; marked:boolean }[] = [];
  function add(start:number, stop:number, index:number) {
    if (start >= stop) return;
    const middle = at < 0 ? [] : [at, end].filter(p => p > start && p < stop);
    for (const to of [...middle, stop]) {
      pieces.push({ text:line.slice(start,to), index, marked:at >= 0 && start >= at && to <= end });
      start = to;
    }
  }
  for (const match of line.matchAll(spokenTokens)) {
    const off = match.index!;
    add(cursor, off, -1);
    cursor = off + match[0].length;
    add(off, cursor, token++);
  }
  add(cursor, line.length, -1);
  return pieces;
}

export function echoParts(line:string, chunks:string[], accent:Accent) {
  if (!chunks.length || chunks.join(' ')!==line) return [];
  let first=0, offset=0;
  const at=accent.focusAt ?? line.indexOf(accent.focus);
  return chunks.map(text=>{
    const start=Math.max(0, at-offset);
    const end=Math.min(text.length,at+accent.focus.length-offset);
    const emphasis=at>=0 && end>start ? {focusAt:start,focus:text.slice(start,end)} : undefined;
    const part={text,first,emphasis};
    first+=Array.from(text.matchAll(spokenTokens)).length;
    offset+=text.length+1;
    return {...part,last:first-1};
  });
}
