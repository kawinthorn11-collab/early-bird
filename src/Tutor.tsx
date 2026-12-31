// Mr.Pete streams from the configured tutor service.
// Features 3-Layer Synced Memory (Identity, Mistake Notebook, Episodic History) + Free Browser Voice Talk Mode.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HAS_SERVER, TUTOR_API, TUTOR_HEAR, TUTOR_VOICE, playBlob, speak, stopAll } from './audio';
import { idToken } from './membership';
import { useOnline } from './connection';
import { go } from './ui';
import { Icon, type SymbolName } from './Icon';
import { Companion } from './Companion';
import { LocalCoach } from './LocalCoach';
import { CoachPanel } from './CoachPanel';
import { topicSummary } from './coachTopics';
import { tutorLesson } from './tutorContext';
import { episodeById } from './studyOutline';
import { useRecorder } from './speech';
import { useStore } from './store';
import { Listen } from './Response';
import {
  COACH_MEMORY_EVENT,
  GUEST_PRACTICE,
  clearCoachMemory,
  currentCoachId,
  chatRequest,
  conversation,
  extractMistakesFromReply,
  getMemory,
  hydrateCoachMemoryFromProgress,
  nextQuestion,
  recordCoachEpisode,
  recordStudyTopics,
  setChat,
  setMemory,
  toSyncedCoachMemory,
  useCoachId,
  type ChatLine as Msg,
  type Memory,
  type TutorTask,
} from './coachMemory';

type Starter = { icon:SymbolName; label:string; hint:string; message:string };
const QUICK_STARTERS: Starter[] = [
  { icon:'cutlery', label:'Serve a guest', hint:'I’ll be your customer', message:GUEST_PRACTICE },
  { icon:'speech', label:'Welcome a guest', hint:'One line, then your turn', message:'Help me greet a guest at 49th State Brewing. Give me one short line, then let me try.' },
  { icon:'clock', label:'A minute to chat', hint:'Tell me about your day', message:'I have 1 minute. Ask me one simple English question about my day.' },
];

const STARTERS: Starter[] = [
  { icon:'cutlery', label:'ลองรับออร์เดอร์', hint:'ให้ Mr.Pete เป็นลูกค้า แล้วคุณลองตอบ', message:GUEST_PRACTICE },
  { icon:'book', label:'ใช้คำที่เก็บจากหนังสือ', hint:'ฝึกแต่งประโยคในร้าน', message:'Help me use a word I saved from a book in a Denali restaurant sentence. If there is no saved word, teach me one useful new word.' },
  { icon:'target', label:'ทวนจุดที่พลาดบ่อย', hint:'ฝึกแก้แค่ 1 ข้อ', message:'ทบทวนจุดผิดที่ผมพลาดบ่อย ๆ ให้หน่อย ขอแบบสั้น ๆ 1 โจทย์ ถ้ายังไม่มีข้อมูลให้ลองโจทย์ใหม่' },
  { icon:'speech', label:'จับผิดประโยค', hint:'“I am agree with you.”', message:'ช่วยแก้ประโยค “I am agree with you.” ให้หน่อย' },
  { icon:'clock', label:'เข้าใจใน 30 วินาที', hint:'ใช้ present perfect ตอนไหน', message:'present perfect ใช้ตอนไหน แบบเข้าใจใน 30 วิ' },
  { icon:'heart', label:'ดึงสมาธิกลับมา', hint:'แผนฝึกสั้น ๆ 2 นาที', message:'ช่วงนี้เบื่อและหลุดโฟกัสง่าย ขอแผนฝึกแค่ 2 นาทีหน่อย' },
  { icon:'mountain', label:'พร้อมไปเดนาลีแค่ไหน', hint:'ดูจุดที่ควรซ้อมเพิ่ม', message:'ตอนนี้ผมพร้อมไปเดนาลีแค่ไหนแล้ว ควรทวนอะไร' },
  { icon:'journal', label:'สรุปบทเรียนวันนี้', hint:'เก็บสิ่งสำคัญก่อนพัก', message:'สรุปบทเรียนวันนี้ให้หน่อย' },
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

export function TutorPage({ temporary = false, from = '' }: { temporary?: boolean; from?: string }) {
  const uid = useCoachId();
  return uid ? <Chat key={uid + (temporary ? '/quick' : '/main')} uid={uid} temporary={temporary} from={from} /> : <p role="status">กำลังเปิดสมุดของคุณ…</p>;
}

function Chat({ uid, temporary, from }: { uid: string; temporary: boolean; from:string }) {
  const { p, update } = useStore();
  const opened = !temporary && tutorLesson(from);
  const lesson = opened && opened.kind === 'ep' && episodeById(opened.id);
  const [initial] = useState(() => conversation(uid, temporary));
  const [msgs, setMsgs] = useState<Msg[]>(initial.messages);
  const [memory, setProfile] = useState<Memory>(initial.memory);
  const [tier, setTier] = useState<TutorTask>('coach');
  const [saved, setSaved] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [slow, setSlow] = useState(false);
  const [quota,reportQuota] = useState<number>();
  const [local,setLocal]=useState(false);
  const [failedQuery,setFailedQuery]=useState('');
  const online=useOnline();
  const [talk, setTalk] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const end = useRef<HTMLDivElement>(null);
  const memoryPanel = useRef<HTMLDetailsElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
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
  const unavailable = guest || !TUTOR_API || !online;
  useEffect(()=>{
    if(!online){
      if(talkRef.current)endTalk();
      stop.current?.abort();
      setLocal(true);
    }
  },[online]);
  const to = (ph: Phase) => { phaseRef.current = ph; setPhase(ph); };

  // Hydrate 3-layer memory from synced Progress.coachMemory (cross-device Mac <-> iPhone)
  useEffect(() => {
    if (temporary) return;
    if (uid === 'guest' || currentCoachId() !== uid) return;
    const merged = hydrateCoachMemoryFromProgress(uid, p.coachMemory);
    if ((merged.clearedAt ?? 0) > (memoryRef.current.clearedAt ?? 0)) {
      stop.current?.abort();
      setMsgs([]); setQ(''); setErr(''); setFailedQuery(''); setSaved('');
    }
    memoryRef.current = merged;
    setProfile(merged);
  }, [uid, temporary, p.coachMemory?.updatedAt, p.coachMemory?.clearedAt]);

  // Listen for mistakes recorded by Shift / Roleplay / Reader
  useEffect(() => {
    if (temporary) return;
    const refresh = () => setProfile(getMemory(uid));
    addEventListener(COACH_MEMORY_EVENT, refresh);
    return () => removeEventListener(COACH_MEMORY_EVENT, refresh);
  }, [uid, temporary]);

  function remember(patch: Partial<Memory>) {
    if (temporary) return;
    const next = setMemory(uid, { ...getMemory(uid), ...patch });
    memoryRef.current = next;
    setProfile(next);
    if (uid !== 'guest' && currentCoachId() === uid) update(pp => { pp.coachMemory = toSyncedCoachMemory(next); });
    setSaved('');
  }

  function syncLocalToCloud() {
    if (temporary) return;
    const latest = getMemory(uid);
    memoryRef.current = latest;
    setProfile(latest);
    if (uid !== 'guest' && currentCoachId() === uid) update(pp => { pp.coachMemory = toSyncedCoachMemory(latest); });
  }

  useEffect(() => {
    if (!busy && !temporary && (memory.clearedAt ?? 0) >= (getMemory(uid).clearedAt ?? 0)) setChat(uid, msgs);
  }, [msgs, busy, temporary, uid, memory.clearedAt]);
  useEffect(() => {
    if (lesson && msgs === initial.messages) return;
    if (msgs.length) end.current?.scrollIntoView({ block: 'end' });
  }, [msgs, err, slow, lesson, initial,local]);
  const awaiting = busy && msgs.at(-1)?.role === 'assistant' && !msgs.at(-1)?.content;
  useEffect(() => {
    if (!awaiting) { setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [awaiting]);
  useEffect(() => () => { stop.current?.abort(); talkRef.current = false; stopAll(); }, []);

  async function ask(text: string, voice = false, onText?: (sofar: string) => void, retry = false): Promise<string> {
    const t = text.trim();
    if (!t || unavailable || busyRef.current || !navigator.onLine) return '';
    const next = nextQuestion(msgsRef.current, t, retry);
    const allowTopic = !temporary && memoryRef.current.remember;
    const allowCorrection = !temporary && memoryRef.current.corrections && !STARTERS.some(s => s.message === t);
    const clearedAt = memoryRef.current.clearedAt;
    setMsgs([...next, { role: 'assistant', content: '' }]);
    if (!retry) setQ('');
    setErr(''); setBusy(true); busyRef.current = true;
    setLocal(false); setFailedQuery('');
    const ac = new AbortController(); stop.current = ac;
    let expired=false;
    const expire=()=>{expired=true;ac.abort()};
    let timer=window.setTimeout(expire,35000);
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
          temporary ? undefined : { progress: p, memory: memoryRef.current, from },
          chosenTask,
        )),
        signal: ac.signal,
      });
      const remaining=r.headers.get('X-Tutor-Remaining');
      if(remaining!==null&&/^\d+$/.test(remaining))reportQuota(Number(remaining));
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error ?? `HTTP ${r.status}`);
      const rd = r.body.getReader(); const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        window.clearTimeout(timer);timer=window.setTimeout(expire,20000);
        out += dec.decode(value, { stream: true });
        if (ac.signal.aborted) throw new DOMException('Stopped', 'AbortError');
        setMsgs([...next, { role: 'assistant', content: out }]);
        onText?.(out);
      }
      out += dec.decode();
      if (ac.signal.aborted) throw new DOMException('Stopped', 'AbortError');
      if (!out.trim()) throw new Error('ยังไม่ได้รับคำตอบจาก Mr.Pete');
      if (!temporary) {
        const learned = allowCorrection && extractMistakesFromReply(t, out, 'Mr.Pete chat', uid);
        const answer: Msg = { role:'assistant', content:out };
        if (!allowTopic || !memoryRef.current.remember) answer.skipTopic = true;
        const summary = topicSummary([...next,answer]);
        if (summary) {
          recordStudyTopics(summary,uid);
          answer.topicSaved = true;
        }
        if (summary || learned) syncLocalToCloud();
        setMsgs([...next, answer]);
        setSaved(summary ? 'เก็บหัวข้อไว้ฝึกต่อในความจำแล้ว' : learned ? 'เก็บประโยคที่แก้ไว้ให้ทวนแล้ว' : '');
      }
    } catch (e) {
      if (expired||(e as Error).name !== 'AbortError') {
        const reason = (e as Error).message;
        setFailedQuery(t);
        setErr(expired?'Mr.Pete ใช้เวลาตอบนาน ลองแบบฝึกด้านล่างได้เลย':/[ก-๙]/.test(reason) ? reason : 'ติดต่อ Mr.Pete ไม่ได้ในตอนนี้ ลองตรวจอินเทอร์เน็ตแล้วส่งอีกครั้ง');
      }
      if (temporary || clearedAt === memoryRef.current.clearedAt) {
        setMsgs(out.trim() ? [...next, {role:'assistant',content:out,skipTopic:true}] : next);
      }
    } finally { window.clearTimeout(timer); setBusy(false); busyRef.current = false; stop.current = null; }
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

  function startTalk() { setErr(''); setFailedQuery(''); talkRef.current = true; setTalk(true); listen(); }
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

  const level = Math.max(0, Math.min(1, (rec.db + 60) / 45));

  return (
    <div className="tutor">
      <div className="tutor-thread" role="region" aria-label="บทสนทนากับ Mr.Pete">
        <div className="tutor-head">
          <Companion pose={busy ? "read" : talk ? "listen" : "hello"} size={62}/>
          <div>
            <h1 className="sb-page-h">Mr.Pete</h1>
            <p className="sb-page-sub">{temporary ? 'ซ้อมชั่วคราว · English only' : 'ติวเตอร์ภาษาอังกฤษส่วนตัว'}</p>
          </div>
          {msgs.length > 0 && !busy && !talk && <button className="link" onClick={() => {
            const topic = !temporary && memory.remember ? topicSummary(msgs, true) : '';
            if (topic) {
              recordStudyTopics(topic,uid);
              syncLocalToCloud();
            }
            setSaved(topic ? 'เก็บหัวข้อไว้ฝึกต่อในความจำแล้ว' : '');
            setMsgs([]); setErr(''); setFailedQuery(''); setQ('');
          }}>เริ่มคุยใหม่</button>}
        </div>

        {!unavailable && <div className="tutor-mode">
          <a aria-current={!temporary ? 'page' : undefined} href="#/tutor">แชตหลัก</a>
          <a aria-current={temporary ? 'page' : undefined} href="#/tutor/quick">ซ้อมชั่วคราว</a>
          <div role="group" aria-label="รูปแบบการตอบ" className="tutor-speed">
            <button type="button" aria-pressed={tier==='fast'} onClick={() => setTier('fast')}>ตอบไว</button>
            <button type="button" aria-pressed={tier==='coach'} onClick={() => setTier('coach')}>ติวละเอียด</button>
          </div>
        </div>}

        {temporary && !unavailable && <p className="eb-note">AI เห็นเฉพาะแชตนี้ ออกจากหน้าแล้วข้อความจะหายไป ไม่นับเวลาและวันเรียน ใช้โควตาตามปกติ</p>}

        {!temporary && <CoachPanel panel={memoryPanel} memory={memory} uid={uid}
          guest={uid==='guest'} busy={busy || talk} hasDraft={unavailable||!!q.trim()} remember={remember}
          clear={() => {
            clearCoachMemory(uid); syncLocalToCloud();
            setMsgs([]); setQ(''); setErr(''); setFailedQuery(''); setSaved('ล้างแชตและความจำแล้ว');
          }}
          sync={()=>{syncLocalToCloud();setSaved('');}}
          practice={draft=>{
            setQ(draft);
            if (memoryPanel.current) memoryPanel.current.open=false;
            composer.current?.focus();
          }}/>}
        {lesson && <div className="coach-lesson">
          <a href={from}><Icon name="left" size={16}/><span>กลับไปเรียน · {lesson.title_th}</span></a>
          {!unavailable && <button type="button" disabled={busy || talk || !!q.trim()} onClick={()=>{
            setQ('Help me practice ' + lesson.title_en + ' (' + lesson.level + '). Give one short example in English. Ask me one question and wait.');
            composer.current?.focus();
          }}><Icon name="speech" size={17}/> เตรียมคำถามจากด่านนี้</button>}
        </div>}
        {!unavailable&&!HAS_SERVER&&<p className="tutor-quota">{quota===undefined?'ใช้ AI ได้ 80 ครั้งต่อวัน':('โควตาล่าสุดเหลือ '+quota+' ครั้ง')} · เริ่มใหม่เที่ยงคืนตามเวลาไทย</p>}
        {saved && <p role="status" className="eb-note">{saved}</p>}
        {!TUTOR_API && <p className="tutor-off">แอปชุดนี้ยังไม่ได้เชื่อม Mr.Pete</p>}
        {!online&&<p className="tutor-off" role="status">ออฟไลน์อยู่ ลองอ่านแทน หรือฟังเสียงที่บันทึกไว้ในเครื่องได้</p>}
        {guest && online && <p className="tutor-off">ฝึกได้ทันที หรือคุยกับ AI ฟรีเมื่อ <button className="link" onClick={() => go('/account')}>เข้าสู่ระบบ →</button></p>}

        <div className="tutor-log" aria-live="polite">
          {!msgs.length && !unavailable && (
            <div className="tutor-hi">
              <p>{q.trim() ? (temporary ? 'Send or clear your draft first' : 'ส่งหรือล้างข้อความที่พิมพ์ไว้ก่อนเลือกหัวข้อ') : temporary ? 'ลองคุยเป็นภาษาอังกฤษสักรอบ' : 'เริ่มฝึกเรื่องไหนดีครับ'}</p>
              <div className="tutor-chips" lang={temporary ? 'en' : 'th'}>
                {(temporary ? QUICK_STARTERS : STARTERS).map(s =>
                  <button key={s.label} onClick={() => ask(s.message)} disabled={!TUTOR_API || guest || busy || talk || !!q.trim()}
                    title={s.message} aria-description={s.message}>
                    <Icon name={s.icon} size={21} />
                    <span><strong>{s.label}</strong><small>{s.hint}</small></span><Icon name="next" size={16} />
                  </button>)}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`tutor-msg ${m.role}`}>
              {m.role === 'assistant' && <span className="tutor-av" aria-hidden="true">
                <Companion pose={busy && i === msgs.length-1 ? 'read' : 'hello'} size={37}/>
              </span>}
              <div className="tutor-bub">{m.content ? fmt(m.content) : <span className="tutor-dots" aria-label="กำลังคิด"><i /><i /><i /></span>}
                {canSpeak && m.role === 'assistant' && m.content && !busy && !talk && <div className="eb-actions">
                  {/[ก-๙]/.test(m.content) ? <button type="button" className="eb-tool" onClick={() => say(m.content)}>
                    <Icon name="headset" size={17}/> ฟังคำตอบนี้</button>
                    : <><Listen line={m.content.replace(/\*/g, '')} title="ฟังประโยค"/><Listen line={m.content.replace(/\*/g, '')} slow/></>}
                </div>}
                {m.content && !busy && !guest && !temporary && <button className="eb-remember" onClick={() => {
                  const more = [memory.notes, m.content].filter(Boolean).join('\n');
                  if (more.length > 480) {
                    recordCoachEpisode(m.content.slice(0, 220), ['pinned'], uid);
                    syncLocalToCloud();
                    return setSaved('เก็บไว้ในหัวข้อที่จำแล้ว');
                  }
                  remember({ notes: more }); setSaved('เก็บข้อความนี้แล้ว แก้ไขได้ในความจำของ Mr.Pete');
                }}><Icon name="save" size={15}/> ให้จำ</button>}
              </div>
            </div>
          ))}
          {slow && awaiting && <p role="status" className="tutor-wait">กำลังรอคำตอบจาก Mr.Pete · พิมพ์คำถามถัดไปไว้ก่อนได้</p>}
          {err && <p className="tutor-err" role="alert">{err}</p>}
          {!unavailable && !talk && !busy && msgs.at(-1)?.role === 'user' && <div className="eb-actions tutor-again">
            <button className="eb-tool" onClick={() => ask(msgs.at(-1)!.content, false, undefined, true)}>ลองส่งคำถามเดิมอีกครั้ง</button>
            <small>ใช้โควตาเมื่อกดส่งอีกครั้ง</small>
          </div>}
          {!busy&&!talk&&!err&&!unavailable&&<button type="button" className="camp-link quick-local-retry" aria-expanded={local}
            onClick={()=>setLocal(!local)}><Icon name="book" size={17}/> {local?'ปิดแบบฝึก':'ฝึกจากบทเรียนโดยไม่ใช้ AI'}</button>}
          {!busy&&!talk&&(unavailable||!!err||local)&&<LocalCoach signed={uid!=='guest'}
            from={lesson?lesson.id:undefined} failed={err?failedQuery:undefined}/>}
          <div ref={end} />
        </div>
      </div>

      {talk ? (
        <div className={`tutor-talk ${phase}`}>
          <button className="tutor-orb" style={{ '--lv': phase === 'listen' ? level : 0 } as CSSProperties} onClick={tapOrb} aria-label={phase === 'listen' ? 'ส่งเลย' : phase === 'speak' ? 'พูดแทรก' : PHASE[phase]}>
            <span aria-hidden="true"><Icon name={phase === 'listen' ? 'speak' : phase === 'speak' ? 'headset' : 'speech'} size={38}/></span>
          </button>
          <p className="tutor-phase" role="status">{PHASE[phase]}</p>
          {!TUTOR_VOICE && freeVoiceReady && <small className="muted">โหมดคุยด้วยเสียงฟรี (Browser Voice)</small>}
          {rec.err && <p className="tutor-err">{rec.err}</p>}
          <button onClick={endTalk}>จบการคุย</button>
        </div>
      ) : !unavailable&&(
        <form className="tutor-box" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
          {canTalk && <button type="button" className="tutor-mic" onClick={startTalk} disabled={!TUTOR_API || busy || guest} aria-label="คุยกับ Mr.Pete ด้วยเสียง" title={TUTOR_HEAR ? 'คุยด้วยเสียง' : 'คุยด้วยเสียงฟรี (Web Speech)'}><Icon name="speak" size={21}/></button>}
          <textarea ref={composer} value={q} rows={2} placeholder={temporary ? 'Type a reply…' : 'ถามหรือซ้อมตอบเป็นอังกฤษ…'} aria-label="คำถามถึง Mr.Pete" maxLength={2000} disabled={!TUTOR_API || guest}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(q); } }} />
          {busy
            ? <button type="button" onClick={() => stop.current?.abort()}>หยุด</button>
            : <button type="submit" className="primary" disabled={!q.trim() || !TUTOR_API || guest}>ส่ง</button>}
        </form>
      )}
      {!unavailable&&<p className="small muted tutor-terms">คำถามส่งให้ AI ซึ่งอาจตอบผิดได้ · <a href="#/privacy">ความเป็นส่วนตัว</a></p>}
    </div>
  );
}
