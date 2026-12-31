import {addDays,todayISO} from './dates';
import {skills,levels,type Skill,type Evidence} from './journey';
import {studyDays} from './streak';
import type {Progress} from './types';

export const focusRoute:Record<Skill,string>={
  listen:'/cinema',words:'/memory',form:'/path/find',read:'/books/smart',speak:'/lab',write:'/session',
};
export const drills:Record<Skill,string>={
  listen:'ฟังคลิปโดยปิดซับ จับให้ได้ว่าใครต้องการอะไร แล้วฟังซ้ำพร้อมซับ',
  read:'อ่านหนึ่งหน้า ปิดหนังสือ แล้วบอกใจความหนึ่งประโยค',
  words:'ทวนคำที่ติดขัด 3 คำจากความจำ แล้วลองใช้สักคำในประโยคใหม่',
  form:'เลือกหนึ่งบทไวยากรณ์ ฟังตัวอย่าง แล้วลองเปลี่ยนประธานและเวลา',
  speak:'ฟังประโยคสั้น 2 รอบ แบ่งเป็นกลุ่มคำ แล้วพูดตามโดยปิดบท',
  write:'ฟังสถานการณ์หนึ่งฉาก เขียนคำตอบของตัวเอง แล้วเทียบกับตัวอย่าง',
};
export const inRange=(day:string,start:string,end:string)=>day>=start&&day<=end;
const allSkills=Object.keys(skills) as Skill[];
const scored=(e:Evidence)=>e.help!=='skip'&&e.help!=='self';
const direct=(e:Evidence)=>e.help==='first'&&e.ok;
function rate(rows:Evidence[]){
  const counted=rows.filter(scored);
  return {n:counted.length,first:counted.filter(direct).length,wrong:counted.filter(e=>!e.ok).length};
}
const percent=(r:ReturnType<typeof rate>)=>Math.round(r.first/r.n*100);
const skillFromAttempt=(s:string):Skill|undefined=>{
  if(/listen|ear|sound/i.test(s))return 'listen';
  if(/grammar|form/i.test(s))return 'form';
  if(/word|vocab/i.test(s))return 'words';
  if(/read/i.test(s))return 'read';
};

// Free speaking, assisted success and skipped checks are distinct outcomes.
// Only compare checks within the same skill and level.
export function weekFacts(p:Progress,day=todayISO()){
  const start=addDays(day,-6),before=addDays(day,-13);
  const rows=p.journey?.log??[],recent=rows.filter(e=>inRange(e.day,start,day));
  const old=rows.filter(e=>inRange(e.day,before,addDays(start,-1)));
  const days=studyDays(p).filter(d=>inRange(d,start,day));
  const minutes=days.reduce((n,d)=>n+(p.days[d].min??0),0);
  const comparisons=allSkills.flatMap(skill=>levels.flatMap(band=>{
    const same=(e:Evidence)=>e.skill===skill&&e.band===band&&e.kind==='check';
    const a=rate(old.filter(same)),b=rate(recent.filter(same));
    return a.n>=3&&b.n>=3?[{skill,band,previous:a,now:b,change:percent(b)-percent(a)}]:[];
  })).sort((a,b)=>b.change-a.change);
  const errors=p.attempts.filter(a=>!a.ok&&inRange(todayISO(a.t),start,day)).map(a=>skillFromAttempt(a.s));
  const counts=allSkills.map(skill=>{
    const scores=rate(recent.filter(e=>e.skill===skill));
    return {skill,...scores,otherMisses:errors.filter(s=>s===skill).length};
  });
  const misses=counts.map(x=>({skill:x.skill,n:x.wrong+x.otherMisses})).filter(x=>x.n>=2).sort((a,b)=>b.n-a.n);
  const least=counts.filter(r=>r.n>=2).sort((a,b)=>percent(a)-percent(b)||b.n-a.n)[0];
  const words=Object.values(p.bookWords??{}).filter(c=>'word'in c&&c.due<=day);
  const difficult=words.filter(c=>'word'in c&&c.difficult).length;
  const focus=misses[0]?.skill??(difficult?'words':least?.skill??'listen');
  const self=recent.filter(r=>r.help==='self'&&r.skill==='speak').length;
  return {days:days.length,minutes,counts,comparisons,misses,due:words.length,difficult,focus,self};
}
export type WeekFacts=ReturnType<typeof weekFacts>;
export type WeekAdvice={focus:Skill;coach:string;practice:string};
export function comparison(facts:WeekFacts){
  const top=facts.comparisons[0];
  if(!top)return 'ยังเทียบสองสัปดาห์ไม่ได้ ต้องมีข้อเช็กทักษะเดียวกันและระดับเดียวกันอย่างน้อยสัปดาห์ละ 3 ข้อ';
  const {skill,band,previous,now,change}=top;
  return skills[skill]+' '+band+' · ตอบถูกเองจาก '+previous.first+'/'+previous.n+' เป็น '+now.first+'/'+now.n+
    ' ข้อ · '+(change===0?'สัดส่วนเท่าเดิม':(change>0?'เพิ่มขึ้น ':'ลดลง ')+Math.abs(change)+' จุดเปอร์เซ็นต์');
}
export function weekPrompt(f:WeekFacts){
  // No IDs, messages, travel dates, answers, files, or profile data.
  return 'Act as a coach for a Thai learner preparing for real English service conversations. Return ONLY a JSON object {"focus":"listen","coach":"...","practice":"..."}. '+
    'Use exactly one focus key from listen, read, words, form, speak, write. Write coach and practice in easy A2 English, one sentence each, under 145 characters. '+
    'Start coach with Try, Keep or Focus. Suggest a next step from the counts without judging past performance. Practice gives one short input-first exercise for that skill. '+
    'Do not use digits, links, names, or claim a score, CEFR level, skill gain or exam prediction. n counts scored tasks, first counts unassisted successes, self is practice only. '+
    JSON.stringify({studyDays:f.days,minutes:f.minutes,skills:f.counts,matched:f.comparisons.slice(0,2),dueWords:f.due,difficultWords:f.difficult,self:f.self});
}
export function readAdvice(text:string):WeekAdvice|null{
  const short=(s:unknown):s is string=>typeof s==='string'&&s.length>=6&&s.trim()===s&&s.length<=180&&
    /[a-zA-Z]/.test(s)&&!/[0-9@<>\x60{}\[\]\r\n]|https?:|www\.|[a-z]\.[a-z]{2,}|(?:CEFR|score|band)\b/i.test(s);
  try{
    const raw=text.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'');
    const {focus,coach,practice}=JSON.parse(raw);
    if(typeof focus==='string'&&Object.hasOwn(skills,focus)&&short(coach)&&short(practice))return {focus:focus as Skill,coach,practice};
  }catch{}
  return null;
}
