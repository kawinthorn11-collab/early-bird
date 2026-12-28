import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { asset, sfx, stopAll } from './audio';
import { Companion } from './Companion';
import { todayISO } from './dates';
import { Icon } from './Icon';
import { Listen } from './Listen';
import { ListenFirst } from './ListenFirst';
import { optionsFor, rounds, shiftAudio, type Round } from './microPractice';
import { feedPet, pantry } from './petCare';
import { exampleKey, saveWord } from './reading';
import { ResponseBox } from './Response';
import { ShadowLine } from './ShadowLine';
import { ShiftLine } from './ShiftLine';
import { finishCatch, finishExchange, followup, helped, nextVoice, QUICK_KEY, restaurantDrill, shiftCue, suggestShift } from './shiftSession';
import { useStore } from './store';
import { celebrate, go, scrollStudy } from './ui';
import { ShiftBlitz } from './ShiftBlitz';
import './camp-shift.css';

function silence() {
  dispatchEvent(new Event('eb-listen'));
  stopAll();
}

export function ShiftBeatEngine({ mode, initial }: { mode?: string; initial?: string }) {
  if (mode === 'blitz') return <ShiftBlitz/>;
  return <Conversation quick={mode === 'rescue'} initial={mode === 'rescue' ? initial : mode}/>;
}

function Conversation({ quick, initial }: { quick: boolean; initial?: string }) {
  const { p, update } = useStore();
  const [scene] = useState(() => rounds.find(r => r.id === initial) ?? suggestShift(p, quick));
  const [step, setStep] = useState(0);
  const [open, unlock] = useState(false);
  const [right, setRight] = useState(false);
  const [missed, mark] = useState(false);
  const [busy, lock] = useState(false);
  const [done, finish] = useState(false);
  const [gain, award] = useState(0);
  const [pass] = useState(() => todayISO());
  const [list, setList] = useState(false);
  const footer = useRef<HTMLDivElement>(null);
  const follow = followup(scene);
  const role = scene.category === 'ทำงานเป็นทีม' ? 'เพื่อนร่วมงาน' : 'ลูกค้า';
  const formation = restaurantDrill(scene, pass);
  const gist = optionsFor('when-' + scene.id, [scene.quiz.intent, ...scene.quiz.others], pass);
  const day = todayISO();
  const header = done ? (quick ? 'จับใจความได้แล้ว' : 'จบบทสนทนาแล้ว') :
    step === 0 ? 'เขาต้องการอะไร' : step === 1 ? 'ลองพูดแบบพนักงาน' : role + 'พูดต่อว่าอะไร';
  const saved = p.bookWords?.[exampleKey({ scene:scene.id, word:shiftCue(scene).focus, meaning:shiftCue(scene).meaning, sentence:scene.line })];
  const first = !helped(p,scene.id,day);
  const items = quick ? ['ฟังแล้วเลือก'] : ['ฟัง', 'พูดตาม', 'ตอบเอง'];
  const advance = () => {
    silence(); unlock(false); setRight(false); setStep(n => n + 1);
  };
  useEffect(() => () => silence(), []);
  useLayoutEffect(() => { scrollStudy(0); }, [step, done]);
  useLayoutEffect(() => {
    if (!right || done) return;
    footer.current?.scrollIntoView({ block:'nearest' });
  }, [right, done]);
  const complete = (again: boolean) => {
    if (done) return;
    silence();
    if (quick) {
      award(p.days[day]?.done.includes(QUICK_KEY) ? 0 : 5);
      update(data => finishCatch(data, scene.id));
    } else {
      award(first ? 10 : 0);
      update(data => finishExchange(data, scene.id, again || missed));
    }
    finish(true); sfx('win'); celebrate();
  };
  return <div className="counter-room">
    <nav className="counter-nav">
      <button className="camp-link" disabled={busy} onClick={() => go('/shift')}><Icon name="left" size={17}/> ห้องฝึก</button>
      <button className="camp-link" disabled={busy} aria-expanded={list} onClick={() => setList(!list)}>
        <Icon name="layers" size={17}/> เปลี่ยนฉาก
      </button>
    </nav>
    {list && <div className="counter-change">
      <label>เลือกสถานการณ์
        <select value={scene.id} disabled={busy} onChange={e => go('/shift-loop/' + (quick ? 'rescue/' : '') + e.target.value)}>
          {rounds.map((r, i) => <option key={r.id} value={r.id}>{i + 1}. {r.goal} · {r.level}</option>)}
        </select>
      </label>
    </div>}
    <section className="counter-card" data-beat={step}>
      <header className="counter-banner">
        <img className="counter-picture" src={asset('camp/scenes/shift.webp')} alt=""/>
        <div>
          <small>{quick ? 'ฟัง 30 วินาที' : scene.category} · {scene.level}</small>
          <h1>{header}</h1>
          <ol aria-label="ขั้นตอน">{items.map((label, i) => <li key={label} data-pass={done || i < step}
            aria-current={i === step && !done ? 'step' : undefined}>
            <i>{i < step || done ? <Icon name="check" size={12}/> : i + 1}</i>{label}
          </li>)}</ol>
        </div>
        <Companion size={134} pose={right || done ? 'win' : step === 1 ? 'read' : 'listen'}/>
      </header>
      <div className="counter-body" key={step}>
        {step === 0 && !done && <>
          <ShiftLine scene={scene} recording={false} begin={() => unlock(true)} read={() => unlock(true)}/>
          {!open ? <p className="counter-note">ฟังให้จบ 1 รอบ หรือเปิดข้อความเพื่อเลือกคำตอบ</p> :
            <Trial options={gist} correct={scene.quiz.intent} hint={scene.quiz.listenHint}
              onMiss={() => mark(true)} onRight={() => quick ? complete(false) : setRight(true)}>
              <div ref={footer} className="counter-actions">
                <SaveCue scene={scene} saved={!!saved && 'word' in saved}/>
                <button className="camp-action" onClick={advance}>ฝึกตอบ <Icon name="arrow" size={18}/></button>
              </div>
            </Trial>}
        </>}
        {step === 1 && <>
          <p className="counter-note">เติมวลีที่หายไป แล้วฟังประโยคเต็ม</p>
          <strong className="counter-question" lang="en">{formation.prompt}</strong>
          <Trial options={formation.options} correct={formation.answer} hint={formation.hint}
            onMiss={() => mark(true)} onRight={() => setRight(true)}>
            <ShadowLine target={scene.answer} audio={shiftAudio(scene.id,'answer')} onBusy={lock}/>
            <div ref={footer} className="counter-actions">
              <span>พูดตามเองได้โดยไม่เปิดไมค์</span>
              <button className="camp-action" disabled={busy} onClick={advance}>ฟังประโยคถัดไป <Icon name="arrow" size={18}/></button>
            </div>
          </Trial>
        </>}
        {step === 2 && <>
          {!done && <>
            <div className="counter-previous"><small>เมื่อกี้คุณตอบว่า</small><span lang="en">{scene.answer}</span></div>
            <ListenFirst line={follow.line} question="What will you say next?" file={nextVoice(scene.id,'line')}
              speaker={role} recording={busy} onRead={() => unlock(true)} onListen={() => unlock(true)}>
              {follow.line}
            </ListenFirst>
            {!open && <p className="counter-note">ฟังอีกฝ่ายให้จบหรือเปิดข้อความ แล้วตอบเป็นภาษาอังกฤษ</p>}
          </>}
          {done && <div className="counter-previous"><small>{role}</small><span lang="en">{follow.line}</span>
            <Listen src={nextVoice(scene.id,'line')} line={follow.line} title="ฟังอีกครั้ง"/></div>}
          {open && <ResponseBox id={'table-' + scene.id} label={'ซ้อมกะ · ' + scene.goal}
            task={'In a restaurant. ' + scene.line + ' You replied: ' + scene.answer + ' Then they said: ' + follow.line}
            partner={role === 'ลูกค้า' ? 'guest' : 'coworker'} example={follow.answer} sound={nextVoice(scene.id,'answer')}
            hint={follow.hint} minimumWords={2} reviewId={scene.id} onRecording={lock}
            onRetry={() => { finish(false); award(0); }} onDone={complete}/>}
        </>}
        {done && <CheckOut scene={scene} quick={quick} gain={gain} saved={!!saved && 'word' in saved}/>}
      </div>
    </section>
  </div>;
}

function Trial({ options, correct, hint, onRight, onMiss, children }: {
  options:string[]; correct:string; hint:string; onRight:()=>void; onMiss:()=>void; children:ReactNode;
}) {
  const [misses, miss] = useState<string[]>([]);
  const [right, set] = useState(false);
  return <>
    {!right && <div className="counter-choices">
      {options.map((choice, i) => <button key={choice} lang="en" disabled={misses.includes(choice)}
        onClick={() => {
          silence();
          if (choice === correct) { sfx('ok'); set(true); onRight(); }
          else { sfx('no'); miss(old => [...old, choice]); onMiss(); }
        }}>
        <i>{String.fromCharCode(65 + i)}</i>{choice}
      </button>)}
    </div>}
    {(right || misses.length > 0) && <div className="counter-reason" data-miss={!right} role="status">
      <strong>{right ? <><Icon name="check" size={18}/> <span lang="en">{correct}</span></> : 'ลองอีกครั้ง'}</strong>
      <span>{hint}</span>
    </div>}
    {right && children}
  </>;
}

function SaveCue({ scene, saved }: { scene: Round; saved: boolean }) {
  const { update } = useStore();
  const { focus, meaning } = shiftCue(scene);
  return <button type="button" className="camp-link" onClick={() => saved ? go('/words') :
    update(pp => saveWord(pp, { scene:scene.id, word:focus, meaning, sentence:scene.line }))}>
    <Icon name={saved ? 'check' : 'save'} size={17}/>{saved ? 'เปิดสมุดศัพท์' : 'เก็บวลี'} <b lang="en">{focus}</b>
  </button>;
}

function CheckOut({ scene, quick, gain, saved }: { scene: Round; quick: boolean; gain: number; saved: boolean }) {
  const { p, update } = useStore();
  const [fed, setFed] = useState(false);
  const [rest, setRest] = useState(0);
  const day = todayISO();
  const next = suggestShift(p, quick, scene.id);
  const count = rounds.filter(r => quick ? p.days[day]?.done.includes('catch:' + r.id) : helped(p,r.id,day)).length;
  const food = pantry(p).find(item => item.id === (quick ? QUICK_KEY + ':' : 'mini:') + day);
  const cue = shiftCue(scene);
  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => setRest(v => Math.max(0, v - 1)), 1000);
    return () => clearInterval(t);
  }, [!!rest]);
  if (rest) return <div className="shift-rest" role="status">
    <strong>พักสายตา {Math.floor(rest / 60)}:{String(rest % 60).padStart(2,'0')}</strong>
    <button className="camp-quiet" onClick={() => setRest(0)}>พร้อมฝึกต่อ</button>
  </div>;
  return <>
    {quick && <div className="counter-result">
      <b lang="en">{scene.quiz.intent}</b>
      <p>{scene.quiz.listenHint}</p>
      <p lang="en">{scene.answer}</p>
      <Listen line={scene.answer} src={shiftAudio(scene.id, 'answer')} title="ฟังวิธีตอบ"/>
    </div>}
    <div className="counter-vocab">
      <b lang="en">{cue.focus}</b>
      <span lang="en">{cue.meaning}</span>
      <SaveCue scene={scene} saved={saved}/>
    </div>
    <div className="counter-win" role="status">
      <span>{quick ? 'ฟังแล้ว' : 'ตอบแล้ว'} {count} ฉากวันนี้</span>
      <strong>{gain ? '+' + gain + ' XP' : quick ? 'รับ XP รอบสั้นวันนี้แล้ว' : 'รับ XP ฉากนี้วันนี้แล้ว'}</strong>
    </div>
    <div className="counter-actions">
      {food ? <button className="camp-quiet" onClick={() => {
        update(data => feedPet(data,[food.id])); setFed(true); sfx('ok');
      }}><Icon name="paw" size={18}/> ให้{food.th}</button> :
        fed ? <span role="status">กินอิ่มแล้ว ขอบคุณนะ!</span> :
        <button className="camp-link" onClick={() => go('/pet')}>ดูเพื่อนร่วมเรียน</button>}
      <button className="camp-action" onClick={() => go('/shift-loop/' + (quick ? 'rescue/' : '') + next.id)}>
        ฉากถัดไป <Icon name="arrow" size={18}/>
      </button>
    </div>
    <div className="counter-actions">
      {quick ? <button className="camp-link" onClick={() => go('/shift-loop/' + scene.id)}>ฝึกพูดต่อฉากนี้</button> :
        <button className="camp-link" onClick={() => go('/guide/' + scene.unit)}>เรียนวลีที่ใช้ในฉากนี้</button>}
      <button className="camp-link" onClick={() => { silence(); setRest(300); }}>พัก 5 นาที</button>
    </div>
  </>;
}
