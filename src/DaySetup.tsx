import {useEffect,useMemo,useRef,useState} from 'react';
import {useStore} from './store';
import {Icon} from './Icon';
import {todayISO} from './dates';
import {go} from './ui';
import {Companion} from './Companion';
import {useSignedIn} from './membership';
import {TUTOR_API,HAS_SERVER} from './audio';
import {daySignals,durationLabel,planFor,planReasons,reasonFor,suggestedAim,taskCount,type parsePlan} from './dayPlan';
import {durations,goals,skills,type Aim,type Duration,type Skill} from './journey';
import './day.css';

const timeNames=['แวะฟัง','สั้น ๆ','กำลังดี','ตั้งใจ','จัดเต็ม'];
function useSession(){
  const {p,s,update}=useStore();
  const signed=useSignedIn();
  const info=useMemo(()=>daySignals(p),[p]);
  const suggested=suggestedAim(info);
  const plan=p.journey?.plan;
  const pending=plan&&!plan.closed&&plan.cursor<plan.tasks.length?plan:null;
  const start=(aim:Aim,duration:Duration,ai?:Skill)=>{
    const fresh=planFor(p,s.profile,aim,duration,signed===true,ai);
    update(draft=>{
      const j=draft.journey??={};
      j.plan=fresh;j.pref={aim,duration,at:fresh.at};
    });
    go('/session/run');
  };
  return {pending,info,suggested,start,prior:p.journey?.pref,signed};
}

export function PersonalStart(){
  const {pending,info,suggested,start,prior}=useSession();
  const aim=pending?.aim??(info.difficult||info.weak?suggested:prior?.aim??suggested);
  const {p,s}=useStore();
  const done=p.days[todayISO()]?.min??0;
  const left=s.dailyMinutes?Math.max(0,s.dailyMinutes-done):undefined;
  const remaining=left===undefined?undefined:[...durations].reverse().find(t=>t<=left);
  const [choice,select]=useState<Duration>();
  const time=pending?.duration??choice??remaining??prior?.duration??3;
  return <section className="camp-paper day-strip today-plan" aria-label="แผนฝึกส่วนตัว">
    <div className="day-strip-copy">
      <span><Icon name="target" size={18}/>รอบของคุณ · {goals[aim]}</span>
      <p>{pending?'ทำแล้ว '+pending.cursor+' จาก '+pending.tasks.length+' ช่วง · กลับมาต่อได้เลย':reasonFor(info,aim)}</p>
      {(s.dailyMinutes||s.focusRoutine)?<a className="day-remaining" href="#/me">
        {left===0?'ถึงเป้าวันนี้แล้ว':left!==undefined?'อีก '+left+' นาทีถึงเป้า':'เวลาเรียน'}
        {s.focusRoutine?' · '+s.focusRoutine:''}<Icon name="next" size={14}/>
      </a>:null}
    </div>
    <div className="today-pace">
      {!pending&&<div role="group" aria-label="เลือกระยะเวลาฝึก">
        {durations.map(n=><button key={n} type="button" aria-label={n===.5?'30 วินาที':durationLabel(n)}
          aria-pressed={time===n} onClick={()=>select(n)}>{durationLabel(n)}</button>)}
      </div>}
      <div className="day-actions">
        <button className="camp-action" data-start-audio onClick={()=>pending?go('/session/run'):start(aim,time)}>
          <Icon name="play" filled size={16}/>{pending?'ฝึกต่อ':'เริ่ม '+durationLabel(time)}</button>
        <button className="camp-quiet" onClick={()=>go('/session')}><Icon name="filter" size={16}/>ปรับแผน</button>
      </div>
    </div>
  </section>;
}

export default function DaySetup(){
  const {pending,info,suggested,start,prior,signed}=useSession();
  const [time,duration]=useState<Duration>(prior?.duration??3);
  const [aim,choose]=useState<Aim>(prior?.aim??suggested);
  const [advice,advise]=useState<ReturnType<typeof parsePlan>>(null);
  const [state,setState]=useState<'idle'|'waiting'|'offline'|'done'>('idle');
  const [replace,confirm]=useState(false);
  const request=useRef<AbortController>();
  useEffect(()=>()=>request.current?.abort(),[]);
  const revise=()=>{
    request.current?.abort();request.current=undefined;advise(null);setState('idle');confirm(false);
  };
  const consult=async()=>{
    revise();setState('waiting');
    const ac=request.current=new AbortController();
    const timer=window.setTimeout(()=>ac.abort(),23000);
    try{
      const {askPlanner}=await import('./planAdvisor');
      const result=await askPlanner(info,aim,time,ac.signal);
      if(request.current!==ac)return;
      if(!result){setState('offline');return;}
      advise(result);setState('done');
    }catch{if(request.current===ac)setState('offline')}
    finally{clearTimeout(timer)}
  };
  const count=taskCount(time);
  const freeExam=aim==='exams'&&signed===false;
  return <div className="camp-page day-page">
    <header className="camp-row"><button className="camp-link" onClick={()=>go('/')}><Icon name="left"/>วันนี้</button>
      <button className="camp-link" onClick={()=>go('/skills')}>ผลฝึกของฉัน<Icon name="next" size={16}/></button></header>
    {pending&&<button className="camp-paper day-resume" onClick={()=>go('/session/run')}>
      <Icon name="play" filled/><span>ฝึกต่อ · {goals[pending.aim]}<small>อีก {pending.tasks.length-pending.cursor} ช่วง</small></span><Icon name="next"/></button>}
    <section className="camp-paper day-builder">
      <header><div><span className="day-eyebrow">DAILY PRACTICE</span><h1>วันนี้มีแรงแค่ไหน</h1>
        <p>เริ่มจากฟังทีละประโยค พักได้ทุกเมื่อ</p></div><Companion pose={time>=25?'hike':time===.5?'listen':'hello'} size={115}/></header>
      <div className="day-times" role="group" aria-label="เลือกเวลาฝึกโดยประมาณ">
        {durations.map((d,i)=><button key={d} type="button" aria-pressed={time===d} onClick={()=>{revise();duration(d)}}>
          <b>{d===.5?30:d}</b><span>{d===.5?'วินาที':'นาที'}</span><small>{timeNames[i]}</small></button>)}
      </div>
      <div className="day-block"><h2>อยากฝึกเรื่องไหน</h2>
        <div className="day-chips" role="group" aria-label="เป้าหมาย">
          {(Object.keys(goals) as Aim[]).map(g=><button key={g} aria-pressed={g===aim} onClick={()=>{revise();choose(g)}}>{goals[g]}</button>)}
        </div>
      </div>
      <div className="day-notes">
        <span><Icon name="target"/>{advice?'Mr.Pete แนะนำ · '+skills[advice.focus]:goals[aim]+' · '+count+' ช่วง'}</span>
        <p>{advice?planReasons[advice.reason]:freeExam?'โหมดทดลองใช้บทใน 3 วันแรก เข้าสู่ระบบเพื่อฝึกโจทย์สอบจากด่านถัดไป':reasonFor(info,aim)}</p>
        {freeExam&&<a href="#/account">เข้าสู่ระบบ</a>}
        <p>{time===.5?'ฟังหนึ่งครั้ง แล้วเลือกความหมาย':time===3?'ฟัง → ลองนึก → ตอบสั้น ๆ':'ฟังและอ่านเป็นหลัก สลับพูดหรือเขียน'+(time>=25?' พร้อมช่วงพัก':'')}</p>
      </div>
      {pending&&replace&&<p role="alert">เริ่มรอบนี้แทนรอบที่ค้างไว้หรือเปล่า ผลข้อที่ทำไปแล้วยังอยู่</p>}
      <div className="day-actions">
        <button className="camp-action" data-start-audio onClick={()=>{
          if(pending&&!replace)return confirm(true);
          start(aim,time,advice?.focus);
        }}><Icon name="play" filled size={18}/>{replace?'เริ่มรอบใหม่แทน':'เริ่ม '+durationLabel(time)}</button>
        <button className="camp-quiet" onClick={()=>replace?confirm(false):go('/radio')}><Icon name={replace?'left':'headset'} size={17}/>{replace?'ยกเลิก':'ฟังอย่างเดียว'}</button>
      </div>
      {time!==.5&&<details className="day-ai">
        <summary><Icon name="speech"/>ให้ Mr.Pete ช่วยเลือกทักษะ<Icon name="down" size={16}/></summary>
        <p>เมื่อกดขอคำแนะนำ จะส่งเวลา เป้าหมายที่เลือก จำนวนครั้งที่ฝึกหรือพลาด รวมถึงสถิติการอ่าน ดูคลิป และรับออร์เดอร์ ผ่าน 9Router ไปยัง NVIDIA NIM โดยเว้นชื่อ ข้อความแชต และเสียงส่วนตัวไว้</p>
        {!TUTOR_API||(!HAS_SERVER&&!signed)?<a href="#/account">เข้าสู่ระบบเพื่อขอคำแนะนำ</a>:
          <button className="camp-link" onClick={state==='waiting'?revise:consult}>{state==='waiting'?'กำลังจัดแผน · ยกเลิก':advice?'ขอคำแนะนำอีกครั้ง':'ขอคำแนะนำ AI'}</button>}
        <p aria-live="polite">{state==='offline'?'ยังติดต่อผู้ช่วยไม่ได้ แผนจากประวัติบนเครื่องพร้อมเริ่มได้เลย':advice?'ปรับแผนให้แล้ว · '+skills[advice.focus]+' · '+planReasons[advice.reason]:''}</p>
      </details>}
    </section>
    <p className="day-fine">เวลาเป็นค่าประมาณ ไม่มีการหักคะแนนเมื่อพัก</p>
  </div>;
}
