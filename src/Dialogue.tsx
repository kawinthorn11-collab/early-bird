import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { asset, speak, stopAll } from './audio';
import type { ShiftJob } from './firstShift';
import { SceneCheck, ScenePhrase } from './SceneCheck';
import { Icon } from './Icon';
import { lineStarter, roleVoice, turnAt, type Conversation, type Round, type Turn } from './dialoguePractice';

type Props = {
  scene:Conversation;
  round?:Round;
  stage?:boolean;
  job?:ShiftJob;
  save?:ReactNode;
  onPerformed?:()=>void;
};
export function Dialogue({scene,round,onPerformed,stage,job,save}:Props) {
  const rehearse=!!round;
  const detail=round?.brief.listenFor;
  const evidence=detail ? detail.turn-1 : -1;
  const [role, setRole]=useState<number|null>(null);
  const [turn, setTurn]=useState<Turn|null>(null);
  const [solo, setSolo]=useState<number|null>(null);
  const [open, show]=useState(false);
  const [help, hint]=useState(false);
  const [slow, change]=useState(false);
  const [error, warn]=useState(false);
  const [retry, retryAt]=useState<number|null>(null);
  const ticket=useRef(0);
  const reply=useRef<HTMLDivElement>(null);
  const chooseRole=useRef<HTMLDivElement>(null);
  const transcript=useRef<HTMLOListElement>(null);
  const busy=turn?.kind==='listen' || solo!==null;
  const active=solo ?? (turn?.kind==='listen' ? turn.index : null);
  const waiting=turn?.kind==='speak' ? turn.index : null;
  const running=turn!==null && turn.kind!=='finished';

  useEffect(()=>{
    function reset() { ticket.current++; retryAt(null); warn(false);
      // Playing a word or definition must leave the completed listening check on screen.
      setTurn(t=>t?.kind==='finished'?t:null); setSolo(null); hint(false); }
    function leave() { if(document.hidden) { reset(); stopAll(); } }
    addEventListener('eb-listen', reset);
    document.addEventListener('visibilitychange', leave);
    return ()=>{
      ticket.current++;
      removeEventListener('eb-listen', reset);
      document.removeEventListener('visibilitychange', leave);
    };
  },[]);
  useLayoutEffect(()=>{
    if (waiting!==null) reply.current?.scrollIntoView({block:'nearest'});
  },[waiting,help]);
  useLayoutEffect(()=>{
    if(turn?.kind==='finished') {
      chooseRole.current?.scrollIntoView({block:detail?'start':'nearest'});
    }
  },[turn?.kind]);
  useLayoutEffect(()=>{
    if (open) transcript.current?.firstElementChild?.scrollIntoView({block:'nearest'});
  },[open]);

  const stop=()=>{
    dispatchEvent(new Event('eb-listen'));
    setTurn(null);
    stopAll();
  };
  const hear=async (n:number,token:number)=>{
    const [who,line]=scene.turns[n];
    let started=false;
    const source=round?.brief.lines ? roleVoice(round.key,n+1) : undefined;
    await speak(line,scene.cast[who].v,{
      ...(source ? {src:source,rate:slow?0.75:1} : {slow}),
      onStart:()=>{started=true;}, onUnavailable:()=>{started=false;},
    });
    if(token!==ticket.current) return false;
    if(!started) { warn(true); setTurn(t=>t?.kind==='listen'?null:t); }
    return started;
  };
  const run=async (start=0, as=role)=>{
    stop();
    const token=++ticket.current;
    warn(false);
    for(let i=start; i<=scene.turns.length && token===ticket.current; i++) {
      const next=turnAt(scene,as,i);
      setTurn(next);
      if (next.kind==='finished' && as!==null) onPerformed?.();
      if(next.kind!=='listen') break;
      if(!await hear(i,token)) {
        if(token===ticket.current) retryAt(i);
        break;
      }
    }
  };
  const listenOne=async (n:number)=>{
    const previous=waiting;
    stop();
    if(turn?.kind==='finished') setTurn(turn);
    if(previous!==null) { setTurn({kind:'speak',index:previous}); hint(help); }
    if(n===active) return;
    const token=++ticket.current;
    warn(false); setSolo(n);
    await hear(n,token);
    if(token===ticket.current) setSolo(null);
  };
  const speaker=(n:number)=>scene.cast[scene.turns[n][0]].name;
  const line=(n:number)=>scene.turns[n][1];
  const position=active??waiting;
  const ended=turn?.kind==='finished';
  const cover=round?.brief.topic==='work'?'pete-punch':round?.brief.topic==='study'?'reading-pals':'listen-pals';
  return <div className="question-dialogue" data-waiting={waiting!==null}>
    {stage && <div className="scene-stage" data-turn={waiting!==null?'speak':active!==null?'hear':'idle'} aria-hidden="true">
      <img className="scene-land" src={asset('denali/'+(round?.brief.topic==='travel'?'clearing':'morning')+'.webp')} alt=""/>
      <img className="scene-pals" src={asset('denali/'+cover+'.webp')} alt=""/>
      <div>
        <small>{position===null ? ended?'ครบทุกช่วงแล้ว':role===null?'รอบฟัง':'รอบพูด' : 'ช่วงที่ '+(position+1)+' / '+scene.turns.length}</small>
        <b>{active!==null ? <><Icon name="wave" size={21}/>{speaker(active)}</> :
          waiting!==null ? 'ตาคุณ' : ended ? <><Icon name="check" size={21}/>จบฉาก</> :
          role===null ? 'ฟังทั้งฉาก' : scene.cast[role].name}</b>
      </div>
    </div>}
    {rehearse && <div className="scene-beats" aria-hidden="true">
      {scene.turns.map((row,i)=><i key={i}
        data-mine={row[0]===role} data-current={i===position}
        data-past={ended || (position!==null && i<position)}/>)}
    </div>}
    {rehearse && <div className="scene-role">
      <span lang="en">{scene.head}</span>
      {round && <p className="scene-goal">{job ? <>{job.cue} ลองเล่นเป็น <b lang="en">{job.role}</b></> : round.brief.goal}</p>}
      {detail && role===null && !ended && <div className="scene-clue">
        <Icon name="headset" size={16}/><span lang="en">{detail.question}</span>
      </div>}
      <label>เลือกบท
        <select value={role??''} onChange={e=>{
          stop(); show(false); warn(false);
          setRole(e.target.value===''?null:Number(e.target.value));
        }}>
          <option value="">ฟังทั้งฉาก</option>
          {scene.cast.map(({name},i)=><option value={i} key={i}>เล่นเป็น {name}</option>)}
        </select>
      </label>
      {role!==null && !running && turn?.kind!=='finished' &&
        <small>เสียงจะหยุดเมื่อถึงตาคุณ ลองพูดเองได้เลย โดยไม่เปิดไมค์</small>}
    </div>}
    <div className="question-audio">
      <button type="button" className="eb-tool" aria-pressed={busy || running} onClick={()=>busy||running ? stop() : run(retry??0)}>
        <Icon name="headset" size={17}/>{running||busy ? (waiting!==null?'หยุดซ้อม':'หยุดเสียง') : retry!==null?'ฟังช่วงที่ '+(retry+1)+' อีกครั้ง':role!==null?'เริ่มซ้อม':'ฟังบทสนทนา'}
      </button>
      <button type="button" className="eb-tool" onClick={()=>change(!slow)} disabled={running||busy} aria-pressed={slow}
        aria-label={`ความเร็วเสียง ${slow ? 'ช้า 0.75 เท่า' : 'ปกติ 1 เท่า'} (สลับความเร็ว)`}>{slow?'ช้า 0.75×':'ปกติ 1×'}</button>
    </div>
    <div className="question-toolbar">
      <span role="status" aria-live="polite">{active!==null ? (active+1)+' / '+scene.turns.length+' · '+speaker(active) :
        waiting!==null ? 'ตาคุณ · '+speaker(waiting) : turn?.kind==='finished' ? 'จบฉากแล้ว' :
          scene.cast.map(c=>c.name).join(' · ')}</span>
      <button type="button" className="eb-link" aria-expanded={open} onClick={()=>show(!open)}>{open?'ซ่อนบทพูด':'เปิดบทพูด'}</button>
    </div>
    {error && <p role="alert">เสียงเล่นไม่ได้ แตะฟังอีกครั้งหรือเปิดบทพูดเพื่ออ่านตาม</p>}
    {waiting!==null && <div ref={reply} className="scene-reply">
      {waiting>0 && <p lang="en"><b>{speaker(waiting-1)}</b> {line(waiting-1)}</p>}
      <p role="status">{help ? <span lang="en">{lineStarter(line(waiting))}</span> :
        waiting===0?'ลองเปิดบทสนทนาเป็นภาษาอังกฤษ':'ลองพูดตอบเป็นภาษาอังกฤษ'}</p>
      <div className="question-audio">
        <button type="button" onClick={()=>hint(!help)} aria-pressed={help}>{help?'ซ่อนคำใบ้':'ขอคำขึ้นต้น'}</button>
        <button type="button" onClick={()=>listenOne(waiting)} aria-pressed={solo===waiting}>{solo===waiting?'หยุด':'ฟังตัวอย่าง'}</button>
      </div>
      <button type="button" className="eb-primary" onClick={()=>run(waiting+1)}>พูดแล้ว ไปต่อ <Icon name="arrow" size={16}/></button>
    </div>}
    {ended && rehearse && role===null && <div className="scene-take" ref={chooseRole}>
      {detail && round && <SceneCheck item={detail} sceneId={round.key} save={save} line={line(evidence)} speaker={speaker(evidence)}
        playing={solo===evidence} replay={()=>listenOne(evidence)}/>}
      <b>ลองสวมบทเอง</b>
      <small>เสียงจะหยุดรอให้คุณพูด ไม่ต้องเปิดไมค์</small>
      {scene.cast.map(({name},i)=><button type="button" className={job?.role===name?'eb-primary':'eb-tool'} key={i} onClick={()=>{
        show(false); setRole(i); void run(0,i);
      }}>เล่นเป็น {name}</button>)}
    </div>}
    {open && <ol ref={transcript}>{scene.turns.map(([who,text,translation],i)=>
      <li key={i} data-active={i===active}>
        <button type="button" aria-pressed={active===i} aria-label={'ฟังประโยคที่ '+(i+1)+' ของ '+scene.cast[who].name}
          onClick={()=>listenOne(i)}>{active===i?'■':<Icon name="play" size={15} filled/>}</button>
        <div><p lang="en"><b>{scene.cast[who].name}</b> {text}</p>
        {round && detail && i===evidence && !running && !(ended && role===null) && <ScenePhrase sceneId={round.key} item={detail} save={save}/>}
        {rehearse && translation && <details><summary>ดูคำใบ้ไทย</summary>{translation}</details>}</div>
      </li>
    )}</ol>}
  </div>;
}
