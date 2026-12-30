import { courseVoice, fieldNotes, meaningVoice } from './lessonMedia';
import { minuteLessons, minuteVoice } from './minutePractice';
import { lessonHeading, LESSON_STOPS, stageNumber } from './path';
import { wordRecording } from './campusVoices';
import { recordingCues } from './wordCues';

export const DRILL_MODES = [
  ['echo','พูดตาม'],
  ['recall','นึกความหมาย'],
  ['answer','ลองตอบเอง'],
] as const;
export type DrillMode = typeof DRILL_MODES[number][0];

/** The selected lesson leads one full pass, even when it isn't first in the course. */
export function savedQueue(ids:readonly string[], first:string|undefined, lastDay:number) {
  const saved=new Set(ids);
  const allowed=LESSON_STOPS.filter(s=>s.day<=lastDay && saved.has(s.id));
  const start=Math.max(0,allowed.findIndex(s=>s.id===first));
  return [...allowed.slice(start), ...allowed.slice(0,start)].map(s=>({
    id:s.id, tag:'ด่าน '+stageNumber(s.id)+' · '+lessonHeading(s.id,s.title)
  }));
}

export function focusVoice(id:string) {
  const note=fieldNotes[id];
  return wordRecording(note.focus,note.line);
}

export function savedTrack(lesson:{id:string;tag:string}, mode:DrillMode) {
  const {id}=lesson;
  const note=fieldNotes[id];
  const minute=minuteLessons[id];
  if (mode==='answer') {
    return {...lesson, cue:minute.prompt, cueSrc:minuteVoice(id,'prompt'),
      model:minute.reply, modelSrc:minuteVoice(id,'reply')};
  }
  const echo=mode==='echo';
  return {...lesson, cue:note.line, cueSrc:courseVoice(id),
    word:echo ? undefined : note.focus, wordSrc:echo ? undefined : focusVoice(id),
    model:echo ? note.line : note.meaning, modelSrc:echo ? courseVoice(id) : meaningVoice(id)};
}

// Leave at least as much time as the real recording takes, including when slowed down.
export function echoSeconds(id:string, rate:number, gap:number) {
  const duration=recordingCues(courseVoice(id))?.duration??0;
  return Math.max(gap,Math.ceil(duration/rate));
}
