import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Companion } from './Companion';
import { Echo, hush } from './Echo';
import { Icon } from './Icon';
import { Listen } from './Listen';
import { activeWord, excerptText, spokenTokens, storyLines } from './storyTiming';

function Prompt({text,active}:{text:string;active:number}) {
  let start=0;
  const words=Array.from(text.matchAll(spokenTokens), (m,index)=>{
    const before=text.slice(start,m.index);
    start=m.index!+m[0].length;
    return <Fragment key={index}>{before}<span data-spoken={index===active || undefined}>{m[0]}</span></Fragment>;
  });
  return <p lang="en">{words}{text.slice(start)}</p>;
}

export function StoryStudio({title,page,src,text,timing,offset,close}:{
  title:string; page:number; src:string; text:string; timing:number[]; offset?:number; close:()=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const lines=useMemo(()=>storyLines(text,timing),[text,timing]);
  const listenButton=useRef<HTMLDivElement>(null);
  const [index,select]=useState(()=>offset===undefined?0:Math.max(0,lines.findIndex(c=>c.start<=offset && offset<c.end)));
  const [hidden,hide]=useState(offset===undefined);
  const [recording,record]=useState(false);
  const [spoken,mark]=useState(-1);
  const [heard,ready]=useState(false);
  const cue=lines[index];
  useEffect(()=>{
    const box=dialog.current;
    if (!box) { close(); return; }
    box.showModal();
    return ()=>{ hush(); box.close(); };
  },[]);
  if (!cue) return null;
  const change=(next:number)=>{
    if (recording) return;
    hush(); mark(-1); ready(false);
    select(next);
    requestAnimationFrame(()=>listenButton.current?.querySelector('button')?.focus({preventScroll:true}));
    dialog.current?.scrollTo({top:0});
  };
  const progress=(seconds:number|null)=>mark(activeWord(timing,seconds));
  const listen={onProgress:progress,onListen:()=>ready(false),onEnded:()=>ready(true)};
  const number=index+1;
  const last=number===lines.length;
  const duration=Math.ceil((cue.range[1]-cue.range[0])/100);
  return <dialog ref={dialog} className="story-studio" aria-labelledby="story-heading"
    onCancel={e=>{e.preventDefault(); close();}}>
    <div className="story-top">
      <div><small><span lang="en">{title}</span> · หน้า {page}</small>
        <h2 id="story-heading">ฟังแล้วพูดตาม</h2>
      </div>
      <button className="eb-close" type="button" onClick={close} aria-label="ปิดการฝึก"><Icon name="close" size={21}/></button>
    </div>
    <div className="story-progress">
      <span role="status">ประโยค {number} จาก {lines.length}</span>
      <progress max={lines.length} value={number} aria-label="ตำแหน่งประโยคในหน้านี้"/>
    </div>
    <div className="story-example" data-hidden={hidden}>
      <Companion pose={recording?'listen':heard?'win':hidden?'read':'hello'} size={86}/>
      {hidden ? <strong role="status">{heard?'ตาคุณแล้ว ลองพูดตาม':'ฟังให้จบ แล้วลองพูดตาม'}</strong>
        : <Prompt text={excerptText(cue.line)} active={spoken-cue.first}/>}
      <button className="camp-link" type="button" onClick={()=>hide(!hidden)} aria-expanded={!hidden}>
        {hidden?'ดูประโยค':'ซ่อนประโยค'}
      </button>
    </div>
    <div className="story-audio" ref={listenButton} key={index}>
      {recording ? <b role="status">กำลังอัดเสียงของคุณ</b> : <>
        <Listen line={cue.line} src={src} range={cue.range} title="ฟังประโยค" {...listen}/>
        <Listen line={cue.line} src={src} range={cue.range} slow {...listen}/>
      </>}
    </div>
    <div className="story-voice">
      <Echo key={index} busy={recording} change={record} limit={Math.min(90,Math.max(20,duration*2+6))}/>
    </div>
    <div className="story-controls">
      {lines.length>1 && <button type="button" className="camp-link" disabled={!index||recording} onClick={()=>change(index-1)}>
        <Icon name="left" size={16}/>ก่อนหน้า</button>}
      <button type="button" className="eb-primary" disabled={recording} onClick={last?close:()=>change(number)}>
        {last?'กลับไปอ่าน':'ประโยคถัดไป'}<Icon name={last?'book':'next'} size={18}/>
      </button>
    </div>
  </dialog>;
}
