import {useEffect,useMemo,useState} from 'react';
import {useStore} from './store';
import {Icon} from './Icon';
import {go,scrollStudy} from './ui';
import {Companion} from './Companion';
import {sfx,stopAll} from './audio';
import {daySignals,durationLabel} from './dayPlan';
import {goals,skills,evidenceId,reachNext,resultFor,resultsOf,ratio,independent,type StudyPlan,type PlanTask} from './journey';
import {activity,type Activity} from './dayActivity';
import {GuestNotebookLink} from './GuestNotebookLink';
import {DayRound} from './DayRound';
import type {Progress} from './types';
import './day.css';

export function PlanSummary({plan}:{plan:StudyPlan}){
  const {p}=useStore();
  const check=plan.mode==='check';
  const resume=p.journey?.short?.id===plan.id&&p.journey.plan&&!p.journey.plan.closed?p.journey.plan:null;
  const results=resultsOf(p,plan);
  const attempts=results.filter(x=>x.help!=='skip');
  const first=ratio(attempts.filter(independent));
  const self=attempts.filter(x=>x.help==='self').length;
  const helped=attempts.length-first.n-self;
  const focus=daySignals(p).weak;
  const again=attempts.find(x=>!x.ok)||attempts.find(x=>x.help==='hint'||x.help==='replay');
  const retry=again?.topic.match(/^course:([A-Z0-9]+)$/);
  const scene=again?.topic.match(/^scene:([a-z0-9-]+)$/);
  const listening=plan.tasks.every(t=>t.guest);
  const heard=attempts.filter(e=>e.guest);
  const practise=heard.find(e=>!e.ok)??heard.find(e=>e.help!=='first')??heard[0];
  const pick=practise&&plan.tasks.find(t=>t.guest&&'scene:'+t.ref===practise.topic);
  const path=listening?'/session/voices':retry?'/ep/'+retry[1]+'/minute':scene?'/shift-loop/'+scene[1]:again?.topic==='word'?'/words/review':'/session';
  return <section className="camp-paper day-finish day-block">
    <Companion pose={attempts.length?'win':'hello'} size={155}/>
    <h1>{attempts.length?'จบรอบแล้ว':'ไว้ลองใหม่เมื่อพร้อม'}</h1>
    <p>{check?'วัดทักษะ':goals[plan.aim]} · ทำ {attempts.length} จาก {plan.tasks.length} ช่วง</p>
    <div className="day-score">
      <span><b>{attempts.length>self?first.right+' / '+(attempts.length-self):'—'}</b>ถูกครั้งแรก</span>
      <span><b>{helped}</b>ใช้ตัวช่วย</span>
      <span><b>{self}</b>ฝึกเอง</span>
    </div>
    {helped>0&&<small>ข้อที่ฟังซ้ำหรือเปิดตัวช่วยจะอยู่ในยอดรวม แต่แยกจากข้อที่ตอบถูกเอง</small>}
    <p>{again?'แนะนำให้ทวนการ'+skills[again.skill]+'อีกครั้ง':focus?'รอบถัดไปลองเน้นการ'+skills[focus]:'พอแค่นี้ก็ได้ พรุ่งนี้ค่อยฝึกต่อ'}</p>
    <div className="day-actions">
      {resume?<button className="camp-action" data-start-audio onClick={()=>go('/session/run')}>กลับรอบหลัก · ข้อ {resume.cursor+1}</button>:
        <button className="camp-action" onClick={()=>go('/skills')}>ดูผลแต่ละทักษะ</button>}
      <button className="camp-quiet" onClick={()=>go('/')}>กลับหน้าวันนี้</button>
    </div>
    {!!heard.length&&<GuestNotebookLink/>}
    {pick&&<a className="guest-lab" href={'#/lab/'+pick.ref+'/ear/listen'}>
      <Icon name="wave" size={19}/>{practise?.ok&&practise.help==='first'?'ลองแยกเสียงจากรอบนี้':'แยกเสียงประโยคที่ยังติด'} <Icon name="next" size={16}/>
    </a>}
    {!check&&<button className="camp-link" onClick={()=>go(path)}>{listening?'ฟังลูกค้ารอบต่อไป':path==='/session'?'จัดรอบต่อไป':'ทวนจุดที่พลาด'}<Icon name="arrow" size={16}/></button>}
  </section>;
}
export function RunPlan({plan,make=activity}:{plan:StudyPlan;make?:(p:Progress,task:PlanTask,seed:string)=>Activity|undefined}){
  const {p,update}=useStore();
  const [pause,setPause]=useState(false);
  const [automatic,auto]=useState(()=>!!navigator.userActivation?.isActive);
  const task=plan.tasks[plan.cursor];
  const check=plan.mode==='check';
  const result=resultFor(p,plan);
  const current=useMemo(()=>task?make(p,task,evidenceId(plan)):undefined,[p,task,plan.cursor,make]);
  const qty=plan.tasks.length;
  const n=plan.cursor+(result?1:0);
  useEffect(()=>{scrollStudy();return()=>stopAll()},[plan.cursor,pause]);
  useEffect(()=>{
    const hidden=()=>{if(document.hidden)stopAll()};
    document.addEventListener('visibilitychange',hidden);
    return ()=>document.removeEventListener('visibilitychange',hidden);
  },[]);
  const next=()=>{
    stopAll();
    const i=plan.cursor+1;
    if(i===qty&&resultsOf(p,plan).some(e=>e.help!=='skip'))sfx('win');
    if(i<qty&&i%8===0&&qty>10)setPause(true);
    auto(true);update(d=>{reachNext(d,plan)});
  };
  return <div className="camp-page day-page">
    {plan.closed||!task?<PlanSummary plan={plan}/>:pause?<section className="camp-paper day-finish day-block">
      <Companion pose="read" size={144}/>
      <h1>พักสายตาสักนิด</h1><p>ทำแล้ว {n} จาก {qty} ช่วง · กลับมาต่อเมื่อพร้อม</p>
      <div className="day-actions">
        <button className="camp-action" data-start-audio onClick={()=>{auto(true);setPause(false)}}>ฝึกต่อ</button>
        <button className="camp-quiet" onClick={()=>go('/')}>พักไว้ก่อน</button>
      </div>
    </section>:<>
      <header className="day-track">
        <div className="camp-row"><span>{check?'วัด 6 ทักษะ':goals[plan.aim]+' · '+durationLabel(plan.duration)}</span>
          <b>{Math.min(qty,plan.cursor+1)} / {qty}</b></div>
        <progress value={n} max={qty} aria-label="ทำแล้ว"/>
      </header>
      <DayRound key={evidenceId(plan)} plan={plan} card={current} result={result} next={next} startAudio={automatic}/>
      <div className="camp-row day-end"><button className="camp-link" onClick={()=>{stopAll();setPause(true)}}><Icon name="coffee" size={16}/>พักก่อน</button>
        <small>{plan.mode==='ai'?'แผนจาก Mr.Pete':check?'คิดคะแนนครั้งแรกแยกจากคำใบ้':'ฝึกทีละช่วง'}</small></div>
    </>}
  </div>;
}
export default function DayRunner({short=false}:{short?:boolean}){
  const {p}=useStore();
  const plan=short?p.journey?.short:p.journey?.plan;
  if(!plan)return <div className="camp-page day-page"><button className="camp-action" onClick={()=>go('/session')}>จัดรอบฝึกวันนี้</button></div>;
  return <RunPlan plan={plan}/>;
}
