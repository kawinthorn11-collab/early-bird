import { lazy, useEffect, useState } from 'react';
import { classesOf, DAY_TH, hasTimetable } from './timetable';
import { useStore } from './store';
import { usePlan, readiness } from './usePlan';
import { catalog, courseByCode, termOfCourse, type CatalogCourse } from './curriculum';
import { thaiRange } from './dates';
import { Ready, useCampusList } from './CampusShell';
import { campusDraft, campusLabel } from './campusProgress';
import { nextInCourse } from './campusPlan';
import { Companion } from './Companion';
import { Icon } from './Icon';
import { go } from './ui';
import { loadClass } from './courseFiles';
import type { CourseFile } from './courses';

const UnitPlayer=lazy(()=>import('./Course').then(m=>({default:m.UnitPlayer})));
const MODE:Record<string,string>={review:'เปิดทบทวน', 'pre-study':'เตรียมล่วงหน้า',later:'เรียนล่วงหน้าได้'};
const SPEAKING=['EN101','ENL111','EN102'];
const GRAMMAR=['ENL101','ENL102','ENL111'];

function BackToPlan() {
  const from=history.state?.ebBack;
  const path=typeof from==='string' && (/^\/course\/[A-Z0-9]+$/.test(from) || ['/plan/week','/advisor','/calendar'].includes(from)) ? from : '/plan';
  const name=path.startsWith('/course/')?'วิชา '+path.split('/')[2]:path==='/plan/week'?'ตารางเรียน':path==='/advisor'?'วิชาเลือก':path==='/calendar'?'ปฏิทิน':'แผนเรียน BU';
  return <button className="camp-link" onClick={()=>go(path)}><Icon name="previous" size={17}/>{name}</button>;
}

export default function CoursePage({code,unitId,term}:{code:string;unitId?:string;term?:string}) {
  const c=courseByCode(code);
  const [file,setFile]=useState<CourseFile|null>();
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    const request=loadClass(code);
    if(!request) {setFile(null);return;}
    request.then(data=>{if(active) setFile(data);},()=>{if(active) setFailed(true);});
    return ()=>{active=false;};
  },[code,attempt]);
  if(!c || failed || file===undefined) return <div className="camp-page bu-page">
    <div><BackToPlan/></div>
    <section className="camp-paper bu-empty" role="status">
      {!c ? <h2>ไม่พบวิชา {code} ในหลักสูตร</h2> : failed ? <>
        <h2>โหลดเนื้อหาวิชา {code} ไม่สำเร็จ</h2>
        <button className="camp-quiet" onClick={()=>{setFailed(false);setAttempt(n=>n+1);}}>ลองใหม่</button>
      </> : 'กำลังเปิดวิชา '+code+'…'}
    </section>
  </div>;
  if (unitId) return <UnitPlayer key={unitId+'/'+(term??'')} code={code} file={file} unitId={unitId} term={term}/>;
  return <Overview c={c} file={file}/>;
}

function Overview({c,file}:{c:CatalogCourse;file:CourseFile|null}) {
  const {p,s}=useStore();
  const {terms,sched}=usePlan();
  const code=c.code;
  const {follow}=useCampusList(`/course/${code}`,{});
  const term=termOfCourse(terms,code);
  const mode=sched.courseMode[code];
  const path='#/course/'+code+'/';
  const slots=hasTimetable(s.profile.cohort) ? classesOf(code):[];
  const next=catalog.filter(x=>x.prerequisite.includes(code));
  const units=file?.units??[];
  const start=nextInCourse(p,code);
  const active=start && campusDraft(p,start);
  const pick=units.find(u=>u.id===start);
  const done=units.filter(u=>p.units[u.id]).length;
  return <div className="camp-page bu-page bu-subject" onClick={follow}>
    <header>
      <div className="camp-row"><BackToPlan/><small>{c.code_th} · {c.code}</small></div>
      <h1>{c.name_th}</h1>
      <p lang="en">{c.name_en}</p>
      <div className="bu-subject-meta">
        {term && <span>{term.label} · {thaiRange(term.start,term.end)}{term.edited?' (ปรับเอง)':term.estimate?' (ประมาณการ)':''}</span>}
        {mode && <span className="bu-tag">{MODE[mode]}</span>}
      </div>
    </header>
    <div className="bu-subject-body">
      {pick ? <section className="bu-unit-path">
        <div className="bu-prep camp-paper">
          <div>
            <span className="bu-label"><Icon name="headset" size={18}/>{active?'เรียนต่อ · '+campusLabel(active):done===units.length?'กลับมาฟังอีกครั้ง':'หน่วย '+(units.indexOf(pick)+1)+' · ฟังจับใจความ'}</span>
            <h2>{pick.title_th}</h2>
            <p lang="en">{pick.title_en}</p>
            <div className="bu-cta">
              <a className="bu-button" data-start-audio href={path+pick.id}>
                <Icon name="play" size={17}/>{active?'กลับไปเรียนต่อ':(done===units.length?'ทบทวน':done?'เรียนต่อ':'เริ่มเรียน')+' · '+pick.minutes+' นาที'}
              </a>
            </div>
          </div>
          <Companion pose={done===units.length?'win':'listen'} size={142} interactive/>
        </div>
        <div className="camp-row">
          <h2>เรียนแล้ว {done}/{units.length} หน่วย</h2>
          <Ready r={readiness(p,code)}/>
        </div>
        <ol className="bu-unit-trail camp-paper">
          {units.map((u,i)=>{
            const complete=p.units[u.id];
            const draft=campusDraft(p,u.id);
            const today=sched.todayUnits.some(q=>q.unitId===u.id);
            return <li key={u.id}>
              <a href={path+u.id} data-state={draft?'pick':complete?'done':pick===u?'pick':'open'}>
                <span>{complete?<Icon name="check"/>:i+1}</span>
                <div className="bu-title"><b>{u.title_th}</b><small lang="en">{u.title_en}</small></div>
                <small>{draft?'เรียนต่อ':complete?'ทบทวน':today?'วันนี้':u.minutes+' นาที'}</small>
                <Icon name="next" size={16}/>
              </a>
            </li>;
          })}
        </ol>
      </section> : <section className="camp-paper bu-subject-only">
        <h2>คำอธิบายรายวิชา</h2>
        <p>{c.desc_th}</p><p lang="en">{c.desc_en}</p>
        <p className="bu-note">วิชานี้มีเฉพาะคำอธิบายจากหลักสูตร ยังไม่มีหน่วยฝึก</p>
        <a className="bu-button" href="#/path">ไปบทเรียนหลัก<Icon name="next" size={16}/></a>
      </section>}
      <aside className="camp-stack">
        {!!slots.length && <section className="camp-paper bu-subject-times">
          <h2><Icon name="clock"/>เวลาเรียน · รุ่น 1/1</h2>
          {slots.map(x=><div key={x.day+x.start}>
            <b>{DAY_TH[x.day]} {x.start}–{x.end} น.</b>
            <span>ห้อง {x.room} · กลุ่ม {x.section}</span>
          </div>)}
          <a className="camp-link" href="#/plan/week">ตารางรายสัปดาห์<Icon name="next" size={15}/></a>
        </section>}
        <div className="bu-subject-info camp-paper">
          <h2>เกี่ยวกับวิชา</h2>
          <p>{c.credits} หน่วยกิต · {c.group}{c.area?' · '+c.area:''}</p>
          {file && <details className="bu-info">
            <summary>คำอธิบายจากหลักสูตร</summary>
            <p>{c.desc_th}</p><p lang="en">{c.desc_en}</p>
          </details>}
          {file && file.in_class_th.length>0 && <details className="bu-info">
            <summary>ตัวอย่างกิจกรรมในห้อง</summary>
            <ul>{file.in_class_th.map(x=><li key={x}>{x}</li>)}</ul>
            <p>{file.basis_th}</p>
          </details>}
          {!!(next.length || c.prerequisite.length) && <div className="bu-related">
            {c.prerequisite.map(x=><a key={x} href={'#/course/'+x}>ต้องผ่าน {x} ก่อน</a>)}
            {next.map(x=><a key={x.code} href={'#/course/'+x.code}>ต่อยอดไป {x.code} →</a>)}
          </div>}
        </div>
        {(SPEAKING.includes(code) || GRAMMAR.includes(code)) && <div className="camp-paper bu-related">
          {SPEAKING.includes(code) && <a href="#/speak"><Icon name="speak"/>ฝึกพูดสำหรับคลาสนี้</a>}
          {GRAMMAR.includes(code) && <a href="#/videos"><Icon name="play"/>ฝึกกับคลิปพร้อมซับ</a>}
        </div>}
      </aside>
    </div>
    <p className="bu-note">หน่วยฝึกของ Early Bird เขียนขึ้นเพื่อเตรียมตัวจากคำอธิบายรายวิชา เนื้อหาและงานที่อาจารย์มอบหมายในชั้นเรียนอาจต่างออกไป</p>
  </div>;
}
