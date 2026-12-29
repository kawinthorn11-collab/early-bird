import { SpokenLine, useSpokenWord } from './SpokenLine';
import { lazy, useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { FREE_DAYS, useSignedIn } from './membership';
import { continueAt, LESSON_STOPS, stageTitle } from './path';
import { sfx, stopAll } from './audio';
import { todayISO } from './dates';
import { courseVoice, fieldNotes } from './lessonMedia';
import { minuteLessons, minuteVoice } from './minutePractice';
import { EAR_REWARD, finishEar } from './earPractice';
import { chunkDeck } from './shuffle';
import { CourseMeaning, Emphasis } from './CoursePhrase';
import { Listen } from './Listen';
import { Icon } from './Icon';
import { Companion } from './Companion';
import { celebrate, go, scrollStudy } from './ui';

const LoginGate = lazy(() => import('./Account').then(m => ({ default:m.LoginGate })));
const tasks = ['ฟังจับใจความ', 'เรียงตามเสียง', 'ลองตอบกลับ'];

export default function EarGame({ chosen }: { chosen?: string }) {
  const signed = useSignedIn();
  const { p } = useStore();
  const stop = LESSON_STOPS.find(s => s.id === chosen);
  if (stop && stop.day > FREE_DAYS && signed !== true) return <LoginGate day={stop.day} checking={signed === null}/>;
  const pool = LESSON_STOPS.filter(s => signed === true || s.day <= FREE_DAYS);
  const current = continueAt(p, s => pool.includes(s));
  const first = stop ?? (pool.includes(current) ? current : pool[0]);
  const next = pool[(pool.indexOf(first) + 1) % pool.length];
  return <Session key={first.id} id={first.id} number={stageTitle(first)} next={next.id}/>;
}

function Session({ id, number, next }: { id:string; number:string; next:string }) {
  const { p, update } = useStore();
  const [step, setStep] = useState(0);
  const [reward, grant] = useState(false);
  const [missed, miss] = useState(0);
  const note = fieldNotes[id];
  const task = minuteLessons[id];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    scrollStudy();
    heading.current?.focus({preventScroll:true});
    return () => stopAll();
  }, [step]);
  const advance = (retry: boolean) => {
    if (retry) miss(n => n + 1);
    if (step === 2) {
      grant(!p.days[todayISO()]?.done.includes(EAR_REWARD));
      update(pp => finishEar(pp,id));
      celebrate(true);
      sfx('win');
    }
    setStep(n => n + 1);
  };
  return <div className="camp-page camp-ear">
    <div className="camp-row">
      <button className="camp-link" onClick={() => go('/ep/' + id)}><Icon name="trail" size={17}/>{number}</button>
      <ol className="camp-steps" aria-label="ความคืบหน้า">
        {tasks.map((t,i) => <li key={t} aria-label={t + (step > i ? ' ผ่านแล้ว' : '')} aria-current={step === i ? 'step' : undefined}
          className={step > i ? 'done' : ''}>
          {step > i ? <Icon name="check" size={17}/> : i+1}
        </li>)}
      </ol>
    </div>
    <section className="camp-paper camp-round" aria-labelledby="camp-question">
      <h1 id="camp-question" tabIndex={-1} ref={heading}>{tasks[step] ?? 'ผ่านครบ 3 ข้อแล้ว'}</h1>
      {step < 3 ? <Round key={step} id={id} step={step} advance={advance}/> :
        <div className="camp-won">
          <Companion size={155} pose="win"/>
          <p role="status">{reward ? 'ได้ 10 XP และขนม 1 ชิ้นสำหรับวันนี้' : 'ฝึกซ้ำได้อีก รับขนมรอบใหม่พรุ่งนี้'}</p>
          {!!missed && <p>ลองปิดหน้าจอแล้วพูดประโยคนี้อีกครั้ง</p>}
          <div className="camp-example">
            <b lang="en">{task.reply}</b>
            <Listen line={task.reply} src={minuteVoice(id,'reply')} title="พูดตามอีกครั้ง"/>
          </div>
          <div><p><Emphasis note={note}/></p><CourseMeaning id={id} note={note}/></div>
          <div className="camp-start">
            <button className="camp-action" onClick={() => go('/ep/' + id)}>ไปยังบทเรียน</button>
            <button className="camp-quiet" onClick={() => go('/ear/' + next)}>เล่นด่านถัดไป <Icon name="arrow" size={18}/></button>
          </div>
          <button className="camp-link" onClick={() => go('/pet')}><Icon name="paw" size={19}/> ไปให้อาหาร</button>
        </div>}
    </section>
  </div>;
}

function Round({ id, step, advance }: { id:string; step:number; advance:(retry:boolean)=>void }) {
  const note = fieldNotes[id], task = minuteLessons[id];
  const [heard, setHeard] = useState(false);
  const [transcript, show] = useState(false);
  const [miss, warn] = useState(false);
  const [failed, fail] = useState(false);
  const [retry, setRetry] = useState(false);
  const [ok, pass] = useState(false);
  const [picks, choose] = useState<number[]>([]);
  const forward = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!ok) return;
    forward.current?.focus({ preventScroll:true });
    forward.current?.scrollIntoView({ block:'nearest' });
  }, [ok]);
  const [pieces] = useState(() => {
    if (!step) return Math.random() < 0.5 ? [note.correct,note.other] : [note.other,note.correct];
    return chunkDeck(step === 1 ? task.chunks : task.replyChunks);
  });
  const prompt = step === 2 ? task.prompt : note.line;
  const src = step === 2 ? minuteVoice(id,'prompt') : courseVoice(id);
  const {word,follow} = useSpokenWord(src);
  const ready = heard || transcript;
  const attempt = picks.map(i => pieces[i]).join(' ');
  const target = step === 2 ? task.reply : note.line;
  const check = (answer:string) => {
    const correct = answer === (step === 0 ? note.correct : target);
    if (correct) { stopAll(); dispatchEvent(new Event('eb-listen')); pass(true); sfx('ok'); }
    else { setRetry(true); sfx('no'); }
    warn(!correct);
  };
  const instructions = [
    'ฟังให้จบ แล้วเลือกคำตอบที่ตรงกับเรื่อง',
    'แตะวลีตามลำดับที่ได้ยิน แตะซ้ำเพื่อนำออก',
    'ฟังสถานการณ์ใหม่ แล้วเรียงคำตอบตัวอย่าง',
  ];
  const audioProps = { line:prompt, src, onProgress:follow, onEnded:() => setHeard(true), onUnavailable:() => fail(true) };
  return <div className="camp-play">
    <p>{instructions[step]}</p>
    <div className="camp-listening">
      <Companion size={115} pose={ok ? 'win' : miss ? 'read' : 'listen'}/>
      <div>
        <div className="camp-soundwave" aria-hidden="true">{[10,17,27,14,36,19,25,39,25,12,20,35,13,20,9].map((v,i) =>
          <i key={i} style={{height:v,animationDelay:-0.094*i + 's'}}/>)}</div>
        <div className="camp-audio-controls">
          <Listen {...audioProps} title={heard ? 'ฟังอีกครั้ง' : 'แตะเพื่อฟัง'}/>
          <Listen {...audioProps} slow title="ฟังช้า"/>
        </div>
      </div>
    </div>
    <button className="camp-link" type="button" aria-expanded={transcript} onClick={() => {
      if (!transcript) setHeard(true);
      show(!transcript);
    }}><Icon name="book" size={16}/>{transcript ? 'ซ่อนข้อความ' : failed ? 'อ่านแทนเมื่อเสียงไม่พร้อม' : 'เปิดข้อความช่วย'}</button>
    {transcript && !(ok && step === 1) && <p className="camp-caption" lang="en"><SpokenLine line={prompt} word={word}/></p>}
    {ready && <div className="camp-challenge">
      {step === 0 ? <>
        <h2 lang="en">{note.question}</h2>
        <div className="camp-options">
          {pieces.map((option,i) => <button key={i} disabled={ok} lang="en" data-picked={picks.includes(i)}
            onClick={() => { choose([i]); check(option); }}>
            <i>{picks.includes(i) && ok ? <Icon name="check" size={18}/> : i ? 'B' : 'A'}</i>
            {option}
          </button>)}
        </div>
      </> : <>
        <div className="camp-row">
          <h2>{step === 1 ? 'ประโยคที่ได้ยิน' : 'คำตอบของคุณ'}</h2>
          {!ok && <button className="camp-link" disabled={!picks.length} onClick={() => { choose([]); warn(false); }}>เรียงใหม่</button>}
        </div>
        <div className="camp-built" lang="en" data-complete={ok} aria-live="polite">
          {!picks.length ? <span lang="th">เลือกวลีด้านล่างเพื่อเริ่ม</span> : ok ? step === 1 ? <Emphasis note={note}/> : target :
            picks.map(i => <button key={i} aria-label={'นำออก ' + pieces[i]}
              onClick={() => { choose(picks.filter(k => k !== i)); warn(false); }}>{pieces[i]}</button>)}
        </div>
        {!ok && <>
          <div className="camp-parts" lang="en">
            {pieces.map((text,i) => <button key={i} disabled={picks.includes(i)}
              onClick={() => { choose([...picks,i]); warn(false); }}>{text}</button>)}
          </div>
          <div className="camp-row">
            {step === 2 ? <Listen line={task.reply} src={minuteVoice(id,'reply')} title="ฟังคำตอบตัวอย่าง"/> :
              <span>{picks.length} / {pieces.length} วลี</span>}
            <button className="camp-action" disabled={picks.length !== pieces.length} onClick={() => check(attempt)}>ตรวจคำตอบ</button>
          </div>
        </>}
      </>}
      <div role="status">
        {miss && <div className="camp-hint">
          {step === 0 ? note.cue : step === 1 ? 'ลองฟังช้า ๆ เริ่มจาก “' + task.chunks[0] + '”' :
            'ยังไม่ตรงกับตัวอย่าง ลองเริ่มจาก “' + task.hint + '”'}
        </div>}
        {ok && <div className="camp-match">
          <b><Icon name="check" size={17}/> {step === 0 ? 'จับใจความได้แล้ว' : step === 1 ? 'เรียงได้ตรงกับเสียงเลย' : 'ลองพูดประโยคนี้ตามดูนะ'}</b>
          {step === 0 && <p>{note.tip}</p>}
          {step === 1 && <CourseMeaning id={id} note={note}/>}
          {step === 2 && <Listen line={task.reply} src={minuteVoice(id,'reply')} title="ฟังแล้วพูดตาม"/>}
        </div>}
      </div>
      {ok && <button ref={forward} className="camp-action" onClick={() => advance(retry)}>
        {step === 2 ? 'จบเกม' : 'ข้อต่อไป'} <Icon name="arrow" size={18}/></button>}
    </div>}
  </div>;
}
