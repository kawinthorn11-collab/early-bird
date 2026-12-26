import { useLayoutEffect, useRef, useState } from 'react';
import { Dialogue } from './Dialogue';
import { Icon } from './Icon';
import type { MCQ } from './types';
import type { PracticeSource } from './lessonScript';
import { Listen } from './Listen';
import { reducedMotion } from './motion';
import tracks from '../content/b2/intonation.json';

type Conversation = Extract<PracticeSource,{k:'dialogue'}>;

// The original study scenes include highlighted clues and teacher narration. Neither belongs in the prompt.
const plain = (s:string) => s.replace(/\*\*/g,'');
function Reading({scene}: {scene: Exclude<PracticeSource,Conversation>}) {
  if (scene.k === 'chart') {
    return <div className="table-scroll"><table lang="en">
      <caption>{scene.head}</caption>
      <thead><tr><th scope="col">Year</th>{scene.series.map(row=><th key={row.name} scope="col">{row.name}</th>)}</tr></thead>
      <tbody>{scene.labels.map((label,i) =>
        <tr key={label}><th scope="row">{label}</th>{scene.series.map(row=><td key={row.name}>{row.data[i]}{scene.unit}</td>)}</tr>
      )}</tbody>
    </table></div>;
  }
  if (scene.k==='examples') return <p lang="en">{scene.items.map(([line])=>plain(line)).join(' ')}</p>;
  return <div lang="en">
    {scene.head && <b>{plain(scene.head)}</b>}
    {scene.items.map((item,i)=><p key={i}>{plain(item)}</p>)}
  </div>;
}

export function PracticeMaterial({sources}: {sources:PracticeSource[]}) {
  const [index, choose] = useState(0);
  const [open, show] = useState(false);
  const material = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (open) material.current?.scrollIntoView({block:'nearest'});
  }, [open,index]);
  const scene = sources[index];
  if (!scene) return null;
  return <section className="question-source" ref={material} aria-label="ข้อมูลประกอบคำถาม">
    {scene.k === 'dialogue' ? <Dialogue scene={scene}/> : <>
      <div className="question-toolbar">
        <span><Icon name="book" size={16}/>{sources.length>1?'เอกสาร '+sources.length+' ฉบับ':scene.k==='chart'?'ข้อมูลตาราง':'บทอ่านประกอบ'}</span>
        <button type="button" className="eb-link" aria-expanded={open} onClick={() => show(!open)}>{open?'พับเก็บ':'เปิดอ่าน'}</button>
      </div>
      {sources.length>1 && <div className="source-buttons" role="group" aria-label="เลือกเอกสาร">
        {sources.map((s,i)=><button type="button" key={i} aria-pressed={open && i===index}
          onClick={()=>{choose(i); show(true);}}>{i+1} {['ประกาศ','อีเมล','ตอบกลับ'][i]}</button>)}
      </div>}
      {open && <div className="source-paper"><Reading scene={scene}/></div>}
    </>}
  </section>;
}

function Example({line,src}:{line:string; src:string}) {
  const [hidden, hide]=useState(false);
  const cursor=useRef<SVGLineElement>(null);
  const id=src.split('/').pop()?.split('.')[0] as keyof typeof tracks;
  const track=tracks[id];
  const pts=track?.points;
  const x=(ms:number)=>4+192*(ms-pts[0][0])/(pts[pts.length-1][0]-pts[0][0]);
  const follow=track && !reducedMotion() ? (seconds:number|null)=>{
    if (!cursor.current) return;
    const position=seconds===null?-10:x(seconds*1000);
    cursor.current.setAttribute('transform','translate('+(position<2 || position>198?-10:position)+' 0)');
  } : undefined;
  return <div className="question-example">
    <div className="question-toolbar">
      <span>ลองพูดตาม</span>
      <button className="eb-link" type="button" aria-expanded={!hidden} onClick={()=>hide(!hidden)}>{hidden?'ดูประโยค':'ซ่อนประโยค'}</button>
    </div>
    <p lang="en" aria-hidden={hidden} className={hidden?'concealed':''}>{line}</p>
    {track && <div className="question-melody">
      <span>ฮัมตามเส้น · {track.label}</span>
      <svg viewBox="0 0 200 45" preserveAspectRatio="none" role="img" aria-label={'ระดับเสียงตัวอย่าง '+track.label}>
        <path d="M3 22.5H197" stroke="currentColor" strokeWidth=".6" strokeDasharray="2 3" opacity=".35"/>
        <polyline points={pts.map(([ms,hz])=>x(ms)+','+(41-(hz-70)*.29)).join(' ')}
          stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.7" vectorEffect="non-scaling-stroke" fill="none"/>
        <line ref={cursor} x1="0" x2="0" y1="1" y2="44" transform="translate(-10 0)"
          stroke="var(--l-accent)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>}
    <div className="question-audio">
      <Listen line={line} src={src} onProgress={follow} title="ฟังปกติ"/>
      <Listen line={line} src={src} onProgress={follow} slow title="ฟังช้า"/>
    </div>
  </div>;
}

export function PracticeFeedback({q,picked}:{q:MCQ; picked:number}) {
  const ok = picked===q.answer;
  const example=q.practice?.example;
  const trap=q.why_wrong[picked];
  const answer=q.options[q.answer];
  return <div className={'explain question-feedback '+(ok?'ok':'no')}>
    <div role="status">
      <div className="explain-head"><Icon size={18} name={ok?'check':'sun'}/>{ok?'ถูกแล้ว':'คำตอบที่ถูก'}</div>
      <strong className="question-answer">{answer==='–'?'ไม่ต้องเติมคำ':answer}</strong>
      {trap && <p>{trap}</p>}
      <p>{q.explanation_th}</p>
    </div>
    {example && <Example line={example.text} src={example.src}/>}
  </div>;
}
