import { audioKey } from './audio';
import { roleVoice, type Round } from './dialoguePractice';
import type { WordExample } from './types';

const sceneId=/^[A-Z]\d\d-[1-3]$/;
export const usageVoice=(key:string,part:'focus'|'meaning')=>
  sceneId.test(key) ? 'denali/usage/'+key+'-'+part+'.mp3' : undefined;

// Only replay a file from the local dialogue catalogue when reading a synced card.
export function roleRecording(card:WordExample) {
  if (!card.role || !sceneId.test(card.role) || !card.recording) return;
  if (/^audio\/[a-z0-9]{1,7}\.mp3$/.test(card.recording)) return card.recording;
  const turn=/^denali\/partners\/([A-Z]\d\d-[1-3])-[1-4]\.mp3$/.exec(card.recording);
  return turn?.[1]===card.role ? card.recording : undefined;
}

// A single card per scene. It keeps the actual dialogue recording and its original definition.
export function roleWord({key,brief,scene}:Round,guided=false) {
  const {focus,meaning,turn}=brief.listenFor;
  const [who,sentence]=scene.turns[turn-1];
  const recording=brief.lines ? roleVoice(key,turn) : 'audio/'+audioKey(scene.cast[who].v,sentence)+'.mp3';
  return {role:key,...(guided?{guided:true}:{}),word:focus,meaning,sentence,recording,meaningKey:audioKey('liam',meaning)} satisfies WordExample;
}

export function roleDefinition(card:WordExample) {
  return card.role && audioKey('liam',card.meaning)===card.meaningKey ? usageVoice(card.role,'meaning') : undefined;
}
