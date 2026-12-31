import scenarios from '../content/shift.json';
import cues from '../content/shift-listening.json';
import {shiftAudio} from './shiftAudio';
import {exampleKey,wordKey} from './reading';
import {wordPriority} from './wordMemory';
import {todayISO} from './dates';
import type {BookWord,Progress,WordExample} from './types';

export const restaurantPhrases=scenarios.map(({id,line})=>{
  const {focus,meaning}=cues[id as keyof typeof cues];
  return {scene:id,word:focus,meaning,sentence:line} satisfies WordExample;
});
const byScene=new Map(restaurantPhrases.map(x=>[x.scene,x]));

export function restaurantPhrase(id:string){
  const entry=byScene.get(id);
  return entry?{...entry}:undefined;
}

// Only a matching public example may resolve to a recording in the saved pack.
// A revised private definition stays in the main notebook and is never spoken as someone else's.
export function matchesPhrase(w:WordExample){
  const phrase=w.scene&&byScene.get(w.scene);
  return !!phrase&&wordKey(w.word)===wordKey(phrase.word)&&w.sentence===phrase.sentence&&w.meaning===phrase.meaning;
}
export function guestWords(p:Progress,day=todayISO()){
  const all:BookWord[]=[];
  for(const source of restaurantPhrases){
    const item=p.bookWords?.[exampleKey(source)];
    if(item&&'word' in item&&item.scene===source.scene&&matchesPhrase(item))all.push(item);
  }
  all.sort(wordPriority);
  const due=all.filter(w=>w.due<=day&&w.memory?.last!==day);
  return {all,due};
}
export const guestAudio={
  cardAudio:(w:WordExample)=>w.scene&&matchesPhrase(w)?shiftAudio(w.scene,'line'):undefined,
  cardDefinition:(w:WordExample)=>w.scene&&matchesPhrase(w)?shiftAudio(w.scene,'meaning'):undefined,
  cardWord:()=>undefined,
  cardRange:()=>undefined,
};
