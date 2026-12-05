// Mr.Pete: a personal tutor for study questions and life advice. Answers stream from 9Router through the dev server
// or the Worker; the server side holds the key and the tutor's instructions. The chat stays in this browser only.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TUTOR_API } from './audio';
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

export function TutorPage() {
  const { p } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>(load);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const stop = useRef<AbortController | null>(null);

  useEffect(() => { if (!busy) localStorage.setItem(KEY, JSON.stringify(msgs.slice(-40))); }, [msgs, busy]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs]);
  useEffect(() => () => stop.current?.abort(), []);

  async function ask(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', content: t }];
    setMsgs([...next, { role: 'assistant', content: '' }]);
    setQ(''); setErr(''); setBusy(true);
    const ac = new AbortController(); stop.current = ac;
    let out = '';
    try {
      const r = await fetch(TUTOR_API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: next, context: tutorContext(p, sessionStorage.getItem('eb-tutor-from') ?? '') }), signal: ac.signal });
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error ?? `HTTP ${r.status}`);
      const rd = r.body.getReader(); const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        out += dec.decode(value, { stream: true });
        setMsgs([...next, { role: 'assistant', content: out }]);
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setErr(`Mr.Pete ตอบไม่ได้ตอนนี้: ${(e as Error).message}`);
      if (!out) setMsgs(next);
    } finally { setBusy(false); stop.current = null; }
  }

  return (
    <div className="tutor">
      <div className="tutor-head">
        <span className="tutor-face" aria-hidden="true">🎓</span>
        <div>
          <h1 className="sb-page-h">Mr.Pete</h1>
          <p className="sb-page-sub">ติวเตอร์ส่วนตัว ถามได้ทั้งเรื่องเรียนและเรื่องที่หนักใจ</p>
        </div>
        {msgs.length > 0 && !busy && <button className="link" onClick={() => { setMsgs([]); setErr(''); }}>เริ่มคุยใหม่</button>}
      </div>

      {!TUTOR_API && <p className="tutor-off">แอปชุดนี้ยังไม่ได้เชื่อม Mr.Pete</p>}

      <div className="tutor-log" aria-live="polite">
        {!msgs.length && (
          <div className="tutor-hi">
            <p>สวัสดีครับ ผม Mr.Pete ไม่เข้าใจตรงไหนถามได้เลย ทั้งแกรมมาร์ ศัพท์ การบ้าน หรืออยากปรึกษาเรื่องชีวิตก็ได้ครับ</p>
            <div className="tutor-chips">{STARTERS.map((s) => <button key={s} onClick={() => ask(s)} disabled={!TUTOR_API}>{s}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`tutor-msg ${m.role}`}>
            {m.role === 'assistant' && <span className="tutor-av" aria-hidden="true">🎓</span>}
            <div className="tutor-bub">{m.content ? fmt(m.content) : <span className="tutor-dots" aria-label="กำลังคิด"><i /><i /><i /></span>}</div>
          </div>
        ))}
        {err && <p className="tutor-err" role="alert">{err}</p>}
        <div ref={end} />
      </div>

      <form className="tutor-box" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <textarea value={q} rows={2} placeholder="พิมพ์คำถาม… (Enter ส่ง, Shift+Enter ขึ้นบรรทัดใหม่)" aria-label="คำถามถึง Mr.Pete" maxLength={2000} disabled={!TUTOR_API}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(q); } }} />
        {busy
          ? <button type="button" onClick={() => stop.current?.abort()}>หยุด</button>
          : <button type="submit" className="primary" disabled={!q.trim() || !TUTOR_API}>ส่ง</button>}
      </form>
      <p className="small muted">Mr.Pete เป็น AI อาจตอบผิดได้ เรื่องสำคัญให้เช็กกับอาจารย์อีกครั้ง แชตนี้เก็บไว้ในเครื่องนี้เท่านั้น</p>
    </div>
  );
}
