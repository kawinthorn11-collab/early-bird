import { useEffect, useRef, useState } from 'react';
import { playBlob, stopAll } from './audio';
import { Icon } from './Icon';
import { hasVoice, useRecorder } from './speech';

export function hush() {
  dispatchEvent(new Event('eb-listen'));
  stopAll();
}

// This is a private listen-back, with browser speech recognition turned off.
// The recording only lives for this prompt. It never enters the learning log.
export function Echo({busy, change, limit=20}:{busy:boolean; change:(b:boolean)=>void; limit?:number}) {
  const recorder=useRecorder(false);
  const [audio,keep]=useState<Blob>();
  const [warning,warn]=useState('');
  const lock=useRef(false);
  const [waiting,setWaiting]=useState(false);
  const toggle=async()=>{
    if(lock.current) return;
    lock.current=true;
    setWaiting(true);
    warn('');
    try {
      if (!recorder.rec) {
        hush();
        change(true);
        const started=await recorder.start();
        if (!started) change(false);
        return;
      }
      const clip=await recorder.stop();
      if (hasVoice(clip)) keep(clip.blob);
      else { keep(undefined); warn('ยังไม่ได้ยินเสียง ลองพูดใกล้ไมค์อีกครั้งได้'); }
      change(false);
    } catch { change(false); warn('อัดเสียงไม่ได้ ลองพูดตามเองได้เลย'); }
    finally { lock.current=false; setWaiting(false); }
  };
  useEffect(()=>{
    if (!recorder.rec) return;
    const hide=()=>{ if(document.hidden) void toggle(); };
    const timer=setTimeout(()=>void toggle(),limit*1000);
    document.addEventListener('visibilitychange',hide);
    return ()=>{clearTimeout(timer); document.removeEventListener('visibilitychange',hide);};
  },[recorder.rec,limit]);
  return <>
    <div className="echo-actions">
      <button type="button" className="camp-quiet" disabled={waiting} onClick={()=>void toggle()} aria-pressed={recorder.rec}>
        <Icon name="speak" size={18}/>{recorder.rec?'หยุดอัด':audio?'อัดอีกครั้ง':'ลองอัดเสียง'}
      </button>
      {audio && !busy && <button type="button" className="camp-link" onClick={()=>{hush(); void playBlob(audio);}}>
        <Icon name="play" size={16}/>ฟังเสียงฉัน</button>}
      {recorder.rec && <meter aria-label="ระดับเสียงไมค์" min={-70} max={0} value={Math.max(-70,recorder.db)}/>}
    </div>
    <small>{recorder.rec?"พูดทวนได้เลย · หยุดอัตโนมัติใน "+limit+" วินาที":'เสียงอยู่ในเครื่อง ลบเมื่อเปลี่ยนข้อหรือออก'}</small>
    {(recorder.err || warning) && <small role="status">{warning || 'ยังเปิดไมค์ไม่ได้ ลองพูดตามเองได้เลย'}</small>}
  </>;
}
