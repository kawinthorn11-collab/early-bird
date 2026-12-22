import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { stopAll } from './audio';
import { Listen } from './Listen';
import { usageVoice } from './roleWord';
import { Icon } from './Icon';
import { shuffle } from './shuffle';
import type { SceneQuestion } from './lessonScript';

type PhraseProps={item:SceneQuestion; sceneId:string; save?:ReactNode};
export function ScenePhrase({item,sceneId,save}:PhraseProps) {
  return <details className="scene-phrase" onToggle={e=>{
    if(e.currentTarget.open) e.currentTarget.scrollIntoView({block:'nearest'});
  }}>
    <summary>ความหมายของ <strong lang="en">{item.focus}</strong></summary>
    <p lang="en">{item.meaning}</p>
    <div className="cw-actions">
      <Listen line={item.focus} src={usageVoice(sceneId,'focus')} title="ฟังคำ"/>
      <Listen line={item.meaning} src={usageVoice(sceneId,'meaning')} title="ฟังความหมาย"/>
      {save}
    </div>
  </details>;
}

// Listen for a detail, then check it against a real line. This doesn't change the course grade.
export function SceneCheck({item,sceneId,save,speaker,line,playing,replay}:PhraseProps & {
  speaker:string; line:string; playing:boolean; replay:()=>void;
}) {
  const [order,reorder]=useState(()=>shuffle([0,1,2]));
  const [picked,pick]=useState<number>();
  const answer=useRef<HTMLDivElement>(null);
  const block=useRef<HTMLDivElement>(null);
  const checked=picked!==undefined;
  const at=line.toLowerCase().indexOf(item.focus.toLowerCase());
  const end=at+item.focus.length;
  useLayoutEffect(()=>{
    if(checked) answer.current?.scrollIntoView({block:'nearest'});
  },[checked]);
  const again=()=>{
    dispatchEvent(new Event('eb-listen'));
    stopAll();
    pick(undefined); reorder(shuffle([0,1,2]));
    block.current?.focus({preventScroll:true});
    block.current?.scrollIntoView({block:'start'});
  };
  return <div className="scene-check" role="group" aria-label="จับใจความจากบทสนทนา" ref={block} tabIndex={-1}>
    <span className="eb-kicker"><Icon name="headset" size={16}/> ฟังทันไหม</span>
    <strong lang="en">{item.question}</strong>
    {order.map((i,n)=>{
      const right=checked && i===item.answer;
      const wrong=picked===i && !right;
      return <button key={i} type="button" aria-disabled={checked} onClick={()=>{if(!checked)pick(i);}}
        data-choice={right?'correct':wrong?'wrong':''} aria-pressed={picked===i}>
        <span aria-hidden="true">{right?<Icon name="check" size={17}/>:wrong?<Icon name="close" size={17}/>:String.fromCharCode(65+n)}</span>
        <span lang="en">{item.options[i]}</span>
      </button>;
    })}
    {checked && <div ref={answer} className="scene-proof">
      <div role="status">
        <strong>{picked===item.answer?'ถูกแล้ว':'ลองจับคำนี้อีกที'} · <span lang="en">{item.options[item.answer]}</span></strong>
        <p lang="en"><b>{speaker}</b> {line.slice(0,at)}<mark>{line.slice(at,end)}</mark>{line.slice(end)}</p>
        <p>{item.note}</p>
      </div>
      <div>
        <button type="button" className="eb-tool" aria-pressed={playing} onClick={replay}>
          <Icon name={playing?'wave':'headset'} size={17}/>{playing?'หยุด':'ฟังประโยคนี้'}
        </button>
        <button type="button" className="eb-link" onClick={again}>ลองตอบใหม่</button>
      </div>
      <ScenePhrase sceneId={sceneId} item={item} save={save}/>
    </div>}
  </div>;
}
