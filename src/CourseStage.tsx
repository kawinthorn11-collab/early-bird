import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { type Episode, TRACKS, type Step } from './b2';
import type { MCQ } from './types';
import { asset, speak, sfx, stopAll } from './audio';
import { Icon } from './Icon';
import { go, scrollStudy } from './ui';
import { Listen } from './Response';
import { useStore } from './store';
import { stageNumber, weekRoute, LESSON_STOPS } from './path';
import { COURSE_STEPS, courseDraft, freshRun, saveRun, stepTo, type CourseStep } from './courseProgress';
import { clipTime, courseVoice, fieldNotes, meaningVoice, type FieldNote } from './lessonMedia';
import { listenAgain } from './lessonExamples';
import { CoursePractice } from './CoursePractice';
import { CourseVideo } from './CourseVideo';
import { picsOf } from './pics';
import { cardKey, saveWord } from './reading';

function Emphasis({note}:{note:FieldNote}) {
  const idx=note.focusAt;
  return <span lang="en">{note.line.slice(0,idx)}<mark>{note.focus}</mark>{note.line.slice(idx+note.focus.length)}</span>;
}
function Replay({ep, note, intro=false}:{ep:Episode; note:FieldNote; intro?:boolean}) {
  const file = courseVoice(ep.id);
  const [hidden, hide] = useState(false);
  const [heard, listened] = useState(false);
  return <div className={'cw-replay'+(intro?' cw-scene':'')}>
    {intro && <div className="cw-scene-top">
      <strong>ฟังฉากสั้น ๆ</strong>
      <button className="eb-link" aria-pressed={hidden} onClick={()=>hide(!hidden)}>{hidden?'เปิดข้อความ':'ซ่อนข้อความ'}</button>
    </div>}
    {intro && <div className="cw-line" lang="en">{hidden?
      <div className="cw-wave" aria-label="ซ่อนข้อความอยู่">{Array.from({length:27},(_,i)=><i key={i} style={{height:8+Math.abs(Math.sin(i*.73))*32}}/>)}</div>
      : note.line}</div>}
    <div className="cw-actions">
      <Listen line={note.line} src={file} onListen={()=>listened(true)} title={intro && !heard?'ฟังเสียง':'ฟังอีกครั้ง'}/>
      <Listen line={note.line} src={file} slow title="ฟังช้า 0.76×"/>
    </div>
  </div>;
}

function ReplayExample({row, number}:{row:Step; number:number}) {
  const [playing,set]=useState(false);
  const counter=useRef(0);
  useLayoutEffect(()=>{
    const reset=()=>{counter.current++;set(false);};
    addEventListener('eb-listen',reset);
    return ()=>{counter.current++;removeEventListener('eb-listen',reset);};
  },[]);
  const hear=async()=>{
    dispatchEvent(new Event('eb-listen')); stopAll();
    if (playing) return;
    const count=++counter.current;
    set(true);
    try { await speak(row.t, row.v, {alt:row.alt, lang:'en'}); }
    finally { if (counter.current===count) set(false); }
  };
  return <li><button type="button" onClick={hear} aria-pressed={playing} aria-label={playing?'หยุดเสียง':'ฟังตัวอย่าง '+number}>
    {playing?'■':<Icon name="play" size={15} filled/>}</button>
    <div><span lang="en">{row.t}</span>{row.sub && <details><summary>{/[ก-๙]/.test(row.sub)?'ดูคำใบ้ไทย':'ดูคำใบ้'}</summary>{row.sub}</details>}</div>
  </li>;
}

function Decode({ep,note}:{ep:Episode; note:FieldNote}) {
  const lines=useMemo(()=>listenAgain(ep),[ep]);
  const {p, update}=useStore();
  const card = p.bookWords?.[cardKey(note.focus,ep.id)];
  const saved = !!card && 'word' in card;
  return <>
    <p className="cw-focus"><Emphasis note={note}/></p>
    <Replay ep={ep} note={note}/>
    <div className="cw-meaning">
      <span className="eb-kicker" lang="en">In this scene</span>
      <p lang="en">{note.meaning}</p>
      <div className="cw-actions">
        <Listen line={note.meaning} src={meaningVoice(ep.id)} title="ฟังความหมาย" />
        {saved ? <button className="eb-link" onClick={()=>go('/words')}><Icon name="check" size={16}/> เก็บแล้ว · เปิดสมุด</button> :
          <button className="eb-link" onClick={()=>update(pp=>saveWord(pp,{
            lesson:ep.id, word:note.focus, meaning:note.meaning, sentence:note.line,
          }))}><Icon name="save" size={16}/> เก็บลงสมุดศัพท์</button>}
      </div>
    </div>
    <div className="cw-teach"><span><Icon name="sun" size={20}/> ลองสังเกต</span><p>{note.tip}</p></div>
    <h3>ฟังเพิ่มจากบทเรียน</h3>
    <ol className="cw-samples">{lines.map((line,i)=><ReplayExample key={i} row={line} number={i+1}/>)}</ol>
  </>;
}

function QuickCheck({ep, note, checked, complete}:{
  ep:Episode; note:FieldNote; checked:boolean; complete:()=>void;
}) {
  const [retry, miss]=useState(false);
  const [first]=useState(()=>Math.random()>=.5);
  const options=first?[note.correct,note.other]:[note.other,note.correct];
  return <div className="cw-check">
    <h3>ย้อนนึกถึงฉากแรก</h3>
    <Replay ep={ep} note={note}/>
    <h2 lang="en">{note.question}</h2>
    {options.map((answer,i)=><button lang="en" key={answer}
      className={'cw-choice'+(checked && answer===note.correct?' correct':retry && answer!==note.correct?' retry':'')}
      disabled={checked} onClick={()=>{
        if (answer===note.correct) {miss(false);sfx('ok');complete();}
        else {miss(true);sfx('no');}
      }}><i>{checked && answer===note.correct?<Icon name="check" size={18}/>:i===0?'A':'B'}</i>{answer}</button>)}
    <div aria-live="polite">
      {(checked || retry) && <div className={'cw-result'+(checked?' pass':'')}>
        <b>{checked?'จับใจความได้แล้ว':'ลองฟังตรงที่เน้น แล้วเลือกใหม่ได้เลย'}</b>
        <p><Emphasis note={note}/></p>
        <span>{note.tip}</span>
      </div>}
    </div>
    {!checked && !retry && <details className="cw-clue"><summary>ขออ่านข้อความอีกครั้ง</summary><p lang="en">{note.line}</p></details>}
    {checked && <p className="cw-caption">ลองพูดใจความเดิมเป็นภาษาอังกฤษหนึ่งประโยค แล้วค่อยไปฝึกใช้</p>}
  </div>;
}

type Props = { ep: Episode; items: MCQ[]; openClass: ()=>void; sheet: ReactNode; finish: (ok:number,total:number)=>void };
export function CourseStage({ep, items, openClass, sheet, finish}:Props) {
  const { p,update }=useStore();
  const id=ep.id;
  const note=fieldNotes[id];
  const saved=courseDraft(p,id);
  const draft=saved ?? freshRun();
  const {step,reached}=draft;
  const prev=p.b2?.eps[id];
  const longGoal = ep.goal_th.length > 92;
  const photo=picsOf(id)[0]?.file;
  const poster=asset(photo ?? 'denali/pete-punch.webp');
  const pane=useRef<HTMLElement>(null);
  const leave=()=>go(weekRoute(ep.week));
  const move=(s:CourseStep)=>{
    update(pp=>saveRun(pp,id,stepTo(courseDraft(pp,id)??freshRun(),s)));
  };
  const started=useRef(false);
  useLayoutEffect(()=>{
    if (started.current) pane.current?.focus({preventScroll:true});
    started.current=true;
    scrollStudy();
    return ()=>{stopAll();};
  },[step,draft.cursor]);
  const labels=['จับจุดสำคัญ','ดูคลิปสอน','ลองจับใจความ','เริ่มแบบฝึก'];
  return <div className={'course-room cw-part-'+step}>
    <header className="cw-bar">
      <button className="eb-link" onClick={leave}><Icon name="left" size={17}/> แผนที่</button>
      <span>ด่าน {stageNumber(id)} / {LESSON_STOPS.length} · {ep.level}</span>
      <button className="eb-link" onClick={openClass}><Icon name="layers" size={17}/> บทเต็ม</button>
    </header>
    <nav className="cw-track" aria-label="ขั้นเรียนในด่าน">
      {COURSE_STEPS.map((name,i)=><button key={name} disabled={i>reached} aria-current={step===i?'step':undefined}
        className={step===i?'active':i<reached?'done':''} onClick={()=>move(i as CourseStep)}>
        <i/><span>{i+1} {name}</span></button>)}
    </nav>
    <section ref={pane} tabIndex={-1} aria-labelledby="cw-title" className="cw-card eb-paper">
      <div key={step} className="cw-inner">
        {step===0 ? <div className="cw-intro">
          <div className="cw-lead">
            <span className="eb-kicker">{TRACKS[ep.track].th} · สัปดาห์ที่ {ep.week}</span>
            <h1 id="cw-title">{ep.title_th}</h1>
            <p lang="en">{ep.title_en}</p>
            {prev && <small>เคยผ่านแล้ว · คะแนนสูงสุด {prev.best}%</small>}
          </div>
          <img className="cw-scene-art" src={poster} alt=""/>
          <Replay note={note} ep={ep} intro/>
          {longGoal
            ? <details className="cw-goal-more"><summary>เป้าหมายของด่านนี้</summary><p>{ep.goal_th}</p></details>
            : <p className="cw-goal"><Icon name="target" size={19}/>{ep.goal_th}</p>}
        </div> : <>
          <span className="eb-kicker">{id} · {TRACKS[ep.track].th} · {ep.level}</span>
          <h1 id="cw-title">{step===1?'แกะประโยคทีละจุด':step===2?'ฟังจากเจ้าของภาษา':step===3?'เข้าใจเรื่องแค่ไหน':'ลองใช้ด้วยตัวเอง'}</h1>
          {step===1 && <Decode note={note} ep={ep}/>}
          {step===2 && <CourseVideo note={note} poster={poster} back={()=>move(1)}/>}
          {step===3 && <QuickCheck note={note} ep={ep} checked={draft.checked}
            complete={()=>update(pp=>saveRun(pp,id,{...(courseDraft(pp,id)??draft),checked:true}))}/>}
          {step===4 && <CoursePractice id={id} draft={draft} items={items} onDone={finish} rest={leave}/>}
        </>}
        {step < 4 && <div className="cw-foot">
          {step>0 ? <button className="eb-link" onClick={()=>move((step-1) as CourseStep)}><Icon name="left" size={16}/> ย้อนกลับ</button>
            : <span><Icon name="play" size={15}/> คลิป {clipTime(note.video.seconds)} นาที</span>}
          {(step!==3 || draft.checked) && <button className="eb-primary" onClick={()=>move((step+1) as CourseStep)}>
            {labels[step]} <Icon name="arrow" size={17}/></button>}
        </div>}
      </div>
    </section>
    <div className="cw-below">
      <button className="eb-link" onClick={openClass}><Icon name="book" size={17}/> บทสอนเต็มและเฉลย</button>
      {sheet}
      {prev && reached<4 && <button className="eb-link" onClick={()=>move(4)}>ทำแบบฝึกซ้ำ</button>}
      {saved && <button className="eb-link" onClick={leave}><Icon name="save" size={16}/> พักไว้แล้วกลับแผนที่</button>}
    </div>
  </div>;
}
