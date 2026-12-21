import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { episodeById, stepsOf, exampleVoice, asMCQ, TRACKS, type Episode, type Scene, type Step } from './b2';
import { speak, stopAll, sfx, asset, type Voice } from './audio';
import { QuestionCard } from './Quiz';
import { CourseStage } from './CourseStage';
import { courseDraft, freshRun, saveRun, stepTo } from './courseProgress';
import { useStore, addXp, markDone, DAY } from './store';
import { Back, Card, Icon, celebrate, go, rich, scrollStudy } from './ui';
import { CountUp, reducedMotion } from './motion';
import { picsOf, marco, type Pic } from './pics';
import { PATH, ICON, weekRoute, stageTitle } from './path';
import { FREE_DAYS, useSignedIn } from './membership';
import { LoginGate, NotionAfterLesson } from './Account';
import { FoodEarned } from './Pet';
import { DISH } from './petCare';
import type { LogEntry } from './notion';
import { studyStreak } from './streak';
const TILT = [-4, 3, -2.5, 5, -3.5, 2];
import { todayISO } from './dates';

const words = new Intl.Segmenter('th', { granularity: 'word' });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const RATES = [0.85, 1, 1.15];

/** Caption that lights up word by word over the clip's real duration (karaoke style). */
function Caption({ step, dur, paused }: { step: Step; dur: number; paused: boolean }) {
  const parts = useMemo(() => {
    let at = 0;
    return Array.from(words.segment(step.t), (s) => { const p = { w: s.segment, at: at / step.t.length }; at += s.segment.length; return p; });
  }, [step.t]);
  return (
    <div className={`ep-cap ${paused ? 'paused' : ''}`} style={{ '--dur': `${dur}s` } as CSSProperties} lang={step.lang}>
      <p>{parts.map((p, i) => <span key={i} style={{ '--at': p.at } as CSSProperties}>{p.w}</span>)}</p>
      {step.sub && <small>{step.sub}</small>}
    </div>
  );
}

type Ask = { pick: number | null; onPick?: (i: number) => void };
function SceneView({ s, reveal, step, ask }: { s: Scene; reveal: number; step?: Step; ask?: Ask }) {
  const st = (i: number) => ({ '--i': i } as CSSProperties);
  const on = (i: number) => (i < reveal ? `on${i === reveal - 1 ? ' now' : ''}` : '');
  let body: ReactNode = null;
  switch (s.k) {
    case 'title':
      body = <div className="sv-title">
        <h2>{s.big.split(' ').map((w, i) => <span key={i} className={`cut c${i % 4}`} style={st(i)}>{w}</span>)}</h2>
        {s.sub && <p>{s.sub}</p>}
      </div>; break;
    case 'points':
      body = <ul className="sv-points">{s.items.map((t, i) => <li key={i} className={on(i)} style={st(i)}><b>{i + 1}</b><span>{rich(t)}</span></li>)}</ul>; break;
    case 'formula':
      body = <div className="sv-formula">{s.rows.map(([l, f], i) => (
        <div key={i} className={`frow ${on(i)}`} style={st(i)}><span className="flabel">{l}</span>
          <span className="fchips">{f.split(' ').map((c, j) => <i key={j} className={/^[+→=]$/.test(c) ? 'op' : ''} style={st(j)}>{c}</i>)}</span></div>))}</div>; break;
    case 'examples':
      body = <ol className="sv-ex">{s.items.map(([en, th], i) => (
        <li key={i} className={`${on(i)} ${i === reveal - 1 ? 'now' : ''}`} style={st(i)}><span lang="en">{rich(en)}</span><small>{th}</small></li>))}</ol>; break;
    case 'timeline':
      body = <div className="sv-time">
        <svg viewBox="0 0 400 120" aria-hidden="true">
          <line className="axis" x1="10" y1="70" x2="390" y2="70" pathLength={1} />
          <path className="arrow" d="M380 62 L392 70 L380 78" />
          <line className="now" x1="244" y1="40" x2="244" y2="100" />
          <text x="244" y="114" textAnchor="middle" className="now-t">NOW</text>
          {s.marks.map((m, i) => { const x = 10 + m.at * 3.8; const x2 = m.to != null ? 10 + m.to * 3.8 : x; return (
            <g key={i} className={`mark ${on(i)}`} style={st(i)}>
              {m.to != null ? <rect x={x} y={62} width={x2 - x} height={16} rx={8} /> : <circle cx={x} cy={70} r={9} />}
              <text x={(x + x2) / 2} y={i % 2 ? 104 : 44} textAnchor="middle">{m.label}</text>
            </g>); })}
        </svg>
      </div>; break;
    case 'compare':
      body = <div className="sv-cmp">{[s.a, s.b].map((c, i) => (
        <div key={i} className={`col ${on(i)}`} style={st(i)}><h3>{c.title}</h3><ul>{c.items.map((t, j) => <li key={j} style={st(j)}>{rich(t)}</li>)}</ul></div>))}</div>; break;
    case 'fix':
      body = <ul className="sv-fix">{s.items.map(([w, r, why], i) => (
        <li key={i} className={on(i)} style={st(i)}><span className="wrong" lang="en">{w}</span><span className="right" lang="en">{rich(r)}</span><small>{why}</small></li>))}</ul>; break;
    case 'dialogue':
      body = <div className="sv-chat">{s.turns.slice(0, Math.max(reveal, 0)).slice(-4).map(([who, en, th], i, arr) => (
        <div key={`${reveal}-${i}`} className={`bub ${who % 2 ? 'r' : 'l'} ${i === arr.length - 1 ? 'new' : ''}`}>
          <b>{s.cast[who].name}</b><span lang="en">{en}</span><small>{th}</small></div>))}
        {reveal === 0 && <div className="cast">{s.cast.map((c, i) => <span key={i} style={st(i)}>{c.name}</span>)}</div>}
      </div>; break;
    case 'chart': {
      const max = Math.max(...s.series.flatMap((x) => x.data)) * 1.1;
      const W = 360, H = 150, n = s.labels.length, bw = W / n;
      body = <div className="sv-chart">
        <svg viewBox={`0 0 ${W + 40} ${H + 40}`} role="img" aria-label={s.head}>
          <line className="axis" x1="30" y1={H + 5} x2={W + 35} y2={H + 5} />
          {s.labels.map((l, i) => <text key={l} x={30 + bw * i + bw / 2} y={H + 24} textAnchor="middle">{l}</text>)}
          {s.kind === 'bar' ? s.series.map((ser, k) => ser.data.map((d, i) => { const w = (bw - 10) / s.series.length; const h = (d / max) * H; return (
            <rect key={`${k}-${i}`} className={`bar s${k}`} style={st(i + k)} x={35 + bw * i + w * k} y={H + 5 - h} width={w - 2} height={h} />); }))
            : s.series.map((ser, k) => <polyline key={k} className={`ln s${k}`} pathLength={1} fill="none"
              points={ser.data.map((d, i) => `${30 + bw * i + bw / 2},${H + 5 - (d / max) * H}`).join(' ')} />)}
        </svg>
        <div className="legend">{s.series.map((x, k) => <span key={k} className={`s${k}`}>{x.name}</span>)}{s.unit && <em>{s.unit}</em>}</div>
      </div>; break;
    }
    case 'exam':
      body = <div className="sv-exam"><p lang="en">{rich(s.q.replace(/___/g, '_____'))}</p>
        <ol>{s.o.map((o, i) => <li key={i} className={reveal ? (i === s.a ? 'right' : i === ask?.pick ? 'miss' : 'dim') : i === ask?.pick ? 'picked' : ''} style={st(i)} lang="en">
          {ask?.onPick ? <button className="exam-opt" onClick={() => ask.onPick!(i)}>{o}</button> : o}</li>)}</ol>
        {ask?.onPick && <p className="exam-ask">ตาคุณแล้ว · แตะคำตอบ</p>}
        {reveal > 0 && ask?.pick != null && <b className={`exam-verdict ${ask.pick === s.a ? 'ok' : 'no'}`}>{ask.pick === s.a ? 'ถูกต้อง!' : 'เกือบแล้ว'}</b>}
        {reveal > 0 && <small className="why">{s.why}</small>}</div>; break;
    case 'tip':
      body = <div className="sv-tip"><span aria-hidden="true">!</span><p>{rich(s.text)}</p></div>; break;
  }
  return <div className={`sv k-${s.k}`} data-who={step?.who}>{s.head && <div className="sv-head">{s.head}</div>}{body}</div>;
}

/** The YouTube-style player: one stage, scenes in order, a voice line per step, chapters, speed and captions. */
export function EpisodePlayer({ ep, onEnd, pauseId }: { ep: Episode; onEnd?: () => void; pauseId?:number }) {
  const steps = useMemo(() => stepsOf(ep), [ep]);
  // playFrom runs across renders, so it reads the latest steps and speed from refs
  const live = useRef({ steps, rate: 1 });
  live.current.steps = steps;
  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [rate, setRate] = useState(1);
  const [cc, setCc] = useState(true);
  const [focus, setFocus] = useState(false);
  const [dur, setDur] = useState(4);
  // in-clip exam: the clip stops before the answer so the learner commits to one first (retrieval beats re-reading)
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [asking, setAsking] = useState(false);
  const answer = useRef<(i: number) => void>(() => {});
  const picked = useRef<Record<number, number>>({});
  const run = useRef(0);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => () => { run.current++; stopAll(); }, []);

  async function playFrom(from: number) {
    const id = ++run.current;
    setPlaying(true); setStarted(true);
    for (let i = from; i < live.current.steps.length; i++) {
      if (run.current !== id) return;
      const { steps: st, rate: r } = live.current;
      const s = st[i];
      const sc = ep.scenes[s.scene];
      // ask as soon as the question shows, before Liam's explanation narrows the options
      if (sc.k === 'exam' && st[i - 1]?.scene !== s.scene && picked.current[s.scene] == null) {
        setK(i); setAsking(true);
        const pick = await new Promise<number>((ok) => { answer.current = ok; });
        if (run.current !== id) return;
        picked.current[s.scene] = pick; setAsking(false); setPicks({ ...picked.current }); sfx('tap');
      }
      if (sc.k === 'exam' && s.reveal === 1 && picked.current[s.scene] != null) sfx(picked.current[s.scene] === sc.a ? 'ok' : 'no');
      setK(i); setDur(Math.max(1.5, s.t.length / (s.lang === 'th' ? 13 : 14) / r));
      await speak(s.t, s.v, { lang: s.lang, rate: r, alt: s.alt, onStart: (d) => run.current === id && isFinite(d) && setDur(d) });
      if (run.current !== id) return;
      await wait(st[i + 1]?.scene !== s.scene ? 700 : 260);
    }
    if (run.current !== id) return;
    setPlaying(false); setK(steps.length - 1); sfx('win'); onEnd?.();
  }
  const pause = () => { run.current++; stopAll(); setPlaying(false); setAsking(false); };
  useEffect(() => { if (pauseId) pause(); }, [pauseId]);
  const jumpScene = (scene: number) => { const i = steps.findIndex((s) => s.scene === scene); if (i >= 0) { pause(); setK(i); setStarted(true); playFrom(i); } };
  const step = steps[k];
  const scene = ep.scenes[step.scene];
  const pics = useMemo(() => picsOf(ep.id), [ep.id]);
  const pic = pics.length ? pics[step.scene % pics.length] : undefined;
  const chapters = ep.scenes.map((s, i) => ({ i, name: s.head ?? (s.k === 'title' ? 'เริ่ม' : `ฉาก ${i + 1}`), at: steps.findIndex((x) => x.scene === i) / steps.length }));

  // keep the scene and Marco above the caption, and shrink a scene that is taller than the room left
  useLayoutEffect(() => {
    const st = stage.current; const sv = st?.querySelector<HTMLElement>('.ep-scene .sv');
    if (!st || !sv) return;
    st.style.setProperty('--cap', `${st.querySelector<HTMLElement>('.ep-cap')?.offsetHeight ?? 0}px`);
    sv.style.zoom = '1';
    const fit = sv.clientHeight / sv.scrollHeight;
    if (fit < 1) sv.style.zoom = String(Math.max(0.55, fit - 0.02));
  }, [k, cc, started, asking, step.scene]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, button')) return;
      if (e.key === ' ') { e.preventDefault(); playing ? pause() : playFrom(k); }
      if (e.key === 'ArrowRight') jumpScene(Math.min(ep.scenes.length - 1, step.scene + 1));
      if (e.key === 'ArrowLeft') jumpScene(Math.max(0, step.scene - 1));
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  });

  return (
    <div className={`ep-player t-${ep.track} ${reducedMotion() ? 'still' : ''}`}>
      <div className="ep-stage" ref={stage}>
        <div className="ep-bg" aria-hidden="true"><i /><i /><i /></div>
        <div className="ep-badge">{TRACKS[ep.track].en} · {ep.level} · Week {ep.week}</div>
        <div className={`ep-scene ${pic ? 'has-pic' : ''} ${scene.k === 'title' ? 'is-title' : ''}`} key={`s${step.scene}`} style={{ '--tilt': `${TILT[step.scene % TILT.length]}deg` } as CSSProperties}>
          {pic && <figure className="ep-photo"><span className="tape t1" /><span className="tape t2" /><img src={asset(pic.file)} alt="" loading="lazy" /></figure>}
          <SceneView s={scene} reveal={started ? step.reveal : 0} step={step}
            ask={scene.k === 'exam' ? { pick: picks[step.scene] ?? null, onPick: asking ? (i) => answer.current(i) : undefined } : undefined} /></div>
        <div className={`ep-host ${playing && step.v === 'liam' ? 'talk' : ''}`} key={`h${k}`}>
          <img src={marco(!started ? 'calm' : scene.k === 'exam' ? 'think' : scene.k === 'tip' || scene.k === 'fix' || scene.k === 'title' ? 'wow' : 'talk')} alt="Marco" width={110} />
        </div>
        {cc && started && !asking && <Caption key={`c${k}`} step={step} dur={dur} paused={!playing} />}
        {!playing && <button className="ep-big" onClick={() => playFrom(started && k < steps.length - 1 ? k : 0)} aria-label={started ? 'เล่นต่อ' : 'เล่น'}>
          <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor" /></svg>
          <span>{!started ? 'เล่นตอนนี้' : k >= steps.length - 1 ? 'ดูอีกรอบ' : 'เล่นต่อ'}</span></button>}
        {!playing && !started && !focus && <button className="ep-focus-btn" onClick={() => setFocus(true)}>โฟกัส 60 วินาทีก่อนเริ่ม</button>}
        {focus && <FocusIntro ep={ep} onDone={() => { setFocus(false); playFrom(0); }} />}
      </div>
      <div className="ep-bar" role="slider" aria-label="ตำแหน่งในตอน" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={k + 1}>
        <div className="ep-fill" style={{ transform: `scaleX(${(k + (playing ? 1 : 0)) / steps.length})` }} />
        {chapters.map((c) => <button key={c.i} className="ep-tick" style={{ left: `${c.at * 100}%` }} title={c.name} aria-label={`ไปที่ ${c.name}`} onClick={() => jumpScene(c.i)} />)}
      </div>
      <div className="ep-ctrl">
        <button onClick={() => jumpScene(Math.max(0, step.scene - 1))} aria-label="ฉากก่อนหน้า"><Icon name="prev" /></button>
        <button className="primary" onClick={() => (playing ? pause() : playFrom(k >= steps.length - 1 ? 0 : k))}>{playing ? <><Icon name="pause" />หยุด</> : <><Icon name="play" />เล่น</>}</button>
        <button onClick={() => jumpScene(Math.min(ep.scenes.length - 1, step.scene + 1))} aria-label="ฉากถัดไป"><Icon name="next" /></button>
        <span className="ep-pos">{step.scene + 1}/{ep.scenes.length}</span>
        <span className="sp" />
        <button className="ghost" onClick={() => { const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; setRate(r); live.current.rate = r; if (playing) { pause(); setTimeout(() => playFrom(k)); } }} aria-label="ความเร็ว">{rate}×</button>
        <button className={`ghost ${cc ? 'on' : ''}`} aria-pressed={cc} onClick={() => setCc(!cc)}>CC</button>
        <button className="ghost" aria-label="เต็มจอ" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen?.())}><Icon name="expand" /></button>
      </div>
      <details className="ep-chapters">
        <summary>บทในตอนนี้ ({ep.scenes.length})</summary>
        <ol>{chapters.map((c) => <li key={c.i}><button className={`link ${c.i === step.scene ? 'now' : ''}`} onClick={() => jumpScene(c.i)}>{c.name}</button></li>)}</ol>
      </details>
    </div>
  );
}

/** Every English line of the episode with normal and slow playback, for shadowing (listen, then say it the same way). */
function ShadowList({ ep }: { ep: Episode }) {
  const [now, setNow] = useState<string | null>(null);
  const lines: { en: string; th: string; v: Voice; alt?: Voice }[] = ep.scenes.flatMap((sc) =>
    sc.k === 'examples' ? sc.items.map(([en, th]) => ({ en: en.replace(/\*\*/g, ''), th, v: exampleVoice(sc)[0], alt: exampleVoice(sc)[1] }))
      : sc.k === 'dialogue' ? sc.turns.map(([who, en, th]) => ({ en, th, v: sc.cast[who].v })) : []);
  if (!lines.length) return null;
  const play = async (l: (typeof lines)[number], slow: boolean) => {
    setNow(l.en + slow); await speak(l.en, l.v, { lang: 'en', slow, alt: l.alt }); setNow(null);
  };
  return (
    <details className="card shadow-list">
      <summary><b>ฝึกพูดตาม ({lines.length} ประโยค)</b> <span className="muted small">ฟัง → หยุด → พูดตามให้ทำนองเสียงเหมือนกัน</span></summary>
      <ol>{lines.map((l, i) => (
        <li key={i} className={now?.startsWith(l.en) ? 'now' : ''}>
          <span><span lang="en">{l.en}</span><small className="muted">{l.th}</small></span>
          <span className="sl-btns"><button className="ghost" aria-label="ฟัง" onClick={() => play(l, false)}><Icon name="play" /></button><button className="ghost" aria-label="ฟังช้า" onClick={() => play(l, true)}>ช้า</button></span>
        </li>))}</ol>
    </details>
  );
}

/** Creative Commons requires naming each photo's author and license. */
function PicCredits({ id }: { id: string }) {
  const list = picsOf(id).filter((x) => x.license !== 'AI');
  if (!list.length) return null;
  return (
    <details className="pic-credits small muted">
      <summary>เครดิตภาพประกอบ ({list.length})</summary>
      <ul>{list.map((p) => <li key={p.file}><a href={p.page} target="_blank" rel="noopener noreferrer">{p.title}</a> โดย {p.creator} · {p.license}</li>)}</ul>
    </details>
  );
}

/** 60-second settle-in: slow breathing, an intention, and a preview of the chapters, then the clip starts. */
function FocusIntro({ ep, onDone }: { ep: Episode; onDone: () => void }) {
  const BREATHS = 4, IN = 4, OUT = 6;
  const total = BREATHS * (IN + OUT) + 12;
  const [t, setT] = useState(0);
  useEffect(() => { const id = setInterval(() => setT((x) => x + 1), 1000); return () => clearInterval(id); }, []);
  useEffect(() => { if (t >= total) onDone(); }, [t]);
  const breathing = t < BREATHS * (IN + OUT);
  const inCycle = t % (IN + OUT);
  const inhale = inCycle < IN;
  return (
    <div className="ep-focus" role="dialog" aria-label="โฟกัสก่อนเริ่ม">
      <img className="focus-marco" src={marco('calm')} alt="" />
      {breathing ? <>
        <div className={`fbreath ${inhale ? 'in' : 'out'}`} style={{ '--d': `${inhale ? IN : OUT}s` } as CSSProperties} key={Math.floor(t / (IN + OUT)) * 2 + (inhale ? 0 : 1)} />
        <p className="focus-say">{inhale ? 'หายใจเข้า… ช้า ๆ' : 'หายใจออก… ปล่อยเรื่องอื่นไว้ก่อน'}</p>
        <small>รอบที่ {Math.min(BREATHS, Math.floor(t / (IN + OUT)) + 1)}/{BREATHS} · วางมือถือให้นิ่ง ปิดแจ้งเตือน</small>
      </> : <div className="focus-preview">
        <p className="focus-say">อีก {total - t} วินาทีเริ่ม · ตั้งใจไว้ว่า:</p>
        <p className="focus-goal">“{ep.goal_th}”</p>
        <ol>{ep.scenes.filter((s) => s.head).slice(0, 6).map((s, i) => <li key={i}>{s.head}</li>)}</ol>
      </div>}
      <button className="ghost" onClick={onDone}>ข้าม →</button>
    </div>
  );
}

/** Guess before watching: a wrong guess still makes the answer stick better when the clip reveals it. */
function PreQuestion({ ep, reveal }: { ep: Episode; reveal: boolean }) {
  const ex = ep.scenes.find((s): s is Extract<Scene, { k: 'exam' }> => s.k === 'exam');
  const q = ex ? { q: ex.q, o: ex.o, a: ex.a, why: ex.why } : ep.quiz[0];
  const [pick, setPick] = useState<number | null>(null);
  if (!q) return null;
  return (
    <Card className="pre-q">
      <span className="note-pin" aria-hidden="true" />
      <p className="pre-q-h">🤔 เดาก่อนดู <span>ผิดได้ ไม่เสียคะแนน</span></p>
      <p lang="en" className="pre-q-stem">{rich(q.q.replace(/___/g, '_____'))}</p>
      <div className="pre-q-opts">{q.o.map((o, i) => (
        <button key={i} lang="en" className={pick === i ? 'picked' : ''} aria-pressed={pick === i} onClick={() => setPick(i)}
          data-state={reveal && pick !== null ? (i === q.a ? 'right' : i === pick ? 'wrong' : '') : ''}>{o}</button>))}</div>
      <p className="small muted">{pick === null ? 'เลือกคำตอบที่คิดว่าใช่ แล้วดูคลิปเพื่อหาคำตอบ' : reveal ? `${pick === q.a ? 'เดาถูก!' : 'คำตอบคือ ' + q.o[q.a]} · ${q.why}` : 'จำคำตอบนี้ไว้ แล้วดูว่าคลิปเฉลยตรงไหน'}</p>
    </Card>
  );
}

/** Explain the rule in your own words: putting it into words is one of the strongest ways to remember it. */
function TeachBack({ ep }: { ep: Episode }) {
  const { p, update } = useStore();
  const k = `b2-teach-${ep.id}`;
  const [text, setText] = useState(p.myAnswers[k]?.th ?? '');
  const [saved, setSaved] = useState(!!p.myAnswers[k]);
  const tip = ep.scenes.find((s): s is Extract<Scene, { k: 'tip' }> => s.k === 'tip');
  return (
    <div className="teach-back">
      <h3>สอนกลับ 1 ประโยค</h3>
      <p className="small muted">ถ้าต้องอธิบายตอนนี้ให้เพื่อนฟัง จะพูดว่าอะไร (ไทยหรืออังกฤษก็ได้)</p>
      <textarea rows={3} value={text} onChange={(e) => { setText(e.target.value); setSaved(false); }} aria-label="อธิบายด้วยคำของฉัน" />
      <button disabled={!text.trim() || saved} onClick={() => { update((pp) => { pp.myAnswers[k] = { th: text.trim(), en: '' }; }); setSaved(true); }}>{saved ? 'บันทึกแล้ว' : 'บันทึก'}</button>
      {saved && tip && <p className="small">เทียบกับสรุปของครู: {rich(tip.text)}</p>}
    </div>
  );
}

export function SheetLink({ id, label = 'ดาวน์โหลดชีทสรุป A4 (PDF)' }: { id: string; label?: string }) {
  return <a className="button sheet-btn" href={asset(`sheets/${id}.pdf`)} download={`EarlyBird-${id}.pdf`} target="_blank" rel="noopener">
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>{label}</a>;
}

export function EpisodePage({ id }: { id: string }) {
  const ep = episodeById(id);
  const { p, update } = useStore();
  const [phase, setPhase] = useState<'stage' | 'watch' | 'done'>('stage');
  const [missed, setMissed] = useState<number[]>([]);
  const [review, setReview] = useState(0);
  const signed=useSignedIn();
  useLayoutEffect(() => { scrollStudy(); return () => stopAll(); },[phase]);
  const opened = useRef(Date.now());
  const [logged, setLogged] = useState<LogEntry | null>(null);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [first, setFirst] = useState(false);
  const [key, setKey] = useState(false);
  const [watched, setWatched] = useState(false);
  const items = useMemo(() => ep?.quiz.map((q, i) => asMCQ(q, `${ep.id}-${i}`, ep.title_en)) ?? [], [ep]);
  if (!ep) return <div className="card">ไม่พบตอนนี้ <Back to="/" /></div>;
  const prev = p.b2?.eps[ep.id];
  const stop = PATH.find((x) => x.id === ep.id);
  if (stop && stop.day > FREE_DAYS && signed !== true) return <LoginGate day={stop.day} checking={signed === null} />;
  const back=weekRoute(ep.week);
  const following = PATH.find(x=>x.day>(stop?.day ?? 0) && !p.b2?.eps[x.id])
    ?? PATH.find(x=>x.id!==id && !p.b2?.eps[x.id]);
  const startQuiz=()=>{
    update(pp=>saveRun(pp,id,stepTo(courseDraft(pp,id)??freshRun(),4)));
    setPhase('stage');
  };
  const showFull=()=>{ setKey(false); setPhase('watch'); };
  const finish = (ok: number, n: number) => {
    const picks=courseDraft(p,id)?.picks ?? [];
    setMissed(picks.flatMap((answer,i)=>items[i]?.answer===answer?[]:[i]));
    setReview(0);
    setFirst(!p.b2?.eps[ep.id]);
    setScore([ok, n]); setPhase('done'); celebrate(ok / Math.max(1, n) >= 0.8);
    const today = todayISO();
    setLogged({ lesson: ep.title_th, day: stop?.day ?? 0, level: ep.level, minutes: Math.round((Date.now() - opened.current) / 60000), score: Math.round((100 * ok) / Math.max(1, n)), streak: studyStreak(p, today, true).current });
    update((pp) => {
      saveRun(pp,id,null);
      const b = (pp.b2 ??= { start: todayISO(), eps: {} });
      const best = Math.round((100 * ok) / Math.max(1, n));
      if (!b.eps[ep.id]) addXp(pp, 60 + ok * 5);
      b.eps[ep.id] = { done: todayISO(), best: Math.max(best, b.eps[ep.id]?.best ?? 0) };
      markDone(pp, `b2-${ep.id}`);
      // spaced retrieval: two questions from this clip come back tomorrow, then 3, 7 and 16 days later (wrong ones are already scheduled)
      const now = Date.now();
      items.filter((q) => !pp.srs[q.id]).slice(0, 2).forEach((q) => { pp.srs[q.id] = { skill: q.skill, qid: q.id, stage: 0, due: now + DAY }; });
    });
  };
  if (phase === 'stage') return <CourseStage ep={ep} items={items} openClass={showFull}
    sheet={<SheetLink id={id} label="ชีท A4"/>} finish={finish}/>;
  if (phase === 'done') return <div className="ep-page cw-finished">
    <Back to={back}/>
    <Card className="center finish">
      <span className="eb-kicker">{stop && stageTitle(stop)} · {ep.level}</span>
      <h1>{ep.title_th}</h1>
      <ScoreReveal ok={score[0]} n={score[1]} />
      <p>{!missed.length?'ถูกครบทุกข้อ เก็บวลีที่ชอบไปใช้สักประโยค': 'เก็บข้อที่พลาดไว้ทวนแล้ว ลองอีกครั้งได้โดยไม่เปลี่ยนคะแนนด่านนี้'}</p>
      {first && <FoodEarned emoji={DISH[ep.track][0]} th={DISH[ep.track][1]} />}
      <div className="row center">
        {following && <button className="eb-primary" onClick={()=>go(following.to)}>ไป{stageTitle(following)} →</button>}
        <button className="eb-tool" onClick={()=>go(back)}>กลับแผนที่</button>
      </div>
      {logged && <NotionAfterLesson entry={logged} logKey={'ep:'+ep.id}/>}
      {missed.length>0 && <details className="cw-revise">
        <summary>{review===missed.length?'ทวนครบแล้ว':'ลองข้อที่พลาดอีกครั้ง'} · {review}/{missed.length}</summary>
        {review<missed.length && <Retry key={review} item={items[missed[review]]} next={()=>setReview(review+1)}/>}
      </details>}
      <TeachBack ep={ep} />
      <div className="row center"><SheetLink id={ep.id} label="เก็บชีทสรุป A4"/>
        <button onClick={()=>{opened.current=Date.now();startQuiz();}}>ทำแบบฝึกซ้ำ</button>
        <button onClick={()=>setPhase('stage')}>ฟังฉากแรกอีกครั้ง</button>
      </div>
    </Card>
  </div>;
  return <div className="ep-page cw-full">
    <nav className="episode-links" aria-label="บทสอนเต็ม">
      <button className="eb-tool" onClick={()=>setPhase('stage')}>← กลับเข้าด่าน</button>
      <button className="eb-tool" onClick={startQuiz}>ไปแบบฝึก</button>
      <SheetLink id={id} label="สรุป A4"/>
    </nav>
    <header className={'ep-head tone-'+ep.track}>
      <p className="ep-tags"><span className="sb-chip">{ICON[ep.track]} {TRACKS[ep.track].th} · {ep.level}</span>
        {prev && <span className="ep-passed">ผ่านแล้ว {prev.best}%</span>}</p>
      <h1 className="ep-h1">{ep.title_th}</h1>
      <p className="ep-en" lang="en">{ep.title_en}</p>
    </header>
    <PreQuestion ep={ep} reveal={watched || key}/>
    <EpisodePlayer ep={ep} onEnd={()=>setWatched(true)} />
    <Card className="ep-goal"><b>เป้าหมายของบทนี้ </b>{ep.goal_th}</Card>
    <ShadowList ep={ep} />
    <PicCredits id={ep.id}/>
    <div className="row">
      <button className="eb-primary" onClick={()=>setPhase('stage')}>กลับเข้าด่าน</button>
      <button onClick={startQuiz}>ไปแบบฝึก →</button>
      <button className="ghost" onClick={()=>setKey(!key)}>{key?'ซ่อนเฉลย':'ดูเฉลยทั้งหมด'}</button>
    </div>
    {key && <Card className="answer-key"><h3>เฉลยแบบฝึก</h3><ol>{ep.quiz.map((q,i)=><li key={i}>
      <span lang="en">{rich(q.q)}</span> → <b lang="en">{q.o[q.a]}</b><br/><small className="muted">{q.why}</small>
    </li>)}</ol></Card>}
  </div>;
}

function Retry({item,next}:{item:ReturnType<typeof asMCQ>;next:()=>void}) {
  const [answered,choose]=useState(false);
  return <div><QuestionCard q={item} onAnswered={()=>choose(true)}/>
    {answered && <button className="eb-tool" onClick={next}>ทวนข้อนี้แล้ว →</button>}
  </div>;
}

/** Lesson result: a ring fills while the score counts up, then a grade stamp lands. */
function ScoreReveal({ ok, n }: { ok: number; n: number }) {
  const pct = Math.round((100 * ok) / Math.max(1, n));
  const [id] = useState(() => `score-${Math.random()}`);
  const grade = pct === 100 ? 'PERFECT' : pct >= 80 ? 'A' : pct >= 60 ? 'B' : 'C';
  return (
    <div className={`score-reveal g-${grade}`} style={{ '--p': pct } as CSSProperties}>
      <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" /><circle className="fill" cx="60" cy="60" r="50" pathLength={100} /></svg>
      <div className="score-num"><b><CountUp to={ok} id={id} ms={900} /></b><small>/ {n}</small></div>
      <span className="grade-stamp" aria-label={`เกรด ${grade}`}>{grade}</span>
      <img className="score-marco" src={asset(`art/marco-${pct >= 80 ? 'wow' : 'think'}.png`)} alt="" width={84} />
    </div>
  );
}
