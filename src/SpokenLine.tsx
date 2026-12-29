import { useMemo, useRef, useState } from 'react';
import { activeWord } from './storyTiming';
import { type Accent, cueParts, recordingCues, wavePath } from './wordCues';
import './spoken-line.css';

export function useSpokenWord(file:string) {
  const timing=useMemo(()=>recordingCues(file),[file]);
  const path=useMemo(()=>wavePath(timing?.bars??''),[timing]);
  const bar=useRef<SVGPathElement>(null);
  const previous=useRef(-1);
  const [word,select]=useState(-1);
  function follow(seconds:number|null) {
    if (bar.current && timing) {
      const progress=Math.min(1,Math.max(0,(seconds??0)/timing.duration));
      bar.current.style.clipPath='inset(0 '+(100-100*progress)+'% 0 0)';
    }
    const i=activeWord(timing?.marks, seconds);
    if (i===previous.current) return;
    previous.current=i;
    select(i);
  }
  const wave=timing && <svg className="speech-wave" viewBox="0 0 258 40" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
    <path d={path} opacity=".29"/>
    <path d={path} ref={bar} className="speech-fill"/>
  </svg>;
  return {word,follow,wave};
}

export function SpokenLine({line,word,accent,first=0}:{
  line:string; word:number; accent?:Accent; first?:number;
}) {
  const parts=useMemo(()=>cueParts(line,accent,first),[line,accent?.focus,accent?.focusAt,first]);
  const nodes=parts.map(({text,index},i)=>index>=0 && word===index ? <span key={i} data-spoken="">{text}</span> : text);
  const start=parts.findIndex(p=>p.marked);
  const end=start<0 ? -1 : parts.findIndex((p,i)=>i>start && !p.marked);
  const to=end===-1 ? parts.length : end;
  return <span className="spoken-line" lang="en">{start<0 ? nodes : <>
    {nodes.slice(0,start)}<mark>{nodes.slice(start,to)}</mark>{nodes.slice(to)}
  </>}</span>;
}
