import notes from '../content/campus-listening.json';
import type { CourseUnit } from './courses';
import type { WordExample } from './types';
import { shuffle } from './shuffle';

type Prompt = {line?:number; cue:string; gloss:string; meaning:string; wrong:string[]};
const prompts:Record<string,Prompt>=notes;

export function listeningFor(u:CourseUnit) {
  const q=prompts[u.id];
  const sentence=u.say[q.line??0];
  const entry:WordExample={scene:'bu-'+u.id,word:q.cue,meaning:q.gloss,sentence};
  const options=shuffle([q.meaning,...q.wrong]);
  return {sentence,entry,options,answer:options.indexOf(q.meaning)};
}
