import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { SpokenLine, useSpokenWord } from './SpokenLine';
import type { Accent } from './wordCues';
import { speak, stopAll } from './audio';
import { listenThreeTimes, listeningRounds, type ListeningRound } from './listeningRounds';

type Prompt = {
  file:string; line:string; question:string; accent?:Accent;
  speaker?:string; recording?:boolean; onListen?:()=>void; onRead?:()=>void; phrase?:ReactNode;
};

/** A single cancellable player for one pass or listen → read → shadow. */
export function ListenFirst({file,line,question,accent,speaker,recording,onListen,onRead,phrase}:Prompt) {
  const [hidden,hide]=useState(true);
  const {word,follow,wave}=useSpokenWord(file);
  const [round,show]=useState<ListeningRound|'done'|'error'>();
  const [singleMode,setSingleMode]=useState<'normal'|'slow'|null>(null);
  const meter=useRef<HTMLElement>(null);
  const session=useRef<AbortController>();
  const running=typeof round==='object';
  const activePlay=running || singleMode!==null;
  const cueIndex = running ? listeningRounds.indexOf(round) : round==='done' ? 3 : -1;
  const progress=(ratio:number)=>{
    if (meter.current) meter.current.style.transform='scaleX('+ Math.min(1,Math.max(0,ratio)) + ')';
  };

  useLayoutEffect(()=>{
    const reset=()=>{
      session.current?.abort();
      session.current=undefined;
      follow(null);
      progress(0);
      setSingleMode(null);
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
  },[file,line]);

  const play=async(mode:'normal'|'slow'|'guided')=>{
    const wasPlaying=mode==='guided' ? running : singleMode===mode;
    dispatchEvent(new Event('eb-listen'));
    stopAll();
    if (wasPlaying || recording) return;
    const controller=session.current=new AbortController();
    const { signal }=controller;
    let notified=false;
    const once = async (slow:boolean)=>{
      let ended=false, duration=0, failed=false;
      progress(0);
      await speak(line,'will',{
        src:file, slow,
        onStart:seconds=>{ duration=seconds * (slow ? 0.76 : 1); },
        onProgress:seconds=>{
          if (signal.aborted) return;
          follow(seconds);
          if (duration && seconds!=null) progress(seconds/duration);
        },
        onUnavailable:()=>{ failed=true; },
        onEnded:()=>{ ended=true; },
      });
      if (signal.aborted) return;
      if (failed) throw new Error('No audio');
      if (!ended) { controller.abort(); show(undefined); progress(0); return; }
      progress(1);
      if (!notified) { notified=true; onListen?.(); }
    };
    try {
      if (mode==='guided') {
        await listenThreeTimes(signal,cue=>{
          show(cue); hide(cue.hidden);
          return once(cue.slow);
        });
        if (!signal.aborted) show('done');
      } else {
        setSingleMode(mode);
        await once(mode==='slow');
      }
    } catch {
      if (!signal.aborted) { hide(false); onRead?.(); show('error'); progress(0); }
    } finally {
      if (controller===session.current) { session.current=undefined; setSingleMode(null); }
    }
  };
  const status=running ? round.text
    : singleMode==='slow' ? 'กำลังฟังช้า 0.76×'
    : singleMode==='normal' ? 'กำลังเล่นเสียง'
    : recording ? 'กำลังอัดเสียง'
    : round==='done' ? 'ครบ 3 รอบ · ลองพูดเอง'
    : speaker ? speaker+(hidden?' · ฟังหาคำตอบ':' · อ่านตาม')
    : hidden ? 'ฟังหาคำตอบ' : 'ฟังพร้อมอ่าน';
  return <div className="cw-replay cw-scene" data-listening={activePlay} data-passed={round==='done'}>
    <div className="cw-scene-top">
      <strong role="status">{status}</strong>
      <button className="eb-link" aria-expanded={!hidden} onClick={()=>{ if (hidden) onRead?.(); hide(!hidden); }}>{hidden?'เปิดข้อความ':'ซ่อนข้อความ'}</button>
    </div>
    <div className="cw-line">
      <span lang="en" style={{visibility:hidden?'hidden':'visible'}} aria-hidden={hidden}>
        <SpokenLine line={line} word={hidden?-1:word} accent={accent}/>
      </span>
      {hidden && <div className="cw-task">
        <span lang="en">{question}</span>
        {wave}
      </div>}
    </div>
    {!recording && <>
      <div className="camp-listen-meter" aria-hidden="true"><i ref={meter}/></div>
      <div className="cw-actions">
        <button type="button" data-start-audio className="eb-tool eb-play cw-three" aria-pressed={running} onClick={()=>void play('guided')}>
          {running?<span aria-hidden="true">■</span>:<Icon name="headset" size={17}/>}{running?'หยุด':'ฟัง 3 รอบ'}
        </button>
        <button type="button" data-start-audio className="eb-tool eb-play" aria-pressed={singleMode==='normal'} onClick={()=>void play('normal')}>
          {singleMode==='normal'?'■ หยุด':'1 รอบ'}
        </button>
        <button type="button" data-start-audio className="eb-tool eb-play" aria-pressed={singleMode==='slow'} onClick={()=>void play('slow')}>
          {singleMode==='slow'?'■ หยุด':'ช้า 0.76×'}
        </button>
      </div>
    </>}
    {!speaker && <ol className="cw-sequence" aria-label="วิธีฟังสามรอบ">{['ฟังเอาเรื่อง','ดูคำที่เน้น','พูดตาม'].map((name,i)=>
      <li key={name} data-done={cueIndex>i} aria-current={cueIndex===i?'step':undefined}>
        <i>{cueIndex>i ? <Icon name="check" size={12}/> : i+1}</i>{name}
      </li>)}</ol>}
    {!hidden && !recording && phrase}
    {round==='error' && <p className="cw-warning" role="alert">ยังเล่นเสียงไม่ได้ ลองเปิดเสียงอีกครั้งหรืออ่านข้อความก่อนได้เลย</p>}
  </div>;
}
