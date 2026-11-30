import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { episodeById, stepsOf, asMCQ, TRACKS, type Episode, type Scene, type Step } from './b2';
import { speak, stopAll, sfx, asset } from './audio';
import { Pip } from './characters';
import { Quiz } from './Quiz';
import { useStore, addXp, markDone } from './store';
import { Back, Card, celebrate, go, rich } from './ui';
import { reducedMotion } from './motion';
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

function SceneView({ s, reveal, step }: { s: Scene; reveal: number; step?: Step }) {
  const st = (i: number) => ({ '--i': i } as CSSProperties);
  const on = (i: number) => (i < reveal ? 'on' : '');
  let body: ReactNode = null;
  switch (s.k) {
    case 'title':
      body = <div className="sv-title">
        <h2>{s.big.split(' ').map((w, i) => <span key={i} style={st(i)}>{w}&nbsp;</span>)}</h2>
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
        <ol>{s.o.map((o, i) => <li key={i} className={reveal ? (i === s.a ? 'right' : 'dim') : ''} style={st(i)} lang="en">{o}</li>)}</ol>
        {reveal > 0 && <small className="why">{s.why}</small>}</div>; break;
    case 'tip':
      body = <div className="sv-tip"><span aria-hidden="true">!</span><p>{rich(s.text)}</p></div>; break;
  }
  return <div className={`sv k-${s.k}`} data-who={step?.who}>{s.head && <div className="sv-head">{s.head}</div>}{body}</div>;
}

/** The YouTube-style player: one stage, scenes in order, a voice line per step, chapters, speed and captions. */
export function EpisodePlayer({ ep, onEnd }: { ep: Episode; onEnd?: () => void }) {
  const steps = useMemo(() => stepsOf(ep), [ep]);
  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [rate, setRate] = useState(1);
  const [cc, setCc] = useState(true);
  const [dur, setDur] = useState(4);
  const run = useRef(0);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => () => { run.current++; stopAll(); }, []);

  async function playFrom(from: number) {
    const id = ++run.current;
    setPlaying(true); setStarted(true);
    for (let i = from; i < steps.length; i++) {
      if (run.current !== id) return;
      const s = steps[i];
      setK(i); setDur(Math.max(1.5, s.t.length / (s.lang === 'th' ? 13 : 14) / rate));
      await speak(s.t, s.v, { lang: s.lang, rate, onStart: (d) => run.current === id && isFinite(d) && setDur(d) });
      if (run.current !== id) return;
      await wait(steps[i + 1]?.scene !== s.scene ? 700 : 260);
    }
    if (run.current !== id) return;
    setPlaying(false); setK(steps.length - 1); sfx('win'); onEnd?.();
  }
  const pause = () => { run.current++; stopAll(); setPlaying(false); };
  const jumpScene = (scene: number) => { const i = steps.findIndex((s) => s.scene === scene); if (i >= 0) { pause(); setK(i); setStarted(true); playFrom(i); } };
  const step = steps[k];
  const scene = ep.scenes[step.scene];
  const chapters = ep.scenes.map((s, i) => ({ i, name: s.head ?? (s.k === 'title' ? 'เริ่ม' : `ฉาก ${i + 1}`), at: steps.findIndex((x) => x.scene === i) / steps.length }));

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
        <div className="ep-bg" aria-hidden="true"><i /><i /><i /><b /><b /></div>
        <div className="ep-badge">{TRACKS[ep.track].en} · {ep.level} · Week {ep.week}</div>
        <div className="ep-scene" key={`s${step.scene}`}><SceneView s={scene} reveal={started ? step.reveal : 0} step={step} /></div>
        <div className={`ep-host ${playing && step.v === 'guide' ? 'talk' : ''}`} key={`h${k}`}><Pip size={64} mood={scene.k === 'tip' || scene.k === 'fix' ? 'wow' : scene.k === 'exam' ? 'think' : 'happy'} /></div>
        {cc && started && <Caption key={`c${k}`} step={step} dur={dur} paused={!playing} />}
        {!playing && <button className="ep-big" onClick={() => playFrom(started && k < steps.length - 1 ? k : 0)} aria-label={started ? 'เล่นต่อ' : 'เล่น'}>
          <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor" /></svg>
          <span>{!started ? 'เล่นตอนนี้' : k >= steps.length - 1 ? 'ดูอีกรอบ' : 'เล่นต่อ'}</span></button>}
      </div>
      <div className="ep-bar" role="slider" aria-label="ตำแหน่งในตอน" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={k + 1}>
        <div className="ep-fill" style={{ transform: `scaleX(${(k + (playing ? 1 : 0)) / steps.length})` }} />
        {chapters.map((c) => <button key={c.i} className="ep-tick" style={{ left: `${c.at * 100}%` }} title={c.name} aria-label={`ไปที่ ${c.name}`} onClick={() => jumpScene(c.i)} />)}
      </div>
      <div className="ep-ctrl">
        <button onClick={() => jumpScene(Math.max(0, step.scene - 1))} aria-label="ฉากก่อนหน้า">⏮</button>
        <button className="primary" onClick={() => (playing ? pause() : playFrom(k >= steps.length - 1 ? 0 : k))}>{playing ? '⏸ หยุด' : '▶ เล่น'}</button>
        <button onClick={() => jumpScene(Math.min(ep.scenes.length - 1, step.scene + 1))} aria-label="ฉากถัดไป">⏭</button>
        <span className="ep-pos">{step.scene + 1}/{ep.scenes.length}</span>
        <span className="sp" />
        <button className="ghost" onClick={() => { const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; setRate(r); if (playing) { pause(); setTimeout(() => playFrom(k)); } }} aria-label="ความเร็ว">{rate}×</button>
        <button className={`ghost ${cc ? 'on' : ''}`} aria-pressed={cc} onClick={() => setCc(!cc)}>CC</button>
        <button className="ghost" aria-label="เต็มจอ" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen?.())}>⛶</button>
      </div>
      <details className="ep-chapters">
        <summary>บทในตอนนี้ ({ep.scenes.length})</summary>
        <ol>{chapters.map((c) => <li key={c.i}><button className={`link ${c.i === step.scene ? 'now' : ''}`} onClick={() => jumpScene(c.i)}>{c.name}</button></li>)}</ol>
      </details>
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
  const [phase, setPhase] = useState<'watch' | 'quiz' | 'done'>('watch');
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [key, setKey] = useState(false);
  const items = useMemo(() => ep?.quiz.map((q, i) => asMCQ(q, `${ep.id}-${i}`, ep.title_en)) ?? [], [ep]);
  if (!ep) return <div className="card">ไม่พบตอนนี้ <Back to="/b2" /></div>;
  const prev = p.b2?.eps[ep.id];
  const finish = (ok: number, n: number) => {
    setScore([ok, n]); setPhase('done'); celebrate();
    update((pp) => {
      const b = (pp.b2 ??= { start: todayISO(), eps: {} });
      const best = Math.round((100 * ok) / Math.max(1, n));
      if (!b.eps[ep.id]) addXp(pp, 60 + ok * 5);
      b.eps[ep.id] = { done: todayISO(), best: Math.max(best, b.eps[ep.id]?.best ?? 0) };
      markDone(pp, `b2-${ep.id}`);
    });
  };
  return (
    <div className="ep-page">
      <Back to="/b2" />
      <p className="eyebrow">สัปดาห์ที่ {ep.week} · {TRACKS[ep.track].th} · ระดับ {ep.level}{prev && <span className="done-tag">ผ่านแล้ว {prev.best}%</span>}</p>
      <h1 className="ep-h1">{ep.title_th}</h1>
      <p className="muted" lang="en">{ep.title_en}</p>
      <EpisodePlayer ep={ep} onEnd={() => setPhase((x) => (x === 'watch' ? 'quiz' : x))} />
      <Card className="ep-goal"><b>ดูจบแล้วต้องทำได้:</b> {ep.goal_th}</Card>
      <div className="row"><SheetLink id={ep.id} />
        {phase === 'watch' && <button onClick={() => setPhase('quiz')}>ข้ามไปทำแบบฝึก →</button>}
        <button className="ghost" onClick={() => setKey(!key)}>{key ? 'ซ่อนเฉลย' : 'ดูคีย์เฉลยทั้งหมด'}</button></div>
      {key && <Card className="answer-key"><h3>คีย์เฉลย</h3><ol>{ep.quiz.map((q, i) => <li key={i}><span lang="en">{rich(q.q)}</span> → <b lang="en">{q.o[q.a]}</b><br /><small className="muted">{q.why}</small></li>)}</ol></Card>}
      {phase === 'quiz' && <Card><Quiz items={items} title={`แบบฝึก ${ep.quiz.length} ข้อ`} onDone={finish} /></Card>}
      {phase === 'done' && <Card className="center finish">
        <Pip size={84} mood="wow" />
        <h2>ได้ {score[0]}/{score[1]}</h2>
        <p>{score[0] / Math.max(1, score[1]) >= 0.8 ? 'แน่นมาก ไปตอนถัดไปได้เลย' : 'ดูวิดีโอซ้ำอีกรอบตรงบทที่พลาด แล้วลองทำใหม่ จะจำได้ดีกว่าเดิม'}</p>
        <div className="row center"><SheetLink id={ep.id} label="เก็บชีทสรุป A4" /><button onClick={() => { setPhase('quiz'); }}>ทำอีกรอบ</button><button className="primary" onClick={() => go('/b2')}>กลับแผนที่ →</button></div>
      </Card>}
    </div>
  );
}
