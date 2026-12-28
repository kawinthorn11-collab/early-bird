import { useEffect, useRef, useState } from 'react';
import { playBlob, stopAll } from './audio';
import { Icon } from './Icon';
import { Listen } from './Listen';
import { useStore } from './store';
import { analyse, hasVoice, tokens, transcribe, unheard, useRecorder } from './speech';

type Attempt = { clip: Blob; heard: string; missing: string[]; wpm: number; count: number };

/** Compare recognized words with the example. Speech recognition cannot grade an accent. */
export function ShadowLine({ target, audio, onBusy }: { target: string; audio: string; onBusy: (busy: boolean) => void }) {
  const { s } = useStore();
  const mic = useRecorder();
  const pending = useRef(false);
  const alive = useRef(true);
  const [attempt, set] = useState<Attempt>();
  const [error, warn] = useState('');
  const [busy, wait] = useState(false);
  const toggle = async () => {
    if (pending.current) return;
    pending.current = true;
    onBusy(true);
    wait(true);
    warn('');
    try {
      if (!mic.rec) {
        dispatchEvent(new Event('eb-listen')); stopAll();
        const ok = await mic.start();
        if (!ok) onBusy(false);
        return;
      }
      const out = await mic.stop();
      set(undefined);
      if (!hasVoice(out)) { warn('ยังไม่ได้ยินเสียง ลองอัดใหม่หรือพูดตามเองได้เลย'); return; }
      const { text, engine } = await transcribe(out.blob, s, out.webText);
      if (!alive.current) return;
      const words = tokens(target);
      const missing = unheard(target, text);
      set({ clip: out.blob, heard:text.trim(), wpm:analyse(text, engine, out.timeline).wpm,
        count:words.length, missing:words.filter((_, i) => missing.has(i)) });
    } catch {
      warn('ลองอัดอีกครั้ง หรือฝึกพูดตามด้วยตัวเองได้');
    } finally {
      pending.current = false;
      if (alive.current) { wait(false); if (mic.rec) onBusy(false); }
    }
  };
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; stopAll(); };
  }, []);
  useEffect(() => {
    if (!mic.rec) return;
    const stop = () => { void toggle(); };
    const hide = () => { if (document.hidden) stop(); };
    const timer = setTimeout(stop, 30000);
    document.addEventListener('visibilitychange', hide);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', hide); };
  }, [mic.rec]);

  return <div className="counter-shadow">
    <strong lang="en">{target}</strong>
    <div className="eb-actions">
      {!mic.rec && !busy && <>
        <Listen line={target} src={audio} title="ฟังตัวอย่าง"/>
        <Listen line={target} src={audio} slow title="ฟังช้า"/>
      </>}
      <button type="button" className="eb-tool" disabled={busy} aria-pressed={mic.rec} onClick={toggle}>
        <Icon name="speak" size={17}/>{mic.rec ? 'หยุดอัด' : busy ? 'รอสักครู่' : attempt ? 'อัดอีกครั้ง' : 'อัดเสียงเทียบ'}
      </button>
      {mic.rec && <meter aria-label="ความดังไมค์" min="-70" max="0" value={Math.max(mic.db, -70)}/>}
    </div>
    {attempt && !mic.rec && !busy && <div className="counter-result" role="status">
      <button type="button" className="eb-link" onClick={() => { dispatchEvent(new Event('eb-listen')); void playBlob(attempt.clip); }}>
        <Icon name="play" size={16}/> ฟังเสียงฉัน
      </button>
      {attempt.heard ? <>
        <p lang="en">{attempt.heard}</p>
        <p>จับคำตรงกับตัวอย่าง {attempt.count - attempt.missing.length}/{attempt.count} คำ{attempt.wpm ? ' · ราว ' + attempt.wpm + ' คำ/นาที' : ''}</p>
        {!!attempt.missing.length && <p>คำที่ระบบยังจับไม่ได้ <b lang="en">{attempt.missing.join(' · ')}</b></p>}
        <small>ผลเทียบจากข้อความที่ถอดได้ ใช้หาคำที่อยากลองพูดซ้ำ</small>
      </> : <p>อัดเสร็จแล้วแต่ยังถอดคำไม่ได้ ฟังเทียบเองได้เลย</p>}
    </div>}
    {(error || mic.err) && <small role="alert">{error || 'เปิดไมค์ไม่ได้ พูดตามเองแล้วไปต่อได้เลย'}</small>}
    <small>อัดได้ 30 วินาที · บริการถอดเสียงอาจประมวลผลเสียงออนไลน์</small>
  </div>;
}
