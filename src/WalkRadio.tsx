import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { sfx, speak, stopAll } from './audio';
import { getCoachMistakes } from './coachMemory';
import { rounds, shiftAudio } from './microPractice';
import { savedWords } from './reading';
import { useStore } from './store';
import { go } from './ui';
import './shift-beat.css';

type Source = 'denali' | 'words' | 'mistakes';
type TrackItem = {
  id: string;
  tag: string;
  cue: string;
  cueSrc?: string;
  model: string;
  modelSrc?: string;
};

const SPEEDS = [0.85, 1, 1.15];
const GAPS = [3, 4, 6];

/** Hands-Free Audio Shadowing Radio (Mr.Phoops #8 Dr. Tany — train while walking, running, or resting eyes). */
export function WalkRadio() {
  const { p } = useStore();
  const [source, setSource] = useState<Source>('denali');
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'cue' | 'gap' | 'model'>('idle');
  const [gapLeft, setGapLeft] = useState(0);
  const [rate, setRate] = useState(1);
  const [gapSec, setGapSec] = useState(4);
  const [blind, setBlind] = useState(false);
  const runId = useRef(0);
  const live = useRef({ rate, gapSec });
  live.current = { rate, gapSec };

  const tracks = useMemo<TrackItem[]>(() => {
    if (source === 'words') {
      const list = savedWords(p);
      if (list.length) {
        return list.map((w, i) => ({
          id: 'w-' + i,
          tag: `💎 ศัพท์ที่เก็บไว้ · ${w.word}`,
          cue: w.sentence,
          model: `${w.word}. ${w.meaning}`,
        }));
      }
    }
    if (source === 'mistakes') {
      const ms = getCoachMistakes();
      if (ms.length) {
        return ms.map((m) => ({
          id: 'm-' + m.id,
          tag: `🧠 แก้คำพลาด · ${m.pattern}`,
          cue: `Try saying this naturally instead of: ${m.wrong}`,
          model: m.fix,
        }));
      }
    }
    return rounds.map((r) => ({
      id: r.id,
      tag: `🏔️ เดนาลี · ${r.category} · ${r.level}`,
      cue: r.line,
      cueSrc: shiftAudio(r.id, 'line'),
      model: r.answer,
      modelSrc: shiftAudio(r.id, 'answer'),
    }));
  }, [source, p]);

  const safeIdx = index % Math.max(1, tracks.length);
  const current = tracks[safeIdx];

  const stop = () => {
    runId.current++;
    stopAll();
    setPlaying(false);
    setPhase('idle');
    setGapLeft(0);
  };

  useEffect(() => () => { runId.current++; stopAll(); }, []);

  const sleepCountdown = async (sec: number, id: number) => {
    for (let s = sec; s >= 1; s--) {
      if (runId.current !== id) return false;
      setGapLeft(s);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setGapLeft(0);
    return runId.current === id;
  };

  const playFrom = async (startAt: number) => {
    stop();
    const id = ++runId.current;
    setPlaying(true);
    let cur = startAt;
    while (runId.current === id && tracks.length) {
      const item = tracks[cur % tracks.length];
      setIndex(cur % tracks.length);

      // 1. Cue
      setPhase('cue');
      await speak(item.cue, 'will', { src: item.cueSrc, rate: live.current.rate });
      if (runId.current !== id) return;

      // 2. Speaking Gap (Hands-free output!)
      setPhase('gap');
      sfx('tap');
      const okGap = await sleepCountdown(live.current.gapSec, id);
      if (!okGap) return;

      // 3. Native Model Answer
      setPhase('model');
      await speak(item.model, 'jess', { src: item.modelSrc, rate: live.current.rate });
      if (runId.current !== id) return;

      // Short breather before next item
      await new Promise((r) => setTimeout(r, 900));
      cur = (cur + 1) % tracks.length;
    }
  };

  const switchSource = (next: Source) => {
    stop();
    setSource(next);
    setIndex(0);
  };

  const jump = (delta: number) => {
    const next = (safeIdx + delta + tracks.length) % tracks.length;
    setIndex(next);
    if (playing) void playFrom(next);
  };

  const wordsCount = savedWords(p).length;
  const mistakesCount = getCoachMistakes().length;

  return (
    <div className="wr-shell">
      <header className="sb-topbar">
        <button className="eb-link" onClick={() => go('/shift')}><Icon name="left" size={17} /> กลับ</button>
        <span className="sb-lego-pill">🎧 โหมดฟังเดินเล่น · Walk Radio</span>
        <button className="eb-link" onClick={() => setBlind((b) => !b)}>{blind ? '👁️ แสดงข้อความ' : '🙈 ซ่อนข้อความ'}</button>
      </header>

      <div className="wr-tabs" role="tablist" aria-label="เลือกเพลย์ลิสต์เสียง">
        <button className="sb-cta-soft" aria-pressed={source === 'denali'} onClick={() => switchSource('denali')}>
          🏔️ เดนาลี ({rounds.length})
        </button>
        <button className="sb-cta-soft" aria-pressed={source === 'words'} onClick={() => switchSource('words')}>
          💎 ศัพท์ที่เก็บ ({wordsCount})
        </button>
        <button className="sb-cta-soft" aria-pressed={source === 'mistakes'} onClick={() => switchSource('mistakes')}>
          🧠 คำที่เคยพลาด ({mistakesCount})
        </button>
      </div>

      {source === 'words' && !wordsCount && (
        <p className="muted" style={{ margin: 0 }}>ยังไม่มีศัพท์ในคลัง — เล่นเพลย์ลิสต์เดนาลีแทนให้ก่อนนะ</p>
      )}
      {source === 'mistakes' && !mistakesCount && (
        <p className="muted" style={{ margin: 0 }}>ยังไม่มีคำที่พลาดบันทึกไว้ — เล่นเพลย์ลิสต์เดนาลีแทนให้ก่อนนะ</p>
      )}

      {current && (
        <section className="wr-card">
          <span className="eb-kicker">{current.tag} · แทร็ก {safeIdx + 1}/{tracks.length}</span>

          <span className={`wr-phase-badge ${phase === 'gap' ? 'gap' : ''}`} role="status">
            {phase === 'cue' && '🎧 1. ฟังโจทย์'}
            {phase === 'gap' && `🗣️ 2. ตาคุณพูดออกเสียง! (${gapLeft} วิ)`}
            {phase === 'model' && '✨ 3. ฟังเฉลยแบบเนทีฟ'}
            {phase === 'idle' && 'พร้อมเปิดฟังตอนเดิน ออกกำลังกาย หรือพักสายตา'}
          </span>

          {phase === 'gap' ? (
            <div className="wr-gap-ring" aria-live="polite">{gapLeft}</div>
          ) : (
            <WaveBars playing={playing && (phase === 'cue' || phase === 'model')} />
          )}

          {!blind ? (
            <div style={{ display: 'grid', gap: 10 }}>
              <p className="sb-transcript" lang="en">“{current.cue}”</p>
              <p style={{ margin: 0, color: 'var(--l-green)', fontWeight: 600 }} lang="en">
                → {current.model}
              </p>
            </div>
          ) : (
            <p className="muted" style={{ margin: 0 }}>โหมดปิดข้อความ — ฟังด้วยหูแล้วพูดตามได้เลย</p>
          )}

          <div className="wr-controls">
            <button className="wr-skip" onClick={() => jump(-1)} aria-label="ประโยคก่อนหน้า">
              <Icon name="previous" size={22} />
            </button>
            <button
              className="wr-play"
              onClick={() => (playing ? stop() : void playFrom(safeIdx))}
              aria-label={playing ? 'หยุดเล่น' : 'เริ่มเปิด Walk Radio'}
            >
              {playing ? (
                <svg viewBox="0 0 24 24" width={28} height={28} fill="currentColor" aria-hidden="true">
                  <rect x="6" y="4" width="4" height="16" rx="1.5" />
                  <rect x="14" y="4" width="4" height="16" rx="1.5" />
                </svg>
              ) : (
                <Icon name="play" size={30} filled />
              )}
            </button>
            <button className="wr-skip" onClick={() => jump(1)} aria-label="ประโยคถัดไป">
              <Icon name="next" size={22} />
            </button>
          </div>

          <div className="sb-btn-row" style={{ justifyContent: 'center' }}>
            <button
              className="sb-cta-soft"
              onClick={() => setRate((r) => SPEEDS[(SPEEDS.indexOf(r) + 1) % SPEEDS.length])}
            >
              ⚡ ความเร็ว {rate}×
            </button>
            <button
              className="sb-cta-soft"
              onClick={() => setGapSec((g) => GAPS[(GAPS.indexOf(g) + 1) % GAPS.length])}
            >
              ⏱ เว้นจังหวะพูด {gapSec} วิ
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

function WaveBars({ playing }: { playing: boolean }) {
  return (
    <div className={`sb-wave-bars ${playing ? 'playing' : ''}`} aria-hidden="true">
      {Array.from({ length: 23 }, (_, i) => (
        <i key={i} style={{ height: `${10 + Math.round(Math.abs(Math.sin(i * 0.75)) * 32)}px` }} />
      ))}
    </div>
  );
}
