import { StudyFocus } from './StudyFocus';
import { useEffect, useRef, useState } from 'react';
import { guidePath, practicePath, rounds, units, shiftAudio } from './microPractice';
import scenes from '../content/shift.json';
import cues from '../content/shift-listening.json';
import { ListenFirst } from './ListenFirst';
import { exampleKey, saveWord } from './reading';
import { Icon } from './Icon';
import { todayISO, thaiDate, addDays } from './dates';
import { go, scrollStudy } from './ui';
import { useStore } from './store';
import { DenaliPhoto, scenariosForDay } from './Denali';
import { Listen, ResponseBox } from './Response';
import { FocusSound } from './FocusSound';
import { asset, stopAll } from './audio';

import { StudyMethods } from './StudyMethods';
import './shift-beat.css';

const clock = (s: number) => [Math.floor(s / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':');
const isGuest = (category: string) => category !== 'ทำงานเป็นทีม';

function ShiftLine({scene,recording,begin}:{scene:typeof scenes[number];recording:boolean;begin:()=>void}) {
  const {p,update}=useStore();
  const {line,id}=scene;
  const {question,focus,meaning}=cues[id as keyof typeof cues];
  const at=line.indexOf(focus);
  const phrase={scene:id, word:focus, meaning, sentence:line};
  const saved=p.bookWords?.[exampleKey(phrase)];
  const speaker=isGuest(scene.category)?'ลูกค้า':'เพื่อนร่วมงาน';
  return <ListenFirst line={line} question={question} file={shiftAudio(id,'line')}
    speaker={speaker} recording={recording} onListen={begin}
    phrase={<details className="shift-phrase">
      <summary>ความหมายของ <b lang="en">{focus}</b></summary>
      <p lang="en">{meaning}</p>
      <div className="eb-actions">
        <Listen line={meaning} src={shiftAudio(id,'meaning')} title="ฟังความหมาย"/>
        {saved && 'word' in saved ? <button className="eb-link" onClick={()=>go('/words')}><Icon name="check" size={17}/> เปิดสมุดศัพท์</button>
          : <button className="eb-link" onClick={()=>update(pp=>saveWord(pp,phrase))}><Icon name="save" size={17}/> เก็บลงสมุดศัพท์</button>}
      </div>
    </details>}>
    {line.slice(0,at)}<mark>{focus}</mark>{line.slice(at+focus.length)}
  </ListenFirst>;
}

export function Routine() {
  const { s, setSettings } = useStore();
  return <details className="eb-routine eb-paper"><summary>เวลาประจำกับรางวัลของฉัน</summary>
    <label className="eb-field">อยากฝึกทุกวันตอนกี่โมง
      <input type="time" value={s.focusRoutine ?? ''} onChange={e => setSettings({ focusRoutine: e.target.value })} /></label>
    <small>แสดงเวลาไว้ที่หน้าแรก ไม่มีการเปิดแจ้งเตือน</small>
    <label className="eb-field">ทำจบแล้วให้รางวัลตัวเองยังไง
      <input maxLength={90} placeholder="พักฟังเพลงโปรด 1 เพลง" value={s.focusReward ?? ''} onChange={e => setSettings({ focusReward: e.target.value })} /></label>
    <label className="eb-field">จดไว้ก่อน ครั้งหน้าจะทำอะไรต่อ
      <textarea rows={2} placeholder="เช่น กลับมาลองสั่งอาหารโดยไม่ดูตัวหนังสือ" value={s.focusNext ?? ''} maxLength={160} onChange={e => setSettings({ focusNext: e.target.value })} /></label>
  </details>;
}

function ProgressLog() {
  const { p } = useStore();
  const log = Object.entries(p.practice ?? {}).sort(([, a], [, b]) => b.at - a.at);
  if (!log.length) return null;
  return <details className="eb-routine eb-paper"><summary>ประวัติที่ฝึก · {log.length} ครั้ง</summary>
    {log.slice(0, 30).map(([key, r]) => <div className="shift-log" key={key}>
      <small>{thaiDate(r.date, false)} · {r.spoken ? 'พูด' : 'เขียน'}</small>
      <b>{r.label}</b>
      {r.response && <p lang="en">{r.response}</p>}
      <button className="eb-link" onClick={() => go(practicePath(key))}>ลองอีกครั้ง →</button>
    </div>)}
    {log.length > 30 && <small>แสดง 30 ครั้งล่าสุด</small>}
  </details>;
}

export function Shift({ id }: { id?: string }) {
  const { s, p, setSettings } = useStore();
  const [scene, choose] = useState(() => scenes.find(x => x.id === id) ?? scenariosForDay(p));
  const [catFilter, setCatFilter] = useState<string>('ทั้งหมด');
  const [done, setDone] = useState(false);
  const [recording, setRecording] = useState(false);
  const [round, bump] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [rest, setRest] = useState(0);
  const [running, run] = useState(false);
  const minutes = s.focusMinutes ?? 5;
  const timed = s.focusGoal === 'timer';
  const [seconds, time] = useState(minutes * 60);
  const [started, start] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const today = todayISO();
  const history = Object.entries(p.practice ?? {}).filter(([key]) => key.startsWith('shift-'));
  const count = new Set(history.map(([key]) => key.split('/')[0])).size;
  const unit = units.find(u=>u.lessons.includes(scene.id))!;
  const completed = timed ? seconds === 0 : done;
  const trial = scene.id + '-' + round;
  const begin = () => {
    setCountdown(0);
    start(true);
    if (timed && seconds > 0) run(true);
  };
  const pause = () => { run(false); setRest(60); dispatchEvent(new Event('eb-listen')); stopAll(); };
  const change = (next: typeof scene) => {
    dispatchEvent(new Event('eb-listen')); stopAll(); setCountdown(0); setDone(false); setRest(0); bump(v => v + 1);
    if (!timed || !seconds) { time(minutes * 60); run(false); start(false); }
    choose(next);
    window.history.replaceState(window.history.state, '', '#/shift/' + next.id);
    scrollStudy(0);
  };
  const next = () => {
    const i = rounds.findIndex(item=>item.id===scene.id);
    const tail = rounds.slice(i+1).concat(rounds.slice(0,i));
    change(tail.find(x => !p.practice?.['shift-' + x.id + '/' + today]) ?? tail[0]);
  };
  useEffect(() => {
    if (!running && !countdown && !rest) return;
    const t = setInterval(() => {
      if (document.hidden) return;
      if (rest > 0) { setRest(v => Math.max(0, v - 1)); return; }
      if (countdown > 0) {
        setCountdown(v => Math.max(0, v - 1));
        if (countdown === 1) {
          begin();
          content.current?.querySelector('textarea')?.focus();
        }
      } else if (running) time(v => Math.max(0, v - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [running, countdown, rest, timed]);
  useEffect(() => { if (!seconds) run(false); }, [seconds]);
  useEffect(() => () => stopAll(), []);
  const categories = ['ทั้งหมด', ...Array.from(new Set(scenes.map(x => x.category)))];
  const visibleScenes = catFilter === 'ทั้งหมด' ? scenes.slice(0, 12) : scenes.filter(x => x.category === catFilter);
  return <div className="eb-shift">
    <header className="eb-between shift-bar">
      <div className="shift-title">
        <img alt="" src={asset('denali/pete-punch.webp')} width="1536" height="1024"/>
        <div><h1>Denali Shift Studio</h1>
          <span className="eb-kicker">49th State Brewing · ฝึกแล้ว {count}/{scenes.length} สถานการณ์</span></div>
      </div>
      <div className="eb-actions"><FocusSound /><StudyFocus/></div>
    </header>
    <section className="shift-v2-hero" aria-label="เริ่มฝึกพูดแบบ V2">
      <div className="shift-v2-card primary-card">
        <span className="eb-kicker">🔥 แนะนำสำหรับสมาธิสั้น · 4 จังหวะจบใน 90 วิ</span>
        <h2>ลุยเข้ากะแบบ 90 วิ (ไมค์ + AI สด)</h2>
        <p>ฟังสดไม่ดูซับ → พูดตามวัดความชัดด้วยไมค์ → เสิร์ฟลูกค้า AI จริง → รับทิปและป้อนน้อง!</p>
        <div className="sb-btn-row">
          <button className="sb-cta" data-start-audio onClick={() => go('/shift-loop/' + scene.id)}>
            ▶ ลุยเข้ากะแบบ 90 วิ (ไมค์ + AI สด)
          </button>
          <button className="sb-cta-soft" onClick={() => go('/shift-loop/rescue')}>😴 ช่วยน้อง 30 วิ</button>
          <button className="sb-cta-soft" onClick={() => go('/shift-loop/blitz')}>⚡ ทวนคำพลาด 90 วิ</button>
        </div>
      </div>
      <div className="shift-v2-card">
        <span className="eb-kicker">🎧 แฮนด์ฟรี (Mr.Phoops #8)</span>
        <h2>โหมดฟังเดินเล่น</h2>
        <p>เปิดฟังเสียงโจทย์ → เว้น 4 วิให้พูดออกเสียง → เฉลยแบบเนทีฟ อัตโนมัติขณะเดินหรือออกกำลังกาย</p>
        <div className="sb-btn-row">
          <button className="sb-cta-soft" onClick={() => go('/radio')}>🎧 เปิดโหมดฟังเดินเล่น →</button>
        </div>
      </div>
    </section>
    <section className="eb-paper" style={{ padding: '16px 18px', marginBottom: 16 }}>
      <div className="eb-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <strong>เลือกสถานการณ์ในร้าน (แตะเพื่อเริ่มกะ 90 วิ หรือซ้อมด้านล่าง)</strong>
        <div className="sb-btn-row">
          {categories.map(cat => (
            <button key={cat} className="sb-cta-soft" style={{ minHeight: 36, padding: '6px 12px', fontSize: 13 }}
              aria-pressed={catFilter === cat} onClick={() => setCatFilter(cat)}>{cat}</button>
          ))}
        </div>
      </div>
      <div className="shift-scenario-grid">
        {visibleScenes.map(item => (
          <button key={item.id} type="button" className={`shift-scenario-tile ${item.id === scene.id ? 'active' : ''}`}
            onClick={() => change(item)}>
            <small>{item.category} · {item.level}{p.practice?.['shift-' + item.id + '/' + today] ? ' · ✓ วันนี้แล้ว' : ''}</small>
            <b>{item.goal}</b>
          </button>
        ))}
      </div>
    </section>
    <div className="shift-layout">
      <aside className="shift-side">
        <DenaliPhoto />
        <section className="eb-paper shift-plan">
          <h2>วันนี้อยากฝึกแค่ไหน?</h2>
          <div className="lib-rail" role="group" aria-label="เลือกเป้าหมาย">
            <button aria-pressed={!timed} disabled={running || !!countdown} onClick={() => { setSettings({ focusGoal: 'one' }); start(false); }}>1 คำตอบ</button>
            <button aria-pressed={timed} disabled={running || !!countdown} onClick={() => { setSettings({ focusGoal: 'timer' }); time(minutes * 60); start(false); }}>จับเวลา</button>
          </div>
          {timed && <select aria-label="ระยะเวลาฝึก" disabled={running || !!countdown} value={minutes} onChange={e => {
            const m = +e.target.value; setSettings({ focusMinutes: m }); time(m * 60); start(false);
          }}>{[2, 5, 10, 25].map(n => <option value={n} key={n}>{n} นาที</option>)}</select>}
          <p>{s.focusNext || 'ปิดสิ่งรบกวน เลือกคำที่พูดได้ แล้วตอบสั้น ๆ ก่อน'}</p>
          {s.focusNext && <button className="eb-link" onClick={() => setSettings({ focusNext: '' })}>ล้างโน้ตนี้</button>}
          <small>รอบหน้า · {thaiDate(addDays(today, 1), false)}{s.focusRoutine ? ' · ' + s.focusRoutine : ''}</small>
        </section>
      </aside>
      <div className="shift-main" ref={content} onFocus={e => {
        if (e.target instanceof HTMLTextAreaElement && e.target.closest('.eb-response') && !started && !countdown) begin();
      }}>
        <section className="eb-paper shift-turn">
          {(timed || done) && <div className="eb-between shift-info">
            <span className="eb-kicker">{scene.level} · {scene.category}</span>
            {timed && <div className="shift-clock"><b role="timer">{clock(seconds)}</b>
              {!!seconds && <button data-start-audio className="eb-link" disabled={!!countdown || !!rest} onClick={() => running ? run(false) : begin()}>{running ? 'หยุดเวลา' : started ? 'ต่อ' : 'เริ่มเวลา'}</button>}</div>}
            {!timed && <small>✓ จบ 1 คำตอบ</small>}
          </div>}
          <select aria-label="เลือกสถานการณ์" className="shift-select" value={scene.id} disabled={recording || !!countdown || !!rest}
            onChange={e => change(scenes.find(x => x.id === e.target.value)!)}>
            {units.map(u=><optgroup key={u.id} label={u.id+' · '+u.title}>
              {u.stages.map((item,i)=><option key={item.id} value={item.id}>{u.id}.{i+1}  {item.id===scene.id && !done ? item.category : item.goal} · {item.level}{p.practice?.['shift-'+item.id+'/'+today]?' ✓':''}</option>)}
            </optgroup>)}
          </select>
          {rest > 0 && <div className="shift-rest" role="status">
            <span className="eb-kicker">พักสายตา</span><strong>{clock(rest)}</strong>
            <p>วางจอ ลุกยืดตัว แล้วกลับมาเมื่อพร้อม</p>
            <button className="eb-tool" onClick={() => setRest(0)}>กลับมาฝึกต่อ</button>
          </div>}
          <div hidden={!!rest}>
            <ShiftLine key={trial} scene={scene} recording={recording} begin={begin}/>
            {!done && !recording && !started && <div className="eb-actions shift-321">
              <button className="eb-link" data-start-audio onClick={() => setCountdown(countdown ? 0 : 3)}>{countdown ? 'ยกเลิก' : 'นับ 3 แล้วเริ่มตอบ'}</button>
              <strong role="status">{countdown || ''}</strong>
            </div>}
            <ResponseBox key={trial} id={'shift-' + scene.id} label={scene.goal} task={scene.line} example={scene.answer}
              partner={isGuest(scene.category) ? 'guest' : 'coworker'}
              hint={scene.hint} sound={shiftAudio(scene.id, 'answer')} onRecording={setRecording} onDone={() => {
                dispatchEvent(new Event('eb-listen')); stopAll();
                setCountdown(0); setDone(true); if (!started) begin();
              }} />
            {completed && <div className="shift-reward" role="status"><b>{timed ? 'ครบเวลาฝึกแล้ว' : 'ถึงเป้าวันนี้แล้ว'}</b>
              <span>{s.focusReward || 'พักฟังเพลงโปรดสักเพลงได้เลย'}</span></div>}
            <div className="eb-between shift-next">
              <button className="eb-link" disabled={recording || !!countdown} onClick={pause}>พัก 1 นาที</button>
              <button className={done ? 'eb-primary' : 'eb-link'} disabled={recording || !!countdown} onClick={next}>{done ? 'สถานการณ์ต่อไป' : 'เปลี่ยนสถานการณ์'} →</button>
            </div>
          </div>
        </section>
        <div className="shift-extras">
          <div className="eb-paper shift-connect">
            <span className="eyeline">หน่วยที่ {unit.id} · {unit.title}</span>
            <b lang="en">{unit.guide.phrase}</b>
            <div className="eb-actions">
              <button className="eb-tool" disabled={recording} onClick={()=>go(guidePath(unit.id))}>เรียนวิธีใช้วลี</button>
              <button className="eb-link" disabled={recording} onClick={()=>go('/mini/'+scene.id)}>ฝึกเรื่องนี้ทีละขั้น →</button>
            </div>
          </div>
          <Routine /><ProgressLog /><StudyMethods />
          <p className="lib-credit">สถานการณ์สมมติสำหรับฝึกภาษา · ดูวิธีฝึกเพิ่มเติมใน <a href="#/journal">บันทึกการเรียน</a></p>
        </div>
      </div>
    </div>
  </div>;
}
