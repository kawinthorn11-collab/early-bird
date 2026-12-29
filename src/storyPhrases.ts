import phrases from '../content/story-phrases.json';
import { spokenTokens, wholeToken } from './storyTiming';

export type StoryPhrase = { text:string; meaning:string; start:number; end:number };
type Pattern = { term:string; meaning:string; book?:string };
const normalize=(text:string)=>text.toLowerCase().replaceAll('’',"'");
const firstWord=new Map<string,Pattern[]>();
for (const [phrase,meaning,book] of phrases) {
  const term=normalize(phrase);
  const head=term.split(' ',1)[0];
  const group=firstWord.get(head)??[];
  group.push({term,meaning,book});
  firstWord.set(head,group);
}
for (const group of firstWord.values()) group.sort((a,b)=>b.term.length-a.term.length);

// Every matching token points to the same entry. Never span punctuation or part of a word.
// Some senses only belong to a particular story, such as "to go" at the pickup counter.
export function phrasesOnPage(text:string,book:string) {
  const words=Array.from(text.matchAll(spokenTokens));
  const source=normalize(text);
  const byOffset=new Map<number,StoryPhrase>();
  for (let i=0;i<words.length;i++) {
    const start=words[i].index!;
    const group=firstWord.get(normalize(words[i][0]));
    if (!group) continue;
    for (const {term,meaning,book:scope} of group) {
      if ((scope && scope!==book) || !source.startsWith(term,start)) continue;
      const end=start+term.length;
      if (!wholeToken(source,start,end)) continue;
      const match={text:text.slice(start,end),meaning,start,end};
      while (i<words.length && words[i].index!<end) byOffset.set(words[i++].index!,match);
      i--;
      break;
    }
  }
  return byOffset;
}
