import {fsrs,createEmptyCard,Rating,State} from 'ts-fsrs';
import {addDays,daysBetween,isISODate,todayISO} from './dates';
import type {BookWord} from './types';
import {normalize} from './answerTools';

export const steps=[
  ['New','เพิ่งเก็บ'],['Recognize','จำได้เมื่อเห็น'],['Understand','เข้าใจในประโยค'],
  ['Recall','นึกได้เอง'],['Use','ลองใช้เอง'],['Mastered','ใช้ได้และจำข้ามสัปดาห์'],
] as const;
export type WordMemory={
  s:number;d:number;gap:number;n:number;miss:number;last:string;since:string;
  recognized?:boolean;understood?:boolean;recalled?:number;applied?:string;retained?:boolean;
};
export type ReviewAction='rate'|'meaning'|'context'|'recall'|'use';
export type Grade='again'|'good'|'easy'|'hard';
const grades={again:Rating.Again,hard:Rating.Hard,good:Rating.Good,easy:Rating.Easy} as const;
// FSRS-6 day-based scheduling. Store the numeric state, never Date instances in cloud records.
// Use noon UTC as the stable anchor for each local calendar date across DST and time zones.
const algo=fsrs({request_retention:.9,maximum_interval:180,enable_fuzz:false,enable_short_term:false});
const anchor=(day:string)=>new Date(day+'T12:00:00Z');
export function validWordMemory(m:unknown):m is WordMemory{
  const v=m as WordMemory;
  return !!v&&typeof v==='object'&&Number.isFinite(v.s)&&v.s>0&&v.s<=36500
    &&Number.isFinite(v.d)&&v.d>=1&&v.d<=10
    &&[v.gap,v.n,v.miss,v.recalled??0].every(n=>Number.isSafeInteger(n)&&n>=0)&&v.gap<=180&&v.n>0&&v.miss<=v.n
    &&isISODate(v.last)&&isISODate(v.since)&&v.last>=v.since
    &&(v.applied===undefined||(isISODate(v.applied)&&v.applied>=v.since&&v.applied<=v.last))&&[v.recognized,v.understood,v.retained].every(x=>x===undefined||typeof x==='boolean');
}
function initial(m:WordMemory|undefined,day:string){
  const blank=createEmptyCard(anchor(day));
  if(!validWordMemory(m))return blank;
  return {...blank,state:State.Review,stability:m.s,difficulty:m.d,scheduled_days:m.gap,lapses:m.miss,
    reps:m.n,last_review:anchor(m.last),due:anchor(addDays(m.last,m.gap))};
}
export function memoryStep(card:BookWord){
  const m=card.memory;
  // A legacy self-rating is evidence of familiarity only. No retroactive claim of production.
  if(!validWordMemory(m))return card.stage>0?1:0;
  if(m.applied&&m.retained&&(m.recalled??0)>=2&&!card.difficult)return 5;
  if(m.applied)return 4;
  if(m.recalled)return 3;
  if(m.understood)return 2;
  if(m.recognized)return 1;
  return 0;
}
export function estimateRecall(m?:WordMemory,day=todayISO()){
  if(!validWordMemory(m)||day<=m.last)return;
  return Math.round(100*algo.retrievability(initial(m,day),anchor(day)));
}
export const assistedReview=(grade:Grade,method:ReviewAction)=>grade==='hard'&&method!=='rate';
export function scheduleWord(card:BookWord,grade:Grade,method:ReviewAction,day=todayISO()){
  const prior=validWordMemory(card.memory)?card.memory:undefined;
  if(prior&&prior.last>=day)return prior;
  const {card:next}=algo.next(initial(prior,day),anchor(day),grades[grade]);
  // A first encounter gets a short confirmation the following day even on a correct answer.
  // A lapse always returns tomorrow. Subsequent intervals react to difficulty and actual elapsed days.
  // Until learners can actively use a word, keep practice opportunities close together.
  const limit=method==='meaning'?3:method==='context'?5:!prior?.applied&&method==='recall'?7:method==='use'?14:180;
  // A replay or revealed answer is practice, not evidence for a higher level.
  // Keep the same task for tomorrow. A manual Hard rating still follows FSRS.
  const helped=assistedReview(grade,method);
  const gap=grade==='again'||helped?1:!prior?(grade==='easy'?3:1):Math.max(1,Math.min(limit,next.scheduled_days));
  const m:WordMemory={...prior,s:next.stability,d:next.difficulty,gap,n:next.reps,miss:next.lapses,last:day,since:prior?.since??day};
  if(grade==='again'||helped){
    if(helped&&!prior&&card.stage>0)m.recognized=true;
    m.retained=false;
    return m;
  }
  m.recognized=true;
  if(method==='context'||method==='recall'||method==='use')m.understood=true;
  if(method==='recall'){
    m.recalled=(prior?.recalled??0)+1;
    if(prior?.applied&&daysBetween(prior.applied,day)>=7&&daysBetween(prior.last,day)>=7)m.retained=true;
  }
  if(method==='use'&&!prior?.applied)m.applied=day;
  return m;
}
export function interval(card:BookWord,grade:Grade){
  return scheduleWord(card,grade,'rate').gap;
}
export function wordPriority(a:BookWord,b:BookWord){
  return a.due.localeCompare(b.due)||Number(!!b.difficult)-Number(!!a.difficult)||
    (estimateRecall(a.memory)??100)-(estimateRecall(b.memory)??100)||a.at-b.at;
}
export function transferCheck(card:BookWord,sentence:string){
  const line=normalize(sentence),word=normalize(card.word);
  if(!word||!(' '+line+' ').includes(' '+word+' '))return 'ลองใส่คำหรือวลีที่กำลังฝึกในประโยคนี้';
  if(line===normalize(card.sentence))return 'ลองเปลี่ยนผู้พูด สถานที่ หรือรายละเอียดสักอย่าง';
  if(line.split(' ').length<Math.max(4,word.split(' ').length+2))return 'เพิ่มอีกสักนิดให้เห็นว่าคุณใช้คำนี้ในสถานการณ์ไหน';
  return '';
}
export function transitionTask(w:BookWord,choices:boolean):ReviewAction{
  const score=memoryStep(w);
  if(score===0&&choices)return 'meaning';
  if(score===1&&choices)return 'context';
  if(score===3&&!w.difficult)return 'use';
  return 'recall';
}
