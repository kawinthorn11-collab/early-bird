import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { episodes, mocks, mockById, PHASES, TRACKS, weekOf, weekStart, asMCQ, type Track, type Mock } from './b2';
import { useStore, addXp, markDone } from './store';
import { speak, stopAll, asset } from './audio';
import { Pip } from './characters';
import { studyDays, streaks } from './Portfolio';
import { Quiz } from './Quiz';
import { SheetLink } from './Episode';
import { PATH } from './path';
import { FREE_DAYS, useSignedIn } from './membership';
import { LoginGate, NotionAfterLesson } from './Account';
import type { LogEntry } from './notion';
import { Back, Card, Icon, burst, celebrate, go, launch, rich } from './ui';
import { CountUp } from './motion';
import { thaiDate, todayISO } from './dates';

type Node = { week: number; id: string; title: string; track: Track | 'mock'; level: string; to: string };

export function B2Page() {
  const { p, update } = useStore();
  const [filter, setFilter] = useState<Track | 'all'>('all');
  useEffect(() => { if (!p.b2) update((pp) => { pp.b2 ??= { start: todayISO(), eps: {} }; }); }, []);
  const start = p.b2?.start ?? todayISO();
  const now = weekOf(start);
  const done = p.b2?.eps ?? {};
  const nodes: Node[] = useMemo(() => [
    ...episodes.map((e) => ({ week: e.week, id: e.id, title: e.title_th, track: e.track, level: e.level, to: `/ep/${e.id}` })),
    ...mocks.map((m) => ({ week: m.week, id: m.id, title: m.title_th, track: 'mock' as const, level: '', to: `/mock/${m.id}` })),
  ].sort((a, b) => a.week - b.week), []);
  const nDone = nodes.filter((n) => done[n.id]).length;
  const thisWeek = nodes.find((n) => n.week === now) ?? nodes[0];
  const firstOpen = nodes.find((n) => !done[n.id]);
  const pct = Math.round((100 * nDone) / Math.max(1, nodes.length));
  const shown = filter === 'all' ? nodes : nodes.filter((n) => n.track === filter);
  const weeks = [...shown.reduce((m, n) => m.set(n.week, [...(m.get(n.week) ?? []), n]), new Map<number, Node[]>())];
  const nextId = (firstOpen && firstOpen.week <= now ? firstOpen : thisWeek)?.id;
  const [open, setOpen] = useState(() => new Set([now, firstOpen?.week ?? now]));
  const toggle = (w: number) => setOpen((o) => { const s = new Set(o); s.has(w) ? s.delete(w) : s.add(w); return s; });

  return (
    <div className="b2">
      <section className="b2-hero">
        <div className="b2-hero-txt">
          <p className="eyebrow">B2 ก่อนเปิดภาค 1/1 · C1 ใน 1 ปี</p>
          <h1 className="riso" data-text={'A2 → B2 → C1'}><span>A2 → B2 → C1</span></h1>
          <p>{episodes.length} ตอน สอนเป็นภาษาอังกฤษพร้อมซับไทย ทุกตอนมีแบบฝึกพร้อมเฉลยและชีทสรุป A4 · ข้อสอบจำลอง {mocks.length} ชุด</p>
        </div>
        <div className="b2-meter" style={{ '--p': pct } as CSSProperties}>
          <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" /><circle className="fill" cx="60" cy="60" r="50" pathLength={100} /></svg>
          <div><b><CountUp to={pct} id="b2pct" />%</b><small>{nDone}/{nodes.length} ตอน</small></div>
        </div>
      </section>

      <div className="b2-levels" aria-label="ระดับตามสัปดาห์">
        {PHASES.map((ph) => (
          <div key={ph.level} className={`lvl ${now >= ph.from && now <= ph.to ? 'now' : now > ph.to ? 'past' : ''}`}>
            <b>{ph.level}</b><small>สัปดาห์ {ph.from}–{ph.to}</small><span>{ph.th}</span>
          </div>))}
      </div>

      <Card className="b2-now" onClick={(e) => { const n = firstOpen && firstOpen.week < now ? firstOpen : thisWeek; launch(n.to, e, { label: `W${n.week}` }); }}>
        <div className="b2-now-pip"><img src={asset('art/marco-wow.png')} alt="" width={96} /></div>
        <div>
          <p className="eyebrow">สัปดาห์ที่ {now} · เริ่ม {thaiDate(weekStart(start, now))}</p>
          {firstOpen && firstOpen.week < now
            ? <><h2>ตามให้ทัน: {firstOpen.title}</h2><p className="muted">มีตอนก่อนหน้าที่ยังไม่ได้ดู ทำตอนนี้ก่อนนะ</p></>
            : <><h2>{thisWeek.title}</h2><p className="muted">ดูวิดีโอ ทำแบบฝึก แล้วเก็บชีทสรุปไว้ทบทวน</p></>}
          <span className="button primary">ไปเรียนตอนนี้</span>
        </div>
      </Card>

      <StreakCard />
      <ReviewCard />

      <Card className="b2-routine">
        <h3>สูตร 1 สัปดาห์ (วันละ 30–40 นาที)</h3>
        <ol>
          <li><b>จันทร์:</b> ดูคลิปของสัปดาห์ 1 รอบเต็ม เปิดซับ (สัปดาห์ที่มี 2 คลิป ดูคลิปที่สองวันพุธ)</li>
          <li><b>อังคาร:</b> ดูซ้ำแบบ 0.85× พูดตามประโยคตัวอย่างทุกประโยค</li>
          <li><b>พุธ:</b> ทำแบบฝึก ดูเฉลยทุกข้อที่ผิด</li>
          <li><b>พฤหัส:</b> พิมพ์ชีท A4 เขียนประโยคของตัวเอง 5 ประโยคด้วยกฎของตอนนี้</li>
          <li><b>ศุกร์:</b> ฝึกพูดในหน้า “ฝึกพูด” 10 นาที</li>
          <li><b>เสาร์–อาทิตย์:</b> ทบทวนตอนเก่า 1 ตอน ฟังพอดแคสต์/ยูทูบภาษาอังกฤษที่ชอบ 30 นาที</li>
        </ol>
        <p className="muted small">ตั้งเป้า: B2 ต้องใช้ชั่วโมงเรียนรวมราว 300–400 ชั่วโมงจาก A2 สูตรนี้ได้ราว 4–5 ชั่วโมงต่อสัปดาห์ ถ้าอยากถึงเร็วขึ้น ให้เพิ่มการฟังและอ่านนอกแอป</p>
      </Card>

      <div className="b2-filter" role="group" aria-label="กรองตามหมวด">
        {(['all', ...Object.keys(TRACKS)] as (Track | 'all')[]).map((t) => (
          <button key={t} className={`chip t-${t} ${filter === t ? 'on' : ''}`} aria-pressed={filter === t} onClick={() => setFilter(t)}>{t === 'all' ? 'ทั้งหมด' : TRACKS[t].th}</button>))}
      </div>

      <div className="b2-road" key={filter}>
        {weeks.map(([w, ns], wi) => {
          const d = ns.filter((n) => done[n.id]).length, all = d === ns.length, isOpen = open.has(w);
          return (
            <section key={w} className={`wk-grp ${w === now ? 'now' : ''} ${all ? 'all' : ''} ${isOpen ? 'open' : ''}`} style={{ '--i': wi } as CSSProperties}>
              <button className="wk-head" aria-expanded={isOpen} onClick={(e) => { burst(e); toggle(w); }}>
                <span className="wk-n">W{w}</span>
                <span className="wk-mid">
                  <b>{w === now ? 'สัปดาห์นี้' : `สัปดาห์ที่ ${w}`}{w < now && !all && <em> · ยังค้าง</em>}</b>
                  <span className="wk-dots" aria-label={`เสร็จ ${d} จาก ${ns.length}`}>{ns.map((n) => <i key={n.id} className={`t-${n.track} ${done[n.id] ? 'on' : ''}`} />)}</span>
                </span>
                <span className="wk-count" aria-hidden="true">{all ? <Icon name="trophy" size={24} /> : `${d}/${ns.length}`}</span>
              </button>
              {isOpen && (
                <ol className="wk-list">
                  {ns.map((n, i) => (
                    <li key={n.id} className={`node t-${n.track} ${done[n.id] ? 'done' : ''} ${n.id === nextId ? 'now' : ''}`} style={{ '--i': i } as CSSProperties}>
                      <button onClick={(e) => launch(n.to, e, { color: getComputedStyle(e.currentTarget).getPropertyValue('--tk').trim() || undefined, label: `W${n.week}` })}>
                        <span className="wk">{n.week}.{i + 1}</span>
                        <span className="nm">{n.title}</span>
                        <span className="tg">{n.id === nextId && <b className="now-tag">ถึงคิวแล้ว · </b>}{n.track === 'mock' ? 'ข้อสอบจำลอง' : `${TRACKS[n.track].th} · ${n.level}`}{done[n.id] && ` · ${done[n.id].best}%`}</span>
                      </button>
                    </li>))}
                </ol>)}
            </section>);
        })}
      </div>

      <Card>
        <h3>ชีทสรุปทั้งเล่ม</h3>
        <p className="muted">ชีท A4 ทุกตอนรวมในไฟล์เดียว พิมพ์เย็บเป็นเล่มได้</p>
        <SheetLink id="all" label="ดาวน์โหลดชีททั้งหมด (PDF)" />
        <p className="small muted">เริ่มคอร์สเมื่อ {thaiDate(start)} <button className="link" onClick={() => { if (confirm('เริ่มนับสัปดาห์ใหม่ตั้งแต่วันนี้? (ผลที่ทำไว้ยังอยู่)')) update((pp) => { pp.b2 = { start: todayISO(), eps: pp.b2?.eps ?? {} }; }); }}>เริ่มนับใหม่จากวันนี้</button></p>
      </Card>
    </div>
  );
}

/** Scholarship evidence at a glance: study days, streak, minutes; opens the printable portfolio. */
function StreakCard() {
  const { p } = useStore();
  const days = studyDays(p);
  const { current, best } = streaks(days);
  const min = Object.values(p.days).reduce((a, d) => a + (d.min ?? 0), 0);
  const today = p.days[todayISO()]?.min ?? 0;
  return (
    <Card className="streak-card" onClick={() => go('/portfolio')}>
      <p className="streak-n"><b>{current}</b><small>วันติดกัน</small></p>
      <div>
        <h3>พอร์ตโฟลิโอสำหรับยื่นทุน Global Explorer</h3>
        <p className="muted small">เรียนแล้ว {days.length} วัน · ติดกันสูงสุด {best} วัน · รวม {Math.floor(min / 60)} ชม. {min % 60} นาที (วันนี้ {today} นาที)</p>
      </div>
    </Card>
  );
}

const allB2 = new Map(episodes.flatMap((e) => e.quiz.map((q, i) => { const m = asMCQ(q, `${e.id}-${i}`, e.title_en); return [m.id, m] as const; })));

/** Spaced retrieval: questions from finished clips come back 1, 3, 7 and 16 days later. */
function ReviewCard() {
  const { p } = useStore();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<[number, number] | null>(null);
  const due = useMemo(() => Object.entries(p.srs).filter(([, v]) => v.due <= Date.now() && allB2.has(v.qid)).slice(0, 12), [open]);
  if (!due.length && !done) return null;
  if (done) return <Card className="review-card"><h3>ทวนเสร็จแล้ว {done[0]}/{done[1]}</h3><p className="muted small">ข้อที่ตอบถูกจะเว้นระยะยาวขึ้น ข้อที่ผิดจะกลับมาพรุ่งนี้</p></Card>;
  return (
    <Card className="review-card">
      <h3>ทวนความจำ {due.length} ข้อจากคลิปที่ดูแล้ว</h3>
      <p className="muted small">การดึงความจำออกมาตอนใกล้ลืม ทำให้จำได้นานกว่าการดูซ้ำ ใช้เวลาราว {Math.ceil(due.length / 3)} นาที</p>
      {open ? <Quiz items={due.map(([, v]) => allB2.get(v.qid)!)} srsKeys={due.map(([k]) => k)} title="ทวนความจำ" onDone={(ok, n) => setDone([ok, n])} />
        : <button className="primary" onClick={() => setOpen(true)}>เริ่มทวน →</button>}
    </Card>
  );
}

/** Plays a listening script once through (captions off, like the real test); the transcript opens after. */
function ListenBox({ lines }: { lines: [string, string][] }) {
  const [state, setState] = useState<'idle' | 'play' | 'done'>('idle');
  const [i, setI] = useState(0);
  const [plays, setPlays] = useState(0);
  const [script, setScript] = useState(false);
  const run = useRef(0);
  useEffect(() => () => { run.current++; stopAll(); }, []);
  const play = async () => {
    const id = ++run.current; setState('play'); setPlays((n) => n + 1);
    for (let k = 0; k < lines.length; k++) {
      if (run.current !== id) return;
      setI(k);
      await speak(lines[k][1], lines[k][0] as never, { lang: 'en' });
      await new Promise((r) => setTimeout(r, 450));
    }
    if (run.current === id) setState('done');
  };
  return (
    <div className="listen-box">
      <div className={`wave ${state === 'play' ? 'on' : ''}`} aria-hidden="true">{Array.from({ length: 24 }, (_, k) => <i key={k} style={{ '--k': k } as CSSProperties} />)}</div>
      <div className="row">
        {state === 'play'
          ? <button onClick={() => { run.current++; stopAll(); setState('done'); }}><Icon name="stop" />หยุด ({i + 1}/{lines.length})</button>
          : <button className="primary" onClick={play}>{plays ? <><Icon name="replay" />ฟังอีกรอบ</> : <><Icon name="play" />เริ่มฟัง</>}</button>}
        <span className="muted small">{plays === 0 ? 'สอบจริงฟังได้รอบเดียว ลองอ่านคำถามก่อนกดฟัง' : `ฟังไปแล้ว ${plays} รอบ`}</span>
        {plays > 0 && <button className="link" onClick={() => setScript(!script)}>{script ? 'ซ่อนบทพูด' : 'ดูบทพูด'}</button>}
      </div>
      {script && <ol className="script">{lines.map(([, t], k) => <li key={k} lang="en">{t}</li>)}</ol>}
    </div>
  );
}

export function MockPage({ id }: { id: string }) {
  const m = mockById(id);
  const { p, update } = useStore();
  const stop = PATH.find((x) => x.id === id);
  const signed = useSignedIn();
  const opened = useRef(Date.now());
  const [logged, setLogged] = useState<LogEntry | null>(null);
  const [sec, setSec] = useState(-1);
  const [total, setTotal] = useState<[number, number]>([0, 0]);
  const [left, setLeft] = useState((m?.minutes ?? 0) * 60);
  useEffect(() => {
    if (sec < 0 || !m || sec >= m.sections.length) return;
    const t = setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000);
    return () => clearInterval(t);
  }, [sec >= 0 && m && sec < m.sections.length]);
  if (!m) return <div className="card">ไม่พบข้อสอบนี้ <Back to="/" /></div>;
  if (stop && stop.day > FREE_DAYS && signed !== true) return <LoginGate day={stop.day} checking={signed === null} />;
  const s = m.sections[sec];
  const finishAll = (ok: number, n: number) => {
    celebrate();
    setLogged({ kind: 'ข้อสอบจำลอง', lesson: m.title_th, day: stop?.day ?? 0, minutes: Math.round((Date.now() - opened.current) / 60000), score: Math.round((100 * ok) / Math.max(1, n)), streak: streaks([...new Set([...studyDays(p), todayISO()])].sort()).current });
    update((pp) => {
      const b = (pp.b2 ??= { start: todayISO(), eps: {} });
      if (!b.eps[m.id]) addXp(pp, 150);
      b.eps[m.id] = { done: todayISO(), best: Math.max(Math.round((100 * ok) / Math.max(1, n)), b.eps[m.id]?.best ?? 0) };
      markDone(pp, `b2-${m.id}`);
    });
  };
  const next = (ok: number, n: number) => {
    const t: [number, number] = [total[0] + ok, total[1] + n];
    setTotal(t); window.scrollTo(0, 0);
    if (sec + 1 >= m.sections.length) finishAll(...t);
    setSec(sec + 1);
  };
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <div className="mock">
      <Back to="/" />
      <header className="ep-head tone-mock">
        <p className="ep-tags">
          {stop && <span className="ep-day">วันที่ <b>{stop.day}</b></span>}
          <span className="sb-chip"><span aria-hidden="true">🏁</span>ข้อสอบจำลอง · {m.minutes} นาที</span>
          {p.b2?.eps[m.id] && <span className="ep-passed">✅ ทำแล้ว {p.b2.eps[m.id].best}%</span>}
        </p>
        <h1 className="ep-h1">{m.title_th}</h1>
      </header>
      {sec < 0 && <Card>
        <p>{m.intro_th}</p>
        <ul>{m.sections.map((x, i) => <li key={i}><b>{x.title}</b> · {x.task ? 'งานเขียน/พูด มีคำตอบตัวอย่าง' : `${x.qs.length} ข้อ`}</li>)}</ul>
        <p className="muted small">เวลาแนะนำ {m.minutes} นาที · ทุกข้อมีเฉลยและเหตุผลทันทีหลังตอบ</p>
        <div className="row"><button className="primary" onClick={() => setSec(0)}>เริ่มทำ →</button><SheetLink id={m.id} label="ชีทเฉลย + บทพูด (PDF)" /></div>
      </Card>}
      {s && <MockSection key={sec} m={m} i={sec} clock={mm} onDone={next} />}
      {sec >= m.sections.length && <Card className="center finish">
        <Pip size={84} mood="wow" />
        {logged && <NotionAfterLesson entry={logged} logKey={`mock:${id}`} />}
        <h2>ได้ {total[0]}/{total[1]} ข้อ ({Math.round((100 * total[0]) / Math.max(1, total[1]))}%)</h2>
        <p className="muted">{m.exam === 'toeic' ? 'ข้อสอบจำลองนี้สั้นกว่าของจริง ใช้ดูทิศทาง ไม่ใช่คะแนนจริง' : m.exam === 'ielts' ? 'งานเขียนและพูดให้เทียบกับคำตอบตัวอย่างและเช็กลิสต์ ข้อสอบนี้สั้นกว่าของจริง' : 'ข้อไหนผิด ให้กลับไปดูตอนของกฎนั้นอีกรอบ'}</p>
        <div className="row center"><SheetLink id={m.id} label="ชีทเฉลย (PDF)" /><button className="primary" onClick={() => go('/')}>กลับหน้าวันนี้ →</button></div>
      </Card>}
    </div>
  );
}

/** Task prompt text: lines starting with "|" become a table, the rest paragraphs. */
function promptBlocks(text: string) {
  const lines = text.split('\n').filter(Boolean);
  const isRow = (l: string) => l.startsWith('|');
  const first = lines.findIndex(isRow);
  const rows = lines.filter(isRow).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  const para = (l: string, i: number) => <p key={i}>{rich(l)}</p>;
  if (first < 0) return <>{lines.map(para)}</>;
  return <>
    {lines.slice(0, first).map(para)}
    <table className="task-table"><thead><tr>{rows[0].map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{rows.slice(1).map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table>
    {lines.slice(first + rows.length).map(para)}
  </>;
}

function MockSection({ m, i, clock, onDone }: { m: Mock; i: number; clock: string; onDone: (ok: number, n: number) => void }) {
  const s = m.sections[i];
  const [show, setShow] = useState(false);
  const items = useMemo(() => s.qs.map((q, k) => asMCQ(q, `${m.id}-${i}-${k}`, `${m.title_th}: ${s.title}`)), [m, i]);
  return (
    <Card className="mock-sec">
      <div className="quiz-top"><span>ส่วนที่ {i + 1}/{m.sections.length}</span><span className="clock"><Icon name="timer" size={16} />{clock}</span></div>
      <h2>{s.title}</h2>
      <p className="muted">{s.how_th}</p>
      {s.audio && <ListenBox lines={s.audio} />}
      {s.passage && <div className="passage" lang="en">{s.passage.split('\n').map((para, k) => <p key={k}>{rich(para)}</p>)}</div>}
      {s.task && <div className="task">
        <div lang="en" className="prompt">{promptBlocks(s.task.prompt)}</div>
        <textarea rows={8} placeholder="เขียนหรือร่างคำตอบที่นี่ (ไม่บันทึก)" aria-label="คำตอบของฉัน" />
        <button className="ghost" onClick={() => setShow(!show)}>{show ? 'ซ่อนคำตอบตัวอย่าง' : 'ดูคำตอบตัวอย่าง + เช็กลิสต์'}</button>
        {show && <div className="model"><div lang="en">{s.task.model.split('\n').map((para, k) => <p key={k}>{para}</p>)}</div>
          <h3>เช็กลิสต์ให้คะแนนตัวเอง</h3><ul>{s.task.check_th.map((c, k) => <li key={k}>{c}</li>)}</ul></div>}
      </div>}
      {items.length ? <Quiz items={items} title={s.title} onDone={onDone} /> : <button className="primary next" onClick={() => onDone(0, 0)}>ส่วนถัดไป →</button>}
    </Card>
  );
}

/** Home card: this week's episode of the A2→B2 course. */
export function B2Teaser() {
  const { p } = useStore();
  const start = p.b2?.start;
  const w = start ? weekOf(start) : 1;
  const ep = episodes.find((e) => e.week >= w && !p.b2?.eps[e.id]) ?? episodes[0];
  if (!ep) return null;
  return (
    <Card className={`b2-teaser t-${ep.track}`} onClick={() => go(start ? `/ep/${ep.id}` : '/b2')}>
      <div className="b2-teaser-art" aria-hidden="true"><span>A2</span><i /><span>B2</span></div>
      <div>
        <h3>{start ? ep.title_th : `คอร์ส A2→B2 · ${episodes.length} ตอน`}</h3>
        <p className="muted small">{start ? `สัปดาห์ที่ ${w} · ${TRACKS[ep.track].th} · ${ep.level}` : 'แกรมมาร์ พูดคุย TOEIC IELTS · ทุกตอนมีแบบฝึกและชีท A4'}</p>
      </div>
    </Card>
  );
}
