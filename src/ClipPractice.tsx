import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Companion } from './Companion';
import { clipWindow, clipRange, type ClipWindow } from './videoPractice';
import './clip-practice.css';

type Props={url:string; title:string; onError:()=>void};
const speeds=[0.5,0.75,0.9,1,1.15,1.25,1.5,2];

// Use native controls for the full video. A practice replay stops on the
// original frame and waits for the learner, without opening the microphone.
export function ClipPractice({url,title,onError}:Props){
  const el=useRef<HTMLVideoElement>(null);
  const [clip,select]=useState<ClipWindow>();
  const [seconds,setSeconds]=useState(5);
  const [rate,speed]=useState(1);
  const [loaded,ready]=useState(false);
  const [playing,play]=useState(false);
  const [turn,repeat]=useState(false);
  const [blocked,warn]=useState(false);

  const start=(from:number,part?:ClipWindow)=>{
    const v=el.current;
    if (!v || !loaded) return;
    select(part);repeat(false);warn(false);
    v.currentTime=from;
    v.play().catch(err=>{
      if (err.name!=='AbortError' && el.current===v) warn(true);
    });
  };
  const practice=(n:number)=>{
    const v=el.current;
    if (!v) return;
    const part=clipWindow(clip?.anchor??v.currentTime,v.duration,n);
    if (part) start(part.from,part);
  };
  const finish=(part:ClipWindow)=>{
    const v=el.current;
    if (!v || v.seeking || v.currentTime+0.008<part.to) return;
    v.pause();
    if (v.currentTime-part.to>0.08) v.currentTime=part.to;
    repeat(true);play(false);
  };
  useEffect(()=>{
    const v=el.current;
    if (!v || !clip || !playing) return;
    let frame=0;
    const watch=()=>{
      finish(clip);
      if (!v.paused) frame=requestAnimationFrame(watch);
    };
    frame=requestAnimationFrame(watch);
    return ()=>cancelAnimationFrame(frame);
  },[playing,clip]);

  return <>
    <div className="cw-theater">
      <video ref={el} controls playsInline autoPlay preload="metadata" aria-label={title} src={url}
        onLoadedMetadata={e=>ready(Number.isFinite(e.currentTarget.duration))}
        onError={()=>{ready(false);select(undefined);onError();}}
        onPlay={e=>{
          if (clip && e.currentTarget.currentTime>=clip.to-0.01) select(undefined);
          play(true);repeat(false);warn(false);
        }}
        onPause={()=>play(false)}
        onRateChange={e=>speed(e.currentTarget.playbackRate)}
        onSeeking={e=>{
          const time=e.currentTarget.currentTime;
          if (clip && (time<clip.from-0.08 || time>clip.to+0.08)) {
            select(undefined);repeat(false);
          }
        }}
        onTimeUpdate={()=>{if (clip && playing) finish(clip);}}
        onEnded={()=>{if(clip) finish(clip);}}/>
    </div>
    {loaded && <section className="clip-tools" aria-label="ฝึกฟังจากคลิป" data-speaking={!!clip}>
      <div className="clip-transport">
        <button className="camp-quiet" onClick={()=>start(Math.max(0,el.current!.currentTime-5))}>
          <Icon name="repeat" size={17}/>ย้อน 5 วิ
        </button>
        <select value={rate} aria-label="ความเร็วคลิป" onChange={e=>{el.current!.playbackRate=Number(e.target.value);}}>
          {(speeds.includes(rate)?speeds:[...speeds,rate]).map(r=><option key={r} value={r}>{r}×</option>)}
        </select>
        {clip ? <button className="camp-quiet" onClick={()=>{
          const v=el.current!;
          start(clip.to>=v.duration-0.01?0:clip.to);
        }}>{clip.to>=(el.current?.duration??Infinity)-0.01?'ดูใหม่':'ดูต่อ'}<Icon name="play" size={14} filled/></button> :
        <button className="camp-action" onClick={()=>practice(seconds)}>
          <Icon name="headset" size={17}/>ฝึกพูดตาม
        </button>}
      </div>
      {!clip ? <p>แตะ “ฝึกพูดตาม” เพื่อฟังซ้ำ {seconds} วินาที แล้วคลิปจะหยุดรอ</p> :
      <div className="clip-turn">
        <div className="clip-line">
          <Companion pose={turn?'hello':'listen'} size={64}/>
          <div>
            <b role="status">{turn?'ตาคุณพูดตาม':playing?'ฟังเสียงกับจังหวะ':'หยุดชั่วคราว'}</b>
            <small>ช่วง {clipRange(clip)} · ไม่เปิดไมค์</small>
          </div>
        </div>
        <div className="clip-buttons">
          <div role="group" aria-label="ความยาวช่วงที่ฟัง">
            {[3,5,10].map(n=><button key={n} onClick={()=>{setSeconds(n);practice(n);}} aria-pressed={n===seconds}>{n} วิ</button>)}
          </div>
          <button className="camp-action" onClick={()=>{
            if (playing) el.current?.pause(); else start(clip.from,clip);
          }}>{playing?'หยุด':'ฟังอีกครั้ง'}</button>
        </div>
      </div>}
      {blocked && <p role="alert">กดเล่นที่วิดีโอเพื่อเริ่มฟังอีกครั้ง</p>}
    </section>}
  </>;
}
