import {isGuestVoice,type GuestVoice} from './guestPractice';
import {daysBetween, isISODate, todayISO, type ISODate} from './dates';
import type {Progress} from './types';

export const skills={listen:'ฟัง',read:'อ่าน',words:'คำศัพท์',form:'ไวยากรณ์',speak:'พูด',write:'เขียน'} as const;
export type Skill=keyof typeof skills;
export const goals={service:'งานที่ Denali',class:'วิชา BU',exams:'TOEIC / IELTS',library:'อ่านและจำศัพท์',sound:'ฟังให้ทัน'} as const;
export type Aim=keyof typeof goals;
export const levels=['A2','B1','B2'] as const;
export type Band=typeof levels[number];
export const durations=[0.5,3,10,25,60] as const;
export type Duration=typeof durations[number];
export type PlanTask={kind:'course'|'scene'|'fix'|'word'|'campus'|'check'|'story'|'film';ref:string;skill:Skill;guest?:GuestVoice};
export type StudyPlan={
  id:string;at:number;created:number;aim:Aim;duration:Duration;tasks:PlanTask[];
  cursor:number;closed?:boolean;played?:number;assisted?:boolean;mode:'local'|'ai'|'check';
};
// A single immutable result per prompt. Speech and the learner's words stay out of the log.
export type Evidence={
  id:string;at:number;day:ISODate;topic:string;skill:Skill;band?:Band;
  typed?:boolean;guest?:GuestVoice;startMs?:number;spanMs?:number;talkMs?:number;ok:boolean;help:'first'|'replay'|'hint'|'self'|'skip';kind:'day'|'check'|'life'|'voice'|'memory'|'story'|'film'|'counter';
};
export type Journey={plan?:StudyPlan;short?:StudyPlan;check?:StudyPlan;log?:Evidence[];pref?:{at:number;aim:Aim;duration:Duration}};
const kinds=['course','scene','fix','word','campus','check','story','film'];
const id=(s:unknown,n=160)=>typeof s==='string'&&s.length>0&&s.length<=n;
const at=(t:unknown)=>Number.isSafeInteger(t)&&Number(t)>=0;
function validPlan(plan:StudyPlan){
  return !!plan && id(plan.id,64) && at(plan.created)&&at(plan.at) && Object.hasOwn(goals,plan.aim)
    && durations.includes(plan.duration) && ['local','ai','check'].includes(plan.mode)
    && Array.isArray(plan.tasks) && plan.tasks.length>0 && plan.tasks.length<=80
    && plan.tasks.every(t=>t&&kinds.includes(t.kind)&&id(t.ref,350)&&Object.hasOwn(skills,t.skill)
      &&(t.guest===undefined||t.kind==='scene'&&t.skill==='listen'&&isGuestVoice(t.guest)&&/^[a-z0-9-]+$/.test(t.ref)))
    && Number.isInteger(plan.cursor) && plan.cursor>=0 && plan.cursor<=plan.tasks.length
    && (plan.played===undefined||at(plan.played)) && (plan.assisted===undefined||typeof plan.assisted==='boolean')
    && (plan.closed===undefined || typeof plan.closed==='boolean');
}
export const LOG_LIMIT=1800;
function validTiming(e:Evidence){
  if(e.kind!=='counter')return e.startMs===undefined&&e.spanMs===undefined&&e.talkMs===undefined;
  const parts=/^counter:(order|clarify|retell):([a-z]{1,32}):[a-z]{1,32}$/.exec(e.topic);
  if(!parts||e.id!==['counter',e.day,parts[2],parts[1]].join('.')||!e.band)return false;
  const step=parts[1];
  if(step==='order'?(e.skill!=='listen'||e.typed):e.skill!==(e.typed?'write':'speak'))return false;
  if((step==='retell')!==(e.help==='self'))return false;
  if(e.startMs!==undefined&&(step!=='clarify'||e.help!=='first'||!e.ok||!at(e.startMs)||e.startMs>45000))return false;
  if(e.spanMs===undefined&&e.talkMs===undefined)return true;
  return step==='retell'&&!e.typed&&e.talkMs!==undefined&&e.spanMs!==undefined&&at(e.talkMs)&&at(e.spanMs)
    &&e.talkMs>=1000&&e.talkMs<=120000&&e.spanMs>0&&e.spanMs<=e.talkMs;
}
export function validJourney(v:unknown):v is Journey {
  const j=v as Journey;
  if(!j || typeof j!=='object' || Array.isArray(j))return false;
  if(j.plan!==undefined&&(!validPlan(j.plan)||j.plan.mode==='check'))return false;
  if(j.short!==undefined&&(!validPlan(j.short)||j.short.mode!=='local'||j.short.duration!==.5
    ||j.short.tasks.length!==1||j.short.tasks[0].skill!=='listen'||j.short.id===j.plan?.id||j.short.id===j.check?.id))return false;
  if(j.check!==undefined&&(!validPlan(j.check)||j.check.mode!=='check'))return false;
  if(j.pref!==undefined && !(j.pref && at(j.pref.at) && Object.hasOwn(goals,j.pref.aim) && durations.includes(j.pref.duration)))return false;
  return j.log===undefined || Array.isArray(j.log)&&j.log.length<=LOG_LIMIT&&j.log.every(e=>!!e&&id(e.id)&&at(e.at)&&isISODate(e.day)
    &&id(e.topic,256)&&Object.hasOwn(skills,e.skill)&&(e.band===undefined||levels.includes(e.band))&&typeof e.ok==='boolean'&&(e.typed===undefined||typeof e.typed==='boolean')
    &&(e.guest===undefined||isGuestVoice(e.guest)&&e.kind==='day'&&e.skill==='listen'&&/^scene:[a-z0-9-]+$/.test(e.topic))
    && ['first','replay','hint','self','skip'].includes(e.help)&&['day','check','life','voice','memory','story','film','counter'].includes(e.kind)&&validTiming(e));
}
const newer=<T extends {at:number}>(a?:T,b?:T)=>!a?b:!b?a:
  a.at!==b.at?a.at>b.at?a:b:JSON.stringify(a)>JSON.stringify(b)?a:b;
function joinPlan(a?:StudyPlan,b?:StudyPlan){
  if(!a||!b)return a??b;
  if(a.id!==b.id)return a.created!==b.created?a.created>b.created?a:b:a.id>b.id?a:b;
  if(!!a.closed!==!!b.closed)return a.closed?a:b;
  if(a.cursor!==b.cursor)return a.cursor>b.cursor?a:b;
  const keep={...newer(a,b)!};
  if(a.assisted||b.assisted)keep.assisted=true;
  if(a.played||b.played)keep.played=Math.max(a.played??0,b.played??0);
  return keep;
}
function joinLog(a:Evidence[]=[],b:Evidence[]=[]){
  const map=new Map<string,Evidence>();
  for(const item of [...a,...b]){
    const old=map.get(item.id);
    // If two offline devices answer the same step, keep the first attempt.
    if(!old||item.at<old.at||item.at===old.at&&JSON.stringify(item)<JSON.stringify(old))map.set(item.id,item);
  }
  return [...map.values()].sort((a,b)=>a.at-b.at||(a.id<b.id?-1:a.id>b.id?1:0)).slice(-LOG_LIMIT);
}
export function joinJourney(a?:Journey,b?:Journey):Journey{
  const plan=joinPlan(a?.plan,b?.plan),check=joinPlan(a?.check,b?.check),pref=newer(a?.pref,b?.pref);
  const short=joinPlan(a?.short,b?.short);
  const log=joinLog(a?.log,b?.log);
  return {...(plan&&{plan}),...(short&&{short}),...(check&&{check}),...(pref&&{pref}),...(log.length?{log}:{})};
}
export function noteEvidence(p:Progress,e:Evidence) {
  const j=p.journey??={};
  if(j.log?.some(x=>x.id===e.id))return false;
  j.log=joinLog(j.log,[e]);return true;
}
export const evidenceId=(plan:StudyPlan,index=plan.cursor)=>plan.id+'.'+index;
export const resultFor=(p:Progress,plan:StudyPlan,index=plan.cursor)=>p.journey?.log?.find(e=>e.id===evidenceId(plan,index));
export const resultsOf=(p:Progress,plan:StudyPlan)=>p.journey?.log?.filter(e=>e.id.startsWith(plan.id+'.'))??[];
// A single 30-second visit uses a separate slot, including across sync and reload.
export function activeRun(p:Progress,plan:StudyPlan){
  const j=p.journey;
  return plan.mode==='check'?j?.check:j?.short?.id===plan.id?j.short:j?.plan;
}
export function reachNext(p:Progress,plan:StudyPlan,at=Date.now()) {
  const run=activeRun(p,plan);
  if(!run||run.id!==plan.id||run.closed||run.cursor!==plan.cursor||!resultFor(p,run))return false;
  run.at=at;run.cursor++;delete run.played;delete run.assisted;
  if(run.cursor===run.tasks.length)run.closed=true;
  return true;
}
export const independent=(e:Evidence)=>e.help==='first';
export function recentEvidence(p:Progress,days:number,end=todayISO()){
  return (p.journey?.log??[]).filter(e=>{const age=daysBetween(e.day,end);return age>=0&&age<days;});
}
export function ratio(rows:Evidence[]) {
  const n=rows.length,right=rows.filter(e=>e.ok).length;
  return {n,right,pct:n?Math.round(100*right/n):null};
}
export function weakest(p:Progress,day=todayISO()):Skill|undefined{
  const data=recentEvidence(p,28,day).filter(e=>!['self','skip'].includes(e.help));
  const rates=(Object.keys(skills) as Skill[]).map(skill=>{
    const rows=data.filter(e=>e.skill===skill).slice(-15);
    return {skill,n:rows.length,rate:(rows.filter(e=>independent(e)&&e.ok).length+1)/(rows.length+2)};
  });
  return rates.filter(r=>r.n>=2&&r.rate<0.7).sort((a,b)=>a.rate-b.rate||b.n-a.n)[0]?.skill;
}
export function newPlanId(at=Date.now()){
  return 'r'+at.toString(36)+'-'+Math.random().toString(36).slice(2,10);
}
