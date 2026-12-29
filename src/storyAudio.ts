import { audioKey } from './audio';
import { glossRecording, wordRecording } from './campusVoices';
import index from '../content/story-voices.json';

const words=new Set(index.words);
const definitions=new Set(index.gloss);
const pronunciations=new Map(Object.entries(index.senses));

// Only look up items we ship. Do not use a learner's edits as URL path segments.
export function storyPronunciation(word:string,meaning:string,sentence:string,book:string,page:number,wordAt?:number) {
  const name=word.toLowerCase().replaceAll('’',"'");
  if (name.includes(' ')) {
    const key=audioKey('story-phrase',name);
    return words.has(key)?'story-words/'+key+'.webm':wordRecording(name,sentence);
  }
  const pageKey=book+'/'+page+'/'+name;
  const sense=pronunciations.get(wordAt===undefined?pageKey:pageKey+'/'+wordAt)??audioKey('story-sense',name+'|'+meaning);
  const key=words.has(sense) ? sense : name.replaceAll("'",'_').replaceAll('é','-e');
  if (words.has(key)) return 'story-words/'+key+'.webm';
  return wordRecording(name,sentence);
}

export function storyDefinition(text:string) {
  const key=audioKey('story-gloss',text);
  if (definitions.has(key)) return 'story-gloss/'+key+'.webm';
  return glossRecording(text);
}
