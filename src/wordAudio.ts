import {roomRecording} from './roomWords';
import {filmSource,filmVoice} from './cinemaLines';
import { audioKey, type AudioRange } from './audio';
import { pictureLine, picturePage } from './pictureReadings';
import { findBook } from './bookCatalog';
import { storyDefinition, storyPronunciation } from './storyAudio';
import clips from '../content/story-clips.json';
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

// Only known app-authored material has a studio recording. Personal writing and unreviewed
// PDF passages have no generated file name and use local reading when available.
export function practiceRecording(id:string,line:string) {
  const b=findBook(id);
  if (b?.pdf && [b.hook,b.question,b.answer].includes(line)){
    return 'books/voice/'+audioKey(b.question===line?'will':'liam',line)+'.webm';
  }
}

const windows=new Map<string,number[]>(Object.entries(clips));
export function cardRange(card:WordExample):AudioRange|undefined {
  if (card.book?.startsWith('pdf-')) return pictureLine(card.book,card.page,card.sentence)?.range;
  if (!card.book || !/^\d{4}$/.test(card.book) || !Number.isSafeInteger(card.page) || card.page<1 || typeof card.sentence!=='string') return;
  const span=windows.get(audioKey('story',card.book+'|'+card.page+'|'+card.sentence));
  if (span && span.length===2 && span[0]>=0 && span[1]>span[0]) return [span[0],span[1]];
}

// Reuse the same recordings in the notebook, cloze sprint and walk radio.
export function cardAudio(card:WordExample) {
  if(card.scene?.startsWith('room-'))return roomRecording(card,'sentence');
  if(card.scene?.startsWith('cinema-')){
    const ref=filmSource(card.scene);
    return ref?.card.sentence===card.sentence?ref.src:undefined;
  }
  if (card.role) return roleRecording(card);
  if (card.book?.startsWith('pdf-')) return cardRange(card) ? picturePage(card.book,card.page)?.src : practiceRecording(card.book,card.sentence);
  if (card.book && cardRange(card)) return 'books/'+card.book+'/'+card.page+'.webm';
  if (card.scene?.startsWith('bu-')) return campusAudio(card.scene,card.sentence);
  if (card.scene && shifts.has(card.scene)) return shiftAudio(card.scene,'line');
  if (card.lesson && Object.hasOwn(fieldNotes,card.lesson)) return courseVoice(card.lesson);
}

export function cardWord(card:WordExample) {
  if(card.scene?.startsWith('room-'))return roomRecording(card,'word');
  if(card.scene?.startsWith('cinema-'))return filmVoice(card,'word');
  if (card.book) return storyPronunciation(card.word,card.meaning,card.sentence,card.book,card.page,card.wordAt);
  return card.role ? usageVoice(card.role,'focus') : wordRecording(card.word,card.sentence);
}

export function cardDefinition(card:WordExample) {
  if(card.scene?.startsWith('room-'))return roomRecording(card,'meaning');
  if(card.scene?.startsWith('cinema-'))return filmVoice(card,'meaning');
  if (card.role) return roleDefinition(card);
  if (card.book) return storyDefinition(card.meaning);
  if (card.scene?.startsWith('bu-')) return glossRecording(card.meaning);
  if (card.scene && shifts.get(card.scene)===card.meaning) return shiftAudio(card.scene,'meaning');
  if (card.lesson && fieldNotes[card.lesson]?.meaning===card.meaning) return meaningVoice(card.lesson);
}
