// Mr.Pete: a personal AI English coach. Streams from 9Router + NVIDIA NIM (with 24/7 cloud fallback on Worker).
// Features 3-Layer Synced Memory (Identity, Mistake Notebook, Episodic History) + Free Browser Voice Talk Mode.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HAS_SERVER, TUTOR_API, TUTOR_HEAR, TUTOR_VOICE, playBlob, speak, stopAll } from './audio';
import { idToken } from './membership';
import { go } from './ui';
import { Icon } from './Icon';
import { useRecorder } from './speech';
import { useStore } from './store';
import { Listen } from './Response';
import {
  COACH_MEMORY_EVENT,
  DEFAULT_IDENTITY_GOAL,
  GUEST_PRACTICE,
  blankMemory,
  chatRequest,
  conversation,
  extractMistakesFromReply,
  getMemory,
  hydrateCoachMemoryFromProgress,
  nextQuestion,
  previousTopic,
  recordCoachEpisode,
  removeCoachEpisode,
  removeCoachMistake,
  resolveCoachMistake,
  setChat,
  setMemory,
  toSyncedCoachMemory,
  useCoachId,
  type ChatLine as Msg,
  type Memory,
  type TutorTask,
} from './coachMemory';

const QUICK_STARTERS = [
  GUEST_PRACTICE,
  'Help me greet a guest at 49th State Brewing. Give me one short line, then let me try.',
  'I have 1 minute. Ask me one simple English question about my day.',
];

const STARTERS = [
  GUEST_PRACTICE,
  'Help me use a word I saved from a book in a Denali restaurant sentence.',
  'ทบทวนจุดผิดที่ผมพลาดบ่อย ๆ ให้หน่อย ขอแบบสั้น ๆ 1 โจทย์',
  'ช่วยแก้ประโยคนี้หน่อย: I am agree with you.',
  'present perfect ใช้ตอนไหน แบบเข้าใจใน 30 วิ',
  'ช่วงนี้เบื่อและหลุดโฟกัสง่าย ขอแผนฝึกแค่ 2 นาทีหน่อย',
  'ตอนนี้ผมพร้อมไปเดนาลีแค่ไหนแล้ว ควรทวนอะไร',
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
  idle: '',
  listen: 'กำลังฟัง… พูดได้เลย หยุดพูดแล้วจะส่งเอง',
  hear: 'กำลังถอดเสียงพูด…',
  think: 'Mr.Pete กำลังคิด…',
  speak: 'Mr.Pete กำลังพูด แตะวงกลมเพื่อพูดแทรก',
};
const LOUD = -40, PAUSE_MS = 1400, MAX_MS = 30000, NOBODY_MS = 12000;

const browserSpeechSupported = () =>
  typeof window !== 'undefined'
  && !!((window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition
    || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition);

const browserTtsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function TutorPage({ temporary = false }: { temporary?: boolean }) {
  const uid = useCoachId();
  return uid ? <Chat key={uid + (temporary ? '/quick' : '/main')} uid={uid} temporary={temporary} /> : <p role="status">กำลังเปิดสมุดของคุณ…</p>;
}

function Chat({ uid, temporary }: { uid: string; temporary: boolean }) {
  const { p, update } = useStore();
  const [initial] = useState(() => conversation(uid, temporary));
  const [msgs, setMsgs] = useState<Msg[]>(initial.messages);
  const [memory, setProfile] = useState<Memory>(initial.memory);
  const [tier, setTier] = useState<TutorTask>('coach');
  const [saved, setSaved] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [slow, setSlow] = useState(false);
  const [talk, setTalk] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const end = useRef<HTMLDivElement>(null);
  const stop = useRef<AbortController | null>(null);
  const msgsRef = useRef(msgs); msgsRef.current = msgs;
  const memoryRef = useRef(memory); memoryRef.current = memory;
  const busyRef = useRef(false);
  const talkRef = useRef(false);
  const phaseRef = useRef<Phase>('idle');
  const turnRef = useRef(0);
  const mark = useRef({ began: 0, heard: 0, quiet: 0 });
  const rec = useRecorder(true);
  const freeVoiceReady = browserSpeechSupported() || browserTtsSupported();
  const canTalk = !!(TUTOR_HEAR || browserSpeechSupported());
  const canSpeak = !!(TUTOR_VOICE || browserTtsSupported());

  // the live site's Mr.Pete is for signed-in learners only (the Worker checks); the local dev server is not
  const guest = !HAS_SERVER && uid === 'guest';
  const to = (ph: Phase) => { phaseRef.current = ph; setPhase(ph); };

  // Hydrate 3-layer memory from synced Progress.coachMemory (cross-device Mac <-> iPhone)
  useEffect(() => {
    if (temporary) return;
    const merged = hydrateCoachMemoryFromProgress(uid, p.coachMemory);
    setProfile(merged);
  }, [uid, temporary, p.coachMemory?.updatedAt]);

  // Listen for mistakes recorded by Shift / Roleplay / Reader
  useEffect(() => {
    if (temporary) return;
    const refresh = () => setProfile(getMemory(uid));
    addEventListener(COACH_MEMORY_EVENT, refresh);
    return () => removeEventListener(COACH_MEMORY_EVENT, refresh);
  }, [uid, temporary]);

  function remember(patch: Partial<Memory>) {
    if (temporary) return;
    const next: Memory = { ...memoryRef.current, ...patch, updatedAt: Date.now() };
    setMemory(uid, next);
    setProfile(next);
    update(pp => { pp.coachMemory = toSyncedCoachMemory(next); });
    setSaved('');
  }

  function syncLocalToCloud() {
    if (temporary) return;
    const latest = getMemory(uid);
    setProfile(latest);
    update(pp => { pp.coachMemory = toSyncedCoachMemory(latest); });
  }

  useEffect(() => { if (!busy && !temporary) setChat(uid, msgs); }, [msgs, busy, temporary, uid]);
  useEffect(() => { if (msgs.length) end.current?.scrollIntoView({ block: 'end' }); }, [msgs, err, slow]);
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
    const next = nextQuestion(msgsRef.current, t, retry);
    setMsgs([...next, { role: 'assistant', content: '' }]);
    if (!retry) setQ('');
    setErr(''); setBusy(true); busyRef.current = true;
    const ac = new AbortController(); stop.current = ac;
    let out = '';
    try {
      const token = HAS_SERVER ? null : await idToken();
      const chosenTask: TutorTask = voice ? 'fast' : tier;
      const r = await fetch(TUTOR_API, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(chatRequest(
          next,
          voice,
          temporary ? undefined : { progress: p, memory: memoryRef.current, from: sessionStorage.getItem('eb-tutor-from') ?? '' },
          chosenTask,
        )),
        signal: ac.signal,
      });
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
      if (!temporary) {
        const learned = extractMistakesFromReply(t, out, 'Mr.Pete chat', uid);
        if (learned) {
          syncLocalToCloud();
          setSaved('🧠 Mr.Pete บันทึกจุดที่ควรจำลงสมุดแก้จุดพลาดให้แล้ว');
        }
        if (next.length >= 6 && next.length % 6 === 0 && memoryRef.current.remember) {
          const summary = previousTopic(next);
          if (summary) {
            recordCoachEpisode(summary, ['chat'], uid);
            syncLocalToCloud();
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        const reason = (e as Error).message;
        setErr(/[ก-๙]/.test(reason) ? reason : 'ติดต่อ Mr.Pete ไม่ได้ในตอนนี้ ลองตรวจอินเทอร์เน็ตแล้วส่งอีกครั้ง');
      }
      if (!out.trim()) setMsgs(next);
    } finally { setBusy(false); busyRef.current = false; stop.current = null; }
    return out;
  }

  const voiceOf = (text: string) => TUTOR_VOICE
    ? fetch(TUTOR_VOICE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })
      .then((r) => (r.ok ? r.blob() : null)).catch(() => null)
    : Promise.resolve(null);

  /** Read text aloud in Mr.Pete's voice (paid voice when enabled, free browser SpeechSynthesis fallback otherwise). */
  async function say(text: string) {
    const clean = text.replace(/[*_`#]/g, '').trim();
    if (!clean) return;
    if (TUTOR_VOICE) {
      const b = await voiceOf(clean);
      if (b) { await playBlob(b); return; }
    }
    if (browserTtsSupported()) {
      const isThai = /[ก-๙]/.test(clean);
      await speak(clean, isThai ? 'ake' : 'reader', { lang: isThai ? 'th' : 'en' });
      return;
    }
    setErr('เสียงของ Mr.Pete ใช้ไม่ได้บนอุปกรณ์นี้ อ่านคำตอบด้านบนแทนนะครับ');
  }

  /** Speaks an answer while streaming: queues paid blobs or free SpeechSynthesis sentence by sentence. */
  function speaker(turn: number) {
    let said = 0, chain = Promise.resolve();
    const live = () => talkRef.current && turnRef.current === turn;
    const queue = (text: string) => {
      const clean = text.replace(/[*_`#]/g, '').trim();
      if (!clean) return;
      if (TUTOR_VOICE) {
        const audio = voiceOf(clean);
        chain = chain.then(async () => {
          const b = await audio;
          if (!b || !live()) return;
          to('speak');
          await playBlob(b);
        });
      } else if (browserTtsSupported()) {
        chain = chain.then(async () => {
          if (!live()) return;
          to('speak');
          const isThai = /[ก-๙]/.test(clean);
          await speak(clean, isThai ? 'ake' : 'reader', { lang: isThai ? 'th' : 'en' });
        });
      }
    };
    return {
      feed(sofar: string) {
        const rest = sofar.slice(said);
        const cuts = [...rest.matchAll(/(?:[.?!]|ครับ|นะ)\s+|\n+/g)].map((m) => m.index! + m[0].length).filter((i) => i >= 36);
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

  /** Stop listening and send what was said (uses paid TUTOR_HEAR if enabled, otherwise free browser Web Speech!). */
  async function send() {
    if (phaseRef.current !== 'listen') return;
    to('hear');
    const { blob, webText } = await rec.stop();
    let text = '';
    if (TUTOR_HEAR) {
      try {
        const r = await fetch(TUTOR_HEAR, { method: 'POST', headers: { 'content-type': blob.type || 'audio/webm' }, body: blob });
        text = r.ok ? (await r.json()).text ?? '' : '';
      } catch { /* fall back to webText */ }
    }
    if (!text.trim()) text = webText.trim();
    if (!talkRef.current) return;
    if (!text.trim()) {
      setErr('ยังไม่ได้ยินคำพูด ลองพูดชัด ๆ ใกล้ไมค์อีกครั้งหรือพิมพ์แทนได้ครับ');
      return listen();
    }
    to('think');
    const turn = ++turnRef.current;
    const voice = speaker(turn);
    const out = await ask(text, true, voice.feed);
    if (!talkRef.current) return;
    if (!out) return endTalk();
    await voice.finish(out);
    if (talkRef.current && turnRef.current === turn) listen();
  }

  function startTalk() { setErr(''); talkRef.current = true; setTalk(true); listen(); }
  function endTalk() {
    talkRef.current = false; setTalk(false); turnRef.current++;
    stopAll(); stop.current?.abort();
    if (rec.rec) rec.stop();
    to('idle');
  }
  function tapOrb() {
    if (phaseRef.current === 'listen') send();
    else if (phaseRef.current === 'speak') { stop.current?.abort(); stopAll(); listen(); }
  }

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

  const activeMistakes = (memory.mistakes ?? []).filter(m => !m.resolved);
  const resolvedMistakes = (memory.mistakes ?? []).filter(m => m.resolved);
  const episodes = memory.episodes ?? [];
  const level = Math.max(0, Math.min(1, (rec.db + 60) / 45));

  return (
    <div className="tutor">
      <div className="tutor-thread" role="region" aria-label="บทสนทนากับ Mr.Pete">
        <div className="tutor-head">
          <span className="tutor-face pete-icon" aria-hidden="true" />
          <div>
            <h1 className="sb-page-h">Mr.Pete</h1>
            <p className="sb-page-sub">{temporary ? 'ซ้อมชั่วคราว · English only' : 'AI Coach 2.0 · จำบริบทและจุดพลาดของคุณ'}</p>
          </div>
          {msgs.length > 0 && !busy && !talk && <button className="link" onClick={() => {
            const topic = memory.remember ? previousTopic(msgs) : '';
            if (topic && !temporary) recordCoachEpisode(topic, ['session'], uid);
            remember({ recent: topic });
            setMsgs([]); setErr(''); setQ('');
          }}>เริ่มคุยใหม่</button>}
        </div>

        <div className="tutor-mode" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <a aria-current={!temporary ? 'page' : undefined} href="#/tutor">แชตหลัก</a>
          <a aria-current={temporary ? 'page' : undefined} href="#/tutor/quick">ซ้อมชั่วคราว</a>
          <div role="group" aria-label="เลือกความเร็วโมเดล" style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
            <button type="button" className={tier === 'fast' ? 'eb-primary' : 'eb-tool'} style={{ padding: '4px 10px', fontSize: 12, minHeight: 30 }} onClick={() => setTier('fast')}>⚡ ตอบไว (8B)</button>
            <button type="button" className={tier === 'coach' ? 'eb-primary' : 'eb-tool'} style={{ padding: '4px 10px', fontSize: 12, minHeight: 30 }} onClick={() => setTier('coach')}>🎯 โค้ชละเอียด</button>
          </div>
        </div>

        {temporary && <p className="eb-note">AI เห็นเฉพาะแชตนี้ ออกจากหน้าแล้วข้อความจะหายไป ไม่นับเวลาและวันเรียน ใช้โควตาตามปกติ</p>}

        {!temporary && <details className="eb-memory eb-paper">
          <summary>
            🧠 สิ่งที่ Mr.Pete จำได้ (Memory Inspector)
            {activeMistakes.length ? ` · ${activeMistakes.length} จุดพลาด` : ''}
            {episodes.length ? ` · ${episodes.length} ความทรงจำ` : ''}
            {memory.english ? ' · English only' : ''}
          </summary>
          <p>{guest ? 'ตั้งค่าความจำไว้ก่อนได้เลย (เก็บในเครื่องนี้ และจะซิงก์ข้ามเครื่อง Mac ↔ มือถือเมื่อเข้าสู่ระบบ)' : 'ความจำ 3 ชั้นซิงก์ข้ามเครื่อง (Mac ↔ มือถือ) ผ่านบัญชีของคุณ Mr.Pete จะดึงคำศัพท์จากหนังสือ หนังสือที่กำลังอ่าน และจุดพลาดประจำมาช่วยฝึกให้อัตโนมัติ'}</p>

          <fieldset style={{ border: '1px solid var(--line, #d8d3c5)', borderRadius: 10, padding: '8px 10px', marginBottom: 10 }}>
            <legend style={{ fontWeight: 700, fontSize: 13 }}>ชั้นที่ 1 · ตัวตน & สไตล์การสอน (ADHD-Friendly)</legend>
            <label>ให้เรียกว่าอะไร<input maxLength={32} value={memory.nickname} onChange={e => remember({ nickname: e.target.value })} placeholder="Pete / พีท" /></label>
            <label>เป้าหมาย<input value={memory.goal} maxLength={180} onChange={e => remember({ goal: e.target.value })} placeholder={DEFAULT_IDENTITY_GOAL} /></label>
            <label>สไตล์การติว
              <select value={memory.adhdStyle} onChange={e => remember({ adhdStyle: e.target.value as Memory['adhdStyle'] })}>
                <option value="bite-sized">สั้น กระชับ 2–3 บรรทัด (เหมาะกับสมาธิสั้น)</option>
                <option value="encouraging">อบอุ่น ค่อย ๆ พาทำทีละก้าว</option>
                <option value="challenge">ท้าทายไว ๆ ถามกลับทันที</option>
              </select>
            </label>
            <label>สิ่งที่อยากให้จำเพิ่ม<textarea rows={2} value={memory.notes} maxLength={480} onChange={e => remember({ notes: e.target.value })} placeholder="เช่น ขอให้ถามทีละข้อ ช่วยทวนคำศัพท์จากหนังสือที่อ่านอยู่" /></label>
            <label><input type="checkbox" checked={memory.english} onChange={e => remember({ english: e.target.checked })} /> ใช้ภาษาอังกฤษง่าย ๆ ทั้งแชต</label>
            <label><input type="checkbox" checked={memory.remember} onChange={e => remember({ remember: e.target.checked, recent: '' })} /> จำบทสนทนาก่อนหน้า (Episodic Memory)</label>
          </fieldset>

          <fieldset style={{ border: '1px solid var(--line, #d8d3c5)', borderRadius: 10, padding: '8px 10px', marginBottom: 10 }}>
            <legend style={{ fontWeight: 700, fontSize: 13 }}>ชั้นที่ 2 · สมุดแก้จุดพลาดอัตโนมัติ ({activeMistakes.length} จุดที่กำลังแก้)</legend>
            {!activeMistakes.length && <p className="small muted">ยังไม่มีจุดพลาดค้างอยู่ — เวลาซ้อมพูดหรือให้ Mr.Pete แก้ประโยค ระบบจะเก็บจุดสำคัญไว้ตรงนี้เอง</p>}
            {activeMistakes.map(m => (
              <div key={m.id} style={{ padding: '6px 8px', marginBottom: 6, borderRadius: 8, background: 'color-mix(in srgb, var(--surface, #fff) 75%, var(--yellow, #fae6a2))' }}>
                <div className="eb-between">
                  <b>{m.pattern} <small>({m.count}x)</small></b>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="eb-link" onClick={() => { resolveCoachMistake(m.id, true, uid); syncLocalToCloud(); }}>✓ จำได้แล้ว</button>
                    <button type="button" className="eb-link" onClick={() => { removeCoachMistake(m.id, uid); syncLocalToCloud(); }}>ลบ</button>
                  </div>
                </div>
                {m.wrong && <small style={{ display: 'block', opacity: 0.78 }}>เคยพูด: <span lang="en">{m.wrong}</span></small>}
                <small style={{ display: 'block', fontWeight: 600 }}>แก้เป็น: <span lang="en">{m.fix}</span></small>
              </div>
            ))}
            {!!resolvedMistakes.length && <small className="muted">✓ แก้ได้แล้ว {resolvedMistakes.length} จุด</small>}
          </fieldset>

          <fieldset style={{ border: '1px solid var(--line, #d8d3c5)', borderRadius: 10, padding: '8px 10px', marginBottom: 10 }}>
            <legend style={{ fontWeight: 700, fontSize: 13 }}>ชั้นที่ 3 · ความทรงจำการคุยครั้งก่อน ({episodes.length})</legend>
            {!episodes.length && !memory.recent && <p className="small muted">เมื่อคุยต่อเนื่องหรือกด "เริ่มคุยใหม่" Mr.Pete จะสรุปหัวข้อสำคัญเก็บไว้ตรงนี้</p>}
            {episodes.slice(0, 6).map(ep => (
              <div key={ep.id} className="eb-between" style={{ padding: '4px 0', gap: 8 }}>
                <small><b>{ep.date}</b> · {ep.summary}</small>
                <button type="button" className="eb-link" onClick={() => { removeCoachEpisode(ep.id, uid); syncLocalToCloud(); }}>ลบ</button>
              </div>
            ))}
            {memory.recent && !episodes.length && <p className="small">คุยครั้งก่อน · {memory.recent}</p>}
          </fieldset>

          <div className="eb-actions"><small>ซิงก์อัตโนมัติในบัญชีนี้</small>
            <button className="eb-link" disabled={busy || talk} onClick={() => {
              if (!confirm('ล้างทั้งแชตและความจำทั้ง 3 ชั้นของบัญชีนี้?')) return;
              remember(blankMemory()); setMsgs([]); setQ(''); setErr(''); setChat(uid, []);
            }}>ล้างแชตและความจำ</button></div>
        </details>}

        {saved && <p role="status" className="eb-note">{saved}</p>}
        {!TUTOR_API && <p className="tutor-off">แอปชุดนี้ยังไม่ได้เชื่อม Mr.Pete</p>}
        {guest && <p className="tutor-off">Mr.Pete ใช้ได้เมื่อเข้าสู่ระบบ (ฟรี ใช้บัญชี Google ได้เลย) <button className="link" onClick={() => go('/account')}>เข้าสู่ระบบ →</button></p>}

        <div className="tutor-log" aria-live="polite">
          {!msgs.length && (
            <div className="tutor-hi">
              <p>{temporary ? 'ลองคุยเป็นภาษาอังกฤษสักรอบ' : 'วันนี้อยากซ้อมอะไรกับ Mr.Pete ดีครับ (เริ่มสั้น ๆ แค่ 1 ประโยคได้เลย!)'}</p>
              <div className="tutor-chips">{(temporary ? QUICK_STARTERS : STARTERS).map((s, i) =>
                <button key={s} onClick={() => ask(s)} disabled={!TUTOR_API || guest}>
                  <Icon name={i === 0 ? 'cutlery' : i === 1 ? 'book' : 'speech'} size={18} />
                  <span lang={/[ก-๙]/.test(s) ? 'th' : 'en'}>{s}</span><Icon name="next" size={15} />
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
                  if (more.length > 480) {
                    recordCoachEpisode(m.content.slice(0, 220), ['pinned'], uid);
                    syncLocalToCloud();
                    return setSaved('เก็บไว้ในความทรงจำชั้นที่ 3 (Memory Inspector) แล้ว');
                  }
                  remember({ notes: more }); setSaved('เก็บข้อความนี้ในความจำแล้ว แก้ไขได้ที่ Memory Inspector');
                }}>＋ ให้จำ</button>}
              </div>
              {canSpeak && m.role === 'assistant' && m.content && !talk && !(busy && i === msgs.length - 1) && <button className="tutor-say" onClick={() => say(m.content)} aria-label="ฟังคำตอบนี้" title="ฟังคำตอบนี้">🔊</button>}
            </div>
          ))}
          {slow && awaiting && <p role="status" className="tutor-wait">กำลังรอคำตอบจาก Mr.Pete · พิมพ์คำถามถัดไปไว้ก่อนได้</p>}
          {err && <p className="tutor-err" role="alert">{err}</p>}
          {!talk && !busy && msgs.at(-1)?.role === 'user' && <div className="eb-actions tutor-again">
            <button className="eb-tool" onClick={() => ask(msgs.at(-1)!.content, false, undefined, true)}>ลองส่งคำถามเดิมอีกครั้ง</button>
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
          {!TUTOR_VOICE && freeVoiceReady && <small className="muted">โหมดคุยด้วยเสียงฟรี (Browser Voice)</small>}
          {rec.err && <p className="tutor-err">{rec.err}</p>}
          <button onClick={endTalk}>จบการคุย</button>
        </div>
      ) : (
        <form className="tutor-box" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
          {canTalk && <button type="button" className="tutor-mic" onClick={startTalk} disabled={!TUTOR_API || busy || guest} aria-label="คุยกับ Mr.Pete ด้วยเสียง" title={TUTOR_HEAR ? 'คุยด้วยเสียง' : 'คุยด้วยเสียงฟรี (Web Speech)'}>🎤</button>}
          <textarea value={q} rows={2} placeholder={temporary ? 'Type a reply…' : 'พิมพ์หรือกด 🎤 พูดกับ Mr.Pete…'} aria-label="คำถามถึง Mr.Pete" maxLength={2000} disabled={!TUTOR_API || guest}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(q); } }} />
          {busy
            ? <button type="button" onClick={() => stop.current?.abort()}>หยุด</button>
            : <button type="submit" className="primary" disabled={!q.trim() || !TUTOR_API || guest}>ส่ง</button>}
        </form>
      )}
      <p className="small muted tutor-terms">คำถามส่งให้ AI (9Router + NVIDIA NIM) ซึ่งอาจตอบผิดได้ · <a href="#/privacy">ความเป็นส่วนตัว</a></p>
    </div>
  );
}
