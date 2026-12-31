import {GuestDownload} from './GuestDownload';
import {guestVoices,guestLabels,type GuestVoice} from './guestPractice';
import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {useStore} from './store';
import {Icon} from './Icon';
import {todayISO} from './dates';
import {go} from './ui';
import {Companion} from './Companion';
import {useSignedIn} from './membership';
import {TUTOR_API,HAS_SERVER} from './audio';
import {practiceUrl} from './drillCache';
import {daySignals,durationLabel,listeningPlan,planFor,planReasons,reasonFor,suggestedAim,taskCount,type parsePlan} from './dayPlan';
import {durations,goals,skills,resultFor,type Aim,type Duration,type Skill} from './journey';
import './day.css';

// CSS custom property URLs resolve against the compiled stylesheet under assets/.
const dinerArt=()=>({
  '--diner-day':'url("'+practiceUrl('camp/rooms/diner.webp')+'")',
  '--diner-night':'url("'+practiceUrl('camp/rooms/diner-night.webp')+'")',
} as CSSProperties);
const timeNames=['แวะฟัง','สั้น ๆ','กำลังดี','ตั้งใจ','จัดเต็ม'];
function useSession(){
  const {p,s,update}=useStore();
  const signed=useSignedIn();
  const info=useMemo(()=>daySignals(p),[p]);
  const suggested=suggestedAim(info);
  const plan=p.journey?.plan;
  const pending=plan&&!plan.closed&&plan.cursor<plan.tasks.length?plan:null;
  const start=(aim:Aim,duration:Duration,ai?:Skill,prefer?:GuestVoice,listening=false)=>{
    const separate=duration===.5&&!!pending&&pending.duration!==.5;
    const fresh=listening||separate&&aim==='sound'
      ?listeningPlan(p,duration,prefer)
      :planFor(p,s.profile,aim,duration,signed===true,separate?undefined:ai,Date.now(),prefer);
    update(draft=>{
      const j=draft.journey??={};
      if(separate)j.short=fresh;
      else {j.plan=fresh;if(!listening)j.pref={aim,duration,at:fresh.at}}
    });
    go(separate?'/session/short':'/session/run');
  };
  const finished=pending?pending.cursor+Number(!!resultFor(p,pending)):0;
  return {pending,finished,info,suggested,start,prior:p.journey?.pref,signed};
}

export function PersonalStart(){
  const {pending,finished,info,suggested,start,prior}=useSession();
  const aim=pending?.aim??(info.difficult||info.focus||info.weak||info.guests.focus||info.guests.retry?suggested:prior?.aim??suggested);
  const {p,s}=useStore();
  const done=p.days[todayISO()]?.min??0;
  const left=s.dailyMinutes?Math.max(0,s.dailyMinutes-done):undefined;
  const remaining=left===undefined?undefined:[...durations].reverse().find(t=>t<=left);
  const [choice,select]=useState<Duration>();
  const preferred=prior?.duration??info.rhythm.pace?.duration;
  const time=pending?.duration??choice??(remaining&&preferred&&preferred<remaining?preferred:remaining)??preferred??3;
  return <section className="camp-paper day-strip today-plan" aria-label="แผนฝึกส่วนตัว">
    <div className="day-strip-copy">
      <span><Icon name="target" size={18}/>รอบของคุณ · {goals[aim]}</span>
      <p>{pending?(finished===pending.tasks.length?'ครบทุกช่วงแล้ว · กลับไปดูผลได้เลย':'ทำแล้ว '+finished+' จาก '+pending.tasks.length+' ช่วง · กลับมาต่อได้เลย'):reasonFor(info,aim)}</p>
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
          <Icon name="play" filled size={16}/>{pending?(finished===pending.tasks.length?'ดูข้อสุดท้าย':'ฝึกต่อ'):'เริ่ม '+durationLabel(time)}</button>
        {pending&&pending.duration!==.5?<button className="camp-quiet" data-start-audio onClick={()=>start('sound',.5)}>
          <Icon name="headset" size={16}/>แวะฟัง 30 วิ</button>:
          <button className="camp-quiet" onClick={()=>go('/session')}><Icon name="filter" size={16}/>ปรับแผน</button>}
      </div>
      {pending&&pending.duration!==.5&&<button className="camp-link" onClick={()=>go('/session')}>ปรับแผน <Icon name="filter" size={15}/></button>}
    </div>
  </section>;
}

export default function DaySetup({listening=false}:{listening?:boolean}){
  const {pending,finished,info,suggested,start,prior,signed}=useSession();
  const [time,duration]=useState<Duration>(listening?3:prior?.duration??info.rhythm.pace?.duration??3);
  const [aim,choose]=useState<Aim>(listening?'sound':prior?.aim??suggested);
  const [prefer,voice]=useState<GuestVoice>();
  const [picking,expand]=useState(listening);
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
  const separate=time===.5&&!!pending&&pending.duration!==.5;
  const pace=info.rhythm.pace;
  const count=taskCount(time);
  const freeExam=aim==='exams'&&signed===false;
  const selectedGuest=prefer&&(aim==='service'||aim==='sound')&&!info.focus&&!info.guests.retry;
  const description=advice?planReasons[advice.reason]
    :selectedGuest?'รอบนี้ฟังเสียง'+guestLabels[prefer]+' ตอบให้ได้ใจความ แล้วค่อยเปิดฟังเสียงอื่น'
    :freeExam?'โหมดทดลองใช้บทใน 3 วันแรก เข้าสู่ระบบเพื่อฝึกโจทย์สอบจากด่านถัดไป'
    :reasonFor(info,aim);
  return <div className="camp-page day-page">
    <header className="camp-row"><button className="camp-link" onClick={()=>go('/')}><Icon name="left"/>วันนี้</button>
      <button className="camp-link" onClick={()=>go('/skills')}>ผลฝึกของฉัน<Icon name="next" size={16}/></button></header>
    {pending&&<button className="camp-paper day-resume" onClick={()=>go('/session/run')}>
      <Icon name="play" filled/><span>ฝึกต่อ · {goals[pending.aim]}<small>{finished===pending.tasks.length?'ครบทุกช่วงแล้ว':'อีก '+(pending.tasks.length-finished)+' ช่วง'}</small></span><Icon name="next"/></button>}
    <section className="camp-paper day-builder" data-guests={listening}>
      {listening?<header className="listening-room" style={dinerArt()}>
        <div><span className="day-eyebrow">DENALI · LISTENING</span><h1>ฟังลูกค้าให้ทัน</h1>
          <p>ฟังแล้วเลือกความหมาย<br/>จากนั้นลองเทียบเสียง</p>
          {info.guests.situations>0&&<small>ฟังแล้ว {info.guests.situations}/60 เรื่องใน 28 วัน</small>}
        </div><Companion pose="listen" size={115}/>
      </header>:<header><div><span className="day-eyebrow">DAILY PRACTICE</span><h1>วันนี้มีแรงแค่ไหน</h1>
        <p>เริ่มจากฟังทีละประโยค พักได้ทุกเมื่อ</p></div><Companion pose={time>=25?'hike':time===.5?'listen':'hello'} size={115}/></header>}
      <div className="day-times" role="group" aria-label="เลือกเวลาฝึกโดยประมาณ">
        {durations.map((d,i)=><button key={d} type="button" aria-label={d===.5?'30 วินาที':durationLabel(d)} aria-pressed={time===d} onClick={()=>{revise();duration(d)}}>
          <b>{d===.5?30:d}</b><span>{d===.5?'วิ':'นาที'}</span><small>{timeNames[i]}</small></button>)}
      </div>
      {pace&&<details className="day-rhythm">
        <summary>รอบที่เหมาะกับจังหวะเดิม · {durationLabel(pace.duration)}</summary>
        <p>คุณเคยตอบติดกันอย่างน้อย {pace.questions} ข้อใน {pace.met} จาก {pace.days} วันที่ทำแผน ย้อนหลัง 28 วัน</p>
        <small>นับข้อในรอบเดียวกันที่ห่างกันไม่เกิน 5 นาที เลือกเวลาอื่นได้ทุกครั้ง</small>
        {time!==pace.duration&&<button className="camp-link" onClick={()=>{revise();duration(pace.duration)}}>เลือก {durationLabel(pace.duration)}</button>}
      </details>}
      {!listening&&<div className="day-block"><h2>อยากฝึกเรื่องไหน</h2>
        <div className="day-chips" role="group" aria-label="เป้าหมาย">
          {(Object.keys(goals) as Aim[]).map(g=><button key={g} aria-pressed={g===aim} onClick={()=>{revise();choose(g)}}>{goals[g]}</button>)}
        </div>
      </div>}
      {(aim==='service'||aim==='sound')&&<details className="guest-picker" open={picking} onToggle={e=>expand(e.currentTarget.open)}>
        <summary><Icon name="wave" size={17}/>เสียงลูกค้า · {prefer?guestLabels[prefer]:'สลับอัตโนมัติ'}</summary>
        <div className="day-chips" role="group" aria-label="เสียงลูกค้า">
          <button aria-pressed={!prefer} onClick={()=>{revise();voice(undefined)}}>อัตโนมัติ</button>
          {guestVoices.map(key=><button key={key} aria-pressed={key===prefer}
            onClick={()=>{revise();voice(key)}}>{guestLabels[key]}</button>)}
        </div>
        <small>{info.guests.focus&&!prefer?'รอบนี้เน้นเสียง'+guestLabels[info.guests.focus]+'จากผล 28 วัน · ':''}{listening?'เสียงสังเคราะห์ 2 สำเนียง แบบเร็วใช้เสียงอเมริกัน':'ใช้เสียงสังเคราะห์ หลังตอบฟังเทียบได้ทั้ง 3 แบบ'}</small>
      </details>}
      {listening?<p className="guest-format"><Icon name="headset" size={18}/>{count} ข้อ · ไม่ต้องใช้ไมค์{time>=25?' · มีช่วงพัก':''}</p>:<div className="day-notes">
        <span><Icon name="target"/>{advice?'Mr.Pete แนะนำ · '+skills[advice.focus]:goals[aim]+' · '+count+' ช่วง'}</span>
        <p>{description}</p>
        {freeExam&&<a href="#/account">เข้าสู่ระบบ</a>}
        <p>{time===.5?'ฟังหนึ่งครั้ง แล้วเลือกความหมาย':time===3?'ฟัง → ลองนึก → ตอบสั้น ๆ':'ฟังและอ่านเป็นหลัก สลับพูดหรือเขียน'+(time>=25?' พร้อมช่วงพัก':'')}</p>
      </div>}
      {separate&&<small>แวะฟังได้เลย รอบหลักจะค้างไว้ให้ที่ข้อเดิม</small>}
      {pending&&replace&&<p role="alert">เริ่มรอบนี้แทนรอบที่ค้างไว้หรือเปล่า ผลข้อที่ทำไปแล้วยังอยู่</p>}
      <div className="day-actions">
        <button className="camp-action" data-start-audio onClick={()=>{
          if(pending&&!separate&&!replace)return confirm(true);
          start(aim,time,advice?.focus,prefer,listening);
        }}><Icon name="play" filled size={18}/>{replace?'เริ่มรอบใหม่แทน':'เริ่ม '+durationLabel(time)}</button>
        {(!listening||replace)&&<button className="camp-quiet" onClick={()=>replace?confirm(false):go('/radio')}><Icon name={replace?'left':'headset'} size={17}/>{replace?'ยกเลิก':'ฟังอย่างเดียว'}</button>}
      </div>
      {listening?<GuestDownload/>:time!==.5&&<details className="day-ai">
        <summary><Icon name="speech"/>ให้ Mr.Pete ช่วยเลือกทักษะ<Icon name="down" size={16}/></summary>
        <p>เมื่อกดขอคำแนะนำ จะส่งความยาวรอบ เป้าหมาย จำนวนครั้งที่ฝึกหรือพลาด รวมถึงสถิติการอ่าน ดูคลิป และฟังลูกค้าแต่ละเสียง ผ่าน 9Router ไปยัง NVIDIA NIM โดยเว้นชื่อ ข้อความแชต และเสียงส่วนตัวไว้</p>
        {!TUTOR_API||(!HAS_SERVER&&!signed)?<a href="#/account">เข้าสู่ระบบเพื่อขอคำแนะนำ</a>:
          <button className="camp-link" onClick={state==='waiting'?revise:consult}>{state==='waiting'?'กำลังจัดแผน · ยกเลิก':advice?'ขอคำแนะนำอีกครั้ง':'ขอคำแนะนำ AI'}</button>}
        <p aria-live="polite">{state==='offline'?'ยังติดต่อผู้ช่วยไม่ได้ แผนจากประวัติบนเครื่องพร้อมเริ่มได้เลย':advice?'ปรับแผนให้แล้ว · '+skills[advice.focus]+' · '+planReasons[advice.reason]:''}</p>
      </details>}
    </section>
    {listening&&<button className="camp-link" onClick={()=>go('/session')}>จัดแผนสลับฟัง พูด และเขียน <Icon name="next" size={16}/></button>}
    <p className="day-fine">เวลาเป็นค่าประมาณ ไม่มีการหักคะแนนเมื่อพัก</p>
  </div>;
}
