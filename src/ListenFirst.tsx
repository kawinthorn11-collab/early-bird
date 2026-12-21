import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { Listen } from './Response';
import { speak, stopAll } from './audio';
import { listenThreeTimes, type ListeningRound } from './listeningRounds';

type Prompt = {
  file:string; line:string; question:string; children:ReactNode;
  speaker?:string; recording?:boolean; onListen?:()=>void; onRead?:()=>void; phrase?:ReactNode;
};

/** The same one-touch listening sequence in the BU course and restaurant practice. */
export function ListenFirst({file,line,question,children,speaker,recording,onListen,onRead,phrase}:Prompt) {
  const [hidden,hide]=useState(true);
  const [round,show]=useState<ListeningRound|'done'|'error'>();
  const session=useRef<AbortController>();
  const running=typeof round==='object';
  useLayoutEffect(()=>{
    const reset=()=>{
      session.current?.abort();
      session.current=undefined;
      show(undefined);
    };
    const visibility=()=>{
      if (document.hidden && session.current) { reset(); stopAll(); }
    };
    addEventListener('eb-listen',reset);
    document.addEventListener('visibilitychange',visibility);
    return ()=>{
      if (session.current) { session.current.abort(); stopAll(); }
      removeEventListener('eb-listen',reset);
      document.removeEventListener('visibilitychange',visibility);
    };
  },[]);
  const toggle=async()=>{
    dispatchEvent(new Event('eb-listen'));
    stopAll();
    if (running || recording) return;
    let notified=false;
    const controller=session.current=new AbortController();
    const {signal}=controller;
    try {
      await listenThreeTimes(signal,async cue=>{
        show(cue);
        hide(cue.hidden);
        let started=false;
        await speak(line,'will',{src:file,slow:cue.slow,onStart:()=>{
          started=true;
          if(!notified && !signal.aborted) { notified=true; onListen?.(); }
        },onUnavailable:()=>{started=false;}});
        if (!signal.aborted && !started) throw new Error('No audio');
      });
      if (!signal.aborted) show('done');
    } catch {
      if (!signal.aborted) { hide(false); if(!notified)onRead?.(); show('error'); }
    } finally {
      if (controller===session.current) session.current=undefined;
    }
  };
  const status=running ? round.text
    : recording ? 'กำลังอัดเสียง'
    : round==='done' ? 'ครบ 3 รอบ · ลองพูดเอง'
    : speaker ? speaker+(hidden?' · ฟังหาคำตอบ':' · อ่านตาม')
    : hidden ? 'ฟังหาคำตอบ' : 'ฟังพร้อมอ่าน';
  return <div className="cw-replay cw-scene">
    <div className="cw-scene-top">
      <strong role="status">{status}</strong>
      <button className="eb-link" aria-expanded={!hidden} onClick={()=>{ if (hidden) onRead?.(); hide(!hidden); }}>{hidden?'เปิดข้อความ':'ซ่อนข้อความ'}</button>
    </div>
    <div className="cw-line">
      <span lang="en" style={{visibility:hidden?'hidden':'visible'}}>{children}</span>
      {hidden && <div className="cw-task">
        <span lang="en">{question}</span>
        <div className="cw-wave" role="img" aria-label="ซ่อนข้อความอยู่">{Array.from({length:29},(_,i)=><i key={i} style={{height:8+Math.abs(Math.sin(i*.73))*32}}/>)}</div>
      </div>}
    </div>
    {!recording && <div className="cw-actions">
      <button type="button" className="eb-tool eb-play cw-three" aria-pressed={running} onClick={toggle}>
        {running?<span aria-hidden="true">■</span>:<Icon name="headset" size={17}/>}{running?'หยุด':'ฟัง 3 รอบ'}
      </button>
      <Listen line={line} src={file} onListen={onListen} title="1 รอบ"/>
      <Listen line={line} src={file} onListen={onListen} slow title="ช้า 0.76×"/>
    </div>}
    {!speaker && <p className="cw-sequence">ฟังเอาเรื่อง <Icon name="next" size={13}/> ฟังช้า ๆ ดูคำ <Icon name="next" size={13}/> พูดตาม</p>}
    {!hidden && !recording && phrase}
    {round==='error' && <p className="cw-warning" role="alert">ยังเล่นเสียงไม่ได้ ลองเปิดเสียงอีกครั้งหรืออ่านข้อความก่อนได้เลย</p>}
  </div>;
}
