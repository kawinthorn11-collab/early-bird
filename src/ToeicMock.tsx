// The TOEIC mock exam: listening plays once from start to end like the real test, reading runs on a 75-minute clock,
// then the estimated scaled score, a part-by-part breakdown and a full review with transcripts and Thai explanations.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useStore, addXp } from './store';
import { PART_TH, READING_MINUTES, TESTS, listeningScript, scoreTest, testById, type Answers, type Block, type Question, type Test, type ToeicResult } from './toeicTest';
import { asset, speak, stopAll } from './audio';
import { todayISO } from './dates';
import { go } from './ui';

type Mode = ToeicResult['mode'];
const MODE_TH: Record<Mode, string> = { full: 'สอบเต็ม 200 ข้อ (ประมาณ 2 ชั่วโมง)', listening: 'Listening อย่างเดียว (100 ข้อ ประมาณ 45 นาที)', reading: 'Reading อย่างเดียว (100 ข้อ 75 นาที)' };
/** Dev-only: `#/toeic/t1/full?fast` skips the audio and shortens pauses so the whole flow can be checked in a minute. */
const FAST = import.meta.env.DEV && location.hash.includes('fast');
const photo = (t: Test, n: number) => asset(`toeic/${t.id}-p1-${n}.jpg`);
const LET = ['A', 'B', 'C', 'D'];

export function ToeicHome() {
  const { p } = useStore();
  const results = p.toeic ?? [];
  return (
    <div className="tm">
      <h1 className="sb-page-h">ข้อสอบจำลอง TOEIC</h1>
      <p className="sb-page-sub">รูปแบบเหมือนสอบจริง: Listening 100 ข้อ ฟังรอบเดียวไม่หยุด · Reading 100 ข้อ 75 นาที · คะแนนเต็ม 990</p>
      {TESTS.map((t) => (
        <section key={t.id} className="pt-card tm-test">
          <h2>📝 {t.title}</h2>
          <ul className="tm-modes">{(Object.keys(MODE_TH) as Mode[]).map((m) => <li key={m}><button className={m === 'full' ? 'primary' : ''} onClick={() => go(`/toeic/${t.id}/${m}`)}>{MODE_TH[m]}</button></li>)}</ul>
        </section>
      ))}
      <section className="pt-card">
        <h2>ก่อนเริ่ม</h2>
        <ul className="pt-facts">
          <li>🎧 ใส่หูฟัง หาที่เงียบ เสียงจะเล่นต่อเนื่อง หยุดหรือย้อนฟังไม่ได้ เหมือนห้องสอบ</li>
          <li>✏️ ตอบได้ระหว่างฟัง ข้อไหนไม่แน่ใจให้เดาไว้ก่อน ไม่ตอบถือว่าผิด ไม่มีหักคะแนน</li>
          <li>⏱️ Reading มีเวลา 75 นาที หมดเวลาแล้วส่งอัตโนมัติ ข้ามไปมาระหว่างข้อได้</li>
          <li>📊 คะแนนแปลงจากจำนวนข้อที่ถูกด้วยตารางประมาณ (ETS ไม่เปิดเผยตารางจริง) ใช้ดูพัฒนาการ ใช้แทนผลสอบจริงไม่ได้</li>
          <li>🎙️ ข้อสอบชุดนี้เขียนใหม่ทั้งหมด ผู้พูดเป็นเสียงผู้ชายหลายสำเนียงตามกติกาของแอป ส่วนข้อสอบจริงมีทั้งเสียงหญิงและชาย</li>
        </ul>
      </section>
      {results.length > 0 && (
        <section className="pt-card">
          <h2>ผลที่ผ่านมา</h2>
          <div className="table-scroll"><table className="tm-hist"><thead><tr><th>วันที่</th><th>แบบ</th><th>Listening</th><th>Reading</th><th>รวม</th></tr></thead>
            <tbody>{[...results].reverse().map((r, i) => <tr key={i}><td>{r.date}</td><td>{r.mode === 'full' ? 'เต็ม' : r.mode}</td><td>{r.listening ?? '–'}</td><td>{r.reading ?? '–'}</td><td><b>{r.total ?? '–'}</b></td></tr>)}</tbody></table></div>
        </section>
      )}
    </div>
  );
}

export function ToeicExam({ id, mode }: { id: string; mode: Mode }) {
  const t = testById(id);
  if (!t || !(mode in MODE_TH)) return <p className="center pad">ไม่พบข้อสอบนี้ <button className="link" onClick={() => go('/toeic')}>กลับ</button></p>;
  return <Exam key={`${id}-${mode}`} t={t} mode={mode} />;
}

function Exam({ t, mode }: { t: Test; mode: Mode }) {
  const { update } = useStore();
  const [stage, setStage] = useState<'intro' | 'listening' | 'reading' | 'done'>('intro');
  const [answers, setAnswers] = useState<Answers>({});
  const [result, setResult] = useState<ToeicResult | null>(null);
  const started = useRef(0);
  const pick = (n: number, k: number) => setAnswers((a) => ({ ...a, [n]: k }));

  const finish = (a: Answers) => {
    const r = scoreTest(t, a, mode, todayISO(), Math.round((Date.now() - started.current) / 60000));
    setResult(r); setStage('done'); stopAll(); scrollTo({ top: 0 });
    update((pp) => { (pp.toeic ??= []).push(r); addXp(pp, 150); });
  };
  const begin = () => { started.current = Date.now(); setStage(mode === 'reading' ? 'reading' : 'listening'); };
  const afterListening = () => (mode === 'listening' ? finish(latest.current) : setStage('reading'));
  const latest = useRef(answers); latest.current = answers;

  useEffect(() => {
    if (stage === 'intro' || stage === 'done') return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [stage]);

  if (stage === 'intro') return (
    <div className="tm">
      <h1 className="sb-page-h">{t.title}</h1>
      <p className="sb-page-sub">{MODE_TH[mode]}</p>
      <section className="pt-card">
        <ul className="pt-facts">
          {mode !== 'reading' && <li>🎧 เปิดเสียงให้ได้ยินชัด กดเริ่มแล้วเสียงจะเล่นยาวจนจบ Part 4 ห้ามปิดหน้านี้</li>}
          {mode !== 'listening' && <li>⏱️ Reading เริ่มจับเวลา {READING_MINUTES} นาทีทันทีที่เข้า Part 5</li>}
          <li>📵 ปิดแจ้งเตือนในเครื่อง ไม่เปิดพจนานุกรม ทำให้เหมือนสอบจริงที่สุด</li>
        </ul>
        <button className="sb-go pt-start" onClick={begin}><span>เริ่มสอบ</span><span className="sb-go-play" aria-hidden="true">▶</span></button>
      </section>
    </div>
  );
  if (stage === 'listening') return <Listening t={t} answers={answers} pick={pick} onEnd={afterListening} />;
  if (stage === 'reading') return <Reading t={t} answers={answers} pick={pick} onSubmit={() => finish(latest.current)} />;
  return <Results t={t} r={result!} answers={answers} />;
}

function radioKeyMove(e: ReactKeyboardEvent<HTMLButtonElement>, k: number, count: number, select: (next: number) => void) {
  let next = -1;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (k + 1) % count;
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (k - 1 + count) % count;
  if (next < 0) return;
  e.preventDefault();
  select(next);
  const buttons = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
  buttons?.[next]?.focus();
}

function Bubbles({ n, count, value, pick }: { n: number; count: number; value?: number; pick: (n: number, k: number) => void }) {
  return (
    <div className="tm-bubbles" role="radiogroup" aria-label={`ข้อ ${n}`}>
      <span className="tm-n">{n}</span>
      {LET.slice(0, count).map((l, k) => (
        <button
          key={l}
          role="radio"
          aria-checked={value === k}
          tabIndex={value === k || (value == null && k === 0) ? 0 : -1}
          className={value === k ? 'on' : ''}
          onClick={() => pick(n, k)}
          onKeyDown={(e) => radioKeyMove(e, k, count, (next) => pick(n, next))}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Listening({ t, answers, pick, onEnd }: { t: Test; answers: Answers; pick: (n: number, k: number) => void; onEnd: () => void }) {
  const script = useMemo(() => listeningScript(t), [t]);
  const [now, setNow] = useState(1);
  const [part, setPart] = useState(0);
  const [step, setStep] = useState(0);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    let alive = true;
    (async () => {
      for (let i = 0; i < script.length && alive; i++) {
        const s = script[i];
        setStep(i);
        if ('show' in s) setNow(s.show);
        else if ('part' in s) setPart(s.part);
        else if ('say' in s) { if (FAST) await new Promise((r) => setTimeout(r, 15)); else await speak(s.say[1], s.say[0] as never, { lang: 'en' }); if (!FAST) await new Promise((r) => setTimeout(r, 350)); }
        else { const ms = (FAST ? 0.02 : 1) * s.wait * 1000; setWait(s.wait); await new Promise((r) => setTimeout(r, ms)); setWait(0); }
      }
      if (alive) onEnd();
    })();
    return () => { alive = false; stopAll(); };
  }, [script]);

  const q = t.questions.find((x) => x.n === now);
  const block = q?.block;
  const setQs = block && (block.part === 3 || block.part === 4) ? t.questions.filter((x) => x.block === block) : q ? [q] : [];
  return (
    <div className="tm tm-run">
      <h1 className="sr">{t.title} — LISTENING</h1>
      <div className="tm-top"><b>LISTENING</b><span>{part >= 1 && part <= 4 ? PART_TH[part] : 'คำชี้แจง'}</span><span className="tm-live" aria-live="polite">{wait ? `⏳ เวลาตอบ ${wait} วินาที` : '🔊 กำลังเล่น'}</span></div>
      <div className="pt-bar" aria-hidden="true"><i style={{ width: `${(100 * step) / script.length}%` }} /></div>
      {part === 0 && <p className="pt-card">ฟังคำชี้แจงให้จบ ข้อ 1 จะเริ่มอัตโนมัติ</p>}
      {block?.part === 1 && <figure className="tm-photo"><img src={photo(t, block.n)} alt={`รูปข้อ ${block.n}`} /></figure>}
      {block?.part === 2 && <p className="pt-card tm-mark">Mark your answer on your answer sheet.</p>}
      {block && (block.part === 3 || block.part === 4) && (
        <section className="pt-card tm-set">
          {block.graphic && <GraphicView g={block.graphic} />}
          {setQs.map((x) => <div key={x.n} className={`tm-q ${x.n === now ? 'now' : ''}`}><p lang="en"><b>{x.n}.</b> {x.q}</p><ol className="tm-opts" lang="en">{x.options.map((o, k) => <li key={k}><span>({LET[k]})</span> {o}</li>)}</ol></div>)}
        </section>
      )}
      {part >= 1 && part <= 4 && (
        <section className="pt-card tm-sheet">
          <p className="small muted">กระดาษคำตอบ</p>
          {setQs.map((x) => <Bubbles key={x.n} n={x.n} count={x.options.length} value={answers[x.n]} pick={pick} />)}
        </section>
      )}
    </div>
  );
}

function GraphicView({ g }: { g: NonNullable<Extract<Block, { part: 3 | 4 }>['graphic']> }) {
  return (
    <figure className="tm-graphic">
      {g.title && <figcaption>{g.title}</figcaption>}
      {g.kind === 'table'
        ? <div className="table-scroll"><table><thead><tr>{g.rows[0].map((c, i) => <th key={i}>{c}</th>)}</tr></thead><tbody>{g.rows.slice(1).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>
        : <ul>{g.rows.map((r, i) => <li key={i}>{r.join(' — ')}</li>)}</ul>}
    </figure>
  );
}

function Reading({ t, answers, pick, onSubmit }: { t: Test; answers: Answers; pick: (n: number, k: number) => void; onSubmit: () => void }) {
  const blocks = useMemo(() => t.blocks.filter((b) => b.part >= 5).sort((a, b) => firstN(t, a) - firstN(t, b)), [t]);
  const [i, setI] = useState(0);
  const [flag, setFlag] = useState<Record<number, boolean>>({});
  const [left, setLeft] = useState(READING_MINUTES * 60);
  const [sheet, setSheet] = useState(false);
  const end = useRef(Date.now() + READING_MINUTES * 60000 * (FAST ? 0.01 : 1));
  const submitted = useRef(false);
  const submit = () => { if (!submitted.current) { submitted.current = true; onSubmit(); } };
  useEffect(() => {
    const iv = setInterval(() => { const s = Math.max(0, Math.round((end.current - Date.now()) / 1000)); setLeft(s); if (!s) submit(); }, 1000);
    return () => clearInterval(iv);
  }, []);
  useEffect(() => { scrollTo({ top: 0 }); }, [i]);
  const b = blocks[i];
  const qs = t.questions.filter((q) => q.block === b);
  const readingQs = t.questions.filter((q) => q.part >= 5);
  const goTo = (n: number) => { const k = blocks.findIndex((x) => t.questions.some((q) => q.block === x && q.n === n)); if (k >= 0) { setI(k); setSheet(false); } };
  const done = readingQs.filter((q) => answers[q.n] != null).length;
  return (
    <div className="tm tm-run tm-reading">
      <h1 className="sr">{t.title} — READING</h1>
      <div className="tm-top">
        <b>READING</b><span>{PART_TH[b.part]}</span>
        <span className={`tm-clock ${left < 300 ? 'low' : ''}`} role="timer" aria-label="เวลาที่เหลือ">⏱️ {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>
        <button aria-expanded={sheet} aria-label={`กระดาษคำตอบ ตอบแล้ว ${done} จาก 100 ข้อ`} onClick={() => setSheet(!sheet)}>📋 {done}/100</button>
      </div>
      {sheet && (
        <section className="pt-card tm-grid" aria-label="กระดาษคำตอบ">
          {readingQs.map((q) => (
            <button
              key={q.n}
              className={`${answers[q.n] != null ? 'ans' : ''} ${flag[q.n] ? 'flag' : ''}`}
              aria-label={`ข้อ ${q.n}${answers[q.n] != null ? ` ตอบ ${LET[answers[q.n]]}` : ' ยังไม่ตอบ'}${flag[q.n] ? ' ทำเครื่องหมายไว้' : ''}`}
              onClick={() => goTo(q.n)}
            >
              {q.n}{answers[q.n] != null ? LET[answers[q.n]] : ''}
            </button>
          ))}
        </section>
      )}
      <div className="tm-page">
        <section className="pt-card tm-text">
          {b.part === 5 && <p className="tm-p5" lang="en">{b.q}</p>}
          {b.part === 6 && <><h3 lang="en">{b.title}</h3><p className="tm-passage" lang="en">{b.text}</p></>}
          {b.part === 7 && b.texts.map((x, k) => <article key={k} className="tm-doc"><small>{x.kind}</small><h3 lang="en">{x.title}</h3><p className="tm-passage" lang="en">{x.body}</p></article>)}
        </section>
        <section className="pt-card tm-qs">
          {qs.map((q) => (
            <div key={q.n} className="tm-q">
              <p lang="en"><b>{q.n}.</b> {q.part === 5 ? '' : q.q ?? ''} <button className={`link tm-flag ${flag[q.n] ? 'on' : ''}`} onClick={() => setFlag((f) => ({ ...f, [q.n]: !f[q.n] }))}>{flag[q.n] ? '🚩 ทำเครื่องหมายไว้' : '🏳️ กลับมาดูทีหลัง'}</button></p>
              <div className="tm-choices" role="radiogroup" aria-label={`ข้อ ${q.n}`}>
                {q.options.map((o, k) => (
                  <button
                    key={k}
                    role="radio"
                    aria-checked={answers[q.n] === k}
                    tabIndex={answers[q.n] === k || (answers[q.n] == null && k === 0) ? 0 : -1}
                    className={answers[q.n] === k ? 'on' : ''}
                    onClick={() => pick(q.n, k)}
                    onKeyDown={(e) => radioKeyMove(e, k, q.options.length, (next) => pick(q.n, next))}
                    lang="en"
                  >
                    <span>({LET[k]})</span> {o}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>
      <div className="pt-row tm-nav">
        <button disabled={i === 0} onClick={() => setI(i - 1)}>← ก่อนหน้า</button>
        {i < blocks.length - 1 ? <button className="primary" onClick={() => setI(i + 1)}>ถัดไป →</button>
          : <button className="primary" onClick={() => { if (confirm(`ส่งคำตอบ? ตอบไปแล้ว ${done} จาก 100 ข้อ`)) submit(); }}>ส่งคำตอบ</button>}
      </div>
    </div>
  );
}
const firstN = (t: Test, b: Block) => Math.min(...t.questions.filter((q) => q.block === b).map((q) => q.n));

function Results({ t, r, answers }: { t: Test; r: ToeicResult; answers: Answers }) {
  const [onlyWrong, setOnlyWrong] = useState(true);
  const qs = t.questions.filter((q) => (r.mode === 'listening' ? q.part <= 4 : r.mode === 'reading' ? q.part >= 5 : true));
  const shown = onlyWrong ? qs.filter((q) => answers[q.n] !== q.answer) : qs;
  return (
    <div className="tm">
      <section className="pt-card pt-result big tm-score">
        <p className="pt-result-h">{t.title} · {r.date} · {r.minutes} นาที</p>
        <div className="tm-scores">
          {r.listening != null && <span><small>Listening</small><b>{r.listening}</b><small>/ 495</small></span>}
          {r.reading != null && <span><small>Reading</small><b>{r.reading}</b><small>/ 495</small></span>}
          {r.total != null && <span className="tm-total"><small>รวม</small><b>{r.total}</b><small>/ 990</small></span>}
        </div>
        <ul className="pt-skills">
          {Object.entries(r.parts).map(([p, [c, n]]) => <li key={p}><span>{PART_TH[+p]}</span><i><b style={{ width: `${(100 * c) / n}%` }} /></i><small>{c}/{n}</small></li>)}
        </ul>
        <p className="small muted">คะแนนเป็นค่าประมาณจากจำนวนข้อที่ถูก · ได้ +150 XP และอาหารชุดใหญ่ 🍱 ให้สัตว์เลี้ยง</p>
      </section>
      <section className="pt-card tm-review">
        <h2>ทบทวนข้อสอบ <label className="small"><input type="checkbox" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} /> เฉพาะข้อที่ผิด ({qs.filter((q) => answers[q.n] !== q.answer).length})</label></h2>
        <ol>{shown.map((q) => <ReviewItem key={q.n} t={t} q={q} a={answers[q.n]} />)}</ol>
      </section>
      <div className="pt-row"><button onClick={() => go('/toeic')}>← กลับหน้าข้อสอบ</button><button className="primary" onClick={() => go('/')}>ไปเรียนวันนี้</button></div>
    </div>
  );
}

function ReviewItem({ t, q, a }: { t: Test; q: Question; a?: number }) {
  const b = q.block;
  const ok = a === q.answer;
  const opt = (k: number) => (b.part === 1 ? b.statements[k][1] : b.part === 2 ? b.responses[k][1] : q.options[k]);
  return (
    <li className={`tm-rev ${ok ? 'ok' : 'no'}`}>
      <p><b>{q.n}.</b> <span className="tm-tag">{PART_TH[q.part]}</span> {ok ? '✅' : a == null ? '⬜ ไม่ได้ตอบ' : `❌ ตอบ (${LET[a]})`}</p>
      {b.part === 1 && <img className="tm-rev-img" src={photo(t, b.n)} alt="" loading="lazy" />}
      {b.part === 2 && <p lang="en">🗣️ {b.q[1]}</p>}
      {q.q && q.part !== 5 && <p lang="en">{q.q}</p>}
      {q.part === 5 && <p lang="en">{(b as Extract<Block, { part: 5 }>).q}</p>}
      <ol className="tm-opts" lang="en">{q.options.map((_, k) => <li key={k} className={k === q.answer ? 'key' : k === a ? 'mine' : ''}><span>({LET[k]})</span> {opt(k)}</li>)}</ol>
      <p className="tm-why">💡 {q.why_th}</p>
      {(b.part === 3 || b.part === 4) && q.n === b.n[0] && <details><summary>บทพูด</summary><p lang="en" className="tm-passage">{b.lines.map(([, x]) => x).join('\n')}</p></details>}
    </li>
  );
}
