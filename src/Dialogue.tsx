import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { speak, stopAll } from './audio';
import { Icon } from './Icon';
import { lineStarter, turnAt, type Conversation, type Turn } from './dialoguePractice';

export function Dialogue({scene, rehearse=false}:{scene:Conversation; rehearse?:boolean}) {
  const [role, setRole]=useState<number|null>(null);
  const [turn, setTurn]=useState<Turn|null>(null);
  const [solo, setSolo]=useState<number|null>(null);
  const [open, show]=useState(false);
  const [help, hint]=useState(false);
  const [slow, change]=useState(false);
  const [error, warn]=useState(false);
  const ticket=useRef(0);
  const reply=useRef<HTMLDivElement>(null);
  const transcript=useRef<HTMLOListElement>(null);
  const busy=turn?.kind==='listen' || solo!==null;
  const active=solo ?? (turn?.kind==='listen' ? turn.index : null);
  const waiting=turn?.kind==='speak' ? turn.index : null;
  const running=turn!==null && turn.kind!=='finished';

  useEffect(()=>{
    function reset() { ticket.current++; setTurn(null); setSolo(null); hint(false); }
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
    if (open) transcript.current?.firstElementChild?.scrollIntoView({block:'nearest'});
  },[open]);

  const stop=()=>{
    dispatchEvent(new Event('eb-listen'));
    stopAll();
  };
  const hear=async (n:number,token:number)=>{
    const [who,line]=scene.turns[n];
    let started=false;
    await speak(line,scene.cast[who].v,{slow,onStart:()=>{started=true;}});
    if(token!==ticket.current) return false;
    if(!started) { warn(true); setTurn(null); }
    return started;
  };
  const run=async (start=0)=>{
    stop();
    const token=++ticket.current;
    warn(false);
    for(let i=start; i<=scene.turns.length && token===ticket.current; i++) {
      const next=turnAt(scene,role,i);
      setTurn(next);
      if(next.kind!=='listen' || !await hear(i,token)) break;
    }
  };
  const listenOne=async (n:number)=>{
    const previous=waiting;
    stop();
    if(previous!==null) { setTurn({kind:'speak',index:previous}); hint(help); }
    if(n===active) return;
    const token=++ticket.current;
    warn(false);
    setSolo(n);
    await hear(n,token);
    if(token===ticket.current) setSolo(null);
  };
  const speaker=(n:number)=>scene.cast[scene.turns[n][0]].name;
  const line=(n:number)=>scene.turns[n][1];
  return <div className="question-dialogue" data-waiting={waiting!==null}>
    {rehearse && <div className="scene-role">
      <span lang="en">{scene.head}</span>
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
      <button type="button" className="eb-tool" aria-pressed={busy || running} onClick={()=>busy||running ? stop() : run()}>
        <Icon name="headset" size={17}/>{running||busy ? (waiting!==null?'หยุดซ้อม':'หยุดเสียง') : role!==null?'เริ่มซ้อม':'ฟังบทสนทนา'}
      </button>
      <button type="button" className="eb-tool" onClick={()=>change(!slow)} disabled={running||busy} aria-pressed={slow}
        aria-label="เปิดหรือปิดเสียงช้า">{slow?'ช้า 0.75×':'ปกติ 1×'}</button>
    </div>
    <div className="question-toolbar">
      <span role="status">{active!==null ? (active+1)+' / '+scene.turns.length+' · '+speaker(active) :
        waiting!==null ? 'ตาคุณ · '+speaker(waiting) : turn?.kind==='finished' ? 'จบฉากแล้ว' :
          scene.cast.map(c=>c.name).join(' · ')}</span>
      <button type="button" className="eb-link" aria-expanded={open} onClick={()=>show(!open)}>{open?'ซ่อนบทพูด':'เปิดบทพูด'}</button>
    </div>
    {error && <p role="alert">เสียงยังไม่พร้อม เปิดบทพูดเพื่ออ่านตามได้</p>}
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
    {open && <ol ref={transcript}>{scene.turns.map(([who,text,translation],i)=>
      <li key={i} data-active={i===active}>
        <button type="button" aria-pressed={active===i} aria-label={'ฟังประโยคที่ '+(i+1)+' ของ '+scene.cast[who].name}
          onClick={()=>listenOne(i)}>{active===i?'■':<Icon name="play" size={15} filled/>}</button>
        <div><p lang="en"><b>{scene.cast[who].name}</b> {text}</p>
        {rehearse && translation && <details><summary>ดูคำใบ้ไทย</summary>{translation}</details>}</div>
      </li>
    )}</ol>}
  </div>;
}
