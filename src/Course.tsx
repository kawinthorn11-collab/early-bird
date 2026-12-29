import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import { campusRecording, termIndex } from './campusAudio';
import { campusLabel, freshCampus, saveCampus, CAMPUS_STEPS, type CampusDraft } from './campusProgress';
import { beginCampusQuiz, resumeCampusQuiz } from './campusQuestions';
import { Icon } from './Icon';
import { Listen } from './Listen';
import './bu-unit.css';

const CampusTerms=lazy(()=>import('./CampusTerms'));
const CampusQuiz=lazy(()=>import('./CampusQuiz'));
const RecordPanel=lazy(()=>import('./Speak').then(m=>({default:m.RecordPanel})));


export function UnitPlayer({code,file,unitId,term}:{code:string;file:CourseFile|null;unitId:string;term?:string}) {
  const u=file?.units.find(x=>x.id===unitId);
  if (!u || !file) return <div><Back to={'/course/'+code}/><Card>ไม่พบหน่วยนี้</Card></div>;
  const index=termIndex(u.id,term);
  if (term && index===undefined) return <div><Back to={'/course/'+code+'/'+unitId}/><Card>ไม่พบคำนี้ในหน่วยเรียน</Card></div>;
  if (index!==undefined) return <div className="camp-page bu-page bu-unit">
    <Suspense fallback={<p role="status">กำลังเปิดบัตรคำ…</p>}>
      <CampusTerms unit={u} preview={index}/>
    </Suspense>
  </div>;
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
  const run=p.campusRuns?.[u.id];
  const draft=run?.draft??freshCampus();
  const [replay,setReplay]=useState(()=>history.state?.ebBack==='/words' && draft.step>0);
  const [solved,setSolved]=useState(false);
  const reviewing=replay && draft.step>0;
  const step=reviewing?0:draft.step;
  const [finished,setFinished]=useState<{first:boolean;ok:number;n:number}|null>(null);
  const {reused,asks,waiting,failed,retry}=useReferences(u);
  const bank=useMemo(()=>new Map([...u.questions,...reused.flatMap(l=>l.questions)].map(q=>[q.id,q])),[u,reused]);
  const selectQuestions=()=>[...u.questions,...reused.flatMap(l=>
    pickFromPool(p,l.skill,3,[],l.questions.filter(q=>(q.stage??1)===1)))];
  const quiz=step===3 && !waiting?resumeCampusQuiz(draft,bank,u.questions):null;
  const done=p.units[u.id];
  const number=units.indexOf(u)+1;
  const nextUnit=units[number];
  const course='/course/'+code;
  const save=(next:CampusDraft)=>update(pp=>{saveCampus(pp,u.id,run?.at,next);});
  const to=(n:1|2|3|5)=>{
    stopAll();
    save(n===3 ? beginCampusQuiz(draft,selectQuestions()) : {...draft,step:n});
    sfx('tap');scrollStudy();
  };
  const listenAgain=(yes:boolean)=>{
    stopAll();setSolved(false);setReplay(yes);scrollStudy();
  };
  const loading=<section className="camp-paper" role="status">
    {failed?<><p>โหลดตัวอย่างและคำถามร่วมไม่ได้</p><button className="camp-quiet" onClick={retry}>ลองอีกครั้ง</button></>:'กำลังเตรียมแบบฝึก…'}
  </section>;
  useEffect(()=>()=>stopAll(),[]);
  const complete=()=>{
    const items=draft.ids.map(id=>bank.get(id));
    const ok=items.reduce((count,q,i)=>count+Number(q?.answer===draft.picks[i]),0);
    const n=items.filter(Boolean).length;
    const best=n?Math.round(100*ok/n):0;
    update(pp=>{
      if (saveCampus(pp,u.id,run?.at,null)) finishUnit(pp,u.id,best);
    });
    setFinished({first:!done,ok,n});
    celebrate();sfx('win');scrollStudy();
  };

  if (finished) return <div className="bu-page camp-page bu-unit">
    <section className="camp-paper bu-empty bu-complete">
      <Companion size={146} pose="win" interactive/>
      <h1>{finished.first?'จบหน่วย '+number+' แล้ว':'ทบทวนเสร็จแล้ว'}</h1>
      <p>{u.title_th}</p>
      {finished.n>0 && <div className="bu-score">
        <span>ตอบถูก <b>{finished.ok}/{finished.n}</b></span>
        {finished.first && <b>+<CountUp to={60} id={'unit-'+u.id} ms={900}/> XP</b>}
      </div>}
      {finished.ok<finished.n && <p className="bu-note">ระบบเก็บข้อที่พลาดไว้ให้ทวนในรอบฝึกเร็ว</p>}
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
      {draft.step>0 && <div className="camp-row bu-return">
        <small><Icon name="check" size={15}/>จำจุดที่เรียนไว้แล้ว</small>
        <button className="camp-link" onClick={()=>listenAgain(!reviewing)}>
          <Icon name={reviewing?'next':'headset'} size={16}/>
          {reviewing?'กลับไป'+campusLabel(draft):'ฟังต้นเรื่องอีกครั้ง'}
        </button>
      </div>}
      <ol className="bu-steps" aria-label="ขั้นตอนในหน่วย">
        {CAMPUS_STEPS.map((label,i)=><li key={label} aria-current={i===step?'step':undefined} data-done={i<step}>
          <i/>{label}
        </li>)}
      </ol>
    </header>
    <div className="bu-step" key={step}>
      {step===0 && <CampusListen unit={u} checked={reviewing?solved:draft.checked}
        onCheck={()=>reviewing?setSolved(true):save({...draft,checked:true})}
        nextLabel={reviewing?'กลับไป'+campusLabel(draft):undefined}
        next={()=>reviewing?listenAgain(false):to(1)}/>}
      {step===1 && <CardDeck u={u} index={Math.min(draft.card,u.cards.length-1)}
        change={card=>save({...draft,card})} onDone={()=>to(2)}/>}
      {step===2 && <Suspense fallback={<p role="status">กำลังเปิดบัตรคำ…</p>}>
        <CampusTerms unit={u} session={{draft,save,practice:()=>to(3),loading:waiting?loading:null}}/>
      </Suspense>}
      {step>=3 && waiting && loading}
      {quiz && <section className="bu-quiz">
        {quiz.changed && <p className="bu-note" role="status">ชุดคำถามมีการปรับปรุง เก็บคำตอบของข้อเดิมที่ยังใช้ได้แล้ว</p>}
        <Suspense fallback={<p role="status">กำลังเปิดแบบฝึก…</p>}>
          <CampusQuiz id={u.id} version={run?.at} draft={quiz.draft} items={quiz.items}/>
        </Suspense>
        {reused.length>0 && !quiz.changed && <p className="bu-note">{u.questions.length} ข้อจากหน่วยนี้ · {quiz.items.length-u.questions.length} ข้อจากบทไวยากรณ์</p>}
      </section>}
      {step===4 && !waiting && <Shadow u={u} asks={asks} active={Math.min(draft.line,u.say.length+asks.length-1)}
        setActive={line=>save({...draft,line})} next={()=>to(5)}/>}
      {step===5 && !waiting && <section className="camp-paper bu-task">
        <div className="camp-row"><h2>ลองใช้เองหนึ่งครั้ง</h2><Companion pose="read" size={70}/></div>
        <p>{u.task_th}</p>
        {reused.length>0 && <p className="bu-note">บทไวยากรณ์ที่เกี่ยวข้อง {reused.map(l=><a key={l.id} href={'#/lesson/'+l.id}>{l.title_th} </a>)}</p>}
        <button className="camp-action" onClick={complete}><Icon name="check"/>ทำหน่วยนี้เสร็จ</button>
      </section>}
    </div>
    <p className="bu-note">หัวข้อตามคำอธิบายรายวิชา · {u.covers}</p>
  </div>;
}

function Shadow({u,asks,active,setActive,next}:{
  u:CourseUnit;asks:InterviewQ[];active:number;setActive:(n:number)=>void;next:()=>void;
}) {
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
function CardDeck({u,index:i,change,onDone}:{
  u:CourseUnit;index:number;change:(index:number)=>void;onDone:()=>void;
}) {
  const track=useRef<HTMLDivElement>(null);
  const aiming=useRef<number|null>(null);
  const n=u.cards.length;
  const goTo=(k:number)=>{
    const el=track.current;
    if (!el || k===i) return;
    stopAll();aiming.current=k;
    el.scrollTo({left:k*el.clientWidth,behavior:reducedMotion()?'instant':'smooth'});
    change(k);
  };
  // Restore on mount and on a remote update, without snapping a finger swipe back mid-gesture.
  const previous=useRef<number>();
  const swiping=useRef<number>();
  useLayoutEffect(()=>{
    const el=track.current;
    if (el && previous.current!==i && swiping.current!==i && aiming.current!==i) {
      aiming.current=null;
      el.scrollTo({left:i*el.clientWidth,behavior:'instant'});
    }
    previous.current=i;swiping.current=undefined;
  },[i]);
  const onScroll=()=>{
    const el=track.current;
    if (!el?.clientWidth) return;
    const k=Math.max(0,Math.min(n-1,Math.round(el.scrollLeft/el.clientWidth)));
    if (aiming.current!==null) {
      if (k===aiming.current) aiming.current=null;
    } else if (k!==i) {
      swiping.current=k;stopAll();change(k);
    }
  };
  return (
    <div className="deck bu-deck">
      <div className="deck-track" ref={track} tabIndex={0} aria-label="การ์ดอธิบาย เลื่อนซ้ายขวา"
        onScroll={onScroll} onPointerDown={()=>{aiming.current=null;}} onWheel={()=>{aiming.current=null;}}
        onKeyDown={e=>{
          if(e.key==='ArrowRight' || e.key==='ArrowLeft') {
            e.preventDefault();goTo(Math.max(0,Math.min(n-1,i+(e.key==='ArrowRight'?1:-1))));
          }
        }}>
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
