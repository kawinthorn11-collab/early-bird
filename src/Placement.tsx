// The placement test page, the result card, and the avatar picker.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useStore, addXp } from './store';
import { CAN_DO, ITEMS, LEVELS, SKILLS, SKILL_TH, TEST_LENGTH, nextItem, resultOf, type Item, type PlacementResult, type Response } from './placementTest';
import { AVATARS, avatarSrc } from './avatars';
import { speak, stopAll } from './audio';
import { todayISO } from './dates';
import { go } from './ui';

const MAX_PLAYS = 2;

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

export function PlacementPage() {
  const { p, update } = useStore();
  const [stage, setStage] = useState<'intro' | 'test' | 'done'>('intro');
  const [rs, setRs] = useState<Response[]>([]);
  const [item, setItem] = useState<Item | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const started = useRef(0);
  const [result, setResult] = useState<PlacementResult | null>(null);
  const last = p.placement?.at(-1);

  const start = () => { started.current = Date.now(); setRs([]); setPick(null); setItem(nextItem([])); setStage('test'); };
  const submit = () => {
    if (!item || pick == null) return;
    const next = [...rs, { id: item.id, ok: pick === item.answer }];
    setRs(next); setPick(null);
    const n = nextItem(next);
    if (n) { setItem(n); return; }
    const r = resultOf(next, todayISO(), Math.max(1, Math.round((Date.now() - started.current) / 60000)));
    setResult(r); setStage('done');
    update((pp) => { if (!pp.placement?.length) addXp(pp, 100); (pp.placement ??= []).push(r); });
  };
  useEffect(() => { if (stage === 'test') { scrollTo({ top: 0 }); stopAll(); } }, [item?.id]);

  if (stage === 'intro') return (
    <div className="pt">
      <h1 className="sb-page-h">แบบทดสอบวัดระดับภาษาอังกฤษ</h1>
      <p className="sb-page-sub">ข้อสอบปรับความยากตามคำตอบ ตอบถูกข้อต่อไปจะยากขึ้น ตอบผิดจะง่ายลง แบบเดียวกับ EF SET</p>
      <section className="pt-card">
        <ul className="pt-facts">
          <li>📝 <b>{TEST_LENGTH} ข้อ</b> ใช้เวลาประมาณ 25–35 นาที</li>
          <li>🧩 ไวยากรณ์ · 🔤 คำศัพท์ · 📖 การอ่าน · 🎧 การฟัง สลับกันทีละข้อ</li>
          <li>🎧 ข้อฟังเปิดได้ {MAX_PLAYS} ครั้ง ใส่หูฟังและหาที่เงียบ ๆ</li>
          <li>⛔ ย้อนกลับไปแก้ข้อเก่าไม่ได้ ถ้าไม่รู้ให้เดาดีกว่าเว้น</li>
          <li>🏅 ได้คะแนน 0–100 พร้อมระดับ A1–C2 เก็บเป็นผลงานในบัญชีของคุณ</li>
        </ul>
        <button className="sb-go pt-start" onClick={start}><span>เริ่มทำแบบทดสอบ</span><span className="sb-go-play" aria-hidden="true">▶</span></button>
        <p className="small muted">ข้อสอบชุดนี้เราเขียนขึ้นเองทั้งหมด ใช้ช่วงคะแนนแบบเดียวกับ EF SET แต่ไม่ใช่ผลสอบทางการ ใช้ยื่นแทนใบรับรองไม่ได้</p>
      </section>
      {last && <ResultCard r={last} title="ผลครั้งล่าสุด" />}
    </div>
  );

  if (stage === 'done' && result) return (
    <div className="pt">
      <ResultCard r={result} title="ผลการทดสอบของคุณ" big />
      <Review rs={rs} />
      <div className="pt-row"><button onClick={() => go('/')}>ไปเรียนวันนี้ →</button><button className="link" onClick={start}>ทำใหม่อีกครั้ง</button></div>
    </div>
  );

  if (!item) return <p className="center pad">ยังไม่มีข้อสอบ</p>;
  return (
    <div className="pt pt-test">
      <h1 className="sr">แบบทดสอบวัดระดับภาษาอังกฤษ · ข้อ {rs.length + 1} จาก {TEST_LENGTH}</h1>
      <div className="pt-top">
        <span>ข้อ {rs.length + 1} / {TEST_LENGTH}</span>
        <span className="pt-skill">{SKILL_TH[item.skill]}</span>
      </div>
      <div className="pt-bar" aria-hidden="true"><i style={{ width: `${(100 * rs.length) / TEST_LENGTH}%` }} /></div>
      <section className="pt-card pt-q" key={item.id}>
        {item.passage && <div className="pt-passage" lang="en">{item.passage}</div>}
        {item.audio && <Listen key={item.id} lines={item.audio} />}
        <p className="pt-stem" lang="en">{item.q}</p>
        <div className="pt-opts" role="radiogroup" aria-label="ตัวเลือก">
          {item.options.map((o, k) => (
            <button
              key={k}
              role="radio"
              aria-checked={pick === k}
              tabIndex={pick === k || (pick == null && k === 0) ? 0 : -1}
              className={`pt-opt ${pick === k ? 'on' : ''}`}
              onClick={() => setPick(k)}
              onKeyDown={(e) => radioKeyMove(e, k, item.options.length, setPick)}
              lang="en"
            >
              <span className="pt-letter" aria-hidden="true">{'ABCD'[k]}</span>{o}
            </button>
          ))}
        </div>
        <button className="pt-next" disabled={pick == null} onClick={submit}>{rs.length + 1 === TEST_LENGTH ? 'ส่งคำตอบและดูผล' : 'ข้อต่อไป →'}</button>
      </section>
    </div>
  );
}

function Listen({ lines }: { lines: [string, string][] }) {
  const [plays, setPlays] = useState(0);
  const [on, setOn] = useState(false);
  const run = useRef(0);
  useEffect(() => () => { run.current++; stopAll(); }, []);
  const play = async () => {
    const id = ++run.current; setOn(true); setPlays((n) => n + 1);
    for (const [v, x] of lines) { if (run.current !== id) return; await speak(x, v as never, { lang: 'en' }); await new Promise((r) => setTimeout(r, 400)); }
    if (run.current === id) setOn(false);
  };
  return (
    <div className="pt-listen">
      <button className="primary" disabled={on || plays >= MAX_PLAYS} onClick={play}>{on ? '🔊 กำลังเล่น…' : plays ? `🔁 ฟังอีกครั้ง (เหลือ ${MAX_PLAYS - plays})` : '▶ ฟังเสียง'}</button>
      <span className="small muted">{plays >= MAX_PLAYS && !on ? 'ฟังครบแล้ว เลือกคำตอบได้เลย' : `ฟังได้ ${MAX_PLAYS} ครั้ง`}</span>
    </div>
  );
}

export function ResultCard({ r, title, big }: { r: PlacementResult; title: string; big?: boolean }) {
  return (
    <section className={`pt-card pt-result ${big ? 'big' : ''}`} aria-label={title}>
      <p className="pt-result-h">{title} <span className="small muted">· {r.date} · {r.n} ข้อ · {r.minutes} นาที</span></p>
      <div className="pt-result-main">
        <span className={`pt-level lv-${r.level}`}>{r.level}</span>
        <span className="pt-score"><b>{r.score}</b><small>/ 100</small></span>
      </div>
      <ol className="pt-scale" aria-hidden="true">{LEVELS.map((l) => <li key={l} className={l === r.level ? 'on' : ''}>{l}</li>)}</ol>
      <p className="pt-cando">{CAN_DO[r.level]}</p>
      <ul className="pt-skills">
        {SKILLS.map((s) => <li key={s}><span>{SKILL_TH[s]}</span><i><b style={{ width: `${r.skills[s]}%` }} /></i><small>{r.skills[s]}</small></li>)}
      </ul>
    </section>
  );
}

function Review({ rs }: { rs: Response[] }) {
  const wrong = useMemo(() => rs.filter((r) => !r.ok).map((r) => ITEMS.find((i) => i.id === r.id)!), [rs]);
  if (!wrong.length) return <p className="pt-card">🎉 ตอบถูกทุกข้อ</p>;
  return (
    <details className="pt-card pt-review">
      <summary>ดูข้อที่ตอบผิด {wrong.length} ข้อ พร้อมเฉลย</summary>
      <ol>{wrong.map((i) => <li key={i.id}><p lang="en">{i.q}</p><p>✅ <b lang="en">{i.options[i.answer]}</b> · {i.why_th}</p></li>)}</ol>
    </details>
  );
}

export function AvatarPicker() {
  const { s, setSettings } = useStore();
  const activeIdx = Math.max(0, AVATARS.findIndex(([id]) => s.avatar === id));
  return (
    <div className="av-grid" role="radiogroup" aria-label="เลือกอวาตาร์">
      {AVATARS.map(([id, th], k) => (
        <button
          key={id}
          role="radio"
          aria-checked={s.avatar === id}
          tabIndex={k === activeIdx ? 0 : -1}
          className={`av ${s.avatar === id ? 'on' : ''}`}
          onClick={() => setSettings({ avatar: id })}
          onKeyDown={(e) => radioKeyMove(e, k, AVATARS.length, (next) => setSettings({ avatar: AVATARS[next][0] }))}
          title={th}
        >
          <img src={avatarSrc(id)!} alt="" width={84} height={84} loading="lazy" /><small>{th}</small>
        </button>
      ))}
    </div>
  );
}
