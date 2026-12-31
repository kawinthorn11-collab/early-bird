import scenarios from '../content/shift.json';
import notes from '../content/reply-notes.json';
import {todayISO} from './dates';
import {noteEvidence} from './journey';
import {normalize} from './answerTools';
import {addXp,markDone} from './store';
import type {Progress} from './types';

export const replyPrompts=scenarios.map(task=>{
  const {phrase,note}=notes[task.id as keyof typeof notes];
  const start=task.answer.toLowerCase().replace(/’/g,"'").indexOf(phrase.toLowerCase().replace(/’/g,"'"));
  return {...task,phrase,note,start};
});
export type Reply=typeof replyPrompts[number];
export const categories=[...new Set(replyPrompts.map(item=>item.category))];
export const replyKey=(id:string)=>'reply:'+id;
export const practiced=(p:Progress,day=todayISO())=>new Set(p.days[day]?.done.filter(k=>k.startsWith('reply:'))??[]);
// Respect the first reflection per prompt per day. On the next day, offer
// requested retries (oldest first) before new items. Logs are time-ordered.
export function pendingReplies(p:Progress,day=todayISO()){
  const seen=practiced(p,day);
  const pending=new Set<string>();
  for(const e of p.journey?.log??[]){
    if(e.help!=='self'||!e.topic.startsWith('reply:'))continue;
    pending.delete(e.topic);
    if(!e.ok&&e.day<day&&!seen.has(e.topic))pending.add(e.topic);
  }
  return pending;
}
export function recommendReply(p:Progress,id?:string,day=todayISO(),after?:Reply){
  const seen=practiced(p,day);
  const retry=pendingReplies(p,day);
  const recent=new Set(p.journey?.log?.map(e=>e.topic));
  const pool=replyPrompts.filter(x=>x.id!==after?.id&&!seen.has(replyKey(x.id)));
  const unseen=pool.filter(x=>!recent.has(replyKey(x.id)));
  const preferred=(items:Reply[])=>items.find(x=>x.category===after?.category)??items[0];
  return replyPrompts.find(x=>x.id===id)??pool.find(x=>replyKey(x.id)===retry.values().next().value)??
    preferred(unseen)??preferred(pool)??replyPrompts[after?(replyPrompts.indexOf(after)+1)%replyPrompts.length:0];
}
// Check whether there's a reply to reflect on, not whether it sounds native.
// No free-form text is persisted, sent for analysis or converted into a score.
export function readyToCompare(value:string,prompt:string){
  const tokens=normalize(value).split(' ').filter(word=>/[a-z]/.test(word));
  return value.length<=450&&new Set(tokens).size>=2&&normalize(prompt)!==normalize(value);
}
export function saveReply(p:Progress,taskId:string,retry=false,at=Date.now()){
  const item=replyPrompts.find(x=>x.id===taskId);
  if(!item||practiced(p).has(replyKey(taskId)))return false;
  const day=todayISO(at),key=replyKey(taskId);
  if(day!==todayISO()||!noteEvidence(p,{id:key+'.'+day,at,day,skill:'write',help:'self',typed:true,ok:!retry,kind:'day',topic:key}))return false;
  markDone(p,key);
  addXp(p,5);
  return true;
}
