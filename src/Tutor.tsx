// Mr.Pete: a personal tutor for study questions and life advice. Answers stream from 9Router through the dev server
// or the Worker; the server side holds the key and the tutor's instructions. The chat stays in this browser only.
// Talk mode is a spoken conversation: listen until a pause, transcribe, answer briefly, read the answer aloud, listen again.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HAS_SERVER, TUTOR_API, TUTOR_HEAR, TUTOR_VOICE, playBlob, stopAll } from './audio';
import { idToken } from './membership';
import { go } from './ui';
import { Icon } from './Icon';
import { useRecorder } from './speech';
import { useStore } from './store';
import { Listen } from './Response';
import { GUEST_PRACTICE, nextQuestion, blankMemory, chatRequest, conversation, previousTopic, setChat, setMemory, useCoachId, type ChatLine as Msg, type Memory } from './coachMemory';


const QUICK_STARTERS = [
  GUEST_PRACTICE,
  'Help me greet a guest. Give me one short example, then let me try.',
  'I have a minute. Ask me one simple question about my day.',
];

const STARTERS = [
  GUEST_PRACTICE,
  'Help me use a word I saved from a book. Give me a clue in simple English.',
  'affect กับ effect ต่างกันยังไง',
  'ช่วยแก้ประโยคนี้หน่อย: I am agree with you.',
  'present perfect ใช้ตอนไหน',
  'ท่องศัพท์ยังไงให้จำได้นาน',
  'ช่วงนี้เครียดเรื่องเรียน ทำยังไงดี',
  'ตอนนี้ผมเรียนถึงไหนแล้ว ควรทวนอะไร',
  'สรุปบทเรียนวันนี้ให้หน่อย',
];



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

export function TutorPage({ temporary = false }: { temporary?: boolean }) {
  const uid = useCoachId();
  return uid ? <Chat key={uid + (temporary ? '/quick' : '/main')} uid={uid} temporary={temporary} /> : <p role="status">กำลังเปิดสมุดของคุณ…</p>;
}

function Chat({ uid, temporary }: { uid: string; temporary: boolean }) {
  const { p } = useStore();
  const [initial] = useState(() => conversation(uid, temporary));
  const [msgs, setMsgs] = useState<Msg[]>(initial.messages);
  const [memory, setProfile] = useState(initial.memory);
  const [saved, setSaved] = useState('');
  function remember(patch: Partial<Memory>) {
    if (temporary) return;
    const next = { ...memory, ...patch };
    setMemory(uid, next);
    setProfile(next);
    setSaved('');
  }
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [slow, setSlow] = useState(false);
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
  const guest = !HAS_SERVER && uid === 'guest';
  const to = (ph: Phase) => { phaseRef.current = ph; setPhase(ph); };

  useEffect(() => { if (!busy && !temporary) setChat(uid, msgs); }, [msgs, busy, temporary, uid]);
  useEffect(() => { if (msgs.length) end.current?.scrollIntoView({ block: 'end' }); }, [msgs,err,slow]);
  const awaiting = busy && msgs.at(-1)?.role === 'assistant' && !msgs.at(-1)?.content;
  useEffect(() => {
    if (!awaiting) { setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [awaiting]);
  useEffect(() => () => { stop.current?.abort(); talkRef.current = false; stopAll(); }, []);

  async function ask(text: string, voice = false, onText?: (sofar: string) => void, retry = false): Promise<string> {
    const t = text.trim();
    if (!t || guest || busyRef.current) return '';
    // A failed turn stays visible. Reuse that turn on a retry without clearing a new draft.
    const next = nextQuestion(msgsRef.current, t, retry);
    setMsgs([...next, { role: 'assistant', content: '' }]);
    if (!retry) setQ('');
    setErr(''); setBusy(true); busyRef.current = true;
    const ac = new AbortController(); stop.current = ac;
    let out = '';
    try {
      const token = HAS_SERVER ? null : await idToken();
      const r = await fetch(TUTOR_API, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(chatRequest(next, voice, temporary ? undefined : { progress: p, memory, from: sessionStorage.getItem('eb-tutor-from') ?? '' })), signal: ac.signal });
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error ?? `HTTP ${r.status}`);
      const rd = r.body.getReader(); const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        out += dec.decode(value, { stream: true });
        setMsgs([...next, { role: 'assistant', content: out }]);
        onText?.(out);
      }
      if (!out.trim()) throw new Error('ยังไม่ได้รับคำตอบจาก Mr.Pete');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        const reason=(e as Error).message;
        setErr(/[ก-๙]/.test(reason) ? reason : 'ติดต่อ Mr.Pete ไม่ได้ในตอนนี้ ลองตรวจอินเทอร์เน็ตแล้วส่งอีกครั้ง');
      }
      if (!out.trim()) setMsgs(next);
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
      <div className="tutor-thread" role="region" aria-label="บทสนทนากับ Mr.Pete">
        <div className="tutor-head">
          <span className="tutor-face pete-icon" aria-hidden="true" />
          <div>
            <h1 className="sb-page-h">Mr.Pete</h1>
            <p className="sb-page-sub">{temporary ? 'ซ้อมชั่วคราว · English only' : 'ติวเตอร์ภาษาอังกฤษส่วนตัว'}</p>
          </div>
          {msgs.length > 0 && !busy && !talk && <button className="link" onClick={() => { remember({ recent: memory.remember ? previousTopic(msgs) : '' }); setMsgs([]); setErr(''); setQ(''); }}>เริ่มคุยใหม่</button>}
        </div>

        {!guest && <div className="tutor-mode">
          <a aria-current={!temporary ? 'page' : undefined} href="#/tutor">แชตหลัก</a>
          <a aria-current={temporary ? 'page' : undefined} href="#/tutor/quick">ซ้อมชั่วคราว</a>
        </div>}
        {!guest && temporary && <p className="eb-note">AI เห็นเฉพาะแชตนี้ ออกจากหน้าแล้วข้อความจะหายไป ไม่นับเวลาและวันเรียน ใช้โควตาตามปกติ</p>}
        {!guest && !temporary && <details className="eb-memory eb-paper">
          <summary>ความจำของ Mr.Pete{memory.nickname ? ' · ' + memory.nickname : ''}{memory.english ? ' · English only' : ''}</summary>
          <p>แชต 40 ข้อความล่าสุดและบันทึกอยู่ในเบราว์เซอร์นี้ แยกตามบัญชี เมื่อถาม AI จะใช้ 12 ข้อความล่าสุด พร้อมบันทึกและสรุปการเรียน ใช้ชื่อเล่นได้และไม่ควรใส่ข้อมูลลับ</p>
          <label>ให้เรียกว่าอะไร<input maxLength={32} value={memory.nickname} onChange={e => remember({ nickname: e.target.value })} placeholder="ชื่อเล่น" /></label>
          <label>เป้าหมาย<input value={memory.goal} maxLength={180} onChange={e => remember({ goal: e.target.value })} placeholder="Work and Travel at a restaurant in Denali" /></label>
          <label>สิ่งที่อยากให้จำ<textarea rows={3} value={memory.notes} maxLength={480} onChange={e => remember({ notes: e.target.value })} placeholder="ฉันอยากให้ถามทีละคำถาม ช่วยแก้ทีละจุด" /></label>
          <label><input type="checkbox" checked={memory.english} onChange={e => remember({ english: e.target.checked })} /> ใช้ภาษาอังกฤษง่าย ๆ ทั้งแชต</label>
          <label><input type="checkbox" checked={memory.remember} onChange={e => remember({ remember: e.target.checked, recent: '' })} /> จำหัวข้อจาก 3 คำถามล่าสุดเมื่อเริ่มแชตใหม่</label>
          {memory.recent && <p>คุยครั้งก่อน · {memory.recent}</p>}
          <div className="eb-actions"><small>บันทึกอัตโนมัติในเครื่องนี้</small>
            <button className="eb-link" disabled={busy || talk} onClick={() => {
              if (!confirm('ล้างทั้งแชตและบันทึกความจำของบัญชีนี้บนอุปกรณ์นี้?')) return;
              remember(blankMemory()); setMsgs([]); setQ(''); setErr(''); setChat(uid, []);
            }}>ล้างแชตและความจำ</button></div>
        </details>}
        {saved && <p role="status" className="eb-note">{saved}</p>}
        {!TUTOR_API && <p className="tutor-off">แอปชุดนี้ยังไม่ได้เชื่อม Mr.Pete</p>}
        {guest && <p className="tutor-off">Mr.Pete ใช้ได้เมื่อเข้าสู่ระบบ (ฟรี ใช้บัญชี Google ได้เลย) <button className="link" onClick={() => go('/account')}>เข้าสู่ระบบ →</button></p>}

        <div className="tutor-log" aria-live="polite">
          {!msgs.length && (
            <div className="tutor-hi">
              <p>{temporary ? 'ลองคุยเป็นภาษาอังกฤษสักรอบ' : 'วันนี้อยากฝึกเรื่องไหนครับ'}</p>
              <div className="tutor-chips">{(temporary ? QUICK_STARTERS : STARTERS).map((s,i) =>
                <button key={s} onClick={() => ask(s)} disabled={!TUTOR_API || guest}>
                  <Icon name={i===0?'cutlery':i===1?'book':'speech'} size={18}/>
                  <span lang={/[ก-๙]/.test(s)?'th':'en'}>{s}</span><Icon name="next" size={15}/>
                </button>)}</div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`tutor-msg ${m.role}`}>
              {m.role === 'assistant' && <span className="tutor-av pete-icon" aria-hidden="true" />}
              <div className="tutor-bub">{m.content ? fmt(m.content) : <span className="tutor-dots" aria-label="กำลังคิด"><i /><i /><i /></span>}
                {m.role === 'assistant' && m.content && !busy && !talk && /[a-z]/i.test(m.content) && !/[\u0E00-\u0E7F]/.test(m.content) &&
                  <div className="eb-actions"><Listen line={m.content.replace(/\*/g, '')} title="ฟังประโยค" /><Listen line={m.content.replace(/\*/g, '')} slow /></div>}
                {m.content && !busy && !guest && !temporary && <button className="eb-remember" onClick={() => {
                  const more = [memory.notes, m.content].filter(Boolean).join('\n');
                  if (more.length > 480) return setSaved('ข้อความยาวเกินพื้นที่บันทึก เลือกพิมพ์เฉพาะส่วนสำคัญในช่องความจำได้เลย');
                  remember({ notes: more }); setSaved('เก็บข้อความนี้ในความจำแล้ว แก้ไขได้ที่ความจำของ Mr.Pete');
                }}>＋ ให้จำ</button>}
              </div>
              {TUTOR_VOICE && m.role === 'assistant' && m.content && !talk && !(busy && i === msgs.length - 1) && <button className="tutor-say" onClick={() => say(m.content)} aria-label="ฟังคำตอบนี้" title="ฟังคำตอบนี้">🔊</button>}
            </div>
          ))}
          {slow && awaiting && <p role="status" className="tutor-wait">กำลังรอคำตอบจาก Mr.Pete · พิมพ์คำถามถัดไปไว้ก่อนได้</p>}
          {err && <p className="tutor-err" role="alert">{err}</p>}
          {!talk && !busy && msgs.at(-1)?.role==='user' && <div className="eb-actions tutor-again">
            <button className="eb-tool" onClick={()=>ask(msgs.at(-1)!.content,false,undefined,true)}>ลองส่งคำถามเดิมอีกครั้ง</button>
            <small>ใช้โควตาเมื่อกดส่งอีกครั้ง</small>
          </div>}
          <div ref={end} />
        </div>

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
          <textarea value={q} rows={2} placeholder={temporary ? 'Type a reply…' : 'พิมพ์คำถามถึง Mr.Pete…'} aria-label="คำถามถึง Mr.Pete" maxLength={2000} disabled={!TUTOR_API || guest}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(q); } }} />
          {busy
            ? <button type="button" onClick={() => stop.current?.abort()}>หยุด</button>
            : <button type="submit" className="primary" disabled={!q.trim() || !TUTOR_API || guest}>ส่ง</button>}
        </form>
      )}
      <p className="small muted tutor-terms">คำถามส่งให้ AI ภายนอกซึ่งอาจตอบผิดได้ · <a href="#/privacy">ความเป็นส่วนตัว</a></p>
    </div>
  );
}
