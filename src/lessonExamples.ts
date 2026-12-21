import { stepsOf, type Episode, type Step } from './lessonScript';

/** Prefer a complete exchange. Some exam lessons teach through narrated examples only. */
export function listenAgain(ep: Episode): Step[] {
  const all = stepsOf(ep).filter(s => s.lang === 'en' && s.t.trim());
  const dialogue = all.filter(s=>s.who !== undefined);
  const examples = all.filter(s => ep.scenes[s.scene].k === 'examples' && s.reveal > 0);
  if (dialogue.length >= 2 && (!examples.length || ['talk','slang','toeic','ielts'].includes(ep.track))) {
    return dialogue.filter(s=>s.scene === dialogue[0].scene).slice(0,4);
  }
  if (examples.length) return examples.slice(0,3);
  const narrated = all.filter(s=>s.scene > 0 && ep.scenes[s.scene].k !== 'exam' && s.t.length < 225);
  return (narrated.length ? narrated : all).slice(0,2);
}
