import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { type Episode, TRACKS, type Step } from './lessonScript';
import type { MCQ } from './types';
import { asset, speak, sfx, stopAll } from './audio';
import { Icon } from './Icon';
import { go, scrollStudy } from './ui';
import { Listen } from './Response';
import { useStore } from './store';
import { lessonHeading, minutePath, stageNumber, weekRoute, LESSON_STOPS } from './path';
import { COURSE_STEPS, courseDraft, freshRun, saveRun, stepTo, type CourseStep } from './courseProgress';
import { clipDuration, clipTime, courseVoice, fieldNotes, type FieldNote } from './lessonMedia';
import { Companion } from './Companion';
import { ListenFirst } from './ListenFirst';
import { listenAgain } from './lessonExamples';
import { roleRounds } from './dialoguePractice';
import { RolePractice } from './RolePractice';
import { CoursePractice } from './CoursePractice';
import { StudyFocus } from './StudyFocus';
import { CourseVideo } from './CourseVideo';
import { CourseMeaning, Emphasis } from './CoursePhrase';
import { EchoLine } from './EchoLine';

function Replay({ep,note}:{ep:Episode;note:FieldNote}) {
  const file=courseVoice(ep.id);
  return <div className="cw-replay"><div className="cw-actions">
    <Listen line={note.line} src={file} title="ฟังอีกครั้ง"/>
    <Listen line={note.line} src={file} slow title="ฟังช้า 0.76×"/>
  </div></div>;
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
  const conversations=roleRounds(ep);
  return <>
    <EchoLine id={ep.id}/>
    <CourseMeaning id={ep.id} note={note}/>
    <div className="cw-teach"><span><Icon name="sun" size={20}/> ลองสังเกต</span><p>{note.tip}</p></div>
    {conversations.length>0 && <details className="camp-examples"><summary><Icon name="speech" size={18}/> ฟังแล้วลองสวมบท · {conversations.length} ฉาก <Icon name="down" size={15}/></summary>
      {conversations.map(round=><RolePractice key={round.key} round={round}/>)}
    </details>}
    {!!lines.length && lines[0]?.who===undefined && <details className="camp-examples"><summary><Icon name="headset" size={18}/> ฟังเพิ่มอีก {lines.length} ตัวอย่าง <Icon name="down" size={15}/></summary>
      <ol className="cw-samples">{lines.map((line,i)=><ReplayExample key={i} row={line} number={i+1}/>)}</ol>
    </details>}
  </>;
}

function QuickCheck({ep, note, checked, complete}:{
  ep:Episode; note:FieldNote; checked:boolean; complete:()=>void;
}) {
  const [retry, miss]=useState(false);
  const [first]=useState(()=>Math.random()>=.5);
  const options=first?[note.correct,note.other]:[note.other,note.correct];
  return <div className="cw-check">
    <div className="camp-check-head"><Companion size={82} pose={checked ? 'win' : retry ? 'read' : 'listen'}/><h3>{checked ? 'พร้อมใช้ประโยคนี้แล้ว' : 'ย้อนนึกถึงฉากแรก'}</h3></div>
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
  const heading = lessonHeading(id, ep.title_th);
  const longGoal = ep.goal_th.length > 92 || ep.title_th.length > 38;
  const pane=useRef<HTMLElement>(null);
  const fromFind=history.state?.ebBack==='/path/find';
  const leave=()=>go(fromFind?'/path/find':weekRoute(ep.week));
  const move=(s:CourseStep)=>{
    update(pp=>saveRun(pp,id,stepTo(courseDraft(pp,id)??freshRun(),s)));
  };
  const started=useRef(false);
  const [inputReady,setInputReady]=useState(false);
  const ready=()=>setInputReady(true);
  const firstListen = step === 0 && reached === 0 && !prev && !inputReady;
  useLayoutEffect(()=>{
    if (started.current) pane.current?.focus({preventScroll:true});
    started.current=true;
    scrollStudy();
    return ()=>{stopAll();};
  },[step,draft.cursor]);
  const labels=['จับจุดสำคัญ','ดูคลิปสอน','ลองจับใจความ','เริ่มแบบฝึก'];
  return <div className={'course-room cw-part-'+step} data-subject={ep.track}>
    <header className="cw-bar">
      <button className="eb-link" onClick={leave}><Icon name="left" size={17}/> {fromFind?'ผลค้นหา':'แผนที่'}</button>
      <span>ด่าน {stageNumber(id)} / {LESSON_STOPS.length} · {ep.level}</span>
      <StudyFocus compact/>
    </header>
    <nav className="cw-track" aria-label="ขั้นเรียนในด่าน">
      {COURSE_STEPS.map((name,i)=><button key={name} disabled={i>reached} aria-current={step===i?'step':undefined}
        className={step===i?'active':i<reached?'done':''} onClick={()=>move(i as CourseStep)}>
        <i/><span>{i<reached && i!==step ? <Icon name="check" size={14}/> : i+1} {name}</span></button>)}
    </nav>
    <section ref={pane} tabIndex={-1} aria-labelledby="cw-title" className="cw-card eb-paper">
      <div key={step} className="cw-inner">
        {step===0 ? <div className="cw-intro">
          <div className="camp-chapter">
            <img src={asset('camp/scenes/' + ep.track + '.webp')} alt="" className="camp-scene-photo"/>
            <div className="cw-lead">
            <span className="eb-kicker">{TRACKS[ep.track].th} · สัปดาห์ที่ {ep.week}</span>
            <h1 id="cw-title" title={ep.title_th}>{heading}</h1>
            <p lang="en">{ep.title_en}</p>
            {prev && <small>เคยผ่านแล้ว · คะแนนสูงสุด {prev.best}%</small>}
          </div>
            <div className="cw-scene-art camp-lesson-pal"><Companion pose={inputReady ? 'hello' : 'listen'} size={145} /></div>
          </div>
          <ListenFirst key={id} file={courseVoice(id)} line={note.line} question={note.question} onListen={ready} onRead={ready} accent={note}/>
          {longGoal
            ? <details className="cw-goal-more">
                <summary><Icon name="target" size={18}/> เป้าหมายของด่านนี้ <Icon name="down" size={15}/></summary>
                {heading!==ep.title_th && <b>{ep.title_th}</b>}
                <p>{ep.goal_th}</p>
              </details>
            : <p className="cw-goal"><Icon name="target" size={19}/>{ep.goal_th}</p>}
        </div> : <>
          <span className="eb-kicker">{id} · {TRACKS[ep.track].th} · {ep.level}</span>
          <h1 id="cw-title">{step===1?'แกะประโยคทีละจุด':step===2?'ฟังจากเจ้าของภาษา':step===3?'เข้าใจเรื่องแค่ไหน':'ลองใช้ด้วยตัวเอง'}</h1>
          {step===1 && <Decode note={note} ep={ep}/>}
          {step===2 && <CourseVideo track={ep.track} note={note} back={()=>move(1)}/>}
          {step===3 && <QuickCheck note={note} ep={ep} checked={draft.checked}
            complete={()=>update(pp=>saveRun(pp,id,{...(courseDraft(pp,id)??draft),checked:true}))}/>}
          {step===4 && <CoursePractice id={id} draft={draft} items={items} onDone={finish} rest={leave}/>}
        </>}
        {step < 4 && <div className="cw-foot">
          {step>0 ? <button className="eb-link" onClick={()=>move((step-1) as CourseStep)}><Icon name="left" size={16}/> ย้อนกลับ</button>
            : firstListen ? <span className="camp-input-help"><Icon name="headset" size={17}/> ฟังให้จบหรือเปิดข้อความเพื่อไปต่อ</span>
              : <span><Icon name="play" size={15}/> คลิป {clipTime(clipDuration(note.video))} นาที</span>}
          {(step!==3 || draft.checked) && <button className="eb-primary" disabled={firstListen} onClick={()=>move((step+1) as CourseStep)}>
            {labels[step]} <Icon name="arrow" size={17}/></button>}
        </div>}
      </div>
    </section>
    <div className="cw-below">
      <button className="eb-link" data-start-audio onClick={()=>go('/ear/' + id)}><Icon name="game" size={17}/> เกมฝึกฟัง 3 ข้อ</button>
      <button className="eb-link cw-short" onClick={()=>go(minutePath(id))}><Icon name="clock" size={17}/> ฝึก 1 นาที</button>
      <button className="eb-link" onClick={openClass}><Icon name="book" size={17}/> บทสอนเต็มและเฉลย</button>
      {sheet}
      {step > 0 && step < 4 && <button className="eb-link" onClick={()=>go('/tutor')}><Icon name="speech" size={17}/> ซ้อมกับ Mr.Pete</button>}
      {prev && reached<4 && <button className="eb-link" onClick={()=>move(4)}>ทำแบบฝึกซ้ำ</button>}
      {saved && <button className="eb-link" onClick={leave}><Icon name="save" size={16}/> พักไว้แล้วกลับ{fromFind?'ผลค้นหา':'แผนที่'}</button>}
    </div>
  </div>;
}
