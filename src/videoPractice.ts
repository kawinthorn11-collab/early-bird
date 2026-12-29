import { clipTime } from './lessonMedia';

export type ClipWindow = { anchor:number; from:number; to:number };

// A learner taps as soon as a difficult phrase ends. Near the beginning
// there isn't enough history, so play the opening instead of an empty loop.
export function clipWindow(time:number,duration:number,seconds:number):ClipWindow | undefined {
  if (![time,duration,seconds].every(Number.isFinite) || duration<=0 || seconds<=0) return;
  const anchor=Math.max(0,Math.min(duration,time));
  const to=Math.min(duration,Math.max(seconds,anchor));
  return {anchor,from:Math.max(0,to-seconds),to};
}

export const clipRange=({from,to}:ClipWindow)=>clipTime(Math.round(from))+'–'+clipTime(Math.round(to));
