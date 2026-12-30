import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { HAS_SERVER, playBlob, stopAll, TUTOR_API } from './audio';
import { type ChatLine, coachContext, currentCoachId, extractMistakesFromReply, getMemory, hydrateCoachMemoryFromProgress, toSyncedCoachMemory, useCoachId } from './coachMemory';
import { idToken } from './membership';
import { useStore } from './store';
import { hasVoice, transcribe, useRecorder } from './speech';
import { recordPractice } from './reading';
import { go } from './ui';
import { todayISO } from './dates';

import { Listen } from './Listen';
import { useOnline } from './connection';
export { Listen };

type Partner = 'guest' | 'coworker';

type CoachProps = { askLabel?:string; task: string; learnerText?:string; mode?: 'meaning' | 'feedback'; partner?: Partner; bookId?:string; phrase?:boolean };
export function Coach(props: CoachProps) {
  const uid = useCoachId();
  if (!TUTOR_API || !uid) return null;
  return <CoachChat key={uid} uid={uid} {...props}/>;
}

function CoachChat({ askLabel,task, mode = 'feedback', partner, learnerText, uid, bookId, phrase }: CoachProps & { uid:string }) {
  const { p, update } = useStore();
  const [answer, set] = useState('');
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const controller = useRef<AbortController>();
  useEffect(() => () => controller.current?.abort(), []);
  if (!HAS_SERVER && uid === 'guest') return <div className="eb-coach">
    {bookId && mode!=='meaning' && <small>คัดลอกคำตอบก่อนออกจากหน้านี้ ถ้าต้องการนำไปถามหลังเข้าสู่ระบบ</small>}
    <button className="eb-link" onClick={() => go(bookId ? '/account/books/'+bookId : '/account')}>เข้าสู่ระบบเพื่อถาม Mr.Pete</button>
  </div>;
  const ask = async (message = '') => {
    if (busy) return;
    const follow = message.trim();
    const turns: ChatLine[] = follow ? [...chat, { role: 'user', content: follow }] : [{ role: 'user', content: task.slice(0, 1900) }];
    if (follow && (!/[a-z]/i.test(follow) || /[\u0E00-\u0E7F]/.test(follow))) {
      setError('ลองตอบเป็นภาษาอังกฤษสั้น ๆ'); return;
    }
    const aborter = new AbortController();
    controller.current = aborter;
    const timeout = setTimeout(() => aborter.abort(), 45000);
    setError(''); setBusy(true); set('');
    try {
      const profile = uid !== 'guest' && currentCoachId() === uid
        ? hydrateCoachMemoryFromProgress(uid, p.coachMemory) : getMemory(uid);
      const token = HAS_SERVER ? null : await idToken();
      const res = await fetch(TUTOR_API, {
        method: 'POST', signal: aborter.signal,
        headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ mode: follow ? 'continue' : mode, partner, context: coachContext(p, profile, location.hash),
          messages: turns.length > 9 ? [turns[0], ...turns.slice(-8)] : turns }),
      });
      if (!res.ok) {
        setError(res.status === 429 ? 'ครบจำนวนคำถามวันนี้แล้ว ลองใหม่พรุ่งนี้' :
          res.status === 401 ? 'กรุณาเข้าสู่ระบบอีกครั้ง' : 'Mr.Pete ยังตอบไม่ได้ ลองกดอีกครั้งได้โดยไม่ต้องพิมพ์ใหม่');
        return;
      }
      if (!res.body) throw new Error();
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let result = '';
      for (;;) {
        const part = await reader.read();
        result += decoder.decode(part.value, { stream: !part.done });
        if (part.done) break;
        set(result);
      }
      if (!result.trim()) throw new Error();
      if (aborter.signal.aborted) return;
      const sample = follow || learnerText;
      if (learnerText && sample && !aborter.signal.aborted && profile.corrections && currentCoachId() === uid
          && extractMistakesFromReply(sample, result, 'Denali', uid) && uid !== 'guest') {
        const state = toSyncedCoachMemory(getMemory(uid));
        update(pp => { pp.coachMemory = state; });
      }
      setChat([...turns, { role: 'assistant', content: result }]);
      set(''); setReply('');
    } catch {
      set('');
      setError('เชื่อมต่อไม่ได้ ลองอีกครั้งได้เมื่อพร้อม');
    } finally {
      clearTimeout(timeout); setBusy(false);
    }
  };
  return <div className="eb-coach">
    {!chat.length && !answer && <button className="eb-link" disabled={busy} onClick={() => ask()}>
      {busy ? 'Mr.Pete กำลังคิด…' : mode === 'meaning' ? (phrase?'ถาม AI ว่าวลีนี้ใช้ยังไง':'ถาม AI ว่าคำนี้ใช้ในประโยคนี้ยังไง') : askLabel??'ให้ Mr.Pete ช่วยปรับประโยค'}
    </button>}
    {chat.slice(1).map((m, i) => <div key={i} className={'eb-coach-text ' + m.role}>
      <b>{m.role === 'user' ? 'คำตอบของฉัน' : !partner || !i ? 'Mr.Pete · AI' : partner === 'guest' ? 'ลูกค้า · AI' : 'เพื่อนร่วมงาน · AI'}</b>
      <p lang="en">{m.content}</p>{m.role === 'assistant' && <Listen line={m.content} title="ฟังคำแนะนำ" />}
    </div>)}
    {answer && <div className="eb-coach-text" role="status"><b>Mr.Pete · AI</b><p lang="en">{answer}</p></div>}
    {mode === 'feedback' && chat.length > 0 && <form className="eb-follow" onSubmit={e => { e.preventDefault(); void ask(reply); }}>
      <label className="eb-field">{partner === 'guest' ? 'ตอบลูกค้าต่อเป็นภาษาอังกฤษ' : partner === 'coworker' ? 'ตอบเพื่อนร่วมงานต่อเป็นภาษาอังกฤษ' : 'คุยต่อในสถานการณ์เดิม'}
        <textarea value={reply} maxLength={400} rows={2} lang="en" placeholder="Your next reply…" disabled={busy} onChange={e => setReply(e.target.value)} />
      </label>
      <div className="eb-between"><small>แชตรอบนี้อยู่ในหน้านี้เท่านั้น</small>
        <button className="eb-tool" disabled={busy || !reply.trim()}>{busy ? 'กำลังตอบ…' : 'ตอบ Mr.Pete →'}</button></div>
    </form>}
    {error && <p role="alert">{error}</p>}
    {!chat.length && !answer && <small>{bookId
      ? 'เมื่อกดถาม จะส่งคำถาม คำตอบ และบริบทการเรียนให้ AI ไม่ส่งไฟล์ PDF'
      : 'ส่งข้อความกับบริบทการเรียนให้ AI เมื่อกดเท่านั้น'}</small>}
  </div>;
}

type Exercise = {
  id: string; label: string; task: string; example: string; sound?: string; hint?: string; partner?: Partner;
  followup?:ReactNode; minimumWords?: number; reviewId?: string; onRetry?: () => void; onDone?: (again:boolean) => void; onRecording?: (active: boolean) => void;
};

// The on-screen keyboard can shrink the visual viewport without resizing the page.
// Keep the answer and its controls together above either the keyboard or the dock.
function useReplyViewport(finished:boolean) {
  const ref=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const section=ref.current;
    const scroller=section?.closest<HTMLElement>('.docked .study-viewport');
    if (!section || !scroller) return;
    if (finished) {
      section.querySelector('.eb-compare')?.scrollIntoView({block:'nearest'});
      return;
    }
    const input=section.querySelector('textarea');
    const actions=section.querySelector(':scope > .eb-actions');
    if (!input || !actions) return;
    const vv=window.visualViewport;
    let frame=0;
    const adjust=()=>{
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        if (document.activeElement!==input || !scroller.isConnected) return;
        const view=scroller.getBoundingClientRect();
        const top=Math.max(view.top,vv?.offsetTop ?? 0)+12;
        const bottom=Math.min(view.bottom,vv?vv.offsetTop+vv.height:innerHeight)-14;
        const room=input.getBoundingClientRect().top-top;
        const hidden=actions.getBoundingClientRect().bottom-bottom;
        if (room<0 || hidden>0) scroller.scrollTop+=Math.min(room,Math.max(0,hidden));
      });
    };
    input.addEventListener('focus',adjust);
    vv?.addEventListener('resize',adjust);
    window.addEventListener('resize',adjust);
    return ()=>{
      cancelAnimationFrame(frame);
      input.removeEventListener('focus',adjust);
      vv?.removeEventListener('resize',adjust);
      window.removeEventListener('resize',adjust);
    };
  },[finished]);
  return ref;
}

export function ResponseBox({ id, label, task, example, sound, hint, partner, followup, minimumWords = 1, reviewId, onRetry, onDone, onRecording }: Exercise) {
  const { p, s, update } = useStore();
  const online=useOnline();
  const rec = useRecorder(online);
  const [waiting, setWaiting] = useState(false);
  const [writing, setWriting] = useState('');
  const [clip, setClip] = useState<{ blob: Blob; seconds: number }>();
  // Keep typed edits, replacing only the unedited transcript on another take.
  const transcript = useRef<{before:string; after:string}>();
  const stopping = useRef(false);
  const [note, setNote] = useState('');
  const [finished, setFinished] = useState(false);
  const section=useReplyViewport(finished);
  const [help, setHelp] = useState(false);
  const [again, setAgain] = useState(false);
  const today = todayISO();
  const earlier = Object.entries(p.practice ?? {}).filter(([key, r]) => key.startsWith(id + '/') && r.response && r.date < today)
    .sort(([, a], [, b]) => b.at - a.at)[0]?.[1];
  const previous = p.practice?.[id + '/' + today];
  const canPlan = reviewId && p.recall?.[reviewId]?.date !== today;
  const autoReview = reviewId && p.days[today]?.done.includes('miss-'+reviewId);
  const text = writing.trim();
  const valid = (text.match(/[a-z]+(?:['’][a-z]+)*/gi)?.length ?? 0) >= minimumWords && !/[\u0E00-\u0E7F]/.test(text);
  const ready = !rec.rec && !waiting && (valid || (!!clip && !text));
  const stopRecord = async () => {
    if (stopping.current) return;
    stopping.current = true;
    setWaiting(true);
    try {
      const result = await rec.stop();
      if (!hasVoice(result)) {
        setNote('ยังไม่ได้ยินเสียง ลองพูดใกล้ไมค์ขึ้นหรือพิมพ์แทนได้');
      } else {
        setClip(result);
        const tr = online && navigator.onLine ? await transcribe(result.blob, s, result.webText) : {text:''};
        const heard = tr.text.trim();
        if (heard) {
          const before = writing.trim();
          const after = (before ? before + ' ' + heard : heard).slice(0,400);
          transcript.current = {before, after};
          setWriting(after);
          setNote('ถอดเสียงแล้ว ตรวจข้อความก่อนส่งได้เลย');
        } else {
          setNote(online?'อัดเสียงแล้ว · พิมพ์เพิ่มสั้น ๆ ถ้าอยากให้ Mr.Pete ช่วยปรับประโยค':'อัดเสียงไว้ฟังเทียบได้แล้ว');
        }
      }
    } finally { stopping.current = false; setWaiting(false); onRecording?.(false); }
  };
  useEffect(() => {
    if (!rec.rec) return;
    onRecording?.(true);
    const timer = setTimeout(stopRecord, 60000);
    const hide = () => { if (document.hidden) void stopRecord(); };
    document.addEventListener('visibilitychange', hide);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', hide); };
  }, [rec.rec]);
  useEffect(() => () => { stopAll(); onRecording?.(false); }, []);
  const finish = () => {
    if (!ready || finished) return;
    stopAll();
    update(pp => recordPractice(pp, id, label, text, !!clip));
    setFinished(true); onDone?.(again);
  };
  return <section ref={section} className="eb-response">
    {!finished && <>
      <label className="eb-say">ตอบเป็นภาษาอังกฤษสั้น ๆ ก็ได้
        <textarea lang="en" placeholder="Type a reply or record your voice…" rows={2} disabled={rec.rec || waiting} value={writing} maxLength={400}
          onChange={e => setWriting(e.target.value)} /></label>
      {canPlan && (autoReview ? <small className="planned-review">ระบบจะนัดทวนพรุ่งนี้เมื่อส่งคำตอบ</small> :
        <label className="review-choice"><input type="checkbox" checked={again} onChange={e=>setAgain(e.currentTarget.checked)}/>
          ยังไม่คล่อง ขอทวนพรุ่งนี้
        </label>)}
      {text && !valid && <small>ลองใช้ภาษาอังกฤษอย่างน้อย {minimumWords} คำ หรือกดอัดเสียงแล้วตอบได้เลย</small>}
      <div className="eb-actions">
        <button type="button" className="eb-tool" disabled={waiting} aria-pressed={rec.rec} onClick={async () => {
          if (rec.rec) return stopRecord();
          dispatchEvent(new Event('eb-listen')); stopAll(); setNote(''); setWaiting(true);
          try {
            if (await rec.start()) {
              const last = transcript.current;
              if (last && writing === last.after) setWriting(last.before);
              transcript.current = undefined;
              setClip(undefined);
            }
          } finally { setWaiting(false); }
        }}>{rec.rec ? '■ หยุดอัด' : waiting ? 'รอสักครู่…' : clip ? '● อัดใหม่' : '● อัดเสียง'}</button>
        {rec.rec && <meter aria-label="ความดัง" min="-70" max="0" value={Math.max(-70, rec.db)} />}
        {clip && !rec.rec && <button className="eb-link" onClick={() => playBlob(clip.blob)}>ฟังตัวเอง · {clip.seconds.toFixed(1)} วิ</button>}
        {hint && !rec.rec && <button className="eb-link" aria-expanded={help} onClick={() => setHelp(!help)}>ขอคำใบ้</button>}
        <button className="eb-primary" disabled={!ready} onClick={finish}>ส่งคำตอบ →</button>
      </div>
      {help && <p lang="en" className="eb-note">{hint}</p>}
      {(rec.err || note) && <p role="alert">{rec.err ? 'ใช้ไมค์ไม่ได้ ลองตรวจสิทธิ์ไมโครโฟนหรือพิมพ์แทน' : note}</p>}
      <small>{online?'อัดได้ 60 วินาที · ระบบถอดเสียงอาจส่งเสียงไปประมวลผล เก็บเฉพาะข้อความที่ส่งในประวัติฝึก':'ออฟไลน์ · พิมพ์หรืออัดไว้ฟังเทียบได้ 60 วินาที ยังใช้การถอดเสียงและ AI ไม่ได้'}</small>
      {previous && !rec.rec && <details><summary>ดูที่ตอบไปวันนี้</summary><p lang="en">{previous.response || 'บันทึกว่าฝึกด้วยเสียงแล้ว'}</p></details>}
    </>}
    {finished && <div className="eb-compare">
      <span className="eb-kicker" role="status">✓ ฝึกจบอีกหนึ่งรอบ</span>
      {earlier && <div><small>ครั้งก่อน · {earlier.date}</small><p lang="en">{earlier.response}</p></div>}
      {text && <div><small>คำตอบของฉัน</small><p lang="en">{text}</p></div>}
      {clip && <button className="eb-tool" onClick={() => playBlob(clip.blob)}>▶ ฟังเสียงฉัน</button>}
      <div><small>ตัวอย่างหนึ่งที่ใช้ได้</small><p lang="en">{example}</p></div>
      <div className="eb-actions"><Listen line={example} src={sound} title="ฟังแล้วพูดตาม" />
        <button className="eb-link" onClick={() => { setFinished(false); setClip(undefined); setHelp(false); onRetry?.(); }}>ลองตอบอีกแบบ</button></div>
      {followup}
      {valid && online && <Coach partner={partner} learnerText={id.startsWith("table-") ? text : undefined} task={`English practice. Situation or question: ${task}\nLearner's reply: ${text}\nOne possible model answer (other answers can be correct): ${example}`} />}
    </div>}
  </section>;
}
