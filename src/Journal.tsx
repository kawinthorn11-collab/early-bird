import { useMemo, useState } from 'react';
import { useCourseQueue } from './courseQueue';
import { LESSON_STOPS } from './path';
import { Routine } from './Shift';
import { StudyMethods } from './StudyMethods';
import { Week } from './Lodge';
import { useStore } from './store';
import { todayISO, thaiDate } from './dates';
import { activitiesOf, receipt, type Activity } from './notionActivity';
import { NotionCard } from './Account';
import {acceptsKind} from './notionPolicy';
import { useNotion } from './notion';
import { go } from './ui';
import { checkPath, dueStages, earned, finalId, nextInUnit, recommendedUnit, rounds, stagePath, unitPath, units } from './microPractice';
import { savedWords } from './reading';
import { Icon, type SymbolName } from './Icon';
import { petStatus } from './petCare';
import { Companion } from './Companion';
import { companionName } from './avatars';
import './journal.css';

const marks:Record<Activity['kind'],SymbolName>={
  'บทเรียน':'path','ข้อสอบจำลอง':'target','คลิปฝึก':'play','วัดระดับ':'layers','TOEIC':'target',
  'สัตว์เลี้ยง':'paw','อ่านหนังสือ':'book','คำศัพท์':'save','ฝึกใช้ภาษา':'speech','ทวนศัพท์':'repeat','ผ่านหน่วย':'trophy',
};

function ReviewPlan() {
  const {p,s}=useStore();
  const [more,toggle]=useState(false);
  const day=todayISO();
  const reviews=dueStages(p,day);
  const course=useCourseQueue();
  const questions=course.due.length;
  const words=savedWords(p);
  const due=words.filter(w=>w.due<=day);
  const unit=recommendedUnit(p,day);
  const id=nextInUnit(p,unit,day);
  const gate=id===finalId(unit.id);
  const graduated=units.every(u=>earned(p,u));
  const next=unit.stages.find(r=>r.id===id);
  const total=due.length+reviews.length+questions;
  const later=[...Object.values(p.recall??{}),...words].filter(x=>x.due>day).map(x=>x.due).concat(course.later.map(q=>todayISO(q.due))).sort();
  const first=reviews[0];
  const start=first?.path ?? (due.length?'/words/review':questions?'/path/review':graduated?'/path':gate?checkPath(unit.id):stagePath(id));
  return <section className="eb-paper review-plan">
    <div className="review-banner">
      <div className="review-head">
        <span className="eyeline"><Icon name={total?'repeat':'sun'} size={18}/> {thaiDate(day)}{s.focusRoutine?' · '+s.focusRoutine+' น.':''}</span>
        <h2>{total?'ถึงเวลาทวน '+total+' รายการ':graduated?'ครบทั้ง 12 หน่วยแล้ว':gate?'พร้อมพิชิตหน่วย':later.length?'ไม่มีคิวทวนวันนี้':'เริ่มจาก 1 ด่าน'}</h2>
        <p>{first?first.title:due.length?'อธิบายคำที่เก็บไว้เป็นภาษาอังกฤษ':questions?'ฟังฉากเดิมแล้วลองตอบทีละข้อ':graduated?'ลองใช้สิ่งที่ฝึกในบทเรียนสู่ B2':next?'ด่านถัดไป · '+next.goal:unit.title}</p>
        <button className="eb-primary" onClick={()=>go(start)}>
          {first?'ทวนด่านนี้':due.length?'ทวนคำศัพท์':questions?'ทวนบทเรียน':graduated?'เรียนต่อหลักสูตร BU':gate?'เริ่มด่านท้ายหน่วย':'ฝึก 3 นาที'} <Icon name="arrow" size={18}/>
        </button>
      </div>
      <Companion size={169} pose="read"/>
    </div>
    {!!total && <div className="review-items">
      {!!questions && <button onClick={()=>go('/path/review')}><Icon name="trail"/><span>ข้อทวนจากบทเรียน · {questions} ข้อ</span><Icon name="next" size={16}/></button>}
      {!!due.length && <button onClick={()=>go('/words/review')}><Icon name="book"/><span>คำศัพท์ที่เก็บไว้ · {due.length} คำ</span><Icon name="next" size={16}/></button>}
      {reviews.slice(0,more?reviews.length:3).map(r=><button key={r.id} onClick={()=>go(r.path)}>
        <Icon name={r.difficult?'repeat':'headset'}/><span>{r.title}<small>หน่วย {r.unit} · {r.difficult?'เน้นทวน · ':''}นัดไว้ {thaiDate(r.due,false)}</small></span><Icon name="next" size={16}/>
      </button>)}
      {reviews.length>3 && <button className="eb-link" onClick={()=>toggle(!more)}>{more?'ย่อรายการ':'ดูอีก '+(reviews.length-3)+' ด่าน'}</button>}
    </div>}
    {!!later.length && <p className="review-date"><Icon name="calendar" size={18}/> นัดถัดไป {thaiDate(later[0],false)} · {later.filter(d=>d===later[0]).length} รายการ</p>}
  </section>;
}

function Timeline({list,db}:{list:Activity[];db?:string|null}) {
  const target=useNotion();
  const {p}=useStore();
  const [kind,setKind]=useState('');
  const [limit,setLimit]=useState(8);
  const done=new Set(p.notionLogged);
  const kinds=[...new Set(list.map(a=>a.kind))];
  const result=kind?list.filter(a=>a.kind===kind):list;
  return <section className="journal-log eb-paper">
    <div className="eb-between">
      <h2>กิจกรรมของฉัน</h2>
      {!!list.length && <select value={kind} aria-label="เลือกประเภทกิจกรรม" onChange={e=>{setKind(e.target.value);setLimit(8);}}>
        <option value="">ทั้งหมด · {list.length}</option>
        {kinds.map(k=><option key={k}>{k}</option>)}
      </select>}
    </div>
    {!result.length && <div className="empty-log">
      <Icon name="journal" size={34}/><b>ยังไม่มีบันทึกในรอบนี้</b>
      <p>เมื่อจบด่าน เก็บคำศัพท์ หรืออ่านจบเล่ม กิจกรรมจะมาอยู่ตรงนี้</p>
      <button className="eb-link" onClick={()=>go('/')}>ดูหน้าวันนี้ <Icon name="arrow" size={16}/></button>
    </div>}
    {result.slice(0,limit).map((a,i)=>{
      const answer=a.key.startsWith('practice:') ? p.practice?.[a.key.slice(9)]?.response : undefined;
      const sent=db && done.has(receipt(a.key,db));
      return <div className="journal-row" key={a.key}>
        {(i===0 || result[i-1].date!==a.date) && <h3>{a.date===todayISO()?'วันนี้ · ':''}{thaiDate(a.date)}</h3>}
        <details>
          <summary>
            <i><Icon name={marks[a.kind]} size={20}/></i>
            <span><small>{a.kind}{a.level?' · '+a.level:''}{a.score!=null?' · '+a.score+'%':''}{db && (sent?' · ส่งแล้ว':!target||!acceptsKind(target,a.kind)?' · เก็บในแอป':target.paused?' · พักส่ง':' · รอส่ง')}</small><b>{a.title}</b></span>
            <Icon name="down" size={17}/>
          </summary>
          <div className="journal-detail">
            {a.detail && <p>{a.detail}</p>}
            {answer && <div className="own-response"><small>คำตอบของฉัน · เห็นเฉพาะในแอป</small><p lang="en">{answer}</p></div>}
            {a.next && <p><b>ครั้งถัดไป</b> · {a.next}</p>}
            <div className="eb-between">
              {a.due && <small>นัดจากรอบนี้ {thaiDate(a.due,false)}</small>}
              {a.path && <button className="eb-link" onClick={()=>go(a.path!)}>เปิดแบบฝึก <Icon name="arrow" size={16}/></button>}
            </div>
          </div>
        </details>
      </div>;
    })}
    {result.length>limit && <button className="eb-tool" onClick={()=>setLimit(n=>n+12)}>ดูบันทึกเพิ่ม</button>}
  </section>;
}

export function Journal() {
  const {p,s}=useStore();
  const link=useNotion();
  const list=useMemo(()=>activitiesOf(p,companionName(s.avatar))
    .sort((a,b)=>b.date.localeCompare(a.date)||(b.at??0)-(a.at??0)),[p,s.avatar]);
  const passed=rounds.filter(r=>p.recall?.[r.id]).length;
  const medals=units.filter(u=>earned(p,u));
  const stats:[SymbolName,string,number|string,string][]=[
    ['paw','น้องสัตว์เลี้ยง',petStatus(p).shortLabel,'/pet'],
    ['trail','บทหลัก',LESSON_STOPS.filter(stop=>p.b2?.eps[stop.id]).length,'/path'],
    ['mountain','เดนาลี',passed,'/shift'],
    ['book','อ่านจบ',Object.values(p.books??{}).filter(m=>m.finished).length,'/books'],
    ['save','คำที่เก็บ',savedWords(p).length,'/words'],
  ];
  return <div className="lodge journal-page">
    <header className="journal-title">
      <h1>บันทึกการเรียน</h1>
      <button className="eb-link" onClick={()=>go('/portfolio')}>ดูผลการเรียน <Icon name="arrow" size={16}/></button>
    </header>
    <div className="journal-numbers eb-paper">
      {stats.map(([icon,title,n,path])=><button key={title} onClick={()=>go(path)}>
        <Icon name={icon} size={23}/><span><b>{n}</b><small>{title}</small></span>
      </button>)}
    </div>
    <button className="eb-tool" onClick={()=>go('/journal/os')}><Icon name="journal"/>สมุด 7 วัน · รายงาน AI และ Notion <Icon name="arrow" size={16}/></button>
    <button className="eb-tool" onClick={()=>go('/skills')}><Icon name="target"/> ผลฝึก 6 ทักษะ · ทวน 7 และ 30 วัน <Icon name="arrow" size={16}/></button>
    <div className="journal-layout">
      <div className="journal-left">
        <ReviewPlan/>
        {!!medals.length && <section className="journal-medals eb-paper">
          <h2>เหรียญของฉัน · {medals.length}/{units.length}</h2>
          <div className="eb-actions">{medals.map(u=><button className="eb-tool" key={u.id} onClick={()=>go(unitPath(u.id))}>
            <Icon name="trophy"/> {u.english}
          </button>)}</div>
        </section>}
        <Timeline list={list} db={link?.db}/>
      </div>
      <aside className="journal-aside">
        <section className="eb-paper journal-notion">
          <h2><Icon name="cloud" size={23}/> Notion</h2>
          {!link && <p>ส่งกิจกรรมที่ทำเสร็จพร้อมลิงก์กลับมาฝึก เปิดดูวันนัดทวนในสมุดของคุณได้</p>}
          <NotionCard/>
          {!link && <small>เลือกเชื่อมได้ทุกเมื่อ คำตอบส่วนตัว เสียงอัด และแชต AI จะอยู่ในแอป</small>}
        </section>
        <Week/>
        <Routine/>
        <StudyMethods/>
      </aside>
    </div>
  </div>;
}
