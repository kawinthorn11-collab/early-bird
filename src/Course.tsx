import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useStore, finishUnit } from './store';
import type { CourseFile, CourseUnit } from './courses';
import type { InterviewQ, Lesson } from './types';
import { thaiDate } from './dates';
import { pickFromPool } from './pickQuestions';
import { speak, sfx, stopAll } from './audio';
import { CountUp, reducedMotion } from './motion';
import { Back, Card, Check, Listen as Speaker, celebrate, go, scrollStudy } from './ui';
import { Companion } from './Companion';
import { CampusListen } from './CampusListen';
import { campusRecording } from './campusAudio';
import { Icon } from './Icon';
import { Listen } from './Listen';
import './bu-unit.css';

const Quiz=lazy(()=>import('./Quiz').then(m=>({default:m.Quiz})));
const RecordPanel=lazy(()=>import('./Speak').then(m=>({default:m.RecordPanel})));
const LABELS=['ฟัง','เข้าใจ','คำศัพท์','ฝึก','พูด','ลงมือทำ'];

export function UnitPlayer({code,file,unitId}:{code:string;file:CourseFile|null;unitId:string}) {
  const u=file?.units.find(x=>x.id===unitId);
  if (!u || !file) return <div><Back to={'/course/'+code}/><Card>ไม่พบหน่วยนี้</Card></div>;
  return <Unit code={code} units={file.units} u={u}/>;
}

type Links={reused:Lesson[];asks:InterviewQ[]};
const empty:Links={reused:[],asks:[]};
function useReferences(u:CourseUnit) {
  const [links,setLinks]=useState<Links>(empty);
  const [attempt,setAttempt]=useState(0);
  const [failed,setFailed]=useState(false);
  const needed=!!(u.lessons?.length || u.interview?.length);
  useEffect(()=>{
    if (!needed) return;
    let active=true;
    void import('./courseReferences').then(m=>{
      if(active) setLinks({reused:m.lessonsOf(u),asks:m.interviewOf(u)});
    },()=>{if(active) setFailed(true);});
    return ()=>{active=false;};
  },[attempt,u,needed]);
  return {...links,waiting:needed && links===empty,failed,retry:()=>{setFailed(false);setAttempt(v=>v+1);}};
}

function Unit({code,u,units}:{code:string;u:CourseUnit;units:CourseUnit[]}) {
  const {p,update}=useStore();
  const [step,setStep]=useState(0);
  const [score,setScore]=useState<{ok:number;n:number}|null>(null);
  const [finished,setFinished]=useState<null|'first'|'again'>(null);
  const {reused,asks,waiting,failed,retry}=useReferences(u);
  // Freeze the selection before the quiz starts, even as answers change review dates.
  const practice=useMemo(()=>[...u.questions,...reused.flatMap(l=>
    pickFromPool(p,l.skill,3,[],l.questions.filter(q=>(q.stage??1)===1)))],[u,reused]);
  const done=p.units[u.id];
  const number=units.indexOf(u)+1;
  const nextUnit=units[number];
  const course='/course/'+code;
  const to=(n:number)=>{stopAll();setStep(n);sfx('tap');scrollStudy();};
  useEffect(()=>()=>stopAll(),[]);
  const complete=()=>{
    const best=score?.n ? Math.round(100*score.ok/score.n) : 0;
    update(pp=>finishUnit(pp,u.id,best));
    setFinished(done?'again':'first');
    celebrate();sfx('win');scrollStudy();
  };

  if (finished) return <div className="bu-page camp-page bu-unit">
    <section className="camp-paper bu-empty bu-complete">
      <Companion size={146} pose="win" interactive/>
      <h1>{finished==='first'?'จบหน่วย '+number+' แล้ว':'ทบทวนเสร็จแล้ว'}</h1>
      <p>{u.title_th}</p>
      {score && <div className="bu-score">
        <span>ตอบถูก <b>{score.ok}/{score.n}</b></span>
        {finished==='first' && <b>+<CountUp to={60} id={'unit-'+u.id} ms={900}/> XP</b>}
      </div>}
      {score && score.ok<score.n && <p className="bu-note">ระบบเก็บข้อที่พลาดไว้ให้ทวนในรอบฝึกเร็ว</p>}
      <div className="bu-cta">
        <button className="camp-quiet" onClick={()=>go(course)}>กลับหน้าวิชา</button>
        <button className="camp-action" onClick={()=>go(nextUnit?course+'/'+nextUnit.id:'/plan')}>
          {nextUnit?'หน่วยถัดไป':'ดูแผนเรียน'}<Icon name="next"/>
        </button>
      </div>
    </section>
  </div>;

  return <div className="camp-page bu-page bu-unit">
    <header>
      <div className="camp-row">
        <button className="camp-link" onClick={()=>go(course)}><Icon name="previous" size={16}/>{code}</button>
        <small>หน่วย {number}/{units.length} · ประมาณ {u.minutes} นาที</small>
      </div>
      <h1>{u.title_th}</h1>
      <p lang="en">{u.title_en}</p>
      {done && <p className="bu-note"><Check size={15}/> ทบทวน · เรียนครั้งแรก {thaiDate(done.done)}</p>}
      <ol className="bu-steps" aria-label="ขั้นตอนในหน่วย">
        {LABELS.map((label,i)=><li key={label} aria-current={i===step?'step':undefined} data-done={i<step}>
          <i/>{label}
        </li>)}
      </ol>
    </header>
    <div className="bu-step" key={step}>
      {step===0 && <CampusListen unit={u} next={()=>to(1)}/>}
      {step===1 && <CardDeck u={u} onDone={()=>to(2)}/>}
      {step===2 && <section className="camp-paper bu-terms">
        <h2>คำที่เจอในหน่วยนี้</h2>
        <p className="bu-note">ฟังคำแล้วนึกความหมาย แตะคำเมื่อพร้อมดูคำอธิบายไทย</p>
        <ul>{u.vocab.map(([en,th],i)=><li key={i}>
          <button className="bu-say" onClick={()=>speak(en,'reader')} aria-label={'ฟัง '+en}><Icon name="wave"/></button>
          <details><summary lang="en">{en}<Icon name="down" size={17}/></summary><p>{th}</p></details>
        </li>)}</ul>
        <button className="camp-action" onClick={()=>to(3)}>ไปฝึก<Icon name="next"/></button>
      </section>}
      {step===3 && (waiting ? <section className="camp-paper" role="status">
        {failed?<><p>โหลดคำถามที่ใช้ร่วมกับวิชาอื่นไม่ได้</p><button className="camp-quiet" onClick={retry}>ลองอีกครั้ง</button></>:'กำลังเตรียมแบบฝึก…'}
      </section> : <section className="bu-quiz">
        <Suspense fallback={<p role="status">กำลังเปิดแบบฝึก…</p>}>
          <Quiz items={practice} title="ฝึกหน่วยนี้" onDone={(ok,n)=>{setScore({ok,n});to(4);}}/>
        </Suspense>
        {reused.length>0 && <p className="bu-note">{u.questions.length} ข้อจากหน่วยนี้ · {practice.length-u.questions.length} ข้อจากบทไวยากรณ์</p>}
      </section>)}
      {step===4 && <Shadow u={u} asks={asks} next={()=>to(5)}/>}
      {step===5 && <section className="camp-paper bu-task">
        <div className="camp-row"><h2>ลองใช้เองหนึ่งครั้ง</h2><Companion pose="read" size={70}/></div>
        <p>{u.task_th}</p>
        {reused.length>0 && <p className="bu-note">บทไวยากรณ์ที่เกี่ยวข้อง {reused.map(l=><a key={l.id} href={'#/lesson/'+l.id}>{l.title_th} </a>)}</p>}
        <button className="camp-action" onClick={complete}><Icon name="check"/>ทำหน่วยนี้เสร็จ</button>
      </section>}
    </div>
    <p className="bu-note">หัวข้อตามคำอธิบายรายวิชา · {u.covers}</p>
  </div>;
}

function Shadow({u,asks,next}:{u:CourseUnit;asks:InterviewQ[];next:()=>void}) {
  const [active,setActive]=useState(0);
  const [showRecorder,setShowRecorder]=useState(false);
  const n=u.say.length+asks.length;
  const target=u.say[active];
  const q=asks[active-u.say.length];
  const line=target || q.q;
  const src=target?campusRecording(target):undefined;
  const change=(index:number)=>{
    stopAll();setShowRecorder(false);setActive(index);scrollStudy();
  };
  return <section className="camp-paper bu-shadow">
    <div className="camp-row">
      <h2>{target?'ฟังแล้วพูดตาม':'ลองตอบด้วยตัวเอง'}</h2>
      <small>{active+1}/{n}</small>
    </div>
    <p lang="en" className="bu-transcript">{line}</p>
    <div className="bu-audio">
      <Listen line={line} src={src} title={target?'ฟังตัวอย่าง':'ฟังคำถาม'}/>
      <Listen line={line} src={src} slow title="ฟังช้า"/>
    </div>
    {q && <details className="bu-info"><summary>ดูคำใบ้</summary>
      <p>{q.q_th}</p><p lang="en">{q.frame}</p></details>}
    <div className="bu-record">
      {!showRecorder ? <>
        <button className="camp-link" onClick={()=>{stopAll();setShowRecorder(true);}}><Icon name="speak" size={18}/>เปิดเครื่องมืออัดเสียง</button>
        <p className="bu-note">เลือกพูดตามเองได้ · การอัดจะเก็บประวัติเสียงในเครื่องและอาจใช้บริการถอดเสียงของเบราว์เซอร์</p>
      </> : <Suspense fallback={<p role="status">กำลังเปิดเครื่องมือ…</p>}>
        <RecordPanel key={active} target={target} question={q?.q} sample={q?.sample} kind={q?'unit-q':'unit'} maxSec={q?45:20}/>
      </Suspense>}
    </div>
    <div className="camp-row">
      <button className="camp-quiet" disabled={!active} aria-label="ประโยคก่อนหน้า" onClick={()=>change(active-1)}><Icon name="previous"/></button>
      {active<n-1?<button className="camp-action" onClick={()=>change(active+1)}>ประโยคถัดไป<Icon name="next"/></button>:
        <button className="camp-action" onClick={next}>ลองใช้เอง<Icon name="next"/></button>}
    </div>
  </section>;
}

/** Explainer cards: swipe on a phone (scroll snap), arrows or keys anywhere. */
function CardDeck({ u, onDone }: { u: CourseUnit; onDone: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const n = u.cards.length;
  const aiming = useRef<number | null>(null);
  const goTo = (k: number) => {
    const el = track.current;
    stopAll(); setI(k); aiming.current = k;
    el?.scrollTo({ left: k * el.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    // a swipe moves the dots; a button press already set them, so ignore the scroll it starts until it lands
    const on = () => {
      const k = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      if (aiming.current === null) setI(k);
      else if (k === aiming.current) aiming.current = null;
    };
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, []);
  return (
    <div className="deck bu-deck">
      <div className="deck-track" ref={track} tabIndex={0} aria-label="การ์ดอธิบาย เลื่อนซ้ายขวา"
        onKeyDown={(e) => { if (e.key === 'ArrowRight') goTo(Math.min(n - 1, i + 1)); if (e.key === 'ArrowLeft') goTo(Math.max(0, i - 1)); }}>
        {u.cards.map((c, k) => (
          <article key={k} className="deck-card camp-paper" aria-hidden={i!==k} aria-label={`การ์ด ${k + 1} จาก ${n}`}>
            <span className="deck-n">{k + 1}/{n}</span>
            <h3>{c.title_th}</h3>
            <p>{c.body_th}</p>
            {c.example && <p className="deck-ex">{c.example}{i===k && /[a-z]/i.test(c.example) && <Speaker onClick={() => speak(c.example!, 'reader')} />}</p>}
          </article>
        ))}
      </div>
      <div className="deck-nav">
        <button className="camp-quiet" disabled={i === 0} onClick={() => goTo(i - 1)} aria-label="การ์ดก่อนหน้า">←</button>
        <ol className="deck-dots" aria-hidden="true">{u.cards.map((_, k) => <li key={k} className={k === i ? 'on' : ''} />)}</ol>
        {i < n - 1 ? <button className="camp-quiet" onClick={() => goTo(i + 1)} aria-label="การ์ดถัดไป">→</button> : <button className="camp-action" onClick={onDone}>ไปศัพท์<Icon name="next"/></button>}
      </div>
    </div>
  );
}
