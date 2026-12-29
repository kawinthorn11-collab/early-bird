import type { WordExample } from './types';
import { campusAudio } from './campusAudio';
import { glossRecording, wordRecording } from './campusVoices';
import { roleDefinition, roleRecording, usageVoice } from './roleWord';
import { shiftAudio } from './shiftAudio';
import { courseVoice, fieldNotes, meaningVoice } from './lessonMedia';
import cues from '../content/shift-listening.json';
import diner from '../content/diner.json';

const shifts=new Map(Object.entries(cues).map(([id,{meaning}])=>[id,meaning]));
for (const ticket of diner.orders) shifts.set(ticket.id,ticket.meaning);

// Reuse the same recordings in the notebook, cloze sprint and walk radio.
export function cardAudio(card:WordExample) {
  if (card.role) return roleRecording(card);
  if (card.scene?.startsWith('bu-')) return campusAudio(card.scene,card.sentence);
  if (card.scene && shifts.has(card.scene)) return shiftAudio(card.scene,'line');
  if (card.lesson && Object.hasOwn(fieldNotes,card.lesson)) return courseVoice(card.lesson);
}

export function cardWord(card:WordExample) {
  return card.role ? usageVoice(card.role,'focus') : wordRecording(card.word,card.sentence);
}

export function cardDefinition(card:WordExample) {
  if (card.role) return roleDefinition(card);
  if (card.scene?.startsWith('bu-')) return glossRecording(card.meaning);
  if (card.scene && shifts.get(card.scene)===card.meaning) return shiftAudio(card.scene,'meaning');
  if (card.lesson && fieldNotes[card.lesson]?.meaning===card.meaning) return meaningVoice(card.lesson);
}
