import {practiceRhythm} from './practiceRhythm';
import {guestReport,guestSequence,guestLabels,type GuestVoice} from './guestPractice';
import {counterFocus,counterReport} from './counterStats';
import {addDays, todayISO} from './dates';
import {continueAt, LESSON_STOPS} from './path';
import {episodeById} from './studyOutline';
import {rounds, dueStages} from './microPractice';
import {savedWords, exampleKey, clozeSentence} from './reading';
import {skills, recentEvidence, weakest, newPlanId, type Aim, type Duration, type PlanTask, type Skill, type StudyPlan} from './journey';
import {FREE_DAYS} from './membership';
import {myPlan,itemCode,type Profile} from './curriculum';
import {unitIds} from './courseOutline';
import type {Progress} from './types';

export const taskCount=(time:Duration)=>time===.5?1:time===3?3:time===10?9:time===25?20:45;
export const durationLabel=(value:Duration)=>value===.5?'30 วิ':value+' นาที';
const weight=(s:string)=>/listen|sound|ear/i.test(s)?'listen':/read/i.test(s)?'read':/vocab|word/i.test(s)?'words':/grammar|form/i.test(s)?'form':null;
const fixesFor=(p:Progress)=>p.coachMemory?.corrections===false?[]:(p.coachMemory?.mistakes??[]).filter(m=>!m.resolved&&m.fix&&m.wrong&&m.wrong!==m.fix&&m.id.length<=320).sort((a,b)=>b.count-a.count);
export function daySignals(p:Progress,day=todayISO(),now=Date.now()){
  const words=savedWords(p);
  const weak=weakest(p,day);
  const misses=p.attempts.filter(x=>x.t>now-14*86400000&&!x.ok).slice(-60);
  const history=misses.map(a=>weight(a.s)).filter((s):s is NonNullable<typeof s>=>!!s);
  const recent=recentEvidence(p,7,day);
  const counts=(Object.keys(skills) as Skill[]).map(skill=>({skill,
    correct:recent.filter(e=>e.skill===skill&&e.help==='first'&&e.ok).length,
    tried:recent.filter(e=>e.skill===skill&&!['self','skip'].includes(e.help)).length,
    misses:history.filter(x=>x===skill).length}));
  const top=[...counts].sort((x,y)=>y.misses-x.misses)[0];
  const pending=Object.values(p.srs).filter(r=>r.due<=now);
  const done=Object.entries(p.days).filter(([d])=>d>=addDays(day,-6)&&d<=day).flatMap(([,v])=>v.done);
  const mistakes=fixesFor(p);
  const counter=counterReport(p,7,day).now;
  const focus=counterFocus(recent);
  const guests=guestReport(recentEvidence(p,28,day),day);
  const books=Object.values(p.books??{});
  const inWeek=(v:string)=>v>=addDays(day,-6)&&v<=day;
  return {weak:weak??(top.misses>=2?top.skill:undefined),counts,
    difficult:words.filter(x=>x.due<=day&&x.difficult).length,
    words:words.filter(x=>x.due<=day).length,recall:dueStages(p,day).length,
    due:pending.length,repairs:mistakes.length,repeat:mistakes[0]?.count??0,
    bu:Object.values(p.campusRuns??{}).filter(x=>x.draft).length,
    booksOpened:books.filter(m=>inWeek(todayISO(m.at))).length,
    booksFinished:books.filter(m=>m.finished&&inWeek(m.finished)).length,
    clips:new Set(done.filter(v=>v.startsWith('clip-'))).size,
    filmRetells:new Set(done.filter(v=>v.startsWith('film-retell-'))).size,
    rhythm:practiceRhythm(p.journey?.log,day,now),counter,guests,focus:focus&&rounds.some(stage=>stage.id===focus.ref)?focus:undefined,
    spoken:recent.filter(e=>e.skill==='speak'&&!e.typed&&e.help!=='skip').length};
}
export type DaySignals=ReturnType<typeof daySignals>;
export function suggestedAim(info:DaySignals):Aim{
  if(info.difficult||info.words>=3||info.weak==='words')return 'library';
  if(info.focus)return 'service';
  if(info.weak==='listen'||info.guests.focus||info.guests.retry)return 'sound';
  if(info.bu)return 'class';
  if(info.weak==='read'||info.weak==='write')return 'exams';
  return 'service';
}
export function reasonFor(info:DaySignals,aim:Aim){
  if(aim==='library'&&info.words)return 'มีศัพท์ครบกำหนด '+info.words+' คำ'+(info.difficult?' · เคยติด '+info.difficult+' คำ':'');
  if((aim==='service'||aim==='sound')&&info.focus)return info.focus.target==='order'
    ?'รอบก่อนยังติดตอนลูกค้าเปลี่ยนใจ ลองฟังว่าต้องแก้อะไรในออร์เดอร์'
    :'ฝึกถามกลับเมื่อลูกค้าพูดไม่ชัด เริ่มจากฟังคำขออีกครั้ง';
  if(aim==='service'||aim==='sound'){
    if(info.guests.retry)return 'เริ่มจากสถานการณ์ที่เคยฟังซ้ำหรือพลาด แล้วลองจับใจความอีกครั้ง';
    if(info.guests.focus)return 'ลองฟังเสียง'+guestLabels[info.guests.focus]+'เพิ่มอีกนิด จากผลการฟังครั้งแรกใน 28 วัน';
  }
  if(aim==='class')return info.bu?'เหลือบท BU ที่เริ่มไว้ '+info.bu+' บท':'เริ่มจากวิชาในแผนเทอมนี้ของ BU';
  if(aim==='sound'&&info.weak==='listen')return 'รอบก่อนยังต้องฟังซ้ำ วันนี้ลองจับใจความก่อนเปิดบทพูด';
  if(aim==='exams')return 'ฝึกจับประเด็นจากโจทย์ TOEIC และ IELTS ในเส้นทางหลัก';
  if(aim==='service'&&info.recall)return 'มี '+info.recall+' เรื่องถึงรอบทวน ลองฟังลูกค้าอีกครั้ง';
  if(info.repeat>1)return 'มีรูปประโยคที่เคยพลาด '+info.repeat+' ครั้ง ลองตอบใหม่ในรอบนี้';
  if(info.weak)return 'รอบนี้เพิ่มการ'+skills[info.weak]+'จากผลฝึกล่าสุด';
  if(aim==='sound')return 'ลองฟังก่อน แล้วค่อยเปิดดูประโยค';
  if(aim==='library')return 'ฝึกเดาความหมายในประโยคด้วยภาษาอังกฤษ';
  return info.spoken?'ลองรับออร์เดอร์ใหม่ แล้วตอบด้วยคำของตัวเอง':'ฟังลูกค้าที่ร้าน แล้วลองตอบสั้น ๆ หนึ่งประโยค';
}
export function planPrompt(info:DaySignals,aim:Aim,duration:Duration){
  // Strict, numeric context. Never attach dialogue, typed answers, BU timetable, email or names.
  const {weak,counts,words,difficult,recall,due,repairs,repeat,bu,booksOpened,booksFinished,clips,filmRetells,spoken,counter,guests}=info;
  return 'Select the one skill most useful for the next input-first English practice. Respect the chosen goal. Low first-try accuracy and repeated misses matter more than volume. Return ONLY one JSON object {"focus":"listen","reason":"first"}. focus must be listen, read, form, words, speak or write. reason must be first, recall, output or balance. Never include a sample answer. '+
    JSON.stringify({minutes:duration,goal:aim,weak,counts:counts.map(({skill,correct,tried,misses})=>({skill,correct,tried,misses})),words,difficult,recall,due,repairs,repeat,bu,booksOpened,booksFinished,clips,filmRetells,spoken,
      guestListening:guests.stats.map(({voice,n,right,used})=>({voice,heard:n,first:right,assisted:used})),
      orderChanges:{answered:counter.orders.n,first:counter.orders.right},clarifications:{answered:counter.request.n,first:counter.request.right}});
}
export const planReasons={first:'เน้นตอบให้ได้ตั้งแต่ครั้งแรก',recall:'วนกลับไปดูสิ่งที่เคยพลาด',output:'ลองใช้สิ่งที่ได้ฟังด้วยตัวเอง',balance:'สลับทักษะให้สมดุล'};
export function parsePlan(text:string) {
  const raw=text.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'');
  try{
    const {focus,reason}=JSON.parse(raw);
    if(typeof focus==='string'&&Object.hasOwn(skills,focus)&&typeof reason==='string'&&Object.hasOwn(planReasons,reason))
      return {focus:focus as Skill,reason:reason as keyof typeof planReasons};
  }catch{}
  return null;
}
const byFresh=(a:string[],used:Set<string>)=>[...new Set(a)].sort((x,y)=>Number(used.has(x))-Number(used.has(y)));
function sceneOrder(p:Progress,day:string,info:DaySignals,recent:Set<string>,hasGuests:boolean){
  const due=dueStages(p,day).map(x=>x.id.replace(/^(table|shift|mini)-/,'')).filter(id=>rounds.some(r=>r.id===id));
  const order=rounds.slice().sort((a,b)=>Number(!!p.recall?.[a.id])-Number(!!p.recall?.[b.id]));
  const rehearsal=hasGuests&&info.focus?.ref;
  const repeat=hasGuests&&info.guests.retry&&rounds.some(r=>r.id===info.guests.retry)?info.guests.retry:undefined;
  const scenes=[...new Set([...(rehearsal?[rehearsal]:[]),...(repeat?[repeat]:[]),...due,...byFresh(order.map(r=>r.id),new Set([...recent].map(t=>t.replace(/^scene:/,''))))])];
  return {scenes,rehearsal};
}

function keepPausedQuestions(p:Progress,duration:Duration,kind:PlanTask['kind'],items:string[]){
  // A detour must not give away an upcoming question in the paused plan.
  const paused=p.journey?.plan;
  if(duration!==.5||!paused||paused.closed||paused.duration===.5)return;
  const saved=new Set(paused.tasks.slice(paused.cursor).filter(t=>t.kind===kind).map(t=>t.ref));
  items.sort((a,b)=>Number(saved.has(a))-Number(saved.has(b)));
}

// The dedicated listening room stays within its public audio pack at every duration.
export function listeningPlan(p:Progress,duration:Duration,prefer?:GuestVoice,now=Date.now()):StudyPlan{
  const day=todayISO(now);
  const info=daySignals(p,day,now);
  const recent=new Set(recentEvidence(p,5,day).map(e=>e.topic));
  const {scenes}=sceneOrder(p,day,info,recent,true);
  // Rotate away from today's scenes, including the current focus after its first test.
  const heard=new Set(recentEvidence(p,1,day).filter(t=>t.guest).map(t=>t.topic));
  scenes.sort((a,b)=>Number(heard.has('scene:'+a))-Number(heard.has('scene:'+b)));
  keepPausedQuestions(p,duration,'scene',scenes);
  const voices=guestSequence(info.guests,taskCount(duration),prefer);
  const tasks:PlanTask[]=voices.map((guest,i)=>({kind:'scene',skill:'listen',ref:scenes[i],guest}));
  return {id:newPlanId(now),at:now,created:now,duration,aim:'sound',tasks,cursor:0,mode:'local'};
}

export function planFor(p:Progress,profile:Profile,aim:Aim,duration:Duration,signed:boolean,ai?:Skill,now=Date.now(),prefer?:GuestVoice):StudyPlan {
  const day=todayISO(now);
  const info=daySignals(p,day,now);
  const focus=ai??info.weak??({sound:'listen',library:'words',class:'read',exams:'read',service:'speak'} as const)[aim];
  const recent=new Set(recentEvidence(p,5,day).map(e=>e.topic));
  const allowed=LESSON_STOPS.filter(s=>signed||s.day<=FREE_DAYS);
  const next=continueAt(p,s=>s.kind==='ep'&&allowed.includes(s));
  const tracks=aim==='exams'?['toeic','ielts']:focus==='form'?['grammar']:focus==='listen'?['sound','talk']:focus==='words'?['vocab','slang']:['talk'];
  const priority=allowed.filter(s=>tracks.includes(episodeById(s.id)?.track??''));
  const pending=Object.values(p.srs).filter(s=>s.due<=now).flatMap(x=>allowed.filter(s=>x.qid.startsWith(s.id+'-')).map(s=>s.id));
  const freshCourse=byFresh([...priority,...allowed].map(s=>s.id),new Set([...recent].map(t=>t.replace(/^course:/,''))));
  const courses=[...new Set([...pending,...(aim==='exams'||recent.has('course:'+next.id)?[]:[next.id]),...freshCourse])].filter(id=>allowed.some(s=>s.id===id));
  const hasGuests=aim==='service'||aim==='sound';
  const {scenes,rehearsal}=sceneOrder(p,day,info,recent,hasGuests);
  const terms=myPlan(profile);
  const active=terms.find(t=>t.start<=day&&t.end>=day)??terms.find(t=>t.end>=day)??terms.at(-1);
  const campus=[...new Set([...Object.keys(p.campusRuns??{}).filter(k=>p.campusRuns?.[k].draft),
    ...(active?.items??[]).flatMap(item=>unitIds(itemCode(item)??'')).sort((a,b)=>Number(!!p.units[a])-Number(!!p.units[b]))])];
  const words=savedWords(p).filter(w=>w.due<=day&&exampleKey(w).length<=350&&clozeSentence(w.sentence,w.word,'wordAt' in w?w.wordAt:undefined))
    .sort((x,y)=>Number(!!y.difficult)-Number(!!x.difficult)||x.due.localeCompare(y.due));
  keepPausedQuestions(p,duration,'scene',scenes);
  keepPausedQuestions(p,duration,'course',courses);
  keepPausedQuestions(p,duration,'campus',campus);
  const fixes=fixesFor(p);
  const tasks:PlanTask[]=[];
  const total=taskCount(duration);
  let course=0,scene=0,word=0,fix=0,uni=0;
  const push=(kind:PlanTask['kind'],ref:string,skill:Skill)=>tasks.push({kind,ref,skill});
  const input=(n:number)=>{
    if((aim==='class'||info.bu&&n%6===3)&&uni<campus.length&&n%3!==1)return push('campus',campus[uni++],n%3===2?'read':'listen');
    if((aim==='service'&&n%3!==1||!signed&&course>=courses.length||aim==='sound'&&n%3===1)&&scene<scenes.length)
      return push('scene',scenes[scene++],n%4===2&&focus==='form'?'form':n%4===2&&focus==='read'?'read':'listen');
    const ref=courses[course++%courses.length];
    const type=n===0?'listen':focus==='read'&&n%2?'read':focus==='words'&&n%2?'words':'listen';
    return push('course',ref,type);
  };
  if(hasGuests)push('scene',scenes[scene++],'listen');else input(0);
  while(tasks.length<total){
    const i=tasks.length;
    const last=tasks.at(-1)!;
    if(i===1&&rehearsal&&(!ai||ai==='form'||ai==='speak'||ai==='write')){
      push('scene',rehearsal,'form');
    }else if(i===1&&total===3&&ai&&['read','form','words','listen'].includes(ai)){
      if(ai==='form')push('scene',scenes[scene++],ai);
      else push('course',courses[course++%courses.length],ai);
    }else if(i%4===2&&last.kind!=='fix'&&last.kind!=='word'){
      push(last.kind,last.ref,focus==='write'||(focus!=='speak'&&i%8===6)?'write':'speak');
    }else if((i===1||i%4===3)&&fix<fixes.length&&(word>=words.length||info.repeat>=2&&aim!=='library'||focus==='form')){
      push('fix',fixes[fix++].id,'form');
    }else if((i===1||i%4===3)&&word<words.length){
      push('word',exampleKey(words[word++]),'words');
    }else if(i%4===2){
      const prev=tasks[i-2];push(prev.kind,prev.ref,focus==='write'?'write':'speak');
    }else if(i===1&&aim==='service'&&taskCount(duration)>1&&last.kind==='scene'&&!ai&&!(info.weak&&info.weak!=='form')){
      push('scene',last.ref,'form');
    }else if(i===1&&aim==='class'&&last.kind==='campus'){
      push('campus',campus[uni++%campus.length],'read');
    }else if(i===1&&focus==='form'){
      push('scene',scenes[scene++],'form');
    }else input(i);
  }
  if(hasGuests){
    const encounters=tasks.filter(t=>t.kind==='scene'&&t.skill==='listen');
    const voices=guestSequence(info.guests,encounters.length,prefer);
    encounters.forEach((t,i)=>{t.guest=voices[i]});
  }
  return {id:newPlanId(now),at:now,created:now,duration,aim,tasks,cursor:0,mode:ai?'ai':'local'};
}
