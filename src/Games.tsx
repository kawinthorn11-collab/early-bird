// Mini-games built from the lessons' own phrases: match, sentence builder, dictation and a 60-second rush.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, addXp, markDone } from './store';
import { GAMES, buildable, gameKey, missedWords, pick, poolFor, shuffle, tiles, typedScore, type GameId, type Pair } from './gamePool';
import { sfx, speak, stopAll } from './audio';
import { celebrate, go } from './ui';

export function GamesHub() {
  const { p } = useStore();
  const pool = useMemo(() => poolFor(p), [p.b2]);
  const mine = Object.keys(p.b2?.eps ?? {}).length;
  return (
    <div className="gm">
      <h1 className="sb-page-h">มินิเกม</h1>
      <p className="sb-page-sub">ทบทวนวลีจากบทเรียน {mine ? `${mine} บทที่เรียนแล้ว` : 'บทแรก ๆ ของเส้นทาง'} · มีวลีให้เล่น {pool.length} วลี · เล่นวันละเกมได้ขนม 🍬 ให้สัตว์เลี้ยง</p>
      <ul className="gm-grid">
        {(Object.keys(GAMES) as GameId[]).map((g, i) => {
          const st = p.games?.[g];
          return (
            <li key={g}><button className={`gm-card gm-${i}`} onClick={() => go(`/games/${g}`)}>
              <span className="gm-icon" aria-hidden="true">{GAMES[g].icon}</span>
              <b>{GAMES[g].th}</b><small>{GAMES[g].note}</small>
              {st && <em>สถิติ {st.best} · เล่นแล้ว {st.plays} ครั้ง</em>}
            </button></li>
          );
        })}
      </ul>
    </div>
  );
}

export function GamePage({ id }: { id: string }) {
  const g = id as GameId;
  if (!(g in GAMES)) return <p className="center pad">ไม่พบเกมนี้ <button className="link" onClick={() => go('/games')}>กลับ</button></p>;
  return <Game key={g} g={g} />;
}

function Game({ g }: { g: GameId }) {
  const { p, update } = useStore();
  const pool = useMemo(() => poolFor(p), []);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  const best = p.games?.[g]?.best ?? 0;
  const finish = (s: number) => {
    setScore(s);
    update((pp) => {
      const st = ((pp.games ??= {})[g] ??= { best: 0, plays: 0 });
      st.best = Math.max(st.best, s); st.plays++;
      addXp(pp, Math.min(40, 10 + Math.round(s / 5)));
      markDone(pp, gameKey(g));
    });
    if (s > best) celebrate(true); else sfx('win');
  };
  const again = () => { setScore(null); setRound((r) => r + 1); };
  return (
    <div className="gm gm-play">
      <div className="gm-top"><button className="back" onClick={() => go('/games')}>← มินิเกม</button><h1 style={{ font: 'inherit', margin: 0 }}>{GAMES[g].icon} {GAMES[g].th}</h1><span>สถิติ {best}</span></div>
      {score == null ? (
        g === 'match' ? <Match key={round} pool={pool} onEnd={finish} />
          : g === 'build' ? <Build key={round} pool={pool} onEnd={finish} />
            : g === 'dictation' ? <Dictation key={round} pool={pool} onEnd={finish} />
              : <Rush key={round} pool={pool} onEnd={finish} />
      ) : (
        <section className="pt-card gm-end">
          <p className="gm-end-h">{score > best ? '🏆 สถิติใหม่!' : '🎉 จบเกม'}</p>
          <p className="gm-score"><b>{score}</b> คะแนน</p>
          <p className="small muted">ได้ XP และขนม 🍬 ให้สัตว์เลี้ยง (วันละ 1 ชิ้นต่อเกม)</p>
          <div className="pt-row"><button className="primary" onClick={again}>เล่นอีกรอบ</button><button onClick={() => go('/pet')}>🐾 ไปป้อนสัตว์เลี้ยง</button><button className="link" onClick={() => go('/games')}>เกมอื่น</button></div>
        </section>
      )}
    </div>
  );
}

/** Six pairs face up in two columns; tap an English phrase then its meaning. Score is faster for fewer mistakes. */
function Match({ pool, onEnd }: { pool: Pair[]; onEnd: (s: number) => void }) {
  const set = useMemo(() => pick(pool, 6), [pool]);
  const right = useMemo(() => shuffle(set), [set]);
  const [sel, setSel] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [miss, setMiss] = useState(0);
  const [bad, setBad] = useState<number | null>(null);
  const start = useRef(Date.now());
  const tapTh = (x: Pair) => {
    if (sel == null) return;
    if (set[sel] === x) {
      sfx('ok'); speak(x.en, x.voice as never, { lang: 'en' }).catch(() => {});
      const next = new Set(done); next.add(sel); setDone(next); setSel(null);
      if (next.size === set.length) { const secs = (Date.now() - start.current) / 1000; onEnd(Math.max(10, Math.round(100 - secs - miss * 8))); }
    } else { sfx('no'); setMiss((m) => m + 1); setBad(set.indexOf(x)); setTimeout(() => setBad(null), 400); }
  };
  return (
    <div className="gm-match">
      <p className="gm-hint">แตะวลีภาษาอังกฤษ แล้วแตะความหมายที่ตรงกัน · พลาด {miss}</p>
      <div className="gm-cols">
        <ul>{set.map((x, i) => <li key={i}><button lang="en" aria-pressed={sel === i} className={`${sel === i ? 'on' : ''} ${done.has(i) ? 'ok' : ''}`} disabled={done.has(i)} onClick={() => setSel(i)}>{x.en}</button></li>)}</ul>
        <ul>{right.map((x, i) => { const k = set.indexOf(x); return <li key={i}><button className={`${done.has(k) ? 'ok' : ''} ${bad === k ? 'shake' : ''}`} disabled={done.has(k)} onClick={() => tapTh(x)}>{x.th}</button></li>; })}</ul>
      </div>
    </div>
  );
}

/** Five sentences: tap the shuffled English words in order to match the Thai meaning. */
function Build({ pool, onEnd }: { pool: Pair[]; onEnd: (s: number) => void }) {
  const items = useMemo(() => pick(pool.filter(buildable), 5), [pool]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [state, setState] = useState<'play' | 'ok' | 'no'>('play');
  const [points, setPoints] = useState(0);
  const x = items[i];
  const ts = useMemo(() => (x ? tiles(x.en) : []), [x]);
  const order = useMemo(() => shuffle(ts.map((_, k) => k)), [ts]);
  if (!x) return <p className="pt-card">ยังมีประโยคไม่พอ เรียนบทเรียนเพิ่มอีกนิดแล้วกลับมาเล่นนะ</p>;
  const check = () => {
    const ok = picked.map((k) => ts[k]).join(' ') === ts.join(' ');
    setState(ok ? 'ok' : 'no'); sfx(ok ? 'ok' : 'no'); if (ok) setPoints((n) => n + 20);
    speak(x.en, x.voice as never, { lang: 'en' }).catch(() => {});
  };
  const next = () => { if (i + 1 >= items.length) onEnd(points); else { setI(i + 1); setPicked([]); setState('play'); } };
  return (
    <div className="gm-build">
      <p className="gm-hint">ข้อ {i + 1}/{items.length} · เรียงคำให้ได้ความหมายนี้</p>
      <p className="gm-th">{x.th}</p>
      <div className="gm-line" lang="en">{picked.length ? picked.map((k, j) => <button key={j} disabled={state !== 'play'} onClick={() => setPicked(picked.filter((_, q) => q !== j))}>{ts[k]}</button>) : <span className="muted">แตะคำด้านล่าง</span>}</div>
      <div className="gm-tiles" lang="en">{order.map((k) => <button key={k} disabled={picked.includes(k) || state !== 'play'} onClick={() => setPicked([...picked, k])}>{ts[k]}</button>)}</div>
      {state === 'play'
        ? <button className="primary gm-go" disabled={picked.length !== ts.length} onClick={check}>ตรวจ</button>
        : <><p className={`gm-fb ${state}`} lang="en">{state === 'ok' ? '✅ ถูกต้อง' : `❌ ที่ถูก: ${x.en}`}</p><button className="primary gm-go" onClick={next}>{i + 1 >= items.length ? 'ดูคะแนน' : 'ข้อต่อไป →'}</button></>}
    </div>
  );
}

/** Five sentences heard in the lesson voice (slow replay allowed); typed answers are scored word by word. */
function Dictation({ pool, onEnd }: { pool: Pair[]; onEnd: (s: number) => void }) {
  const items = useMemo(() => pick(pool.filter((x) => tiles(x.en).length >= 3 && tiles(x.en).length <= 12), 5), [pool]);
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState('');
  const [res, setRes] = useState<number | null>(null);
  const [points, setPoints] = useState(0);
  const x = items[i];
  const play = (slow = false) => x && speak(x.en, x.voice as never, { lang: 'en', slow }).catch(() => {});
  useEffect(() => { play(); return () => stopAll(); }, [i]);
  if (!x) return null;
  const check = () => { const s = typedScore(x.en, typed); setRes(s); sfx(s >= 0.85 ? 'ok' : 'no'); setPoints((n) => n + Math.round(s * 20)); };
  const next = () => { if (i + 1 >= items.length) onEnd(points); else { setI(i + 1); setTyped(''); setRes(null); } };
  const miss = res != null ? missedWords(x.en, typed) : [];
  return (
    <div className="gm-dict">
      <p className="gm-hint">ข้อ {i + 1}/{items.length} · ฟังแล้วพิมพ์ประโยคภาษาอังกฤษ</p>
      <div className="pt-row"><button className="primary" onClick={() => play()}>🔊 ฟัง</button><button onClick={() => play(true)}>🐢 ฟังช้า</button></div>
      <textarea className="gm-type" rows={2} lang="en" aria-label="พิมพ์ประโยคภาษาอังกฤษที่ได้ยิน" value={typed} disabled={res != null} onChange={(e) => setTyped(e.target.value)} placeholder="พิมพ์ตรงนี้" autoCapitalize="off" autoComplete="off" spellCheck={false} />
      {res == null
        ? <button className="primary gm-go" disabled={!typed.trim()} onClick={check}>ตรวจ</button>
        : <>
            <p className={`gm-fb ${res >= 0.85 ? 'ok' : 'no'}`}>{res >= 0.85 ? '✅' : '🟡'} ถูก {Math.round(res * 100)}%</p>
            <p lang="en" className="gm-answer">{x.en}</p><p className="small muted">{x.th}{miss.length ? ` · คำที่พลาด: ${miss.join(', ')}` : ''}</p>
            <button className="primary gm-go" onClick={next}>{i + 1 >= items.length ? 'ดูคะแนน' : 'ข้อต่อไป →'}</button>
          </>}
    </div>
  );
}

/** Sixty seconds of Thai meanings: pick the English phrase among four. Each right answer in a row is worth more. */
function Rush({ pool, onEnd }: { pool: Pair[]; onEnd: (s: number) => void }) {
  const deck = useMemo(() => shuffle(pool), [pool]);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(60);
  const [points, setPoints] = useState(0);
  const [combo, setCombo] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'no' | null>(null);
  const ended = useRef(false);
  const latest = useRef(0); latest.current = points;
  useEffect(() => {
    const iv = setInterval(() => setLeft((s) => { if (s <= 1 && !ended.current) { ended.current = true; clearInterval(iv); setTimeout(() => onEnd(latest.current)); } return Math.max(0, s - 1); }), 1000);
    return () => clearInterval(iv);
  }, []);
  const x = deck[i % deck.length];
  const options = useMemo(() => shuffle([x, ...pick(pool.filter((y) => y.en !== x.en), 3)]), [i]);
  const answer = (y: Pair) => {
    if (ended.current) return;
    const ok = y === x;
    sfx(ok ? 'ok' : 'no'); setFlash(ok ? 'ok' : 'no'); setTimeout(() => setFlash(null), 250);
    if (ok) { setPoints((n) => n + 5 + Math.min(combo, 10)); setCombo((c) => c + 1); } else setCombo(0);
    setI(i + 1);
  };
  return (
    <div className={`gm-rush ${flash ?? ''}`}>
      <div className="gm-rush-top"><span className={`gm-time ${left <= 10 ? 'low' : ''}`} role="timer" aria-label={`เหลือเวลา ${left} วินาที`}>⏱️ {left}</span><span>คะแนน <b>{points}</b></span><span>{combo >= 2 ? `🔥 คอมโบ ${combo}` : ''}</span></div>
      <div className="pt-bar" aria-hidden="true"><i style={{ width: `${(100 * left) / 60}%` }} /></div>
      <p className="gm-th">{x.th}</p>
      <div className="gm-opts" lang="en">{options.map((y, k) => <button key={k} onClick={() => answer(y)}>{y.en}</button>)}</div>
    </div>
  );
}
