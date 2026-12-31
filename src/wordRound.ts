import type {BookWord,Progress} from './types';
import {arrange,normalize} from './answerTools';
import {fieldNotes} from './lessonMedia';
import {todayISO} from './dates';
import {noteEvidence,newPlanId} from './journey';
import {exampleKey,clozeSentence,hideRepeatedAnswer,reviewWordGrade} from './reading';
import {transitionTask,type ReviewAction} from './wordMemory';

export const starterWords=['C01','G01','G02'].map(lesson=>{
  const f=fieldNotes[lesson];
  return {lesson,word:f.focus,meaning:f.meaning,sentence:f.line};
});
const alternates=Object.values(fieldNotes).map(f=>({word:f.focus,meaning:f.meaning}));
export function wordQuestion(w:BookWord,seed:string,pool:readonly {word:string;meaning:string}[]=alternates){
  const hit=clozeSentence(w.sentence,w.word,w.book?w.wordAt:undefined);
  const prompt=hit?hideRepeatedAnswer(hit.before,w.word)+' ______ '+hideRepeatedAnswer(hit.after,w.word):'';
  const method=transitionTask(w,!!prompt&&!!w.meaning.trim());
  const meaning=method==='meaning';
  const answer=meaning?w.meaning:w.word;
  const options=[answer];
  if(meaning||method==='context'){
    const start=Math.abs(Array.from(seed).reduce((x,c)=>(x*31+c.charCodeAt(0))|0,71))%pool.length;
    const seen=new Set([normalize(answer)]);
    for(let i=0;i<pool.length&&options.length<3;i++){
      const other=pool[(start+i)%pool.length];
      const value=meaning?other.meaning:other.word;
      if(seen.has(normalize(value))||normalize(other.word)===normalize(w.word)||normalize(other.meaning)===normalize(w.meaning))continue;
      if(clozeSentence(w.sentence,other.word))continue;
      options.push(value);seen.add(normalize(value));
    }
  }
  return {method,answer,prompt,choices:arrange(options,seed)};
}
// Re-read the current card to avoid a second reward after another tab has rated or removed it.
export function finishWord(p:Progress,w:BookWord,method:ReviewAction,ok:boolean,hint:boolean,own?:string) {
  const current=p.bookWords?.[exampleKey(w)],day=todayISO();
  if(!current||!('word' in current)||current.saved!==w.saved||current.meaning!==w.meaning||current.sentence!==w.sentence||current.word!==w.word||current.due>day||current.memory?.last===day)return;
  if(ok&&method==='use'&&own)current.own=own.trim().slice(0,320);
  reviewWordGrade(p,current,!ok?'again':hint?'hard':'good',undefined,undefined,undefined,method);
  noteEvidence(p,{id:newPlanId(),at:Date.now(),day,topic:'word:'+method,skill:'words',kind:'memory',typed:['recall','use'].includes(method),ok,
    help:method==='use'?'self':hint?'hint':'first'});
}
