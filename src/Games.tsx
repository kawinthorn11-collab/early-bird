// Mini-games built from the lessons' own phrases: match, sentence builder, dictation and a 60-second rush.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Companion } from './Companion';
import { useStore, addXp, markDone } from './store';
import { GAMES, buildable, gameKey, missedWords, pick, cardsFor, shuffle, tiles, typedScore, type GameId, type PlayCard as Pair } from './gamePool';
import { Icon } from './Icon';
import { sets, completedSets, nextSet, roundKey } from './phraseSets';
import { todayISO } from './dates';
import { asset, sfx, speak, stopAll, type Voice } from './audio';
import { celebrate, go, listState, openFromList, scrollStudy } from './ui';
import { Listen } from './Listen';

const symbols = ['layers','trail','headset','clock'] as const;
function silence() {
  dispatchEvent(new Event('eb-listen'));
  stopAll();
}
function playLine(x:Pair) {
  silence();
  return speak(x.line,x.voice as Voice,{ src:x.src, lang:'en' }).catch(()=>{});
}

export function GamesHub() {
  const { p, s, setSettings } = useStore();
  const language = s.gameLanguage ?? 'en';
  const mine = Object.keys(p.b2?.eps ?? {}).length;
  const finished=completedSets(p);
  const pickSet=nextSet(sets,finished);
  const next=sets[pickSet];
  const count=sets.filter(r=>finished.has(roundKey(r.id))).length;
  useEffect(()=>{
    const {y}=listState('/games',{});
    if (y===undefined) return;
    const frame=requestAnimationFrame(()=>scrollStudy(y));
    return ()=>cancelAnimationFrame(frame);
  },[]);
  const started = p.days[todayISO()]?.done ?? [];
  return <div className="camp-page camp-play">
    <div className="camp-row">
      <h1>เกมฝึกภาษา</h1>
      <button className="camp-link" onClick={()=>go('/words')}><Icon name="save" size={17}/> สมุดศัพท์</button>
    </div>
    <div className="play-featured">
    <button className="play-hero play-diner" type="button" data-start-audio onClick={()=>go('/games/orders')}>
      <img src={asset('camp/scenes/shift.webp')} alt=""/>
      <span><small>ร้านจำลอง · Denali</small><b>ฟังแล้วเสิร์ฟ</b>
        <em>จัดถาดตามเสียง แล้วพูดทวนออเดอร์</em>
        <strong><Icon name="cutlery" size={17}/> เล่น 3 โต๊ะ</strong></span>
      <Companion pose="server" size={142}/>
    </button>
    <button className="play-hero" type="button" data-start-audio onClick={() => go('/ear')}>
      <img src={asset('camp/scenes/sound.webp')} alt=""/>
      <span><small>ฟังให้จบก่อนเปิดคำตอบ</small><b>ฟังแล้วเลือก</b>
        <em>จับใจความ เรียงประโยค และตอบกลับ</em>
        <strong><Icon name="play" size={17} filled/> เล่น 3 ข้อ</strong></span>
      <Companion pose="listen" size={150}/>
    </button>
    </div>
    <button type="button" className="play-stories" onClick={()=>openFromList('/games',{},'/books/phrases')}>
      <Companion pose="read" size={87}/>
      <span><b>ด่านฟังวลี</b>
        <span>{pickSet+1}. {next.title} · {next.clues.length} ข้อ</span></span>
      <span className="play-sets">ผ่าน {count}/{sets.length} ชุด
        <progress value={count} max={sets.length} aria-label="ชุดวลีที่ผ่าน"/>
      </span>
      <Icon name="next" size={22}/>
    </button>
    <div className="camp-row play-heading">
      <h2>ทวนจากบทเรียน</h2>
      <div role="group" aria-label="ภาษาคำใบ้" className="play-switch">
        {(['en','th'] as const).map(lang=><button key={lang} aria-pressed={language===lang}
          onClick={()=>setSettings({gameLanguage:lang})}>{lang==='en'?'English → English':'คำใบ้ไทย'}</button>)}
      </div>
    </div>
    <ul className="play-cards">
      {(Object.keys(GAMES) as GameId[]).map((g, i) => {
        const st = p.games?.[g];
        return <li key={g}><button type="button" className="camp-paper" onClick={() => go('/games/'+g)} data-start-audio>
          <i><Icon name={symbols[i]} size={26}/></i>
          <span><b>{GAMES[g].th}</b>
            <small>{GAMES[g].note}</small>
            {st && <em>สถิติ {st.best} · {st.plays} รอบ{started.includes(gameKey(g))?' · เล่นวันนี้แล้ว':''}</em>}
          </span>
          <Icon name="next" size={18}/>
        </button></li>;
      })}
    </ul>
    <p className="play-info">{mine ? 'เน้นวลีจากด่านที่ผ่านแล้ว' : 'เริ่มจากวลีในด่านแรก ๆ'} · จบเกมและทำคะแนนได้ รับ XP กับขนมให้น้องวันละครั้งต่อเกม</p>
    <button className="camp-quiet" onClick={()=>go('/shift-loop/blitz')}><Icon name="repeat" size={18}/> ทวน 6 ข้อจากคำที่เก็บและบทสนทนา</button>
  </div>;
}

export function GamePage({ id }: { id: string }) {
  const g = id as GameId;
  if (!Object.hasOwn(GAMES,g)) return <p className="center pad">ไม่พบเกมนี้ <button className="link" onClick={() => go('/games')}>กลับ</button></p>;
  return <Game key={g} g={g} />;
}

function Game({ g }: { g: GameId }) {
  const { p, update, s:settings } = useStore();
  const [pool] = useState(() => cardsFor(p,settings.gameLanguage ?? 'en',g));
  const [gain, setGain] = useState(0);
  const [review, setReview] = useState<Pair[]>([]);
  const [previousBest, setBest] = useState(0);
  const guard = useRef(false);
  useEffect(()=>()=>stopAll(),[]);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  const best = p.games?.[g]?.best ?? 0;
  const finish = (s: number, missed:Pair[] = []) => {
    if (guard.current) return;
    guard.current = true;
    silence(); scrollStudy();
    setReview([...new Set(missed)]);
    setScore(s); setBest(best);
    const reward = s>0 ? Math.min(40, 10 + Math.round(s/5)) : 0;
    setGain(p.days[todayISO()]?.done.includes(gameKey(g)) ? 0 : reward);
    update((pp) => {
      const st = ((pp.games ??= {})[g] ??= { best: 0, plays: 0 });
      st.best = Math.max(st.best, s); st.plays++;
      if (reward && !pp.days[todayISO()]?.done.includes(gameKey(g))) {
        addXp(pp, reward);
        markDone(pp, gameKey(g));
      }
    });
    if (s > best) celebrate(true); else if (s > 0) sfx('win');
  };
  const again = () => { guard.current = false; silence(); scrollStudy(); setScore(null); setRound((r) => r + 1); };
  return (
    <div className="gm gm-play">
      <div className="gm-top"><h1>{GAMES[g].th}</h1><span>สถิติ {best}</span></div>
      {score == null ? (
        g === 'match' ? <Match key={round} pool={pool} onEnd={finish} />
          : g === 'build' ? <Build key={round} pool={pool} onEnd={finish} />
            : g === 'dictation' ? <Dictation key={round} pool={pool} onEnd={finish} />
              : <Rush key={round} pool={pool} onEnd={finish} />
      ) : (
        <section className="pt-card gm-end">
          <Companion pose={score > 0 ? 'win':'hello'} size={142}/>
          <p className="gm-end-h">{score > previousBest ? 'สถิติใหม่!' : 'จบรอบแล้ว'}</p>
          <p className="gm-score"><b>{score}</b> คะแนน</p>
          <p className="small muted">{gain ? '+'+gain+' XP · ได้ขนมให้น้อง 1 ชิ้น' : score ? 'รับรางวัลเกมนี้วันนี้แล้ว' : 'ลองฟังซ้ำแล้วเล่นอีกครั้งได้'}</p>
          <div className="pt-row"><button className="primary" onClick={again}>เล่นอีกรอบ</button><button onClick={() => go('/pet')}>ให้อาหารน้อง</button><button className="link" onClick={() => go('/games')}>เกมอื่น</button></div>
          {review.length > 0 && <section className="gm-review">
            <h2>ลองฟังซ้ำ · {review.length} ประโยค</h2>
            {review.map(x=><div key={x.en}>
              <div><b lang="en">{x.line}</b><p lang={x.lang}>{x.focus && <strong lang="en">{x.focus} · </strong>}{x.meaning}</p></div>
              <Listen line={x.line} src={x.src} voice={x.voice as Voice} title="ฟังอีกครั้ง"/>
            </div>)}
          </section>}
        </section>
      )}
    </div>
  );
}

type GameProps = { pool:Pair[]; onEnd:(score:number, missed:Pair[])=>void };

function GameSteps({ n, total, children }:{ n:number; total:number; children:string }) {
  return <div className="gm-steps">
    <div><p>{children}</p><b>{n} / {total}</b></div>
    <progress value={n} max={total} aria-label="ความคืบหน้า"/>
  </div>;
}

function LineButtons({ x, slow=true, onError }:{x:Pair; slow?:boolean; onError?:()=>void}) {
  const props = {line:x.line,src:x.src,voice:x.voice as Voice,onUnavailable:onError};
  return <div className="gm-listen">
    <Listen {...props} title="ฟังประโยค"/>
    {slow && <Listen {...props} title="ฟังช้า" slow/>}
  </div>;
}

/** Two groups of three keep both sides visible. Take time to hear each example. */
function Match({ pool, onEnd }: GameProps) {
  const groups = useMemo(()=>{
    const cards = pick(pool,6);
    return [cards.slice(0,3),cards.slice(3)].map(left=>({left,right:shuffle(left)}));
  },[pool]);
  const [round, setRound] = useState(0);
  const {left,right} = groups[round];
  const [active, choose] = useState<Pair>();
  const [done, complete] = useState<Pair[]>([]);
  const [missed, miss] = useState<Pair[]>([]);
  const [bad, reject] = useState<Pair>();
  const full = done.length === (round+1)*3;
  const last = done.at(-1);
  const select = (item:Pair) => {
    if (!active || done.includes(item)) return;
    if (active === item) {
      complete([...done,item]); reject(undefined); choose(undefined);
      sfx('ok'); void playLine(item);
    } else {
      sfx('no'); reject(item); miss([...missed,active]);
    }
  };
  const next = () => {
    if (round===0) { silence(); setRound(1); scrollStudy(); }
    else onEnd(Math.max(10,100 - 8*missed.length),missed);
  };
  return <div className="gm-match">
    <GameSteps n={done.length} total={6}>จับคู่วลีกับความหมาย</GameSteps>
    <div className="gm-cols" key={round}>
      <ul aria-label="วลีอังกฤษ">{left.map(x=><li key={x.en}>
        <button lang="en" aria-pressed={active===x} className={done.includes(x)?'ok':active===x?'on':''}
          disabled={done.includes(x)} onClick={()=>{ choose(active===x?undefined:x); reject(undefined); }}>
          {done.includes(x) && <Icon name="check" size={15}/>}{x.en}
        </button>
      </li>)}</ul>
      <ul aria-label="ความหมาย">{right.map(x=><li key={x.en}>
        <button className={done.includes(x)?'ok':bad===x?'shake':''} disabled={!active||done.includes(x)||bad===x}
          lang={x.lang} onClick={()=>select(x)}>{x.meaning}</button>
      </li>)}</ul>
    </div>
    <div className="gm-coach" role="status">
      <Companion pose={bad?'read':active?'listen':full?'win':'hello'} size={56}/>
      {bad ? <span>ยังไม่ตรง ลองอีกความหมายดูนะ</span>
        : active ? <span>เลือกความหมายของ <b lang="en">{active.en}</b></span>
        : last && done.length>round*3 ? <span lang="en">{last.line}</span>
        : <span>แตะวลีก่อน แล้วเลือกความหมายที่ตรงกัน</span>}
    </div>
    {full && <button className="primary gm-go" onClick={next}>{round ? 'ดูคะแนน' : 'จับคู่อีก 3 วลี'} <Icon name="arrow" size={18}/></button>}
  </div>;
}

function Clue({ x }: {x:Pair}) {
  return <div className="gm-clue">
    {x.focus && <span>ความหมายของ <b lang="en">{x.focus}</b></span>}
    <p lang={x.lang}>{x.meaning}</p>
  </div>;
}

/** Listen to the entire line. The English clue defines its key phrase. */
function Build({pool,onEnd}:GameProps) {
  const items = useMemo(()=>pick(pool.filter(buildable),5),[pool]);
  const [i, step] = useState(0);
  const [picked, order] = useState<number[]>([]);
  const [checked, check] = useState(false);
  const missed = useRef<Pair[]>([]);
  const x=items[i];
  const tokens = useMemo(()=>x ? tiles(x.en) : [],[x]);
  const scrambled = useMemo(()=>{
    const result = shuffle(tokens.map((_,k)=>k));
    if (result.length && result.every((v,k)=>tokens[v]===tokens[k])) result.push(result.shift()!);
    return result;
  },[tokens]);
  if (!x) return <p>ยังมีประโยคไม่พอ ลองเปลี่ยนภาษาคำใบ้</p>;
  const ok = picked.map(k=>tokens[k]).join(' ') === tokens.join(' ');
  const submit = () => {
    check(true);
    if (!ok) missed.current.push(x);
    sfx(ok ? 'ok':'no');
    void playLine(x);
  };
  const next = () => {
    if (i+1>=items.length) onEnd(20*(items.length-missed.current.length),missed.current);
    else { silence(); step(i+1); order([]); check(false); scrollStudy(); }
  };
  return <div className="gm-build">
    <GameSteps n={i+1} total={items.length}>ฟังแล้วเรียงคำตามที่ได้ยิน</GameSteps>
    <LineButtons key={i} x={x}/>
    <div className="gm-line" lang="en">{picked.length ? picked.map((k,j)=>
      <button key={k} disabled={checked} onClick={()=>order(picked.filter((_,q)=>q!==j))}>{tokens[k]}</button>)
      : <span className="muted" lang="th">แตะคำด้านล่าง แตะซ้ำเพื่อเอาออก</span>}</div>
    {!checked && <div className="gm-tiles" lang="en">{scrambled.map(k=>
      <button key={k} disabled={picked.includes(k)} onClick={()=>order([...picked,k])}>{tokens[k]}</button>)}</div>}
    {checked ? <div className={'gm-check '+(ok?'ok':'no')} role="status">
      <b>{ok ? 'เรียงถูกแล้ว' : 'ลองอ่านตามประโยคนี้'}</b>
      {!ok && <p lang="en">{x.en}</p>}
      <Clue x={x}/>
    </div> : <details key={i} className="gm-help"><summary>เปิดคำใบ้</summary><Clue x={x}/></details>}
    {!checked ? <button className="primary gm-go" disabled={picked.length!==tokens.length} onClick={submit}>ตรวจคำตอบ</button>
      : <button className="primary gm-go" onClick={next}>{i+1>=items.length?'ดูคะแนน':'ข้อต่อไป'} <Icon name="arrow" size={18}/></button>}
  </div>;
}

function Dictation({pool,onEnd}:GameProps) {
  const items = useMemo(()=>pick(pool.filter(x=>tiles(x.en).length>=3 && tiles(x.en).length<=12),5),[pool]);
  const [i,step] = useState(0);
  const [typed,write] = useState('');
  const [result,score] = useState<number>();
  const [failed,warn] = useState(false);
  const points = useRef(0);
  const missed = useRef<Pair[]>([]);
  const x = items[i];
  if (!x) return <p>ยังมีประโยคไม่พอ ลองเปลี่ยนภาษาคำใบ้</p>;
  const check = () => {
    silence();
    const s = typedScore(x.en,typed);
    if (s<1) missed.current.push(x);
    score(s); points.current += Math.round(s*20); sfx(s>=0.85?'ok':'no');
  };
  const next = () => {
    if (i+1>=items.length) onEnd(points.current,missed.current);
    else { silence(); step(i+1); write(''); score(undefined); warn(false); scrollStudy(); }
  };
  const missing = result!=null ? missedWords(x.en,typed) : [];
  return <div className="gm-dict">
    <GameSteps n={i+1} total={items.length}>ฟังแล้วพิมพ์เป็นภาษาอังกฤษ</GameSteps>
    <div className="gm-ears">
      <Companion pose={result===1?'win':result!=null?'read':'listen'} size={95}/>
      <LineButtons key={i} x={x} onError={()=>warn(true)}/>
    </div>
    <textarea className="gm-type" rows={2} lang="en" aria-label="พิมพ์ประโยคภาษาอังกฤษที่ได้ยิน"
      value={typed} maxLength={280} disabled={result!=null} onChange={e=>write(e.target.value)} placeholder="Type what you hear…"
      autoCapitalize="off" autoComplete="off" spellCheck={false}/>
    {result==null ? <>
      <small>ฟังซ้ำได้ตามสบาย ไม่ต้องใส่ตัวพิมพ์ใหญ่หรือจุดท้ายประโยค</small>
      <button className="primary gm-go" disabled={!typed.trim()} onClick={check}>ตรวจคำตอบ</button>
      {!typed.trim() && <button className="camp-link" onClick={check}>{failed?'เสียงไม่มา ดูประโยคแทน':'ขออ่านประโยคนี้'} · 0 คะแนน</button>}
    </> : <>
      <div className={'gm-check '+(result>=0.85?'ok':'no')} role="status">
        <b>{typed.trim()?'ตรงกับเสียง '+Math.round(result*100)+'%':'ลองฟังไปพร้อมกับอ่าน'}</b>
        <p lang="en">{x.en}</p>
        {missing.length>0 && typed.trim() && <small>คำที่ตกไป · <span lang="en">{missing.join(', ')}</span></small>}
        <Clue x={x}/>
      </div>
      <button className="primary gm-go" onClick={next}>{i+1>=items.length?'ดูคะแนน':'ข้อต่อไป'} <Icon name="arrow" size={18}/></button>
    </>}
  </div>;
}

/** Sixty seconds of meanings: pick the English phrase among four. Each right answer in a row is worth more. */
function Rush({ pool, onEnd }:GameProps) {
  const deck = useMemo(() => shuffle(pool), [pool]);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(60);
  const [started, begin] = useState(false);
  const [points, setPoints] = useState(0);
  const [combo, setCombo] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'no' | null>(null);
  const ended = useRef(false);
  const missed = useRef<Pair[]>([]);
  const [paused,pauseGame] = useState(false);
  const remaining = useRef(60000);
  const latest = useRef(0); latest.current = points;
  useEffect(() => {
    if (!started || paused) return;
    let last = performance.now();
    const pause = () => { last=performance.now(); };
    const iv = setInterval(() => {
      if (document.hidden || ended.current) return;
      const now=performance.now();
      remaining.current=Math.max(0,remaining.current-(now-last)); last=now;
      setLeft(Math.ceil(remaining.current/1000));
      if (!remaining.current) { ended.current=true; clearInterval(iv); onEnd(latest.current,missed.current); }
    }, 200);
    document.addEventListener('visibilitychange',pause);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange',pause); };
  }, [started,paused]);
  const x = deck[i % deck.length];
  const options = useMemo(() => shuffle([x, ...pick(pool.filter((y) => y.en !== x.en), 3)]), [i]);
  if (!started) return <div className="camp-paper gm-end">
    <Companion pose="hike" size={144}/>
    <h2>เลือกวลีที่ตรงกับความหมาย</h2>
    <p>ตอบถูกติดต่อกันจะได้คะแนนเพิ่ม มีเวลาเล่น 60 วินาที</p>
    <button className="camp-action" onClick={()=>begin(true)} data-start-audio>เริ่มจับเวลา</button>
  </div>;
  if (paused) return <div className="camp-paper gm-end">
    <Companion pose="hello" size={118}/>
    <h2>พักสักครู่ · เหลือ {left} วินาที</h2>
    <button className="camp-action" onClick={()=>pauseGame(false)}>เล่นต่อ</button>
  </div>;
  const answer = (y: Pair) => {
    if (ended.current) return;
    const ok = y === x;
    sfx(ok ? 'ok' : 'no'); setFlash(ok ? 'ok' : 'no'); setTimeout(() => setFlash(null), 250);
    if (ok) { setPoints((n) => n + 5 + Math.min(combo, 10)); setCombo((c) => c + 1); } else { setCombo(0); missed.current.push(x); }
    setI(i + 1);
  };
  return (
    <div className={`gm-rush ${flash ?? ''}`}>
      <div className="gm-rush-top"><span className={`gm-time ${left <= 10 ? 'low' : ''}`} role="timer" aria-label={`เหลือเวลา ${left} วินาที`}>⏱️ {left}</span><span>คะแนน <b>{points}</b></span><span>{combo >= 2 ? `🔥 คอมโบ ${combo}` : ''}</span></div>
      <button className="camp-link" onClick={()=>pauseGame(true)}>พักเวลา</button>
      <div className="pt-bar" aria-hidden="true"><i style={{ width: `${(100 * left) / 60}%` }} /></div>
      <p className="gm-th" lang={x.lang}>{x.meaning}</p>
      <div className="gm-opts" lang="en">{options.map((y, k) => <button key={k} onClick={() => answer(y)}>{y.en}</button>)}</div>
    </div>
  );
}
