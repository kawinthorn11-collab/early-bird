import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { asset, sfx, stopAll } from './audio';
import { Companion } from './Companion';
import { learningMemory, useCoachId } from './coachMemory';
import { todayISO } from './dates';
import { Icon } from './Icon';
import { Listen } from './Listen';
import { BLITZ_COUNT, BLITZ_KEY, BLITZ_PASS, finishBlitz, makeBlitz } from './shiftSession';
import { useStore } from './store';
import { celebrate, go, scrollStudy } from './ui';

const DURATION = 90_000;
type Phase = 'ready' | 'playing' | 'feedback' | 'paused' | 'end';

export function ShiftBlitz() {
  const uid = useCoachId();
  const [run, setRun] = useState(0);
  return <BlitzRound key={run + '-' + uid} uid={uid} run={run} replay={() => setRun(n => n + 1)}/>;
}

function BlitzRound({ uid, run, replay }: { uid: string | null; run: number; replay: () => void }) {
  const { p, update } = useStore();
  const [deck] = useState(() => {
    const memory = uid ? learningMemory(uid,p) : undefined;
    return makeBlitz(p, memory?.corrections ? memory.mistakes : [], run);
  });
  const [phase, setPhase] = useState<Phase>('ready');
  const [timed, setTimed] = useState(true);
  const [picks, pick] = useState<string[]>([]);
  const [win, won] = useState(false);
  const [left, setLeft] = useState(90);
  const remaining = useRef(DURATION);
  const deadline = useRef(0);
  const shown = phase === 'feedback' ? picks.length - 1 : picks.length;
  const card = deck[shown];
  const correct = picks.filter((value,i) => value === deck[i].answer).length;
  const lastRight = picks.at(-1) === card?.answer;
  const ended = phase === 'end';
  const timeout = ended && picks.length < deck.length;
  const pass = !timeout && correct >= BLITZ_PASS;
  const combo = picks.reduce((value, item, i) => item === deck[i].answer ? value + 1 : 0, 0);
  const best = picks.reduce(({ best, streak }, v, i) => {
    const n = v === deck[i].answer ? streak + 1 : 0;
    return { best: Math.max(best,n), streak:n };
  }, { best:0, streak:0 }).best;
  const today = todayISO();
  const markers = p.days[today]?.done;
  const earned = markers?.includes(BLITZ_KEY) || markers?.includes('blitz-' + today);
  useLayoutEffect(() => { if (phase !== 'feedback') scrollStudy(); }, [phase, shown]);
  useEffect(() => () => stopAll(), []);
  // Only time active decisions. Feedback, hidden tabs and pauses are for learning at your own pace.
  useEffect(() => {
    if (phase !== 'playing' || !timed) return;
    const tick = () => {
      const ms = Math.max(0, deadline.current - performance.now());
      setLeft(Math.ceil(ms / 1000));
      if (!ms) setPhase('end');
    };
    const hide = () => {
      if (!document.hidden) return;
      remaining.current = Math.max(0, deadline.current - performance.now());
      setPhase(remaining.current ? 'paused' : 'end');
    };
    const t = setInterval(tick, 150);
    document.addEventListener('visibilitychange', hide);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', hide); };
  }, [phase, timed]);
  const start = () => {
    dispatchEvent(new Event('eb-listen')); stopAll();
    deadline.current = performance.now() + remaining.current;
    setPhase('playing');
  };
  const answer = (value:string) => {
    if (phase !== 'playing') return;
    if (timed) {
      remaining.current = Math.max(0,deadline.current - performance.now());
      setLeft(Math.ceil(remaining.current / 1000));
      if (!remaining.current) { setPhase('end'); return; }
    }
    const ok = card.answer === value;
    sfx(ok ? 'ok' : 'no');
    pick(a => [...a, value]);
    setPhase('feedback');
    if (picks.length + 1 === BLITZ_COUNT) {
      const score = correct + Number(ok);
      if (score >= BLITZ_PASS) {
        won(!earned);
        update(data => finishBlitz(data, deck.length, score));
      }
    }
  };
  const endRound = () => {
    dispatchEvent(new Event('eb-listen')); stopAll();
    if (pass) { celebrate(); sfx('win'); }
    setPhase('end');
  };
  return <div className="counter-room">
    <nav className="counter-nav">
      <button className="camp-link" onClick={() => go('/shift')}><Icon name="left" size={16}/> ห้องฝึก</button>
      {timed && phase === 'playing' && <button className="camp-link" onClick={() => {
        remaining.current = Math.max(0,deadline.current - performance.now());
        setPhase(remaining.current ? 'paused' : 'end');
      }}>พักเวลา</button>}
    </nav>
    <section className="counter-card">
      <header className="counter-banner">
        <img className="counter-picture" src={asset('camp/scenes/vocab.webp')} alt=""/>
        <div>
          <small>Denali · {phase === 'ready' ? 'ฝึกทบทวน' : timed ? left + ' วินาที' : 'ไม่จับเวลา'}</small>
          <h1>{ended ? timeout ? 'หมดเวลาแล้ว' : 'จบรอบแล้ว' : phase === 'paused' ? 'พักสักครู่' :
            phase === 'ready' ? 'ทวน 6 ข้อ' : 'ข้อที่ ' + (shown + 1) + ' จาก ' + BLITZ_COUNT}</h1>
          {phase !== 'ready' && <span>{'ถูก ' + correct + ' ข้อ · ' + (ended ? 'ติดกันสูงสุด ' + best : 'ติดกัน ' + combo)}</span>}
        </div>
        <Companion size={135} pose={ended && pass || phase === 'feedback' && lastRight ? 'win' : 'read'}/>
      </header>
      <div className="counter-body" key={shown}>
        {phase === 'ready' ? <>
          <div><h2>เติมคำและปรับประโยค</h2>
            <p>{deck.some(item => item.id.startsWith('word-') || item.id.startsWith('fix-')) ?
              'รวมคำที่เก็บหรือประโยคที่เคยแก้ กับสถานการณ์ที่ร้าน' : 'ลองเลือกวลีที่เข้ากับสถานการณ์ในร้าน บันทึกคำเพิ่มเพื่อใช้ทวนรอบหน้า'}</p>
          </div>
          <div role="group" aria-label="เลือกเวลา" className="counter-mode">
            <button aria-pressed={timed} onClick={() => setTimed(true)}><Icon name="clock" size={18}/> 90 วินาที</button>
            <button aria-pressed={!timed} onClick={() => setTimed(false)}>ไม่จับเวลา</button>
          </div>
          <p className="counter-note">{timed && 'หยุดเวลาระหว่างดูคำอธิบาย · '}{earned ? 'รับรางวัลวันนี้แล้ว ฝึกซ้ำได้' : 'จบครบและตอบถูกอย่างน้อย 4 ข้อ รับ 10 XP วันละครั้ง'}</p>
          <button className="camp-action" data-start-audio onClick={start}>เริ่มทวน <Icon name="arrow" size={18}/></button>
        </> : phase === 'paused' ? <button className="camp-action" onClick={start}>กลับมาทวนต่อ</button> :
        ended ? <>
          <div className="counter-win" role="status"><strong>{correct}/{deck.length} ข้อ</strong>
            <span>{pass ? win ? '+10 XP' : 'รับรางวัลวันนี้แล้ว' : timeout ? 'ลองแบบไม่จับเวลาได้' : 'ฝึกอีกนิด เป้าหมาย 4 ข้อ'}</span>
          </div>
          {picks.map((v,i) => v !== deck[i].answer && <div key={i} className="counter-result">
            <p lang="en">{deck[i].prompt}</p><b lang="en">{deck[i].answer}</b><p>{deck[i].hint}</p>
          </div>)}
          <div className="counter-actions">
            <button className="camp-quiet" onClick={() => go('/words')}>เปิดสมุดศัพท์</button>
            <button className="camp-action" onClick={replay}>ทวนอีกชุด <Icon name="repeat" size={17}/></button>
          </div>
        </> : <>
          <span className="counter-note">{card.label} · {card.id.startsWith('fix-') ? 'เลือกวิธีพูดที่แนะนำ' : 'ควรเติมคำไหน'}</span>
          <strong lang="en" className="counter-question">{card.prompt}</strong>
          {phase === 'playing' ? <div className="counter-choices">
            {card.options.map((v,i) => <button key={v} lang="en" onClick={() => answer(v)}><i>{String.fromCharCode(65 + i)}</i>{v}</button>)}
          </div> : <div className="counter-reason" data-miss={!lastRight} role="status">
            <strong>{lastRight ? 'ถูกต้อง' : 'คำตอบที่แนะนำ'} · <span lang="en">{card.answer}</span></strong>
            {!lastRight && <small>คุณเลือก <span lang="en">{picks.at(-1)}</span></small>}
            <span>{card.hint}</span>
          </div>}
          {phase === 'feedback' && <div className="counter-actions">
            {card.audio && <Listen line={card.audio.text} src={card.audio.file} title="ฟังประโยคเต็ม"/>}
            <button className="camp-action" onClick={picks.length === deck.length ? endRound : start}>
              {picks.length === deck.length ? 'ดูผล' : 'ข้อถัดไป'} <Icon name="arrow" size={18}/>
            </button>
          </div>}
        </>}
      </div>
    </section>
  </div>;
}
