import type { Scene } from './lessonScript';

export type Conversation = Extract<Scene,{k:'dialogue'}>;
export const isDialogue = (s: Scene): s is Conversation => s.k === 'dialogue';

export type Turn =
  | { kind:'listen'|'speak'; index:number }
  | { kind:'finished' };

// A learner advances their own lines. Never run the next speaker on a timer.
export function turnAt(scene:Conversation, role:number|null, index:number): Turn {
  const row=scene.turns[index];
  if (!row) return {kind:'finished'};
  return {kind:row[0]===role?'speak':'listen', index};
}

export function lineStarter(text:string) {
  const words=text.trim().split(/\s+/);
  const hint=words.length>4 ? words.slice(0,2).join(' ') : words[0];
  return words.length>1 ? hint+'…' : hint[0]+'…';
}
