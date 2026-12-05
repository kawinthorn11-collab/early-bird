// Mr.Pete: a personal tutor for study questions and life advice. Answers stream from 9Router through the dev server
// or the Worker; the server side holds the key and the tutor's instructions. The chat stays in this browser only.
// Talk mode is a spoken conversation: listen until a pause, transcribe, answer briefly, read the answer aloud, listen again.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HAS_SERVER, TUTOR_API, TUTOR_HEAR, TUTOR_VOICE, playBlob, stopAll } from './audio';
import { idToken, useSignedIn } from './membership';
import { go } from './ui';
import { useRecorder } from './speech';
import { useStore } from './store';
import { tutorContext } from './tutorContext';

type Msg = { role: 'user' | 'assistant'; content: string };
const KEY = 'eb-tutor';
const STARTERS = [
  'affect กับ effect ต่างกันยังไง',
  'ช่วยแก้ประโยคนี้หน่อย: I am agree with you.',
  'present perfect ใช้ตอนไหน',
  'ท่องศัพท์ยังไงให้จำได้นาน',
  'ช่วงนี้เครียดเรื่องเรียน ทำยังไงดี',
  'ตอนนี้ผมเรียนถึงไหนแล้ว ควรทวนอะไร',
  'สรุปบทเรียนวันนี้ให้หน่อย',
];

const load = (): Msg[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

/** **bold**, *italic* and line breaks only; the text is never treated as HTML. */
const inline = (line: string) => line.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((x, j) => (
  x.startsWith('**') && x.endsWith('**') && x.length > 4 ? <b key={j}>{x.slice(2, -2)}</b>
    : x.startsWith('*') && x.endsWith('*') && x.length > 2 ? <i key={j}>{x.slice(1, -1)}</i> : x
));
const fmt = (t: string): ReactNode => t.split('\n').map((line, i) => <span key={i}>{i > 0 && <br />}{inline(line)}</span>);

type Phase = 'idle' | 'listen' | 'hear' | 'think' | 'speak';
const PHASE: Record<Phase, string> = {
  idle: '', listen: 'กำลังฟัง… พูดได้เลย หยุดพูดแล้วจะส่งเอง', hear: 'กำลังฟังว่าพูดว่าอะไร…', think: 'Mr.Pete กำลังคิด…', speak: 'Mr.Pete กำลังพูด แตะวงกลมเพื่อพูดแทรก',
};
const LOUD = -40, PAUSE_MS = 1400, MAX_MS = 30000, NOBODY_MS = 12000;

export function TutorPage() {
  const { p } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>(load);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [talk, setTalk] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const end = useRef<HTMLDivElement>(null);
  const stop = useRef<AbortController | null>(null);
  const msgsRef = useRef(msgs); msgsRef.current = msgs;
  const busyRef = useRef(false);
  const talkRef = useRef(false);
  const phaseRef = useRef<Phase>('idle');
  const turnRef = useRef(0);
  const mark = useRef({ began: 0, heard: 0, quiet: 0 });
  const rec = useRecorder();
  // the live site's Mr.Pete is for signed-in learners only (the Worker checks); the local dev server is not
  const signedIn = useSignedIn();
  const guest = !HAS_SERVER && signedIn === false;
  const to = (ph: Phase) => { phaseRef.current = ph; setPhase(ph); };

  useEffect(() => { if (!busy) localStorage.setItem(KEY, JSON.stringify(msgs.slice(-40))); }, [msgs, busy]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs]);
  useEffect(() => () => { stop.current?.abort(); talkRef.current = false; stopAll(); }, []);

  async function ask(text: string, voice = false, onText?: (sofar: string) => void): Promise<string> {
    const t = text.trim();
    if (!t || busyRef.current) return '';
    const next: Msg[] = [...msgsRef.current, { role: 'user', content: t }];
    setMsgs([...next, { role: 'assistant', content: '' }]);
    setQ(''); setErr(''); setBusy(true); busyRef.current = true;
    const ac = new AbortController(); stop.current = ac;
    let out = '';
    try {
      const token = HAS_SERVER ? null : await idToken();
      const r = await fetch(TUTOR_API, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ messages: next, voice, context: tutorContext(p, sessionStorage.getItem('eb-tutor-from') ?? '') }), signal: ac.signal });
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error ?? `HTTP ${r.status}`);
      const rd = r.body.getReader(); const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        out += dec.decode(value, { stream: true });
        setMsgs([...next, { role: 'assistant', content: out }]);
        onText?.(out);
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setErr(`Mr.Pete ตอบไม่ได้ตอนนี้: ${(e as Error).message}`);
      if (!out) setMsgs(next);
    } finally { setBusy(false); busyRef.current = false; stop.current = null; }
    return out;
  }

  const voiceOf = (text: string) => fetch(TUTOR_VOICE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })
    .then((r) => (r.ok ? r.blob() : null)).catch(() => null);

  /** Read text aloud in Mr.Pete's voice. */
  async function say(text: string) {
    const b = await voiceOf(text);
    if (!b) { setErr('เสียงของ Mr.Pete ใช้ไม่ได้ตอนนี้ อ่านคำตอบด้านบนแทนนะครับ'); return; }
    await playBlob(b);
  }

  /** Speaks an answer while it is still being written: each finished sentence is voiced (fetched ahead) and played in order. */
  function speaker(turn: number) {
    let said = 0, chain = Promise.resolve();
    const live = () => talkRef.current && turnRef.current === turn;
    const queue = (text: string) => {
      if (!text.trim()) return;
      const audio = voiceOf(text);
      chain = chain.then(async () => {
        const b = await audio;
        if (!b || !live()) return;
        to('speak');
        await playBlob(b);
      });
    };
    return {
      feed(sofar: string) {
        const rest = sofar.slice(said);
        const cuts = [...rest.matchAll(/(?:[.?!]|ครับ|นะ)\s+|\n+/g)].map((m) => m.index! + m[0].length).filter((i) => i >= 40);
        if (cuts.length) { queue(rest.slice(0, cuts[0])); said += cuts[0]; }
      },
      async finish(full: string) { queue(full.slice(said)); said = full.length; await chain; },
    };
  }

  async function listen() {
    if (!talkRef.current) return;
    turnRef.current++;
    stopAll();
    mark.current = { began: performance.now(), heard: 0, quiet: 0 };
    to('listen');
    await rec.start();
  }

  /** Stop listening and send what was said. */
  async function send() {
    if (phaseRef.current !== 'listen') return;
    to('hear');
    const { blob } = await rec.stop();
    let text = '';
    try {
      const r = await fetch(TUTOR_HEAR, { method: 'POST', headers: { 'content-type': blob.type || 'audio/webm' }, body: blob });
      text = r.ok ? (await r.json()).text ?? '' : '';
      if (!r.ok) setErr('ฟังเสียงไม่ออกตอนนี้ ลองพิมพ์แทนได้ครับ');
    } catch { setErr('ฟังเสียงไม่ออกตอนนี้ ลองพิมพ์แทนได้ครับ'); }
    if (!talkRef.current) return;
    if (!text.trim()) return listen();
    to('think');
    const turn = ++turnRef.current;
    const voice = speaker(turn);
    const out = await ask(text, true, voice.feed);
    if (!talkRef.current) return;
    if (!out) return endTalk();
    await voice.finish(out);
    if (talkRef.current && turnRef.current === turn) listen(); // not cut in or ended while speaking
  }

  function startTalk() { setErr(''); talkRef.current = true; setTalk(true); listen(); }
  function endTalk() {
    talkRef.current = false; setTalk(false); turnRef.current++;
    stopAll(); stop.current?.abort();
    if (rec.rec) rec.stop();
    to('idle');
  }
  /** The big circle: send now while listening, cut in while Mr.Pete speaks. */
  function tapOrb() {
    if (phaseRef.current === 'listen') send();
    else if (phaseRef.current === 'speak') { stop.current?.abort(); listen(); }
  }

  // send after a pause once something was said; give up when nobody speaks
  const dbRef = useRef(-90); dbRef.current = rec.db;
  useEffect(() => {
    if (phase !== 'listen') return;
    const id = setInterval(() => {
      if (phaseRef.current !== 'listen' || !rec.rec) return;
      const now = performance.now(), m = mark.current;
      if (dbRef.current > LOUD) { m.heard ||= now; m.quiet = 0; } else if (m.heard) m.quiet ||= now;
      if ((m.heard && m.quiet && now - m.quiet > PAUSE_MS) || now - m.began > MAX_MS) send();
      else if (!m.heard && now - m.began > NOBODY_MS) endTalk();
    }, 100);
    return () => clearInterval(id);
  }, [phase, rec.rec]);

  const level = Math.max(0, Math.min(1, (rec.db + 60) / 45));
  return (
    <div className="tutor">
      <div className="tutor-head">
        <span className="tutor-face" aria-hidden="true">🎓</span>
        <div>
          <h1 className="sb-page-h">Mr.Pete</h1>
          <p className="sb-page-sub">ติวเตอร์ส่วนตัว ถามได้ทั้งเรื่องเรียนและเรื่องที่หนักใจ</p>
        </div>
        {msgs.length > 0 && !busy && !talk && <button className="link" onClick={() => { setMsgs([]); setErr(''); }}>เริ่มคุยใหม่</button>}
      </div>

      {!TUTOR_API && <p className="tutor-off">แอปชุดนี้ยังไม่ได้เชื่อม Mr.Pete</p>}
      {guest && <p className="tutor-off">Mr.Pete ใช้ได้เมื่อเข้าสู่ระบบ (ฟรี ใช้บัญชี Google ได้เลย) <button className="link" onClick={() => go('/account')}>เข้าสู่ระบบ →</button></p>}

      <div className="tutor-log" aria-live="polite">
        {!msgs.length && (
          <div className="tutor-hi">
            <p>สวัสดีครับ ผม Mr.Pete ไม่เข้าใจตรงไหนถามได้เลย ทั้งแกรมมาร์ ศัพท์ การบ้าน หรืออยากปรึกษาเรื่องชีวิตก็ได้ครับ{TUTOR_HEAR ? ' กด 🎤 เพื่อคุยกับผมด้วยเสียงได้ด้วย' : ''}</p>
            <div className="tutor-chips">{STARTERS.map((s) => <button key={s} onClick={() => ask(s)} disabled={!TUTOR_API || guest}>{s}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`tutor-msg ${m.role}`}>
            {m.role === 'assistant' && <span className="tutor-av" aria-hidden="true">🎓</span>}
            <div className="tutor-bub">{m.content ? fmt(m.content) : <span className="tutor-dots" aria-label="กำลังคิด"><i /><i /><i /></span>}</div>
            {TUTOR_VOICE && m.role === 'assistant' && m.content && !talk && !(busy && i === msgs.length - 1) && <button className="tutor-say" onClick={() => say(m.content)} aria-label="ฟังคำตอบนี้" title="ฟังคำตอบนี้">🔊</button>}
          </div>
        ))}
        {err && <p className="tutor-err" role="alert">{err}</p>}
        <div ref={end} />
      </div>

      {talk ? (
        <div className={`tutor-talk ${phase}`}>
          <button className="tutor-orb" style={{ '--lv': phase === 'listen' ? level : 0 } as CSSProperties} onClick={tapOrb} aria-label={phase === 'listen' ? 'ส่งเลย' : phase === 'speak' ? 'พูดแทรก' : PHASE[phase]}>
            <span aria-hidden="true">{phase === 'listen' ? '🎤' : phase === 'speak' ? '🔊' : '💭'}</span>
          </button>
          <p className="tutor-phase" role="status">{PHASE[phase]}</p>
          {rec.err && <p className="tutor-err">{rec.err}</p>}
          <button onClick={endTalk}>จบการคุย</button>
        </div>
      ) : (
        <form className="tutor-box" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
          {TUTOR_HEAR && <button type="button" className="tutor-mic" onClick={startTalk} disabled={!TUTOR_API || busy} aria-label="คุยกับ Mr.Pete ด้วยเสียง" title="คุยด้วยเสียง">🎤</button>}
          <textarea value={q} rows={2} placeholder="พิมพ์คำถาม… (Enter ส่ง, Shift+Enter ขึ้นบรรทัดใหม่)" aria-label="คำถามถึง Mr.Pete" maxLength={2000} disabled={!TUTOR_API || guest}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(q); } }} />
          {busy
            ? <button type="button" onClick={() => stop.current?.abort()}>หยุด</button>
            : <button type="submit" className="primary" disabled={!q.trim() || !TUTOR_API || guest}>ส่ง</button>}
        </form>
      )}
      <p className="small muted">Mr.Pete เป็น AI อาจตอบผิดได้ เรื่องสำคัญให้เช็กกับอาจารย์อีกครั้ง แชตเก็บไว้ในเครื่องนี้ คำถามส่งไปให้ AI ภายนอกตอบ ดู<a href="#/privacy">ความเป็นส่วนตัว</a></p>
    </div>
  );
}
