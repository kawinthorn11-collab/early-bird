import {addDays,todayISO} from './dates';
import type {Duration,Evidence} from './journey';

const two=(n:number)=>String(n).padStart(2,'0');
const atMinute=(m:number)=>two(Math.floor(m/60))+':'+two(m%60);
const middle=(a:number[])=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)/2)];
const sizeFor=(count:number):Duration=>count>=45?60:count>=20?25:count>=9?10:count>=3?3:.5;

// Use events that were already recorded. Never infer attention or time spent
// from an idle tab. Count days equally, regardless of points earned that day.
export function practiceRhythm(log:Evidence[]=[],day=todayISO(),now=Date.now()){
  const cutoff=addDays(day,-27);
  const windows=Array.from({length:8},()=>new Map<string,number>());
  const active=new Set<string>();
  const longest=new Map<string,number>();
  let previous:string|undefined,last=0,n=0;
  const sorted=log.filter(e=>e.help!=='skip'&&e.day>=cutoff&&e.day<=day&&e.at>0&&e.at<=now&&todayISO(e.at)===e.day)
    .sort((a,b)=>a.at-b.at);
  for(const e of sorted){
    active.add(e.day);
    const time=new Date(e.at),hour=time.getHours(),w=windows[Math.floor(hour/3)];
    if(!w.has(e.day))w.set(e.day,hour*60+time.getMinutes());
    if(e.kind!=='day')continue;
    const key=e.day+'/'+e.id.replace(/\.\d+$/,'');
    n=key===previous&&e.at-last<=300000?n+1:1;
    previous=key;last=e.at;
    longest.set(e.day,Math.max(longest.get(e.day)??0,n));
  }
  const [a,b]=windows.map((rows,index)=>({rows,index})).sort((x,y)=>y.rows.size-x.rows.size);
  const window=active.size>=4&&a.rows.size>=3&&a.rows.size>b.rows.size?{
    from:atMinute(a.index*180),to:atMinute((a.index+1)*180-1),days:a.rows.size,
    time:atMinute(Math.floor(middle([...a.rows.values()])/5)*5),
  }:undefined;
  const lengths=[...longest.values()];
  const count=middle(lengths);
  const pace=lengths.length>=4?{questions:count,duration:sizeFor(count),
    days:lengths.length,met:lengths.filter(v=>v>=count).length}:undefined;
  return {active:active.size,window,pace};
}
