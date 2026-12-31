import sets from '../content/shift-check.json';
import {arrange,normalize} from './answerTools';
import {counterId,type CounterStep} from './counterStats';
import type {Band,Evidence} from './journey';
import type {Voice} from './audio';
import {todayISO} from './dates';
import type {Progress} from './types';

export type Ticket=Omit<typeof sets[number],'level'|'voice'|'second'>&{level:Band;voice:Voice;second:Voice};
export const tickets:Ticket[]=sets as Ticket[];
export const speeds={A2:'โต๊ะเดียว',B1:'สองโต๊ะ',B2:'ช่วงเร่งด่วน'};
export const details={A2:'ฟังคำขอ 2 ช่วง แล้วจับสิ่งที่เปลี่ยน',B1:'สองโต๊ะพูดสลับกัน 3 ช่วง',B2:'4 ช่วง พูดเร็วขึ้นและเปลี่ยนใจซ้ำ'};
export const counterSrc=(s:Ticket,part:number|'ask'|'model'|'reply')=>'denali/check/'+s.id+'-'+part+'.webm';
export function orderLines(s:Ticket){
  const rows=s.lines.map((line,i)=>{
    const other=i===1&&s.other>0;
    return {line,src:counterSrc(s,i),table:other?s.other:s.table,voice:other?s.second:s.voice};
  });
  // Keep each table's own conversation in order. The interruption may occur
  // at the start, middle or end, so listening only to the last line won't work.
  if(s.other)rows.splice(s.otherAt,0,...rows.splice(1,1));
  return rows;
}
export const orderChoices=(s:Ticket,day=todayISO())=>arrange(s.options,s.id+'.'+day);
export const recorded=(p:Progress,s:Ticket,step:CounterStep,day=todayISO())=>
  p.journey?.log?.find(e=>e.id===counterId(s.id,step,day));
export function nextTicket(p:Progress,level:Band,previous?:string,day=todayISO()){
  const candidates=tickets.filter(t=>t.level===level&&t.id!==previous);
  const answers=p.journey?.log?.filter(e=>e.kind==='counter'&&e.day<=day&&e.band===level)??[];
  const recent=(t:Ticket)=>answers.filter(e=>e.topic.split(':')[2]===t.id).at(-1)?.at??0;
  // Resume a partially completed shift first. Otherwise try a fresh story.
  return candidates.find(t=>recorded(p,t,'order',day)&&!recorded(p,t,'clarify',day))
    ??candidates.sort((a,b)=>recent(a)-recent(b))[0];
}
export function suggestedLevel(p:Progress):Band{
  const log=(p.journey?.log??[]).filter(e=>e.kind==='counter'&&e.topic.startsWith('counter:order:'));
  const ready=(band:Band)=>{
    const latest=log.filter(r=>r.band===band).slice(-4);
    return latest.filter(e=>e.help==='first'&&e.ok).length>=3;
  };
  return ready('B1')||ready('B2')?'B2':ready('A2')?'B1':'A2';
}
export function currentStep(p:Progress,s:Ticket,day=todayISO()):CounterStep{
  if(recorded(p,s,'order',day)&&!recorded(p,s,'clarify',day))return 'clarify';
  return 'order';
}
// A narrow intent check for a clarification request, not a judgment of grammar.
// Recognize a request to repeat, an open question or a relevant choice.
export function clarify(value:string,s:Ticket):'again'|'detail'|'try'{
  if(normalize(s.model)===normalize(value))return 'detail';
  const t=normalize(value).replace(/\b(i'm|i am|im|i'm so|so)? ?sorry\b/g,' ').replace(/\b(please|excuse me|just)\b/g,' ').replace(/\s+/g,' ').trim();
  if(t.length>320||/\b(don't|do not|never|stop|no need|won't|couldn't you|can't you)\b/.test(t))return 'try';
  if(/^(?:pardon(?: me)?|come again|say (?:that |it )?again|one more time|could you speak (?:more )?(?:slowly|slower)|repeat(?: that| it| the order)?)$/.test(t)||
    /\b(?:can|could|will|would) (?:you|we) (?:mind )?(?:repeat(?:ing)?|clarify|speak (?:more )?(?:slowly|slower)|slow down|say(?:ing)? (?:it|that) (?:again|one more time|more slowly)|go over (?:it|that) again)\b/.test(t)||
    /\b(?:i (?:didn't|did not|couldn't|could not) (?:hear|catch|understand) (?:you|that|it)|what did you say)\b/.test(t))return 'again';
  const open=/\b(what|which) (?:one|item|kind|part|thing|extra|do you mean|did you mean|exactly|would you like|are you referring to)\b|\b(?:what|which) (?:did you|do you|should i|can i|would (?:she|he)|was that|goes on)\b|\b(?:what|which) would (?:you|we) like\b|\b(?:what|which) (?:is|was) it\b/;
  if(/\b(?:how would you like (?:it|that)|how you would like (?:it|that)|extra (?:of )?what|could you be more specific|can you be more specific|what is that|what was that)\b/.test(t)||open.test(t))return 'detail';
  const topic=new Set(normalize(s.model+' '+s.reply+' '+s.follow+' '+s.options[0]).split(' ').filter(w=>w.length>2&&!/^(?:could|will|would|like|should|that|this|which|what|with|and|you|your|the|sorry|have|more|one|please|for|extra|can|get|put|want|need|does|our|there|are|bring|tell|how|when|mean|time)$/.test(w)));
  const anchored=t.split(' ').some(word=>topic.has(word))||s.id==='birthday'&&/\b(?:when|time)\b/.test(t);
  if(anchored&&/\b(?:(?:what|which|when|how|where)\b|(?:do|did|would) you (?:mean|want|like|prefer)\b|(?:is|was) (?:it|that)\b|(?:should|can) i\b.{1,75}\bor\b)/.test(t))return 'detail';
  return 'try';
}
export const counterHelp=(read:boolean,plays:number):Evidence['help']=>read?'hint':plays>1?'replay':'first';
export function keyDelay(from:number|undefined,now:number,isSingleLetter:boolean){
  const ms=from===undefined?-1:Math.round(now-from);
  return isSingleLetter&&ms>=0&&ms<=45000?ms:undefined;
}
