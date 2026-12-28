import type { Episode, Rehearsal, Scene } from './lessonScript';

export type Conversation = Extract<Scene,{k:'dialogue'}>;
export const isDialogue = (s: Scene): s is Conversation => s.k === 'dialogue';

export type Round = {
  key:string;
  scene:Conversation;
  brief:Rehearsal;
};
export const rolePath=(key:string,denali=false)=>'/path/roles/'+(denali?'denali/':'')+key;
export const roleId=(key:string,guided=false)=>(guided?'job-':'role-')+key;
export const roleKey=(id:string)=>/^(?:role|job)-([A-Z]\d\d-[1-3])(?:\/|$)/.exec(id)?.[1];
// Keep separate replies to the two prompts, with one daily reward for the shared scene.
export const practiceCredit=(key:string)=>key.replace(/^job-/, 'role-').replace(/^table-/, 'shift-');
export const jobVoice=(key:string,part:'prompt'|'answer'|'variation'|'model')=>'denali/usage/'+key+'-job-'+part+'.mp3';
export const roleVoice=(key:string,part:'answer'|'extra'|number)=>'denali/partners/'+key+'-'+part+'.mp3';
export function roleRounds(ep:Episode):Round[] {
  const original=ep.scenes.filter(isDialogue);
  return (ep.rehearsals??[]).map((brief,i)=>{
    const scene:Conversation=brief.lines ? {
      k:'dialogue', head:brief.head, say:[], cast:brief.cast,
      turns:brief.lines.map((line,n)=>[n%2,line,'']),
    } : original[i];
    return {key:ep.id+'-'+(i+1),scene,brief};
  });
}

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
