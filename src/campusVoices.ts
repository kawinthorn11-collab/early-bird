import { audioKey } from './audio';
import index from '../content/campus-voices.json';

// Only request known files. An edited definition stays with the device voice.
const definitions=new Set(index.gloss);
const pronunciations=new Set(index.words);

export function glossRecording(text:string) {
  const key=audioKey('bu-gloss',text);
  if (definitions.has(key)) return 'gloss/'+key+'.webm';
}

export function wordRecording(text:string,sentence?:string) {
  if (sentence) {
    const variant=audioKey('bu-word-line',text.toLowerCase()+'|'+sentence);
    if (pronunciations.has(variant)) return 'pronounce/'+variant+'.webm';
  }
  const key=audioKey('bu-word',text.toLowerCase());
  if (pronunciations.has(key)) return 'pronounce/'+key+'.webm';
}
