import { useEffect, useRef, useState } from 'react';
import { listeningFor } from './campusListening';
import { wordRecording, glossRecording } from './campusVoices';
import { campusRecording } from './campusAudio';
import { exampleKey, saveWord } from './reading';
import { useStore } from './store';
import { sfx, stopAll } from './audio';
import { Companion } from './Companion';
import { Listen } from './Listen';
import { Icon } from './Icon';
import type { CourseUnit } from './courses';

type Props={unit:CourseUnit;checked:boolean;onCheck:()=>void;next:()=>void;nextLabel?:string};

export function CampusListen({unit,checked,onCheck,next,nextLabel}:Props) {
  const {p,update}=useStore();
  const [{sentence,options,answer,entry}]=useState(()=>listeningFor(unit));
  const [heard,setHeard]=useState(false);
  const [text,setText]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [misses,setMisses]=useState<number[]>([]);
  const right=checked;
  const tip=useRef<HTMLElement>(null);
  const card=p.bookWords?.[exampleKey(entry)];
  const saved=card && 'word' in card;
  const canTry=text || heard || !!misses.length;
  const sound={
    line:sentence, src:campusRecording(sentence),
    onListen:()=>setPlaying(true),
    onEnded:()=>{setHeard(true);setPlaying(false);},
    onUnavailable:()=>{setPlaying(false);setText(true);},
  };
  useEffect(()=>{
    const reset=()=>setPlaying(false);
    addEventListener('eb-listen',reset);
    return ()=>{ removeEventListener('eb-listen',reset);stopAll(); };
  },[]);
  useEffect(()=>{
    if (!right) return;
    tip.current?.focus({preventScroll:true});
    tip.current?.scrollIntoView({block:'nearest',behavior:'instant'});
  },[right]);
  const check=(i:number)=>{
    if (right || misses.includes(i)) return;
    dispatchEvent(new Event('eb-listen'));stopAll();
    if(i===answer) {onCheck();sfx('ok');}
    else {setMisses(v=>[...v,i]);sfx('no');}
  };
  const start=sentence.toLowerCase().indexOf(entry.word.toLowerCase());
  return <section className="bu-listen camp-paper" data-playing={playing}>
    <div className="bu-ears">
      <Companion pose={right?'win':playing?'listen':misses.length?'read':'hello'} size={110}/>
      <div>
        <h2>{right?'จับใจความได้แล้ว':'ฟังแล้วเลือกใจความ'}</h2>
        <p>{right?'ฟังอีกรอบ แล้วลองพูดตาม':'ฟังให้จบหนึ่งรอบ หรือเปิดข้อความช่วย'}</p>
        <div className="bu-audio">
          <Listen {...sound} title={heard?'ฟังอีกครั้ง':'ฟังประโยค'}/>
          <Listen {...sound} slow title="ฟังช้า"/>
        </div>
      </div>
    </div>
    {!right && <button className="camp-link" onClick={()=>setText(v=>!v)} aria-expanded={text}>
      <Icon name="book" size={16}/>{text?'ซ่อนข้อความ':'เปิดข้อความช่วย'}
    </button>}
    {(text || right) && <p className="bu-transcript" lang="en">
      {right ? <>{sentence.slice(0,start)}<mark>{sentence.slice(start,start+entry.word.length)}</mark>{sentence.slice(start+entry.word.length)}</> : sentence}
    </p>}
    {canTry && !right && <div className="bu-listen-choices">
      <h3 lang="en">Which idea fits best?</h3>
      <div role="status">{!!misses.length && <p>ลองอีกครั้ง · ฟังตรงคำว่า <b lang="en">{entry.word}</b></p>}</div>
      {options.map((option,i)=><button key={option} lang="en" onClick={()=>check(i)} disabled={misses.includes(i)}>
        <span>{misses.includes(i)?<Icon name="close" size={17}/>:String.fromCharCode(65+i)}</span>{option}
      </button>)}
    </div>}
    {right && <section className="bu-heard" tabIndex={-1} ref={tip}>
      <p lang="en"><Icon name="check" size={18}/>{options[answer]}</p>
      <div>
        <div>
          <b lang="en">{entry.word}</b>
          <p lang="en">{entry.meaning}</p>
          <div className="bu-audio">
            <Listen line={entry.word} src={wordRecording(entry.word,entry.sentence)} title="ฟังวลี"/>
            <Listen line={entry.meaning} src={glossRecording(entry.meaning)} title="ฟังความหมาย"/>
          </div>
        </div>
        <button className="camp-quiet" disabled={!!saved} onClick={()=>update(pp=>saveWord(pp,entry))}>
          <Icon name={saved?'check':'save'} size={16}/>{saved?'บันทึกแล้ว':'เก็บวลี'}
        </button>
      </div>
      <button className="camp-action" onClick={next}>{nextLabel??'ไปดูตัวอย่าง'}<Icon name="next"/></button>
    </section>}
  </section>;
}
