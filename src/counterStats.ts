import {addDays,todayISO} from './dates';
import {recentEvidence,ratio,type Band,type Evidence} from './journey';
import type {Progress} from './types';

export type CounterStep='order'|'clarify'|'retell';
export type CounterTake={step:CounterStep;ok:boolean;help:Evidence['help'];typed?:boolean;startMs?:number;spanMs?:number;talkMs?:number};
export type CounterScene={id:string;level:Band;ref:string};
export function counterId(id:string,step:CounterStep,day=todayISO()){
  return ['counter',day,id,step].join('.');
}
/** Create a record using only public scene codes and bounded measurements. */
export function counterResult(scene:CounterScene,take:CounterTake,at=Date.now()):Evidence{
  const day=todayISO(at),{step,ok,typed,help}=take;
  const e:Evidence={kind:'counter',topic:['counter',step,scene.id,scene.ref].join(':'),at,day,ok,
    id:counterId(scene.id,step,day),band:scene.level,help:step==='retell'?'self':help,
    skill:step==='order'?'listen':typed?'write':'speak'};
  if(step!=='order'&&typed)e.typed=true;
  if(step==='clarify'&&help==='first'&&ok&&take.startMs!==undefined&&Number.isInteger(take.startMs)
    &&take.startMs>=0&&take.startMs<=45000)e.startMs=take.startMs;
  if(step==='retell'&&!typed&&take.talkMs&&take.spanMs&&take.talkMs<=120000&&take.talkMs>=1000
    &&Number.isInteger(take.spanMs)&&Number.isInteger(take.talkMs)&&take.spanMs<=take.talkMs&&take.spanMs>0){
    e.talkMs=take.talkMs;e.spanMs=take.spanMs;
  }
  return e;
}
export const elapsedLabel=(ms:number)=>ms<60000?(ms/1000).toFixed(1)+' วิ':Math.floor(ms/60000)+' นาที '+Math.floor(ms%60000/1000)+' วิ';
const own=(e:Evidence)=>e.ok&&e.help==='first';
const independentRate=(rows:Evidence[])=>ratio(rows.map(e=>({...e,ok:own(e)})));
const category=(e:Evidence,step:CounterStep)=>e.kind==='counter'&&e.topic.startsWith('counter:'+step+':');
function metric(rows:Evidence[],typed:boolean){
  const data=rows.filter(e=>own(e)&&!!e.typed===typed&&e.startMs!==undefined).map(e=>e.startMs!).sort((a,b)=>a-b);
  const half=data.length>>1,lower=Math.floor((data.length-1)/2);
  return {n:data.length,ms:data.length?Math.round((data[half]+data[lower])/2):null};
}
function measures(rows:Evidence[]){
  const checked=rows.filter(r=>!['self','skip'].includes(r.help));
  const orders=checked.filter(r=>category(r,'order')),requests=checked.filter(r=>category(r,'clarify'));
  const stories=rows.filter(e=>category(e,'retell')&&e.help==='self'&&!e.typed&&e.spanMs);
  return {
    orders:independentRate(orders),request:independentRate(requests),
    once:independentRate(checked.filter(e=>e.skill==='listen'&&!e.topic.startsWith('phonics:'))),
    helped:orders.filter(r=>r.help!=='first'&&r.ok).length,
    voice:metric(requests,false),keys:metric(requests,true),
    story:{n:stories.length,best:stories.length?Math.max(...stories.map(v=>v.spanMs!)):null},
    total:orders.length+requests.length+stories.length,
  };
}
export function counterReport(p:Progress,period:7|30=7,day=todayISO()){
  return {
    now:measures(recentEvidence(p,period,day)),
    before:measures(recentEvidence(p,period,addDays(day,-period))),
  };
}
// A first-try success on the same target retires that particular recommendation.
export function counterFocus(rows:Evidence[]){
  const covered=new Set<string>();
  for(const e of [...rows].reverse()){
    if(e.help==='skip'||e.help==='self')continue;
    if(e.topic.startsWith('scene:')&&own(e)){
      covered.add(e.topic.split(':')[1]);continue;
    }
    const clarify=category(e,'clarify');
    if(!clarify&&!category(e,'order'))continue;
    const ref=clarify?'repeat':e.topic.split(':')[3];
    if(!ref||covered.has(ref))continue;
    if(own(e)){covered.add(ref);continue}
    return {target:clarify?'clarify':'order',ref} as const;
  }
}
