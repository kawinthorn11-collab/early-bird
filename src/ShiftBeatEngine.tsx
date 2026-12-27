import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import cues from '../content/shift-listening.json';
import { asset, HAS_SERVER, playBlob, sfx, speak, stopAll, TUTOR_API } from './audio';
import { coachContext, getCoachMistakes, getMemory, recordCoachMistake, useCoachId, type CoachMistake } from './coachMemory';
import { todayISO } from './dates';
import { Icon } from './Icon';
import { idToken } from './membership';
import { finishMicro, nextMicro, optionsFor, rounds, shiftAudio, type Round } from './microPractice';
import { reducedMotion } from './motion';
import { PetSidekick } from './Pet';
import { pantry } from './petCare';
import { exampleKey, recordPractice, savedWords, saveWord } from './reading';
import { analyse, tokens, transcribe, unheard, useRecorder } from './speech';
const loudness = (db: number) => Math.max(0, Math.min(1, (db + 70) / 70));
import { addXp, markDone, useStore } from './store';
import { celebrate, go, scrollStudy } from './ui';
import './shift-beat.css';

type CueMap = Record<string, { question: string; focus: string; meaning: string }>;
const CUES = cues as CueMap;

const SHADOW_BEST_KEY = 'eb-v2-shadow-best';
const BLITZ_BEST_KEY = 'eb-v2-blitz-best';
const DAILY_TARGET = 3;

const readBest = (key: string) => {
  try { return Number(localStorage.getItem(key) || '0') || 0; } catch { return 0; }
};
const writeBest = (key: string, val: number) => {
  try { localStorage.setItem(key, String(val)); } catch {}
};

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** Dynamic Denali twist prompt so Beat 3 forces real output beyond memorized scripts. */
function twistFor(scene: Round): { speaker: string; prompt: string; cueTh: string; tipAmount: number } {
  const coworker = scene.category === 'ทำงานเป็นทีม';
  if (coworker) {
    return {
      speaker: 'เพื่อนร่วมงานที่ 49th State',
      prompt: `${scene.line} Also, the patio rush just started — can you handle this quickly?`,
      cueTh: 'เพื่อนร่วมงานส่งงานด่วนตอนร้านเริ่มยุ่ง ตอบสั้น ๆ ให้ชัดเจนว่าคุณรับเรื่องแล้วจะทำอะไรต่อ',
      tipAmount: 4,
    };
  }
  const byCat: Record<string, string> = {
    ต้อนรับ: `${scene.line} We just hiked Denali all morning, so we're starving!`,
    รับออร์เดอร์: `${scene.line} By the way, is there anything local from Alaska you'd recommend too?`,
    ดูแลโต๊ะ: `${scene.line} Sorry to bother you — we're catching the shuttle in 20 minutes.`,
    แก้ปัญหา: `${scene.line} Could you fix this soon? We really appreciate it.`,
  };
  return {
    speaker: 'ลูกค้าที่ 49th State Brewing',
    prompt: byCat[scene.category] ?? `${scene.line} What do you suggest?`,
    cueTh: 'ลูกค้ามีเงื่อนไขเพิ่มนิดหน่อย — กฎข้อ 1 ของ Mr.Phoops: พูดคำง่าย ๆ ให้ลูกค้าเข้าใจก่อน ไม่ต้องกลัวผิด!',
    tipAmount: 5,
  };
}

type BossResult = {
  understood: boolean;
  guestReply: string;
  whyWorkedTh: string;
  nativeUpgrade: string;
  mistake?: { pattern: string; wrong: string; fix: string };
};

/** Instant offline-safe Communication-First evaluator (Mr.Phoops Video #1). */
function evaluateLocally(scene: Round, userText: string): BossResult {
  const clean = userText.trim();
  const words = tokens(clean);
  const lower = clean.toLowerCase();
  let mistake: BossResult['mistake'];

  if (/\bi am agree\b|\bi'm agree\b/i.test(lower)) {
    mistake = { pattern: 'Stative verb (agree)', wrong: 'I am agree', fix: 'I agree / Sure thing!' };
  } else if (/\bcan you\b.*\bplease\b/i.test(lower) === false && /\bgive me\b/i.test(lower)) {
    mistake = { pattern: 'Polite service framing', wrong: clean.slice(0, 80), fix: scene.answer };
  } else if (/\bno have\b|\bdon't has\b|\bdoesn't has\b/i.test(lower)) {
    mistake = { pattern: 'Verb negation (have)', wrong: clean.slice(0, 80), fix: "We don't have..." };
  } else if (/\bwait a minute\b/i.test(lower) && !/please|one moment|just a/i.test(lower)) {
    mistake = { pattern: 'Softening wait time', wrong: 'Wait a minute', fix: 'Just one moment, please — I will check right away.' };
  } else if (words.length < 4) {
    mistake = { pattern: 'Expand short service reply', wrong: clean, fix: scene.answer };
  }

  const understood = words.length >= 2;
  const coworker = scene.category === 'ทำงานเป็นทีม';
  return {
    understood,
    guestReply: understood
      ? coworker
        ? 'Awesome, thanks Pete! I owe you a coffee after the rush.'
        : 'Oh, thank you so much! That sounds great — really appreciate it!'
      : 'Sorry, could you say that one more time?',
    whyWorkedTh: understood
      ? 'สื่อสารรู้เรื่องทันที! ลูกค้าเข้าใจเจตนาและรู้สึกเป็นกันเองแล้ว (กฎ Mr.Phoops ข้อ 1 ผ่านฉลุย)'
      : 'ลองเติมคำอีกนิดให้ครบใจความ เช่น บอกว่าจะทำอะไรให้ลูกค้าต่อ',
    nativeUpgrade: scene.answer,
    mistake,
  };
}

async function evaluateWithAI(
  scene: Round,
  twistPrompt: string,
  userText: string,
  ctxStr: string,
): Promise<BossResult> {
  const fallback = evaluateLocally(scene, userText);
  if (!TUTOR_API) return fallback;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const token = HAS_SERVER ? null : await idToken();
    if (!HAS_SERVER && !token) return fallback;
    const prompt = [
      `Roleplay at 49th State Brewing (Denali, Alaska).`,
      `Situation: ${twistPrompt}`,
      `Server (Pete) replied: "${userText}"`,
      `Model natural option: "${scene.answer}"`,
      `Evaluate with Communication-First rule (if a real American guest would understand Pete, understood=true even with small grammar errors).`,
      `Reply ONLY valid JSON: {"understood":true,"guestReply":"1 warm short English reply in character","whyWorkedTh":"1 short encouraging Thai line","nativeUpgrade":"1 natural English upgrade","mistake":{"pattern":"short grammar/phrasing label","wrong":"exact phrase","fix":"better phrase"} or null}`,
    ].join('\n');
    const res = await fetch(TUTOR_API, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify({
        mode: 'feedback',
        task: 'fast',
        partner: scene.category === 'ทำงานเป็นทีม' ? 'coworker' : 'guest',
        context: ctxStr,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok || !res.body) return fallback;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let raw = '';
    for (;;) {
      const part = await reader.read();
      raw += decoder.decode(part.value, { stream: !part.done });
      if (part.done) break;
    }
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return fallback;
    const parsed = JSON.parse(match[0]);
    if (typeof parsed.guestReply === 'string' && typeof parsed.nativeUpgrade === 'string') {
      return {
        understood: parsed.understood !== false,
        guestReply: parsed.guestReply,
        whyWorkedTh: parsed.whyWorkedTh || fallback.whyWorkedTh,
        nativeUpgrade: parsed.nativeUpgrade,
        mistake: parsed.mistake && parsed.mistake.fix ? parsed.mistake : fallback.mistake,
      };
    }
    return fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

function WaveBars({ playing }: { playing: boolean }) {
  return (
    <div className={`sb-wave-bars ${playing ? 'playing' : ''}`} role="img" aria-label={playing ? 'กำลังเล่นเสียง' : 'พร้อมเล่นเสียง'}>
      {Array.from({ length: 27 }, (_, i) => (
        <i key={i} style={{ height: `${10 + Math.round(Math.abs(Math.sin(i * 0.68 + 0.4)) * 34)}px` }} />
      ))}
    </div>
  );
}

/* ========================= MODE 1: 30-SECOND LAZY RESCUE (Mr.Phoops #5) ========================= */
function RescueMode() {
  const { p, update } = useStore();
  const [scene] = useState(() => nextMicro(p));
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState(false);
  const [spoken, setSpoken] = useState('');
  const rec = useRecorder(true);
  const today = todayISO();

  const playCue = async () => {
    setPlaying(true);
    try { await speak(scene.line, 'will', { src: shiftAudio(scene.id, 'line') }); }
    finally { setPlaying(false); }
  };

  useEffect(() => {
    const t = setTimeout(() => { void playCue(); }, 250);
    return () => { clearTimeout(t); stopAll(); };
  }, [scene.id]);

  const completeRescue = (reply: string, viaMic: boolean) => {
    setSpoken(reply);
    setDone(true);
    sfx('win');
    celebrate();
    update((pp) => {
      recordPractice(pp, 'shift-' + scene.id, 'ช่วยน้อง 30 วิ · ' + scene.goal, reply, viaMic);
      finishMicro(pp, scene.id, today, false);
      markDone(pp, 'shift-beat-' + scene.id);
      addXp(pp, 10);
    });
  };

  const quickFeed = () => {
    const dishes = pantry(p);
    if (!dishes.length) return;
    sfx('ok');
    update((pp) => {
      const pet = (pp.pet ??= { ate: [] });
      pet.ate.push(dishes[0].id);
      pet.lastFed = today;
    });
  };

  const toggleMic = async () => {
    if (rec.rec) {
      const out = await rec.stop();
      const heard = out.webText.trim() || scene.answer;
      completeRescue(heard, true);
    } else {
      stopAll();
      await rec.start();
    }
  };

  const quickOptions = useMemo(
    () => [scene.answer, `Sure! Right away.`, `Of course, let me check for you.`],
    [scene.answer],
  );

  return (
    <div className="sb-shell">
      <header className="sb-topbar">
        <button className="eb-link" onClick={() => go('/')}><Icon name="left" size={17} /> กลับหน้าแรก</button>
        <span className="sb-lego-pill">😴 โหมดช่วยน้อง 30 วิ · กฎ 1 ข้อ</span>
      </header>
      <section className="sb-stage">
        {!done ? (
          <>
            <span className="eb-kicker">ทำลายกำแพงขี้เกียจ · ตอบแค่ 1 ประโยคก็ชนะเลย</span>
            <h1 style={{ margin: 0, textAlign: 'left' }}>{scene.goal}</h1>
            <div className="sb-wave-box">
              <div className="sb-wave-head">
                <span>{scene.category === 'ทำงานเป็นทีม' ? 'เพื่อนร่วมงานพูดว่า…' : 'ลูกค้าพูดว่า…'}</span>
                <button className="eb-link" onClick={() => void playCue()}>🔊 ฟังอีกครั้ง</button>
              </div>
              <WaveBars playing={playing} />
              <p className="sb-transcript" lang="en">“{scene.line}”</p>
            </div>
            <div className="sb-mic-stage">
              <button
                type="button"
                className={`sb-mic-btn ${rec.rec ? 'live' : ''}`}
                style={{ '--lvl': loudness(rec.db).toFixed(2) } as CSSProperties}
                onClick={() => void toggleMic()}
                aria-label={rec.rec ? 'หยุดอัดเสียง' : 'แตะแล้วพูดตอบ'}
              >
                <Icon name="speak" size={32} />
              </button>
              <strong>{rec.rec ? 'กำลังฟัง… พูดจบแล้วแตะหยุด' : 'แตะไมค์แล้วพูดสั้น ๆ 1 ประโยค'}</strong>
              <small className="muted">หรือถ้าไม่สะดวกพูดตอนนี้ แตะประโยคด้านล่างเพื่อตอบทันทีก็ได้:</small>
              <div className="sb-choices" style={{ width: '100%' }}>
                {quickOptions.map((opt, idx) => (
                  <button key={opt} className="sb-choice" onClick={() => completeRescue(opt, false)}>
                    <span className="sb-choice-key">{idx + 1}</span>
                    <span lang="en">{opt}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="sb-payoff">
            <span className="sb-payoff-stamp">🎉 ปลดล็อกโมเมนตัมแล้ว! +10 XP · ได้มัฟฟินให้น้อง</span>
            <h1 style={{ margin: 0 }}>เก่งมาก! แค่เริ่มได้ก็ชนะใจตัวเองแล้ว</h1>
            <p className="muted">คำตอบของคุณ: <b lang="en">“{spoken}”</b></p>
            <PetSidekick moodOverride="happy" cheer="เย้! วันนี้เริ่มได้แล้ว ป้อนขนมให้น้องหน่อย 🧁" onQuickFeed={quickFeed} />
            <div className="sb-btn-row" style={{ justifyContent: 'center' }}>
              <button className="sb-cta" onClick={() => go('/shift-loop')}>🔥 ไหลต่อกะเต็ม 90 วิเลย →</button>
              <button className="sb-cta-soft" onClick={() => go('/')}>พอแล้ววันนี้</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/* ========================= MODE 2: 90s MISTAKE & MINING BLITZ (Mr.Phoops #3) ========================= */
type BlitzCard = {
  id: string;
  tag: string;
  prompt: string;
  hint: string;
  answer: string;
  options: string[];
  audioSrc?: string;
};

function BlitzMode() {
  const { p, update } = useStore();
  const today = todayISO();
  const deck = useMemo<BlitzCard[]>(() => {
    const cards: BlitzCard[] = [];
    const mistakes: CoachMistake[] = getCoachMistakes();
    mistakes.slice(0, 4).forEach((m, idx) => {
      const distractors = rounds.slice(idx * 2, idx * 2 + 2).map((r) => r.answer);
      cards.push({
        id: 'm-' + m.id,
        tag: `🧠 แก้จุดที่เคยพลาด · ${m.pattern}`,
        prompt: `แทนที่จะพูดว่า “${m.wrong}” แบบเนทีฟพูดยังไง?`,
        hint: 'จำจากสมุดข้อผิดพลาดส่วนตัว (Mr.Phoops #3)',
        answer: m.fix,
        options: optionsFor('m-' + m.id, [m.fix, ...distractors]),
      });
    });

    const words = savedWords(p).slice(0, 4);
    words.forEach((w, idx) => {
      const others = rounds.slice(idx + 3, idx + 5).map((r) => CUES[r.id]?.focus || r.quiz.answer);
      cards.push({
        id: 'w-' + idx + '-' + w.word,
        tag: '💎 ศัพท์ที่ขุดเก็บไว้',
        prompt: w.sentence.replace(new RegExp(w.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '_____'),
        hint: `Eng→Eng: ${w.meaning}`,
        answer: w.word,
        options: optionsFor('w-' + w.word, [w.word, ...others.filter((x) => x !== w.word)].slice(0, 3)),
      });
    });

    // Always pad to 6 crisp cards with Denali shift chunks
    let i = 0;
    while (cards.length < 6 && i < rounds.length) {
      const r = rounds[(i * 7) % rounds.length];
      const cue = CUES[r.id];
      const opts = optionsFor('b-' + r.id, [r.quiz.answer, ...r.quiz.distractors]);
      cards.push({
        id: 'r-' + r.id,
        tag: `🏔️ เดนาลี · ${r.category}`,
        prompt: r.answer.replace(r.quiz.answer, '_____'),
        hint: cue ? `ลูกค้าพูด: "${r.line}" · ${cue.meaning}` : r.line,
        answer: r.quiz.answer,
        options: opts,
        audioSrc: shiftAudio(r.id, 'answer'),
      });
      i++;
    }
    return cards.slice(0, 6);
  }, [p]);

  const [idx, setIdx] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(90);
  const [picked, setPicked] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [prevBest] = useState(() => readBest(BLITZ_BEST_KEY));

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => {
      setLeft((v) => {
        if (v <= 1) { setFinished(true); return 0; }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [finished]);

  useEffect(() => () => stopAll(), []);

  const card = deck[idx];
  const pick = (opt: string) => {
    if (picked || finished) return;
    setPicked(opt);
    const ok = opt === card.answer;
    sfx(ok ? 'ok' : 'no');
    if (ok) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));
      setScore((s) => s + 10 + nextCombo * 2);
      if (card.audioSrc) void speak(card.answer, 'will', { src: card.audioSrc });
    } else {
      setCombo(0);
    }
    setTimeout(() => {
      setPicked(null);
      if (idx + 1 < deck.length) {
        setIdx((n) => n + 1);
      } else {
        setFinished(true);
        const finalScore = ok ? score + 10 + (combo + 1) * 2 : score;
        if (finalScore > prevBest) writeBest(BLITZ_BEST_KEY, finalScore);
        sfx('win');
        celebrate(true);
        update((pp) => {
          addXp(pp, 20);
          markDone(pp, 'blitz-' + today);
        });
      }
    }, ok ? 650 : 1200);
  };

  if (finished) {
    const isRecord = score > prevBest && score > 0;
    return (
      <div className="sb-shell">
        <header className="sb-topbar">
          <button className="eb-link" onClick={() => go('/')}><Icon name="left" size={17} /> วันนี้</button>
          <span className="sb-lego-pill">⚡ 90s Mistake Blitz</span>
        </header>
        <section className="sb-stage">
          <div className="sb-payoff">
            <span className="sb-payoff-stamp">{isRecord ? '🏆 สถิติใหม่!' : '⚡ จบรอบ Blitz!'} +{score} แต้ม · +20 XP</span>
            <h1 style={{ margin: 0 }}>คอมโบสูงสุด x{Math.max(1, bestCombo)}</h1>
            <p className="muted">ทวนเฉพาะคำที่ขุดไว้กับจุดที่เคยพลาด — สมองจำแน่นกว่าอ่านตำรา 3 เท่า!</p>
            <PetSidekick moodOverride="happy" cheer="ไวมาก! สมองติดเครื่องแล้ว ลุยต่อไหม 🔥" />
            <div className="sb-btn-row" style={{ justifyContent: 'center' }}>
              <button className="sb-cta" onClick={() => go('/shift-loop')}>🏔️ เข้ากะ 90 วิต่อเลย →</button>
              <button className="sb-cta-soft" onClick={() => { setIdx(0); setScore(0); setCombo(0); setLeft(90); setFinished(false); }}>เล่นอีกรอบ</button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="sb-shell">
      <header className="sb-topbar">
        <button className="eb-link" onClick={() => go('/')}><Icon name="left" size={17} /> ออก</button>
        <span className="sb-lego-pill">⚡ 90s Blitz · ข้อ {idx + 1}/{deck.length}</span>
      </header>
      <div className="sb-blitz-head">
        <span>⏱ <b>{clock(left)}</b></span>
        <span className="sb-combo-badge">🔥 คอมโบ x{Math.max(1, combo)} · {score} pts</span>
      </div>
      <div className="sb-momentum"><i style={{ width: `${(left / 90) * 100}%` }} /></div>
      <section className="sb-stage">
        <span className="eb-kicker">{card.tag}</span>
        <p className="sb-transcript" lang="en">{card.prompt}</p>
        <p className="muted" style={{ margin: 0 }}>{card.hint}</p>
        <div className="sb-choices">
          {card.options.map((opt, i) => {
            const cls = !picked ? '' : opt === card.answer ? 'ok' : opt === picked ? 'no' : '';
            return (
              <button key={opt} className={`sb-choice ${cls}`} disabled={!!picked} onClick={() => pick(opt)}>
                <span className="sb-choice-key">{i + 1}</span>
                <span lang="en">{opt}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ========================= MODE 3: MAIN 4-BEAT 90-SECOND DENALI SHIFT LOOP ========================= */
const BEAT_LABELS = ['ฟังจับใจความ', 'พูดตาม (ไมค์)', 'เสิร์ฟลูกค้า AI', 'รับทิป & พัก'];

export function ShiftBeatEngine({ mode }: { mode?: string }) {
  if (mode === 'rescue') return <RescueMode />;
  if (mode === 'blitz') return <BlitzMode />;
  return <DenaliShiftLoop initialId={mode} />;
}

function DenaliShiftLoop({ initialId }: { initialId?: string }) {
  const { p, s, update } = useStore();
  const uid = useCoachId();
  const today = todayISO();

  const [scene, setScene] = useState<Round>(() =>
    (initialId && rounds.find((r) => r.id === initialId)) || nextMicro(p, today),
  );
  // phase: 'launch' | 'countdown' | 0 (Beat 1) | 1 (Beat 2) | 2 (Beat 3) | 3 (Beat 4)
  const [phase, setPhase] = useState<'launch' | 'countdown' | 0 | 1 | 2 | 3>('launch');
  const [count, setCount] = useState(3);

  // Beat 1 state
  const [playing, setPlaying] = useState(false);
  const [momentum, setMomentum] = useState(100);
  const [gistPick, setGistPick] = useState<string | null>(null);
  const [gistRight, setGistRight] = useState(false);
  const [showMine, setShowMine] = useState(false);

  // Beat 2 state (Shadowing + Real Mic)
  const rec2 = useRecorder(true);
  const [shadowBusy, setShadowBusy] = useState(false);
  const [shadowRes, setShadowRes] = useState<{
    transcript: string;
    miss: Set<number>;
    clarity: number;
    wpm: number;
    isRecord: boolean;
    blob: Blob;
  } | null>(null);
  const [shadowBest, setShadowBest] = useState(() => readBest(SHADOW_BEST_KEY));

  // Beat 3 state (Live AI Output Boss)
  const rec3 = useRecorder(true);
  const [replyText, setReplyText] = useState('');
  const [bossBusy, setBossBusy] = useState(false);
  const [bossRes, setBossRes] = useState<BossResult | null>(null);
  const [bossTip, setBossTip] = useState(0);

  // Beat 4 state (Payoff + 5-min Guilt-Free Break Timer)
  const [breakSec, setBreakSec] = useState(0);
  const [fedNow, setFedNow] = useState(false);

  const cue = CUES[scene.id] ?? { question: 'What do they need?', focus: scene.quiz.answer, meaning: scene.hint };
  const twist = useMemo(() => twistFor(scene), [scene]);
  const gistOptions = useMemo(
    () => optionsFor('sb-' + scene.id, [scene.quiz.intent, ...scene.quiz.others]),
    [scene],
  );

  // Today's Lego Bag counter (how many shift beats done today)
  const doneTodayCount = useMemo(() => {
    const done = p.days[today]?.done ?? [];
    return done.filter((k) => k.startsWith('shift-beat-') || k.startsWith('mini-')).length;
  }, [p.days, today]);

  const phraseEntry = useMemo(
    () => ({ scene: scene.id, word: cue.focus, meaning: cue.meaning, sentence: scene.line }),
    [scene.id, scene.line, cue.focus, cue.meaning],
  );
  const isMined = !!(p.bookWords?.[exampleKey(phraseEntry)] && 'word' in (p.bookWords[exampleKey(phraseEntry)] ?? {}));

  const playAudio = async (text: string, src?: string, slow = false) => {
    setPlaying(true);
    try { await speak(text, 'will', { src, slow }); }
    finally { setPlaying(false); }
  };

  // Cleanup audio on unmount
  useEffect(() => () => stopAll(), []);

  // 3-2-1 countdown effect (Mr.Phoops Video #4)
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (reducedMotion()) {
      setPhase(0);
      void playAudio(scene.line, shiftAudio(scene.id, 'line'));
      return;
    }
    sfx('tap');
    const t = setTimeout(() => {
      if (count <= 1) {
        setPhase(0);
        void playAudio(scene.line, shiftAudio(scene.id, 'line'));
      } else {
        setCount((c) => c - 1);
      }
    }, 620);
    return () => clearTimeout(t);
  }, [phase, count, scene.id, scene.line]);

  // Beat 1 gentle 10-second bonus momentum bar
  useEffect(() => {
    if (phase !== 0 || gistRight) return;
    setMomentum(100);
    const id = setInterval(() => setMomentum((m) => Math.max(12, m - 2.5)), 250);
    return () => clearInterval(id);
  }, [phase, gistRight, scene.id]);

  // Beat 4 5-minute Guilt-Free Break Timer (Mr.Phoops #10)
  useEffect(() => {
    if (breakSec <= 0) return;
    const id = setInterval(() => setBreakSec((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(id);
  }, [breakSec]);

  const startShift = (skipCountdown = false) => {
    scrollStudy();
    if (skipCountdown || reducedMotion()) {
      setPhase(0);
      void playAudio(scene.line, shiftAudio(scene.id, 'line'));
    } else {
      setCount(3);
      setPhase('countdown');
    }
  };

  const resetForNextScene = () => {
    stopAll();
    const next = nextMicro(p, today, scene.id);
    setScene(next);
    setGistPick(null);
    setGistRight(false);
    setShowMine(false);
    setShadowRes(null);
    setReplyText('');
    setBossRes(null);
    setBossTip(0);
    setBreakSec(0);
    setFedNow(false);
    setPhase(0);
    scrollStudy();
    setTimeout(() => { void playAudio(next.line, shiftAudio(next.id, 'line')); }, 150);
  };

  const pickGist = (choice: string) => {
    if (gistRight) return;
    setGistPick(choice);
    if (choice === scene.quiz.intent) {
      setGistRight(true);
      sfx('ok');
    } else {
      sfx('no');
    }
  };

  const toggleShadowMic = async () => {
    if (rec2.rec) {
      setShadowBusy(true);
      try {
        const out = await rec2.stop();
        const tr = await transcribe(out.blob, s, out.webText);
        const a = analyse(tr.text, tr.engine, out.timeline);
        const targetWords = tokens(scene.answer);
        const miss = tr.text.trim() ? unheard(scene.answer, tr.text) : new Set<number>();
        const hitCount = Math.max(0, targetWords.length - miss.size);
        const clarity = tr.text.trim()
          ? Math.round((hitCount / Math.max(1, targetWords.length)) * 100)
          : out.timeline.some((d) => d > -50) ? 78 : 0;
        const isRecord = clarity > shadowBest && clarity >= 60;
        if (isRecord) {
          setShadowBest(clarity);
          writeBest(SHADOW_BEST_KEY, clarity);
        }
        setShadowRes({ transcript: tr.text, miss, clarity, wpm: a.wpm || 110, isRecord, blob: out.blob });
        sfx(clarity >= 60 ? 'ok' : 'tap');
      } finally {
        setShadowBusy(false);
      }
    } else {
      stopAll();
      setShadowRes(null);
      await rec2.start();
    }
  };

  const toggleBossMic = async () => {
    if (rec3.rec) {
      const out = await rec3.stop();
      const tr = await transcribe(out.blob, s, out.webText);
      const heard = tr.text.trim();
      if (heard) setReplyText((prev) => (prev ? `${prev} ${heard}` : heard));
    } else {
      stopAll();
      await rec3.start();
    }
  };

  const submitBoss = async () => {
    const clean = replyText.trim();
    if (!clean || bossBusy) return;
    setBossBusy(true);
    try {
      const ctxStr = uid ? coachContext(p, getMemory(uid)) : '';
      const result = await evaluateWithAI(scene, twist.prompt, clean, ctxStr);
      setBossRes(result);
      if (result.mistake) {
        recordCoachMistake({ ...result.mistake, source: `Denali Shift · ${scene.goal}` });
      }
      if (result.understood) {
        setBossTip(twist.tipAmount);
        sfx('ok');
        void speak(result.guestReply, 'jess');
      } else {
        sfx('no');
      }
    } finally {
      setBossBusy(false);
    }
  };

  const finishShiftBeat = () => {
    stopAll();
    setPhase(3);
    sfx('win');
    celebrate(true);
    scrollStudy();
    update((pp) => {
      recordPractice(pp, 'shift-' + scene.id, 'กะ 90 วิ · ' + scene.goal, replyText || scene.answer, !!shadowRes);
      finishMicro(pp, scene.id, today, false);
      markDone(pp, 'shift-beat-' + scene.id);
      addXp(pp, 20);
    });
  };

  const quickFeedPet = () => {
    const dishes = pantry(p);
    if (!dishes.length) return;
    sfx('ok');
    setFedNow(true);
    update((pp) => {
      const pet = (pp.pet ??= { ate: [] });
      pet.ate.push(dishes[0].id);
      pet.lastFed = today;
    });
  };

  const renderHighlightedLine = () => {
    const at = scene.line.toLowerCase().indexOf(cue.focus.toLowerCase());
    if (at < 0) {
      return (
        <p className="sb-transcript" lang="en">
          {scene.line}{' '}
          <button type="button" className="sb-chunk-btn" onClick={() => setShowMine((v) => !v)}>{cue.focus}</button>
        </p>
      );
    }
    return (
      <p className="sb-transcript" lang="en">
        {scene.line.slice(0, at)}
        <button type="button" className="sb-chunk-btn" onClick={() => setShowMine((v) => !v)}>
          {scene.line.slice(at, at + cue.focus.length)}
        </button>
        {scene.line.slice(at + cue.focus.length)}
      </p>
    );
  };

  const beatIndex = typeof phase === 'number' ? phase : -1;
  const bagsDone = Math.min(DAILY_TARGET, doneTodayCount);

  return (
    <div className="sb-shell">
      <header className="sb-topbar">
        <button className="eb-link" onClick={() => go('/shift')}><Icon name="left" size={17} /> ศูนย์ฝึกกะ</button>
        <div className="sb-topbar-right">
          <span className="sb-lego-pill" title="เป้าหมายรายวัน (Mr.Phoops #2 & #11)">
            กะวันนี้ {bagsDone}/{DAILY_TARGET}
            <span className="sb-lego-dots" aria-hidden="true">
              {Array.from({ length: DAILY_TARGET }, (_, i) => <i key={i} className={i < bagsDone ? 'on' : ''} />)}
            </span>
          </span>
        </div>
      </header>

      {beatIndex >= 0 && (
        <ol className="sb-beats" aria-label="4 จังหวะเข้ากะ 90 วินาที">
          {BEAT_LABELS.map((lbl, i) => (
            <li key={lbl} className={i < beatIndex ? 'done' : i === beatIndex ? 'now' : ''}>
              <i>{i < beatIndex ? <Icon name="check" size={13} /> : i + 1}</i>
              <span>{lbl}</span>
            </li>
          ))}
        </ol>
      )}

      <section className="sb-stage">
        {/* LAUNCH SCREEN — ZERO FRICTION (Mr.Phoops #4, #5, #7) */}
        {phase === 'launch' && (
          <>
            <div className="sb-launch-hero">
              <img className="sb-hero-bg" src={asset('denali/interior.webp')} alt="" />
              <span className="sb-launch-kicker">🏔️ 49th State Brewing · {scene.category} · {scene.level}</span>
              <h1>{scene.goal}</h1>
              <p>90 วินาที · ฟังสด → พูดตามวัดเสียง → เสิร์ฟลูกค้า AI → รับทิป!</p>
            </div>
            <div className="sb-btn-row">
              <button className="sb-cta" data-start-audio onClick={() => startShift(false)}>
                <Icon name="play" size={19} filled /> เริ่มเข้ากะเลย (3-2-1)
              </button>
              <button className="sb-cta-soft" onClick={() => go('/shift-loop/rescue')}>😴 ขี้เกียจมาก (30 วิ)</button>
              <button className="sb-cta-soft" onClick={() => go('/shift-loop/blitz')}>⚡ ทวนคำพลาด 90 วิ</button>
            </div>
          </>
        )}

        {/* 3-2-1 COUNTDOWN (Mr.Phoops #4) */}
        {phase === 'countdown' && (
          <div className="sb-countdown">
            <div className="sb-countdown-ring" key={count}>{count}</div>
            <strong>ปิดสมองคิดเยอะ แล้วลุยเลย!</strong>
            <button className="eb-link" onClick={() => startShift(true)}>ข้ามไปเริ่มเลย →</button>
          </div>
        )}

        {/* BEAT 1: BLIND COMPREHENSIBLE INPUT HOOK */}
        {phase === 0 && (
          <>
            <span className="eb-kicker">Beat 1/4 · ฟังสดไม่ดูซับก่อน ({scene.category})</span>
            <h2 style={{ margin: 0 }}>{cue.question}</h2>

            <div className="sb-wave-box">
              <div className="sb-wave-head">
                <span>{gistRight ? 'เปิดประโยคแล้ว · แตะคำไฮไลต์เพื่อขุดศัพท์' : '🎧 ฟังเสียงลูกค้าให้จับใจความ'}</span>
                <div className="sb-btn-row">
                  <button className="sb-cta-soft" onClick={() => void playAudio(scene.line, shiftAudio(scene.id, 'line'))}>
                    <Icon name="headset" size={16} /> ฟังอีกครั้ง
                  </button>
                  <button className="sb-cta-soft" onClick={() => void playAudio(scene.line, shiftAudio(scene.id, 'line'), true)}>
                    ช้า 0.76×
                  </button>
                </div>
              </div>
              <WaveBars playing={playing} />
              {!gistRight && <div className="sb-momentum"><i style={{ width: `${momentum}%` }} /></div>}
              {gistRight && renderHighlightedLine()}
            </div>

            {!gistRight ? (
              <div className="sb-choices">
                {gistOptions.map((opt, i) => (
                  <button
                    key={opt}
                    className={`sb-choice ${gistPick === opt ? 'no' : ''}`}
                    onClick={() => pickGist(opt)}
                  >
                    <span className="sb-choice-key">{i + 1}</span>
                    <span lang="en">{opt}</span>
                  </button>
                ))}
                {gistPick && <small className="muted">ลองฟังอีกทีนะ: {scene.quiz.listenHint}</small>}
              </div>
            ) : (
              <>
                {showMine && (
                  <div className="sb-mine-card">
                    <strong>✨ Power Chunk: “{cue.focus}”</strong>
                    <p lang="en">{cue.meaning}</p>
                    <div className="sb-btn-row">
                      <button className="sb-cta-soft" onClick={() => void playAudio(cue.meaning, shiftAudio(scene.id, 'meaning'))}>
                        🔊 ฟังคำอธิบาย Eng→Eng
                      </button>
                      {isMined ? (
                        <span className="sb-stat-chip">✓ เก็บลงคลังแล้ว</span>
                      ) : (
                        <button
                          className="sb-cta-soft"
                          onClick={() => { sfx('ok'); update((pp) => saveWord(pp, phraseEntry)); }}
                        >
                          💾 เก็บคำนี้เข้าคลัง
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <div className="sb-btn-row" style={{ justifyContent: 'space-between' }}>
                  <button className="eb-link" onClick={() => setShowMine((v) => !v)}>
                    {showMine ? 'ซ่อนคำอธิบาย' : `💡 แกะวลี "${cue.focus}"`}
                  </button>
                  <button
                    className="sb-cta sb-cta-green"
                    onClick={() => {
                      stopAll();
                      setPhase(1);
                      scrollStudy();
                      void playAudio(scene.answer, shiftAudio(scene.id, 'answer'));
                    }}
                  >
                    ไปพูดตาม (ไมค์จริง) →
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {/* BEAT 2: LIVE SHADOWING WITH REAL MIC & WORD-HIT DIFF */}
        {phase === 1 && (
          <>
            <span className="eb-kicker">Beat 2/4 · Shadowing วัดความชัดจริง (ไม่ตัดสินถูกผิด)</span>
            <h2 style={{ margin: 0 }}>ฟังจังหวะ แล้วพูดตามออกเสียงดัง ๆ</h2>

            <div className="sb-wave-box">
              <p className="sb-transcript" lang="en">“{scene.answer}”</p>
              <div className="sb-btn-row">
                <button className="sb-cta-soft" onClick={() => void playAudio(scene.answer, shiftAudio(scene.id, 'answer'), true)}>
                  🐢 0.85× จับจังหวะ
                </button>
                <button className="sb-cta-soft" onClick={() => void playAudio(scene.answer, shiftAudio(scene.id, 'answer'), false)}>
                  ⚡ 1.0× ความเร็วร้านจริง
                </button>
              </div>
            </div>

            <div className="sb-mic-stage">
              <button
                type="button"
                className={`sb-mic-btn ${rec2.rec ? 'live' : ''}`}
                disabled={shadowBusy}
                style={{ '--lvl': loudness(rec2.db).toFixed(2) } as CSSProperties}
                onClick={() => void toggleShadowMic()}
                aria-label={rec2.rec ? 'หยุดอัดเสียง' : 'แตะเพื่ออัดเสียงพูดตาม'}
              >
                <Icon name="speak" size={34} />
              </button>
              <strong>
                {shadowBusy
                  ? 'กำลังวิเคราะห์เสียง…'
                  : rec2.rec
                    ? 'กำลังฟัง… พูดจบแล้วแตะหยุด'
                    : shadowRes
                      ? 'ลองอัดซ้ำทำลายสถิติ หรือไปด่านบอสเลย!'
                      : 'แตะไมค์แล้วพูดประโยคข้างบน'}
              </strong>
              {rec2.err && <small role="alert" style={{ color: 'var(--l-red)' }}>{rec2.err}</small>}

              {shadowRes && (
                <>
                  <div className="sb-word-diff" lang="en">
                    {tokens(scene.answer).map((w, i) => (
                      <span key={i} className={shadowRes.miss.has(i) ? 'sb-word-miss' : 'sb-word-hit'}>{w}</span>
                    ))}
                  </div>
                  <div className="sb-rpe-row">
                    <span className={`sb-stat-chip ${shadowRes.isRecord ? 'record' : ''}`}>
                      {shadowRes.isRecord ? '🔥 สถิติใหม่! ' : ''}ความชัด {shadowRes.clarity}%
                    </span>
                    <span className="sb-stat-chip">⚡ {shadowRes.wpm} คำ/นาที</span>
                    <button className="sb-cta-soft" onClick={() => void playBlob(shadowRes.blob)}>▶ ฟังเสียงตัวเอง</button>
                  </div>
                  {shadowRes.miss.size > 0 && (
                    <small className="muted">สีส้มอ่อน = คำที่ลองเน้นเสียงชัดขึ้นอีกนิด (สีเขียว = ฟังออกชัดเป๊ะ!)</small>
                  )}
                </>
              )}
            </div>

            <div className="sb-btn-row" style={{ justifyContent: 'space-between' }}>
              <button className="eb-link" onClick={() => { stopAll(); setPhase(2); scrollStudy(); }}>
                🤫 อยู่ในที่เงียบ ข้ามไปด่านบอส →
              </button>
              {shadowRes && (
                <button
                  className="sb-cta"
                  onClick={() => {
                    stopAll();
                    setPhase(2);
                    scrollStudy();
                    void speak(twist.prompt, 'jess');
                  }}
                >
                  ไปด่านบอส: เสิร์ฟลูกค้า AI →
                </button>
              )}
            </div>
          </>
        )}

        {/* BEAT 3: LIVE AI OUTPUT BOSS — COMMUNICATION FIRST (Mr.Phoops #1) */}
        {phase === 2 && (
          <>
            <span className="eb-kicker">Beat 3/4 · ด่านบอสเสิร์ฟลูกค้า (สื่อสารรู้เรื่อง = ชนะ!)</span>
            <div className="sb-boss-bubble">
              <small>🎙️ {twist.speaker}</small>
              <p lang="en">“{twist.prompt}”</p>
              <div className="sb-btn-row">
                <button className="sb-cta-soft" onClick={() => void speak(twist.prompt, 'jess')}>🔊 ฟังอีกรอบ</button>
              </div>
            </div>
            <p className="muted" style={{ margin: 0 }}>{twist.cueTh}</p>

            {!bossRes ? (
              <>
                <textarea
                  className="sb-reply-box"
                  lang="en"
                  rows={3}
                  maxLength={320}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="กดไมค์พูดตอบ หรือพิมพ์สั้น ๆ แบบเข้าใจง่ายได้เลย…"
                />
                <div className="sb-btn-row" style={{ justifyContent: 'space-between' }}>
                  <button
                    type="button"
                    className="sb-cta-soft"
                    aria-pressed={rec3.rec}
                    onClick={() => void toggleBossMic()}
                  >
                    <Icon name="speak" size={17} /> {rec3.rec ? '■ หยุดพูด (ถอดเสียง)' : '🎙️ พูดด้วยไมค์ (AI ฟัง)'}
                  </button>
                  <button
                    type="button"
                    className="sb-cta sb-cta-green"
                    disabled={!replyText.trim() || bossBusy}
                    onClick={() => void submitBoss()}
                  >
                    {bossBusy ? 'ลูกค้ากำลังตอบ…' : 'ส่งคำตอบเสิร์ฟลูกค้า →'}
                  </button>
                </div>
              </>
            ) : (
              <>
                {bossRes.understood && (
                  <div className="sb-tip-banner" role="status">
                    💵 เสิร์ฟสำเร็จ! ได้ทิป +${bossTip} · ลูกค้าตอบกลับ: “{bossRes.guestReply}”
                  </div>
                )}
                <div className="sb-upgrade-card">
                  <strong>✅ {bossRes.whyWorkedTh}</strong>
                  <p>
                    <small className="muted">✨ Native Denali Upgrade (เก็บไปใช้จริง):</small><br />
                    <b lang="en" style={{ fontSize: 17 }}>“{bossRes.nativeUpgrade}”</b>
                  </p>
                  <div className="sb-btn-row">
                    <button className="sb-cta-soft" onClick={() => void speak(bossRes.nativeUpgrade, 'will', { src: shiftAudio(scene.id, 'answer') })}>
                      🔊 ฟังและพูดตาม 1 รอบ
                    </button>
                    <button
                      className="sb-cta-soft"
                      onClick={() => {
                        sfx('ok');
                        update((pp) => saveWord(pp, {
                          scene: scene.id,
                          word: cue.focus,
                          meaning: cue.meaning,
                          sentence: bossRes.nativeUpgrade,
                        }));
                      }}
                    >
                      💾 เก็บประโยคเนทีฟ
                    </button>
                    {!bossRes.understood && (
                      <button className="eb-link" onClick={() => setBossRes(null)}>ลองตอบใหม่</button>
                    )}
                  </div>
                </div>
                <div className="sb-btn-row" style={{ justifyContent: 'flex-end' }}>
                  <button className="sb-cta" onClick={finishShiftBeat}>
                    ปิดกะรับรางวัล &amp; เช็กน้อง 🧁 →
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {/* BEAT 4: PIECE-RATE PAYOFF & GUILT-FREE BREAK (Mr.Phoops #2, #6, #10, #11) */}
        {phase === 3 && (
          <div className="sb-payoff">
            <span className="sb-payoff-stamp">
              🏆 ปิดกะสำเร็จ! +20 XP · ทิป +${bossTip || 5} · กะวันนี้ {Math.min(DAILY_TARGET, doneTodayCount)}/{DAILY_TARGET}
            </span>
            <h1 style={{ margin: 0 }}>ปิด Loop สำเร็จอีก 1 กะ!</h1>
            <p className="muted" style={{ margin: 0 }}>
              {doneTodayCount >= DAILY_TARGET
                ? 'ครบเป้า 3 กะวันนี้แล้ว! รับสิทธิ์พักแบบไม่รู้สึกผิด 5 นาทีได้เลย (Mr.Phoops #10)'
                : `อีกแค่ ${Math.max(0, DAILY_TARGET - doneTodayCount)} กะก็ครบเป้าวันนี้แล้ว โมเมนตัมกำลังมา!`}
            </p>

            <PetSidekick
              moodOverride="happy"
              cheer={fedNow ? 'ง่ำ ๆ อิ่มแล้ว ขอบคุณนะพีท! ✨' : 'เก่งมาก! กดป้อนมัฟฟินให้น้องเลย 🧁'}
              onQuickFeed={quickFeedPet}
            />

            {breakSec > 0 ? (
              <div className="sb-break-card" role="status">
                <strong>☕ พักเบรกแบบไม่รู้สึกผิด (Guilt-Free Break)</strong>
                <div className="sb-break-clock">{clock(breakSec)}</div>
                <p style={{ margin: 0 }}>{s.focusReward || 'วางจอ จิบน้ำ ฟังเพลงโปรด 1 เพลง แล้วค่อยกลับมา!'}</p>
                <button className="sb-cta-soft" onClick={() => setBreakSec(0)}>จบเบรก กลับไปลุยต่อ</button>
              </div>
            ) : (
              doneTodayCount >= DAILY_TARGET && (
                <button className="sb-cta-soft" onClick={() => setBreakSec(300)}>
                  ☕ เปิดตัวจับเวลาพัก 5 นาที (ไม่รู้สึกผิด)
                </button>
              )
            )}

            <div className="sb-btn-row" style={{ justifyContent: 'center' }}>
              <button className="sb-cta" onClick={resetForNextScene}>
                🔥 ไหลต่อกะถัดไป (90 วิ) →
              </button>
              <button className="sb-cta-soft" onClick={() => go('/radio')}>🎧 ฟังเดินเล่นต่อ</button>
              <button className="eb-link" onClick={() => go('/')}>กลับหน้าแรก</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
