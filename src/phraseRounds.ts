import { sets, dailyPhraseKey, phraseXP, roundKey } from './phraseSets';
import { todayISO } from './dates';
import type { listeningIndex } from './listeningSearch';
import { wordKey } from './reading';
import { addXp, markDone } from './store';
import { phrasesOnPage } from './storyPhrases';
import type { Progress, WordExample } from './types';

type Source = ReturnType<typeof listeningIndex>[number];
export type Prompt = { source:Source; entry:Extract<WordExample,{book:string}>; start:number; end:number; label:string };
export type PhraseRound = { id:string; title:string; cafe:boolean; prompts:Prompt[] };
export type Answer = { phrase:string; method:'heard' | 'help' | 'read' };
// Each prompt stays on a deliberately chosen page. Reuse the reader's matching and audio,
// including its edition-specific senses. Never substitute a different story for a missing cue.
export function buildPhraseRounds(index:Source[]) {
  const pages=new Map<string,Source[]>();
  for (const row of index) {
    const id=row.book.id+'/'+row.page;
    if (!pages.has(id)) pages.set(id,[]);
    pages.get(id)!.push(row);
  }
  const rounds:PhraseRound[]=[];
  for (const set of sets) {
    const prompts:Prompt[]=[];
    for (const [phrase,book,page] of set.clues) {
      if (typeof phrase!=='string' || typeof book!=='string' || typeof page!=='number') throw Error('Invalid phrase reference');
      const rows=pages.get(book+'/'+page)??[];
      const target=wordKey(phrase);
      let prompt:Prompt|undefined;
      for (const source of rows) {
        const spans=new Set(phrasesOnPage(source.line,book).values());
        const item=[...spans].find(x=>wordKey(x.text)===target);
        if (!item) continue;
        const entry={word:item.text,meaning:item.meaning,book,page,sentence:source.line};
        prompt={source,entry,start:item.start,end:item.end,label:phrase[0].toUpperCase()+phrase.slice(1)};
        break;
      }
      if (!prompt) throw Error('Missing source for '+phrase+' on '+book+'/'+page);
      prompts.push(prompt);
    }
    rounds.push({id:set.id,title:set.title,cafe:set.id.startsWith('cafe-'),prompts});
  }
  return rounds;
}

// Draw plausible alternatives of similar length from the same section. A wrong answer
// must never be in the recorded sentence, even if the recording contains two set phrases.
export function phraseOptions(rounds:PhraseRound[],round:PhraseRound,item:Prompt,random=Math.random) {
  const line=wordKey(item.source.line);
  const target=wordKey(item.label);
  const size=target.split(' ').length;
  const distractors=rounds.filter(r=>r.cafe===round.cafe && r!==round)
    .flatMap(r=>r.prompts)
    .filter(p=>!line.includes(wordKey(p.label)) && !wordKey(p.label).includes(target))
    .map(({label})=>{
      const words=wordKey(label).split(' ');
      const affinity=words.some(w=>target.split(' ').includes(w)) ? 0.4 : 0;
      return {label,score:random()+affinity-.32*Math.abs(words.length-size)};
    }).sort((a,b)=>b.score-a.score);
  const list=distractors.slice(0,2).map(p=>p.label);
  list.splice(Math.floor(random()*3),0,item.label);
  return list;
}

export function finishPhraseRound(p:Progress,round:PhraseRound,answers:Answer[]) {
  const set=sets.find(s=>s.id===round.id);
  if (!set || answers.length!==set.clues.length ||
    !set.clues.every(([word],i)=>wordKey(answers[i]?.phrase??'')===wordKey(String(word)))) return;
  if (!p.days[todayISO()]?.done.includes(dailyPhraseKey)) {
    markDone(p,dailyPhraseKey);
    addXp(p,phraseXP);
  }
  markDone(p,roundKey(set.id));
}
