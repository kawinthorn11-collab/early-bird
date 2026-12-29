import { PracticeSheet } from './StudySheets';
import { useLayoutEffect, useRef, useState } from 'react';
import { Companion } from './Companion';
import { sfx, stopAll } from './audio';
import { Icon } from './Icon';
import { go, scrollStudy } from './ui';
import { todayISO } from './dates';
import { useStore } from './store';
import { FREE_DAYS } from './membership';
import { lessonHeading, LESSON_STOPS, minutePath, stageNumber, type Stop } from './path';
import { courseDraft } from './courseProgress';
import { courseVoice, fieldNotes } from './lessonMedia';
import { chunkDeck } from './shuffle';
import { minuteLessons, minuteVoice, nextMinute } from './minutePractice';
import { CourseMeaning } from './CoursePhrase';
import { useKeepDrill } from './SavedDrills';
import { useOnline } from './connection';
import { EchoLine } from './EchoLine';
import { ListenFirst } from './ListenFirst';
import { Listen, ResponseBox } from './Response';
import { StudyFocus } from './StudyFocus';
import './minute.css';

type Part = { id:string; advance:()=>void };
function Catch({id,advance}:Part) {
  const note=fieldNotes[id];
  const [input,show]=useState(false);
  const [missed,miss]=useState(false);
  const [options]=useState(()=>Math.random()<.5?[note.correct,note.other]:[note.other,note.correct]);
  const guidance=useRef<HTMLParagraphElement>(null);
  useLayoutEffect(()=>{
    if (missed) guidance.current?.scrollIntoView({block:'nearest'});
  },[missed]);
  const ready=()=>show(true);
  return <>
    <ListenFirst line={note.line} file={courseVoice(id)} question={note.question} onRead={ready} onListen={ready} accent={note}/>
    {!input ? <p className="minute-intro">กดฟังแล้วเลือกใจความ ถ้าเปิดเสียงไม่ได้ แตะ “เปิดข้อความ”</p> :
      <div className="cw-check minute-options">
        <p lang="en" className="minute-question">{note.question}</p>
        {options.map((item,i)=><button key={item} lang="en" className={'cw-choice'+(missed && item===note.other?' retry':'')}
          onClick={()=>{
            if (item===note.correct) { sfx('ok'); advance(); }
            else { miss(true); sfx('no'); }
          }}><i>{i?'B':'A'}</i>{item}</button>)}
        {missed && <p ref={guidance} role="status" className="minute-hint">ลองฟังอีกที · {note.tip}</p>}
      </div>}
  </>;
}

function Rebuild({id,advance}:Part) {
  const {chunks}=minuteLessons[id];
  const note=fieldNotes[id];
  const [deck]=useState(()=>chunkDeck(chunks));
  const [count,accept]=useState(0);
  const [missed,miss]=useState('');
  const [help,hint]=useState(false);
  const done=count===chunks.length;
  const next=useRef<HTMLButtonElement>(null);
  const bank=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if (done) {
      next.current?.focus({preventScroll:true});
      next.current?.scrollIntoView({block:'nearest'});
    }
  },[done]);
  const tap=(s:string)=>{
    if (s!==chunks[count]) {
      miss(s); sfx('no'); return;
    }
    if (bank.current?.contains(document.activeElement) && document.activeElement?.matches(':focus-visible')) {
      const tiles=[...bank.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
      const i=tiles.findIndex(el=>el===document.activeElement);
      const remaining=tiles[i+1] ?? tiles[0];
      if (remaining!==document.activeElement) remaining?.focus({preventScroll:true});
    }
    accept(count+1); miss(''); hint(false);
    sfx(count+1===chunks.length?'ok':'tap');
  };
  return <>
    <div className="minute-listen">
      <span className="minute-yes" lang="en"><Icon name="check" size={16}/>{note.correct}</span>
      {!done && <div className="cw-actions">
        <Listen line={note.line} src={courseVoice(id)} title="ฟังซ้ำ"/>
        <Listen line={note.line} src={courseVoice(id)} slow title="ฟังช้า"/>
      </div>}
    </div>
    {done ? <>
      <EchoLine id={id}/>
      <CourseMeaning id={id} note={note}/>
      <div className="cw-foot">
        <span><Icon name="check" size={17}/>เรียงครบแล้ว</span>
        <button ref={next} className="eb-primary minute-say" onClick={advance}>ลองตอบเอง <Icon name="arrow" size={17}/></button>
      </div>
    </> : <>
      <div className="minute-built" role="status" aria-live="polite">
        <small>{count} / {chunks.length} ช่วง</small>
        <div className="minute-slots">
          <p aria-hidden="true" lang="en">{note.line}</p>
          {count>0 ? <p lang="en">{chunks.slice(0,count).join(' ')} <span aria-hidden="true">…</span></p> :
            <p>แตะกลุ่มคำด้านล่างตามลำดับที่ได้ยิน</p>}
        </div>
      </div>
      <div ref={bank} className="minute-tiles" role="group" aria-label="กลุ่มคำให้เรียง">
        {deck.map(s=>{
          const used=chunks.indexOf(s)<count;
          return <button className="minute-tile" key={s} lang="en" disabled={used}
            data-wrong={missed===s} data-next={help && s===chunks[count]} onClick={()=>tap(s)}>{s}</button>;
        })}
      </div>
      <div className="minute-help">
        <span role="status">{help ? <>ช่วงต่อไปคือ <b lang="en">{chunks[count]}</b></> :
          missed ? 'ยังไม่ใช่ช่วงนี้ ฟังช้าแล้วลองใหม่ได้เลย' : 'ฟังซ้ำได้เท่าที่อยากฟัง'}</span>
        <button className="eb-link" aria-pressed={help} onClick={()=>hint(!help)}><Icon name="sun" size={17}/>{help?'ซ่อนคำใบ้':'ขอคำใบ้'}</button>
      </div>
    </>}
  </>;
}

function Apply({stop,member,done,finish,saved}:{stop:Stop; member:boolean; done:boolean; finish:(value:boolean)=>void; saved:string[]}) {
  const online=useOnline();
  const {p}=useStore();
  const {id}=stop;
  const task=minuteLessons[id];
  const [mic,setMic]=useState(false);
  const after=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if (!done) return;
    // Show the comparison and its next actions together above the dock, even when the keyboard closes.
    const frame=requestAnimationFrame(()=>{
      after.current?.parentElement?.querySelector('.eb-compare')?.scrollIntoView({block:'start'});
    });
    return ()=>cancelAnimationFrame(frame);
  },[done]);
  const available=LESSON_STOPS.filter(s=>(member || s.day<=FREE_DAYS) && (online || saved.includes(s.id)));
  const next=done?nextMinute(available,id,p,todayISO()):undefined;
  return <>
    <div className="minute-prompt">
      <p lang="en">{task.prompt}</p>
      {!mic && <div className="cw-actions">
        <Listen line={task.prompt} src={minuteVoice(id,'prompt')} title="ฟังโจทย์"/>
        <Listen line={task.prompt} src={minuteVoice(id,'prompt')} slow title="ฟังช้า"/>
      </div>}
    </div>
    <ResponseBox id={'minute-'+id} label={'ฝึก 1 นาที · '+stop.title} task={task.prompt} hint={task.hint}
      example={task.reply} sound={minuteVoice(id,'reply')} onRecording={setMic}
      onDone={()=>finish(true)} onRetry={()=>finish(false)}/>
    {done && <div className="minute-after" ref={after}>
      <p><Icon name="journal" size={17}/> เก็บในบันทึกแล้ว · ความคืบหน้าด่านหลักยังอยู่ที่เดิม</p>
      <div className="cw-actions">
        {online && <button className="eb-primary" onClick={()=>go(stop.to)}>{courseDraft(p,id)?'เรียนต่อที่ค้างไว้':'เปิดด่านหลัก'} <Icon name="arrow" size={16}/></button>}
        {next && <button className="eb-tool" onClick={()=>go(minutePath(next.id))}>ต่ออีก 1 นาที</button>}
        <button className={online?'eb-link':'eb-primary'} onClick={()=>go('/')}>{online?'พอแล้ววันนี้':'กลับไปด่านที่เก็บไว้'}</button>
      </div>
    </div>}
  </>;
}

const labels=['ฟังจับใจความ','เรียงประโยค','ตอบเอง'];
const titles=['ฟังแล้วเลือกใจความ','เรียงตามที่ได้ยิน','ลองใช้ในสถานการณ์ใหม่','ฝึกครบแล้ว'];
export default function MinuteLesson({stop,member}:{stop:Stop;member:boolean}) {
  const {id}=stop;
  const online=useOnline();
  const {trigger,notice,ids}=useKeepDrill(id);
  const [step,set]=useState(0);
  const [done,finish]=useState(false);
  const title=useRef<HTMLHeadingElement>(null);
  useLayoutEffect(()=>{
    scrollStudy();
    if (step) title.current?.focus({preventScroll:true});
    return ()=>{ stopAll(); };
  },[step]);
  return <div className="course-room minute-room">
    <header className="cw-bar">
      <button className="eb-link" onClick={()=>go(online?stop.to:'/')}><Icon name="left" size={17}/> {online?'ด่านหลัก':'วันนี้'}</button>
      <span>ฝึก 1 นาที · {id}</span>
      <StudyFocus compact/>
    </header>
    <ol className="minute-track" aria-label="ขั้นฝึก 1 นาที">
      {labels.map((label,i)=><li key={label} data-done={done||step>i} aria-current={!done && i===step?'step':undefined}>
        <i>{done||step>i?<Icon name="check" size={15}/>:i+1}</i>{label}
      </li>)}
    </ol>
    <section className="cw-card eb-paper" aria-labelledby="minute-title">
      <div className="minute-heading">
        <div>
          <span className="eb-kicker">ด่าน {stageNumber(id)} · {lessonHeading(id, stop.title)}</span>
          <h1 id="minute-title" tabIndex={-1} ref={title}>{titles[done?3:step]}</h1>
        </div>
        <Companion size={92} pose={done?'win':step===1?'read':step===0?'listen':'hello'}/>
      </div>
      {step===0 && <Catch id={id} advance={()=>set(1)}/>}
      {step===1 && <Rebuild id={id} advance={()=>set(2)}/>}
      {step===2 && <Apply stop={stop} member={member} done={done} finish={finish} saved={ids}/>}
    </section>
    <div className="cw-below">
      {!done && step>0 && <button className="eb-link" onClick={()=>set(step-1)}><Icon name="left" size={16}/> ย้อนหนึ่งขั้น</button>}
      {online && <button className="eb-link" onClick={()=>go('/')}><Icon name="home" size={16}/> วันนี้</button>}
      {trigger}
      {online && <PracticeSheet id={id}/>}
    </div>
    {notice}
  </div>;
}
