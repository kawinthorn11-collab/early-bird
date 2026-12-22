// Standalone file:// build. No sign-in, remote APIs, sync, or local user history.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { classroomAudio, stopAll } from './audio';
import { lessonQuestion, type Episode } from './lessonScript';
import { shuffled } from './shuffle';
import { rich } from './ui';
import FullLesson from './FullLesson';
import { PracticeMaterial, PracticeFeedback } from './PracticeNotes';
import { AnswerOptions } from './AnswerOptions';
import { PracticePair } from './PracticePair';
import { FirstShiftMap } from './FirstShiftMap';
import { firstShift, shiftProgress, type ShiftJob } from './firstShift';
import { roleRounds } from './dialoguePractice';
import { Icon } from './Icon';
import '@fontsource/prompt/thai-600.css';
import '@fontsource/prompt/latin-600.css';
import '@fontsource/sarabun/thai-400.css';
import '@fontsource/sarabun/latin-400.css';
import '@fontsource/sarabun/thai-600.css';
import '@fontsource/sarabun/latin-600.css';
import './styles.css';
import './modern.css';
import './look3d.css';
import './reading.css';
import './lodge.css';
import './study-room.css';
import './course-stages.css';
import './practice-notes.css';
import './role-shelf.css';
import './offline-classroom.css';

const books=Object.values(import.meta.glob<Episode>('../content/b2/episodes/*.json',
    { eager:true, import:'default' })).sort((a,b)=>a.week-b.week || a.id.localeCompare(b.id));
const courses=new Map(books.map(e=>[e.id,e]));
classroomAudio(JSON.parse(document.getElementById('voice-files')!.textContent!));
const quiet=()=>{ dispatchEvent(new Event('eb-listen')); stopAll(); };
type View='lesson'|'talk'|'quiz';
function address() {
  const [id, tab]=location.hash.slice(1).split('/');
  const job=id==='denali'?firstShift.find(s=>s.key===tab):undefined;
  const ep=courses.get(job?.key.split('-')[0]??id)??books[0];
  const mode:View=tab==='quiz'?'quiz':tab==='talk' && ep.rehearsals?.length?'talk':'lesson';
  return {ep,mode,shift:id==='denali',job};
}

function Workout({ep,visible}:{ep:Episode;visible:boolean}) {
  const all=useMemo(()=>ep.quiz.map((_,i)=>i),[ep]);
  const [order,present]=useState(all);
  const [picks,mark]=useState<number[]>([]);
  const [index,move]=useState(0);
  const [again,reset]=useState(0);
  const head=useRef<HTMLHeadingElement>(null);
  const result=useRef<HTMLDivElement>(null);
  const set=useMemo(()=>order.map(i=>{
    const item=lessonQuestion(ep,i);
    if (item.practice?.example) item.practice.example.src='examples/'+ep.id+'-'+(i+1)+'.mp3';
    return item.options.some(s=>/^not given$/i.test(s)) ? item : shuffled(item);
  }),[ep,order,again]);
  const q=set[index];
  const selected=picks[index]??null;
  const missed=order.filter((_,i)=>picks[i]!==undefined && picks[i]!==set[i].answer);
  const start=(rows:number[])=>{
    quiet(); present(rows); mark([]); move(0); reset(i=>i+1);
  };
  useLayoutEffect(()=>{
    if(!visible) return;
    if(selected!==null) result.current?.scrollIntoView({block:'nearest'});
    else if(index || again) {
      head.current?.focus({preventScroll:true});
      head.current?.scrollIntoView({block:'start'});
    }
  },[index,selected,again,visible]);
  // Preserve this run across tabs without keeping the hidden dialog and audio controls mounted.
  if (!visible) return null;
  return <section className="cw-quiz offline-work">
    <h2 tabIndex={-1} ref={head}>{q?'ลองใช้ด้วยตัวเอง':'จบรอบแล้ว'}</h2>
    {q ? <>
      <div className="offline-meter">
        <span>ข้อ {index+1} / {set.length}</span><progress max={set.length} value={picks.length}/>
        <span>ถูก {picks.length-missed.length}</span>
      </div>
      <div className="qcard" key={q.id+'-'+again}>
        <div className="stem">{rich(q.stem.replace(/___/g,'_____'))}</div>
        {q.practice?.sources.length ? <PracticeMaterial sources={q.practice.sources}/> : null}
        <AnswerOptions q={q} picked={selected} choose={i=>{if(selected===null){quiet();mark([...picks,i]);}}}/>
        {selected!==null && <div ref={result} className="offline-feedback">
          <PracticeFeedback q={q} picked={selected}/>
          <div className="cw-foot"><button className="eb-primary" onClick={()=>{quiet();move(index+1);}}>
            {index+1===set.length?'ดูผล':'ข้อต่อไป'} <Icon name="arrow" size={17}/></button></div>
        </div>}
      </div>
    </> : <>
      <h3>ตอบถูก {set.length-missed.length} จาก {set.length} ข้อ</h3>
      <div className="cw-actions">
        {missed.length>0 && <button className="eb-primary offline-retry" onClick={()=>start(missed)}>ทวน {missed.length} ข้อที่พลาด</button>}
        <button className="eb-tool" onClick={()=>start(all)}>ฝึกทั้งชุดอีกครั้ง</button>
      </div>
    </>}
  </section>;
}

function Lesson({ep,mode}:{ep:Episode;mode:View}){
  const [viewed,finish]=useState(false);
  const talks=roleRounds(ep);
  const ordinal=books.indexOf(ep);
  const next=books[ordinal+1];
  useLayoutEffect(()=>{
    window.scrollTo(0,0);
    return quiet;
  },[mode]);
  return <main className="portable">
    <div className="portable-head">
      <a href={'index.html#'+ep.id}><Icon name="left" size={17}/> เลือกด่าน</a>
      <span>ด่าน {ordinal+1} / {books.length} · {ep.id} · {ep.level}</span>
      <a href={'sheets/'+ep.id+'.pdf'} target="_blank" rel="noopener"><Icon name="pdf" size={17}/> A4</a>
    </div>
    <h1>{ep.title_th}</h1>
    <nav aria-label="ฝึกในเครื่อง">
      <a href={'#'+ep.id} aria-current={mode==='lesson'?'page':undefined}>ฟังบทสอน</a>
      {talks.length>0 && <a href={'#'+ep.id+'/talk'} aria-current={mode==='talk'?'page':undefined}>สวมบท</a>}
      <a href={'#'+ep.id+'/quiz'} aria-current={mode==='quiz'?'page':undefined}>แบบฝึก {ep.quiz.length} ข้อ</a>
    </nav>
    {mode==='lesson' && <FullLesson ep={ep} reveal={viewed} onEnd={()=>finish(true)}/>}
    {mode==='talk' && talks.map(round=><PracticePair key={round.key} round={round} stage/>)}
    <Workout ep={ep} visible={mode==='quiz'}/>
    <div className="portable-footer">
      <a href={'index.html#'+ep.id+'/minute'}>ฝึก 1 นาที</a>
      <a href={'sheets/fieldbook.pdf#page='+(ordinal+1)} target="_blank" rel="noopener">สมุดฝึกหน้า {ordinal+1}</a>
      {next && <a href={'#'+next.id}>ด่านถัดไป <Icon name="arrow" size={16}/></a>}
    </div>
    <p className="portable-note">ฝึกในเครื่อง · สลับแท็บด้านบนได้โดยยังเก็บคำตอบชุดนี้ไว้ ย้ายด่านหรือปิดหน้านี้เพื่อจบรอบ คะแนนไม่ส่งเข้าบัญชี</p>
  </main>;
}
function Job({ep,job,completed,finish}:{
  ep:Episode; job:ShiftJob; completed:Set<string>; finish:()=>void;
}){
  const round=roleRounds(ep).find(r=>r.key===job.key)!;
  const {next}=shiftProgress(completed);
  return <>
    <div className="portable-head"><a href="#denali"><Icon name="left" size={16}/> กะแรก</a>
      <span>งาน {firstShift.indexOf(job)+1} / 7 · {ep.level} · {ep.id}</span></div>
    <h1>{job.title}</h1>
    <PracticePair key={job.key} round={round} job={job} stage onCompare={finish}/>
    <div className="portable-footer">
      <a href={'#'+ep.id}>ฟังบทสอน</a>
      {completed.has(job.key) && next ?
        <a href={'#denali/'+next.key}>งานถัดไป <Icon name="arrow" size={17}/></a> :
        <a href="#denali">{next?'เลือกงานอื่น':'ดูกะที่จบแล้ว'} <Icon name="arrow" size={17}/></a>}
    </div>
    <p className="portable-note">ฟังให้จบ ลองเล่นเป็น {job.role} แล้วตอบนอกบทและเปิดดูตัวอย่างเพื่อจบงาน</p>
  </>;
}

function Classroom(){
  const [{ep,mode,shift,job},set]=useState(address);
  const [completed,mark]=useState(new Set<string>());
  useLayoutEffect(()=>{
    if(shift) window.scrollTo(0,0);
    return quiet;
  },[shift,job]);
  useEffect(()=>{
    const jump=()=>set(address());
    addEventListener('hashchange',jump);
    return ()=>removeEventListener('hashchange',jump);
  },[]);
  if(shift) return <main className="portable">
    {job ? <Job key={job.key} ep={ep} job={job} completed={completed}
      finish={()=>mark(prev=>new Set(prev).add(job.key))}/> :
      <FirstShiftMap offline done={completed} open={key=>{location.hash='denali/'+key;}}
        exit={()=>{location.href='index.html';}}/>}
  </main>;
  return <Lesson key={ep.id} ep={ep} mode={mode}/>;
}
createRoot(document.getElementById('root')!).render(<Classroom/>);
