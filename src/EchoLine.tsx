import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { speak, stopAll } from './audio';
import { courseVoice, fieldNotes } from './lessonMedia';
import { echoFile, echoSequence } from './echoPractice';
import { echoParts } from './wordCues';
import { SpokenLine, useSpokenWord } from './SpokenLine';
import { minuteLessons } from './minutePractice';
import { Listen } from './Listen';
import { Icon } from './Icon';
import './echo-line.css';

type Cue = {mode:'one'|'sequence'; index:number; pause?:number};

/** Learn a line in meaningful groups. The original take stays continuous in full playback. */
export function EchoLine({id}:{id:string}) {
  const note=fieldNotes[id];
  const parts=useMemo(()=>echoParts(note.line,minuteLessons[id].chunks,note),[id,note]);
  const src=courseVoice(id);
  const {word,follow}=useSpokenWord(src);
  const [cue,set]=useState<Cue>();
  const [complete,done]=useState(false);
  const [error,warn]=useState(false);
  const session=useRef<AbortController>();
  const sequence=cue?.mode==='sequence';
  useLayoutEffect(()=>{
    const cancel=()=>{
      session.current?.abort();
      session.current=undefined;
      follow(null);
      set(undefined);
      done(false);
      warn(false);
    };
    const onHide=()=>{ if (document.hidden) { cancel(); stopAll(); } };
    addEventListener('eb-listen',cancel);
    document.addEventListener('visibilitychange',onHide);
    return ()=>{
      removeEventListener('eb-listen',cancel);
      document.removeEventListener('visibilitychange',onHide);
      session.current?.abort();
      stopAll();
    };
  },[id]);
  const start=async(index?:number)=>{
    const stop=index===undefined ? sequence : cue?.mode==='one' && cue.index===index;
    dispatchEvent(new Event('eb-listen'));
    stopAll();
    if (stop) return;
    const controller=session.current=new AbortController();
    const {signal}=controller;
    const play=async(i:number)=>{
      const {text}=parts[i];
      set({mode:index===undefined?'sequence':'one',index:i});
      let seconds=0, ended=false;
      await speak(text,'will',{src:echoFile(text),lang:'en',
        onStart:duration=>{ seconds=duration; },onEnded:()=>{ ended=true; }});
      if (!signal.aborted && !ended) throw Error('echo-interrupted');
      return seconds;
    };
    try {
      if (index!==undefined) await play(index);
      else {
        await echoSequence(signal,parts.length,play,(i,ms)=>set({mode:'sequence',index:i,pause:ms}));
        if (!signal.aborted) done(true);
      }
    } catch {
      if (!signal.aborted) warn(true);
    } finally {
      if (session.current===controller) { session.current=undefined; set(undefined); }
    }
  };
  const controls={line:note.line,src,onProgress:follow};
  return <div className="echo-card" data-repeat={!!cue?.pause}>
    <div className="echo-tip" role="status" aria-live="polite">
      <Icon name={cue?.pause?'speak':complete?'check':'headset'} size={17}/>
      {cue ? (cue.pause?'ตาคุณพูดตาม':'กำลังฟัง')+' · ช่วง '+(cue.index+1)+' / '+parts.length :
        complete?'ครบทุกช่วงแล้ว ลองพูดทั้งประโยค':'แตะช่วงที่อยากฟังซ้ำ'}
    </div>
    <div className="echo-parts" role="group" aria-label="ฟังแยกทีละช่วง" lang="en">
      {parts.map(({text,emphasis,first,last},i)=>{
        const played=cue?.index===i, current=word>=first && word<=last;
        return <button type="button" className="echo-part" data-start-audio key={i}
          data-active={played||current} aria-pressed={cue?.mode==='one' && played}
          onClick={()=>void start(i)}>
          <SpokenLine line={text} word={word} accent={emphasis} first={first}/>
          {played && cue?.pause && <i aria-hidden="true" style={{'--echo-turn':cue.pause+'ms'} as CSSProperties}/>}
        </button>;
      })}
    </div>
    <div className="echo-actions">
      <Listen {...controls} title="ฟังทั้งประโยค"/>
      <Listen {...controls} slow title="ฟังช้า"/>
      <button type="button" className="eb-play eb-tool echo-run" aria-pressed={sequence} data-start-audio onClick={()=>void start()}>
        {sequence ? <><span aria-hidden="true">■</span> หยุดฝึก</> : <><Icon name="speak" size={17}/> เว้นให้พูดตาม</>}
      </button>
    </div>
    {error && <p className="echo-error" role="alert">ช่วงนี้เล่นไม่ได้ ลองอีกครั้งหรือฟังทั้งประโยค</p>}
  </div>;
}
