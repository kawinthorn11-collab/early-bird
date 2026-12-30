import bank from '../content/skills-check.json';
import {addDays,daysBetween,todayISO} from './dates';
import {levels,independent,newPlanId,ratio,skills,type Band,type Evidence,type Skill,type StudyPlan,type PlanTask} from './journey';
import {arrange,type Activity} from './dayActivity';
import type {Progress} from './types';

export const examOrder:Skill[]=['listen','read','words','form','speak','write'];
type Item={id:string;band:string;passage:string;prompt:string;answer:string;other?:string[];required?:string[][];minWords?:number;tip:string};
export const checkItems:Record<Skill,Item[]>=bank;
const output=(s:Skill)=>s==='speak'||s==='write';
export function checkCard(_:Progress,task:PlanTask,seed:string):Activity|undefined{
  const item=checkItems[task.skill]?.find(i=>i.id===task.ref);
  if(task.kind!=='check'||!item)return;
  const {band,other,tip,required,id,...rest}=item;
  return {...rest,task,required,band:band as Band,tip,label:'ฝึกวัดผล',cue:output(task.skill)?
    'ลองมีคำเหล่านี้ในคำตอบ · '+required?.map(g=>g[0]).join(' · '):task.skill==='words'?'ลองแทนคำในประโยคด้วยแต่ละความหมาย แล้วอ่านทั้งประโยคอีกครั้ง':tip,
    ...(task.skill==='listen'?{src:'journey/checks/'+id+'.webm'}:{}),
    ...(task.skill==='speak'?{model:'journey/checks/'+id+'-reply.webm'}:{}),
    ...(other?{choices:arrange([item.answer,...other],seed)}:{})};
}
type Retest={offset:7|30;due:string;source:Evidence;result?:Evidence};
export function checkHistory(p:Progress,day=todayISO()){
  const all=p.journey?.log??[];
  const groups=new Map<string,Evidence[]>();
  for(const e of all){
    if(e.kind!=='check'||e.day>day||!e.band)continue;
    const group=groups.get(e.topic)??[];
    group.push(e);groups.set(e.topic,group);
  }
  const fresh:Evidence[]=[],schedule:Retest[]=[];
  for(const rows of groups.values()){
    rows.sort((a,b)=>a.at-b.at);
    const [source,...later]=rows;
    fresh.push(source);
    // One result belongs to just one window. Missing the week doesn't turn a
    // one-month return into two independent measurements.
    for(const offset of [7,30] as const){
      const due=addDays(source.day,offset);
      const result=later.find(r=>r.day>=due&&r.help!=='skip'&&(offset===30||daysBetween(source.day,r.day)<30));
      if(source.help==='skip'||source.help==='self')continue;
      if(offset===7&&daysBetween(source.day,day)>=30&&!result)continue;
      schedule.push({offset,due,source,result});
    }
  }
  const pending=schedule.filter(s=>!s.result&&s.due<=day).sort((a,b)=>a.due.localeCompare(b.due));
  return {fresh,schedule,pending,seen:groups};
}
export function bandReport(fresh:Evidence[],skill:Skill){
  return levels.map(band=>{
    const opportunities=fresh.filter(r=>r.skill===skill&&r.band===band&&!['self','skip'].includes(r.help)).slice(-6);
    const correct=opportunities.filter(r=>independent(r)&&r.ok).length;
    const days=new Set(opportunities.map(s=>s.day)).size;
    const fraction=opportunities.length?correct/opportunities.length:0;
    return {band,n:opportunities.length,correct,days,met:opportunities.length>=3&&days>=2&&fraction>=.75,fraction};
  });
}
function levelFor(p:Progress,items:Evidence[],s:Skill):Band{
  const last=p.placement?.at(-1)?.level;
  let target=last&&['B2','C1','C2'].includes(last)?2:last==='B1'?1:0;
  const lastFew=items.filter(r=>r.skill===s&&r.help!=='self'&&r.help!=='skip');
  if(lastFew.length){
    target=levels.indexOf(lastFew.at(-1)!.band!);
    const probes=lastFew.filter(e=>e.band===levels[target]).slice(-3);
    const correct=probes.filter(e=>e.ok&&independent(e)).length;
    if(correct>=2&&correct/probes.length>=.66)target++;
    else if(probes.length>1&&correct===0)target--;
  }
  return levels[Math.max(0,Math.min(2,target))];
}
export function assessment(p:Progress,mode:'weekly'|'range'|'review',at=Date.now()):StudyPlan|null{
  const {pending,fresh,seen}=checkHistory(p,todayISO(at));
  const tasks:PlanTask[]=[];
  const choose=(skill:Skill,band:Band,any=false)=>{
    const candidates=checkItems[skill].filter(row=>!seen.has('check:'+row.id)&&!tasks.some(t=>t.ref===row.id));
    const item=candidates.find(row=>row.band===band)??(any?candidates.sort((x,y)=>
      Math.abs(levels.indexOf(x.band as Band)-levels.indexOf(band))-Math.abs(levels.indexOf(y.band as Band)-levels.indexOf(band)))[0]:undefined);
    if(item)tasks.push({kind:'check',ref:item.id,skill});
  };
  if(mode==='review'){
    for(const {source} of pending){
      const ref=source.topic.slice('check:'.length);
      if(checkItems[source.skill].some(row=>row.id===ref))tasks.push({kind:'check',ref,skill:source.skill});
      if(tasks.length===6)break;
    }
  }else if(mode==='range'){
    for(const band of levels)for(const skill of examOrder)choose(skill,band);
  }else for(const skill of examOrder)choose(skill,levelFor(p,fresh,skill),true);
  if(!tasks.length)return null;
  return {created:at,id:newPlanId(at),at,cursor:0,mode:'check',aim:'service',duration:tasks.length>6?25:10,tasks};
}

function summary(rows:Evidence[]){
  const self=rows.filter(x=>x.help==='self').length;
  const skipped=rows.filter(x=>x.help==='skip').length;
  const independentRows=rows.filter(independent);
  const assisted=rows.filter(r=>r.help==='hint'||r.help==='replay');
  return {self,skipped,first:ratio(independentRows),helped:ratio(assisted),success:ratio([...independentRows,...assisted].map(r=>({...r,ok:r.ok&&independent(r)})))};
}
export function skillSummary(p:Progress,period:7|30=7,day=todayISO()){
  const {fresh,pending,schedule}=checkHistory(p,day);
  const novel=(p.journey?.log??[]).filter(e=>e.kind!=='check'||fresh.includes(e));
  const current=novel.filter(e=>e.day>addDays(day,-period)&&e.day<=day);
  const previous=novel.filter(e=>e.day>addDays(day,-2*period)&&e.day<=addDays(day,-period));
  const rows=examOrder.map(skill=>{
    const subset=current.filter(e=>e.skill===skill);
    const before=summary(previous.filter(e=>e.skill===skill)).success;
    const stats=summary(subset);
    const bands=bandReport(fresh,skill);
    return {skill,label:skills[skill],bands,level:bands.filter(b=>b.met).at(-1)?.band,stats,before,
      delta:stats.success.n>=3&&before.n>=3?stats.success.pct!-before.pct!:null,
      output:output(skill)};
  });
  const retention=([7,30] as const).map(offset=>{
    const windows=schedule.filter(r=>r.offset===offset&&r.result&&r.source.ok&&independent(r.source));
    const results=windows.map(r=>r.result!).filter(e=>!['self','skip'].includes(e.help));
    return {offset,...summary(results).success};
  });
  const rested=rows.filter(r=>r.stats.success.n>=2).sort((a,b)=>a.stats.success.pct!-b.stats.success.pct!);
  return {rows,retention,pending:pending.length,totals:summary(current),fresh:fresh.length,weak:rested.find(r=>r.stats.success.pct!<80)?.skill};
}
