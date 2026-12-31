import {followup, nextVoice} from './shiftSession';
import {rounds, shiftAudio} from './microPractice';
import cues from '../content/shift-listening.json';
import {guestClip,isGuestVoice} from './guestPractice';
import {minuteLessons,minuteVoice} from './minutePractice';
import {courseVoice,fieldNotes} from './lessonMedia';
import {exampleKey,savedWords,clozeSentence,reviewWordGrade} from './reading';
import {unitById} from './courses';
import {listeningFor} from './campusListening';
import {campusRecording} from './campusAudio';
import {episodeById} from './studyOutline';
import {addXp,markDone} from './store';
import {todayISO} from './dates';
import {activeRun,evidenceId, noteEvidence, resultFor, type Evidence, type PlanTask, type StudyPlan, type Band} from './journey';
import type {Progress,WordExample} from './types';

export type Activity={
  label:string;prompt:string;passage:string;cue:string;src?:string;
  answer:string;choices?:string[];tip:string;model?:string;example?:WordExample;reply?:string;
  band?:Band;required?:string[][];minWords?:number;task:PlanTask;
};
import {normalize,arrange} from './answerTools';
export {normalize,arrange} from './answerTools';
export function activity(p:Progress,task:PlanTask,seed:string):Activity|undefined {
  const {kind,ref,skill}=task;
  const output=skill==='speak'||skill==='write';
  if(kind==='course'){
    if(!Object.hasOwn(fieldNotes,ref))return;
    const f=fieldNotes[ref],m=minuteLessons[ref],ep=episodeById(ref);
    const common={label:'ด่าน '+ref,task,band:ep?.level==='C1'?'B2' as const:ep?.level,
      example:{lesson:ref,word:f.focus,meaning:f.meaning,sentence:f.line}};
    if(output&&m)return {...common,passage:m.prompt,src:minuteVoice(ref,'prompt'),
      prompt:'How would you respond?',cue:m.hint,tip:f.tip,answer:m.reply,model:minuteVoice(ref,'reply')};
    if(skill==='words'){
      const c=clozeSentence(f.line,f.focus,f.focusAt);
      if(c)return {...common,passage:c.before+' ____ '+c.after,prompt:f.meaning,cue:'เริ่มด้วย '+c.match[0],
        answer:c.match,tip:f.line,model:courseVoice(ref)};
    }
    return {...common,passage:f.line,src:courseVoice(ref),prompt:f.question,cue:f.cue,
      answer:f.correct,choices:arrange([f.correct,f.other],seed),tip:f.tip};
  }
  if(kind==='scene'){
    const r=rounds.find(x=>x.id===ref);
    if(!r)return;
    const label='Denali · '+r.category, q=r.quiz;
    const speaker=r.category==='ทำงานเป็นทีม'?'coworker':'guest';
    const base={label,task,passage:r.line,src:shiftAudio(r.id,'line'),tip:q.listenHint};
    if(output){
      const next=followup(r);
      return {...base,prompt:'What would you say to the '+speaker+'?',cue:next.hint,
        passage:next.line,src:nextVoice(r.id,'line'),answer:next.answer,model:nextVoice(r.id,'answer'),tip:next.hint};
    }
    if(skill==='form')return {...base,prompt:r.answer.replace(new RegExp(q.answer.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&'),'i'),'____'),
      cue:q.explain,answer:q.answer,choices:arrange([q.answer,...q.distractors],seed),tip:r.answer+' · '+q.explain,model:shiftAudio(r.id,'answer')};
    const guest=skill==='listen'&&isGuestVoice(task.guest)?task.guest:undefined;
    const cue=cues[r.id as keyof typeof cues];
    const example={scene:r.id,word:cue.focus,meaning:cue.meaning,sentence:r.line};
    return {...base,...(guest&&{src:guestClip(ref,guest),example,reply:r.answer}),
      prompt:'What does the '+speaker+' mean?',answer:q.intent,
      choices:arrange([q.intent,...q.others],seed),cue:r.hint};
  }
  if(kind==='campus'){
    const u=unitById(ref);if(!u)return;
    const {sentence,entry,options,answer}=listeningFor(u);
    const base={label:'BU · '+ref.split('-')[0],passage:sentence,src:campusRecording(sentence),task,example:entry,cue:entry.meaning};
    if(output)return {...base,prompt:'Explain this idea in your own words.',answer:options[answer],tip:entry.word+' · '+entry.meaning};
    return {...base,prompt:'Which sentence has the same meaning?',answer:options[answer],
      choices:arrange([...options].sort(),seed),tip:entry.word+' · '+entry.meaning};
  }
  if(kind==='word'){
    const w=savedWords(p).find(x=>exampleKey(x)===ref);if(!w)return;
    const c=clozeSentence(w.sentence,w.word,'wordAt' in w?w.wordAt:undefined);if(!c)return;
    return {label:'สมุดศัพท์',task,passage:c.before+' ____ '+c.after,prompt:w.meaning,answer:c.match,tip:w.sentence,cue:'เริ่มด้วย '+w.word[0]};
  }
  if(kind==='fix'){
    const m=p.coachMemory?.mistakes?.find(x=>x.id===ref&&!x.resolved);
    if(!m||p.coachMemory?.corrections===false)return;
    return {label:'ลองอีกครั้งกับ Mr.Pete',task,passage:'',prompt:'Which version is more natural?',cue:m.pattern,
      choices:arrange([m.wrong,m.fix],seed),answer:m.fix,tip:m.pattern};
  }
}
// Match defined information, never pretend to rate accent, originality, or free-form fluency.
export function evaluateAnswer(a:Activity,value:string) {
  const got=normalize(value);
  if(!got)return {ok:false,missing:[]};
  if(a.required){
    const missing=a.required.filter(group=>!group.some(word=>(' '+got+' ').includes(' '+normalize(word)+' '))).map(group=>group[0]);
    return {ok:!missing.length&&got.split(' ').length>=(a.minWords??1),missing};
  }
  return {ok:a.choices?a.answer===value:got===normalize(a.answer),missing:[]};
}
export function submitStep(p:Progress,plan:StudyPlan,ok:boolean,help:Evidence['help'],band?:Band,at=Date.now(),typed=false,heardGuest=false){
  const active=activeRun(p,plan);
  if(!active||active.id!==plan.id||active.closed||active.cursor!==plan.cursor||resultFor(p,plan))return false;
  const task=plan.tasks[plan.cursor];
  if(!task)return false;
  const day=todayISO(at);
  // An id for a private mistake or a saved meaning may itself contain text.
  const topic=['fix','word'].includes(task.kind)?task.kind:task.kind+':'+task.ref;
  const entry:Evidence={at,day,ok,help,...(typed&&{typed}),id:evidenceId(plan),topic,skill:task.skill,kind:plan.mode==='check'?'check':'day',...(band&&{band})};
  if(heardGuest&&task.kind==='scene'&&task.skill==='listen'&&isGuestVoice(task.guest)
    &&entry.kind==='day'&&!['skip','self'].includes(help))entry.guest=task.guest;
  if(!noteEvidence(p,entry))return false;
  active.at=at;
  if(help==='skip')return true;
  if(task.kind==='word'){
    const card=savedWords(p).find(x=>exampleKey(x)===task.ref);
    if(card)reviewWordGrade(p,card,ok&&help==='first'?'good':'again',undefined,undefined,undefined,'recall');
  }
  const key='journey:'+entry.topic+':'+entry.skill;
  if(!p.days[day]?.done.includes(key)&&task.kind!=='word'){
    markDone(p,key);addXp(p,ok?5:2);
  }
  markDone(p,'journey');
  return true;
}
