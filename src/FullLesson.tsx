import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { stepsOf, exampleVoice, TRACKS, type Episode, type Scene, type Step } from './lessonScript';
import { speak, stopAll, sfx, asset, type Voice } from './audio';
import { Card, Icon, rich } from './ui';
import { reducedMotion } from './motion';
import { picsOf, marco } from './pics';

const TILT = [-4, 3, -2.5, 5, -3.5, 2];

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
        <svg viewBox="0 0 400 120" role="img" aria-label={`เส้นเวลา${s.head ? ` ${s.head}` : ''}: ${s.marks.map((m) => m.label).join(', ')} (เทียบกับ NOW)`}>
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
        {ask?.onPick && <p className="exam-ask" role="status">ตาคุณแล้ว · แตะคำตอบ</p>}
        {reveal > 0 && ask?.pick != null && <b className={`exam-verdict ${ask.pick === s.a ? 'ok' : 'no'}`} role="status">{ask.pick === s.a ? 'ถูกต้อง!' : 'เกือบแล้ว'}</b>}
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
  const [silent, warn] = useState(false);
  // in-clip exam: the clip stops before the answer so the learner commits to one first (retrieval beats re-reading)
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [asking, setAsking] = useState(false);
  const answer = useRef<(i: number) => void>(() => {});
  const picked = useRef<Record<number, number>>({});
  const run = useRef(0);
  const stage = useRef<HTMLDivElement>(null);
  const focusBtn = useRef<HTMLButtonElement>(null);
  const playBtn = useRef<HTMLButtonElement>(null);
  const pause = () => {
    run.current++;
    answer.current(-1);
    stopAll();
    setPlaying(false);
    setAsking(false);
    setFocus(false);
  };
  useEffect(() => {
    addEventListener('eb-listen', pause);
    return () => {
      removeEventListener('eb-listen', pause);
      run.current++;
      answer.current(-1);
      stopAll();
    };
  }, []);

  async function playFrom(from: number) {
    dispatchEvent(new Event('eb-listen'));
    const id = ++run.current;
    stage.current?.scrollIntoView({block:'nearest'});
    warn(false); setPlaying(true); setStarted(true);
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
      let heard = false;
      await speak(s.t, s.v, {
        lang: s.lang, rate: r, alt: s.alt,
        onStart: d => { heard = true; if (run.current === id && isFinite(d)) setDur(d); },
        onUnavailable: () => { heard = false; },
      });
      if (run.current !== id) return;
      if (!heard) { setPlaying(false); warn(true); return; }
      await wait(st[i + 1]?.scene !== s.scene ? 700 : 260);
    }
    if (run.current !== id) return;
    setPlaying(false); setK(steps.length - 1); sfx('win'); onEnd?.();
  }
  useEffect(() => { if (pauseId) pause(); }, [pauseId]);
  const jumpScene = (scene: number) => { const i = steps.findIndex((s) => s.scene === scene); if (i >= 0) { pause(); setK(i); setStarted(true); playFrom(i); } };
  const step = steps[k];
  const scene = ep.scenes[step.scene];
  const pics = useMemo(() => picsOf(ep.id), [ep.id]);
  const pic = pics.length ? pics[step.scene % pics.length] : undefined;
  const chapters = ep.scenes.map((s, i) => ({ i, name: s.head ?? (s.k === 'title' ? 'เริ่ม' : `ฉาก ${i + 1}`), at: steps.findIndex((x) => x.scene === i) / steps.length }));

  // keep the scene and Marco above the caption, and allow scrolling instead of shrinking text to 55%
  useLayoutEffect(() => {
    const st = stage.current; const sv = st?.querySelector<HTMLElement>('.ep-scene .sv');
    if (!st || !sv) return;
    st.style.setProperty('--cap', `${st.querySelector<HTMLElement>('.ep-cap')?.offsetHeight ?? 0}px`);
    sv.style.zoom = '';
    sv.style.overflowY = sv.scrollHeight > sv.clientHeight ? 'auto' : '';
  }, [k, cc, started, asking, step.scene]);

  useEffect(() => {
    if (asking) stage.current?.querySelector<HTMLButtonElement>('.exam-opt')?.focus({ preventScroll: true });
  }, [asking]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (focus || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey ||
        (e.target as HTMLElement).closest('input, textarea, select, button, a, summary, [contenteditable]')) return;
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
        {!playing && !focus && <button className="ep-big" onClick={() => playFrom(silent || (started && k < steps.length - 1) ? k : 0)} aria-label={started ? 'เล่นต่อ' : 'เล่น'}>
          <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor" /></svg>
          <span>{silent ? 'ลองฟังอีกครั้ง' : !started ? 'เล่นตอนนี้' : k >= steps.length - 1 ? 'ดูอีกรอบ' : 'เล่นต่อ'}</span></button>}
        {!playing && !started && !focus && <button ref={focusBtn} className="ep-focus-btn" onClick={() => {
          dispatchEvent(new Event('eb-listen'));
          setFocus(true);
          stage.current?.scrollIntoView({block:'nearest'});
        }}>โฟกัส 60 วินาทีก่อนเริ่ม</button>}
        {focus && <FocusIntro ep={ep}
          onClose={() => { setFocus(false); requestAnimationFrame(() => focusBtn.current?.focus({ preventScroll: true })); }}
          onDone={() => { setFocus(false); playFrom(0); requestAnimationFrame(() => playBtn.current?.focus({ preventScroll: true })); }} />}
      </div>
      <div className="sr" aria-live="polite">{asking ? 'หยุดคลิปชั่วคราว มีคำถามให้ลองตอบก่อนฟังเฉลย' : ''}</div>
      <div className="ep-bar" role="group" aria-label="ข้ามไปที่ฉาก" hidden={focus}>
        <div className="ep-fill" style={{ transform: `scaleX(${(k + (playing ? 1 : 0)) / steps.length})` }} />
        {chapters.map((c) => <button key={c.i} className="ep-tick" style={{ left: `${c.at * 100}%` }} title={c.name} aria-label={`ไปที่ ${c.name}`} onClick={() => jumpScene(c.i)} />)}
      </div>
      {silent && <p className="eb-audio-error" role="alert">เล่นเสียงไม่ได้ กดเล่นเพื่อลองประโยคเดิมอีกครั้ง หรือเปิด CC เพื่ออ่านตาม</p>}
      <div className="ep-ctrl" hidden={focus}>
        <button onClick={() => jumpScene(Math.max(0, step.scene - 1))} aria-label="ฉากก่อนหน้า"><Icon name="prev" /></button>
        <button ref={playBtn} className="primary" onClick={() => (playing ? pause() : playFrom(!silent && k >= steps.length - 1 ? 0 : k))}>{playing ? <><Icon name="pause" />หยุด</> : <><Icon name="play" />เล่น</>}</button>
        <button onClick={() => jumpScene(Math.min(ep.scenes.length - 1, step.scene + 1))} aria-label="ฉากถัดไป"><Icon name="next" /></button>
        <span className="ep-pos">{step.scene + 1}/{ep.scenes.length}</span>
        <span className="sp" />
        <button className="ghost" onClick={() => { const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; setRate(r); live.current.rate = r; if (playing) { pause(); setTimeout(() => playFrom(k)); } }} aria-label={`ความเร็ว ${rate} เท่า (เปลี่ยนความเร็ว)`}>{rate}×</button>
        <button className={`ghost ${cc ? 'on' : ''}`} aria-pressed={cc} onClick={() => setCc(!cc)}>CC</button>
        <button className="ghost" aria-label="เต็มจอ" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen?.())}><Icon name="expand" /></button>
      </div>
      <details className="ep-chapters" hidden={focus}>
        <summary>บทในตอนนี้ ({ep.scenes.length})</summary>
        <ol>{chapters.map((c) => <li key={c.i}><button className={`link ${c.i === step.scene ? 'now' : ''}`} onClick={() => jumpScene(c.i)}>{c.name}</button></li>)}</ol>
      </details>
    </div>
  );
}

/** Every English line of the episode with normal and slow playback, for shadowing (listen, then say it the same way). */
function ShadowList({ ep }: { ep: Episode }) {
  const [now, setNow] = useState<string | null>(null);
  const ticket = useRef(0);
  useEffect(() => {
    const reset = () => { ticket.current++; setNow(null); };
    addEventListener('eb-listen', reset);
    return () => { ticket.current++; removeEventListener('eb-listen', reset); };
  }, []);
  const lines: { en: string; th: string; v: Voice; alt?: Voice }[] = ep.scenes.flatMap((sc) =>
    sc.k === 'examples' ? sc.items.map(([en, th]) => ({ en: en.replace(/\*\*/g, ''), th, v: exampleVoice(sc)[0], alt: exampleVoice(sc)[1] }))
      : sc.k === 'dialogue' ? sc.turns.map(([who, en, th]) => ({ en, th, v: sc.cast[who].v })) : []);
  if (!lines.length) return null;
  const play = async (l: (typeof lines)[number], slow: boolean) => {
    dispatchEvent(new Event('eb-listen'));
    if (now === l.en + slow) return;
    const id = ++ticket.current;
    setNow(l.en + slow);
    try { await speak(l.en, l.v, { lang: 'en', slow, alt: l.alt }); }
    finally { if (ticket.current === id) setNow(null); }
  };
  return (
    <details className="card shadow-list">
      <summary><b>ฝึกพูดตาม ({lines.length} ประโยค)</b> <span className="muted small">ฟัง → หยุด → พูดตามให้ทำนองเสียงเหมือนกัน</span></summary>
      <ol>{lines.map((l, i) => (
        <li key={i} className={now?.startsWith(l.en) ? 'now' : ''}>
          <span><span lang="en">{l.en}</span><small className="muted">{l.th}</small></span>
          <span className="sl-btns">
            <button className="ghost" aria-label={now===l.en+false?'หยุดเสียง':'ฟัง'} aria-pressed={now===l.en+false} onClick={() => play(l, false)}>
              <Icon name={now===l.en+false?'pause':'play'} />
            </button>
            <button className="ghost" aria-label={now===l.en+true?'หยุดเสียง':'ฟังช้า'} aria-pressed={now===l.en+true} onClick={() => play(l, true)}>{now===l.en+true?'หยุด':'ช้า'}</button>
          </span>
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
function FocusIntro({ ep, onDone, onClose }: { ep: Episode; onDone: () => void; onClose: () => void }) {
  const BREATHS = 4, IN = 4, OUT = 6;
  const total = BREATHS * (IN + OUT) + 20;
  const [t, setT] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const box = dialog.current;
    if (!box) return;
    if (!box.open) box.showModal();
    return () => { if (box.open) box.close(); };
  }, []);
  useEffect(() => { const id = setInterval(() => setT((x) => x + 1), 1000); return () => clearInterval(id); }, []);
  useEffect(() => { if (t >= total) onDone(); }, [t]);
  const breathing = t < BREATHS * (IN + OUT);
  const inCycle = t % (IN + OUT);
  const inhale = inCycle < IN;
  return (
    <dialog
      ref={dialog}
      className="ep-focus"
      aria-label="โฟกัสก่อนเริ่ม"
      style={{
        position: 'fixed',
        inset: 0,
        margin: 'auto',
        width: 'min(640px, calc(100% - 24px))',
        height: 'min(480px, calc(100dvh - 32px))',
        maxWidth: 'none',
        maxHeight: 'none',
        border: '3px solid #1c1a20',
        borderRadius: 'var(--r-lg)',
      }}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <img className="focus-marco" src={marco('calm')} alt="" />
      {breathing ? <>
        <div className={`fbreath ${inhale ? 'in' : 'out'}`} style={{ '--d': `${inhale ? IN : OUT}s` } as CSSProperties} key={Math.floor(t / (IN + OUT)) * 2 + (inhale ? 0 : 1)} />
        <p className="focus-say" role="status">{inhale ? 'หายใจเข้า… ช้า ๆ' : 'หายใจออก… ปล่อยเรื่องอื่นไว้ก่อน'}</p>
        <small>รอบที่ {Math.min(BREATHS, Math.floor(t / (IN + OUT)) + 1)}/{BREATHS} · วางมือถือให้นิ่ง ปิดแจ้งเตือน</small>
      </> : <div className="focus-preview">
        <p className="focus-say">อีก {total - t} วินาทีเริ่ม · ลองตั้งเป้าสั้น ๆ</p>
        <p className="focus-goal">“{ep.goal_th}”</p>
        <ol>{ep.scenes.filter((s) => s.head).slice(0, 6).map((s, i) => <li key={i}>{s.head}</li>)}</ol>
      </div>}
      <button className="ghost" autoFocus onClick={onDone}>ข้าม →</button>
    </dialog>
  );
}

/** Guess before watching: a wrong guess still makes the answer stick better when the clip reveals it. */
function PreQuestion({ ep, reveal }: { ep: Episode; reveal: boolean }) {
  const ex = ep.scenes.find((s): s is Extract<Scene, { k: 'exam' }> => s.k === 'exam');
  const q = ex ? { q: ex.q, o: ex.o, a: ex.a, why: ex.why } : ep.quiz[0];
  const why = ex?.why ?? ep.quiz[0]?.coach ?? ep.quiz[0]?.why;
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
      <p className="small muted">{pick === null ? 'เลือกคำตอบที่คิดว่าใช่ แล้วดูคลิปเพื่อหาคำตอบ' : reveal ? `${pick === q.a ? 'เดาถูก!' : 'คำตอบคือ ' + q.o[q.a]} · ${why}` : 'จำคำตอบนี้ไว้ แล้วดูว่าคลิปเฉลยตรงไหน'}</p>
    </Card>
  );
}

export default function FullLesson({ep,reveal,onEnd}:{ep:Episode;reveal:boolean;onEnd:()=>void}) {
  return <>
    <PreQuestion ep={ep} reveal={reveal}/>
    <EpisodePlayer ep={ep} onEnd={onEnd} />
    <Card className="ep-goal"><b>เป้าหมายของบทนี้ </b>{ep.goal_th}</Card>
    <ShadowList ep={ep} />
    <PicCredits id={ep.id}/>
  </>;
}
