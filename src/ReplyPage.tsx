import {useEffect,useRef,useState} from 'react';
import {asset,stopAll} from './audio';
import {useStore} from './store';
import {useMemberKey} from './membership';
import {Icon} from './Icon';
import {Listen} from './Listen';
import {shiftAudio} from './shiftAudio';
import {go} from './ui';
import {categories,pendingReplies,practiced,readyToCompare,recommendReply,replyKey,replyPrompts,saveReply,type Reply} from './replyPractice';
import {serviceScene} from './serviceScene';
import './reply.css';

function Exercise({id}:{id?:string}){
  const {p,update}=useStore();
  // The selection is stable until navigation, even after a sync or a save.
  const [task]=useState(()=>recommendReply(p,id));
  const [heard,listen]=useState(false),[open,read]=useState(false),[error,fail]=useState(false);
  const [text,type]=useState(''),[original,compare]=useState('');
  const [saved,finish]=useState(false),[thought,reflect]=useState<'plain'|'retry'>();
  const note=useRef<HTMLElement>(null);
  const done=practiced(p);
  const count=replyPrompts.filter(x=>done.has(replyKey(x.id))).length;
  const first=heard||open||!!text;
  const canCompare=readyToCompare(text,task.line);
  const retry=pendingReplies(p);
  const next=recommendReply(p,undefined,undefined,task);
  const [repeat]=useState(()=>done.has(replyKey(task.id)));
  useEffect(()=>()=>stopAll(),[]);
  useEffect(()=>{
    if(original)note.current?.focus({preventScroll:true});
    if(original)note.current?.scrollIntoView({block:'nearest'});
  },[original]);
  const jump=(t:Reply)=>{stopAll();go('/write/'+t.id)};
  const submit=()=>{
    if(!original||(!repeat&&!thought)||saved||!canCompare)return;
    stopAll();
    if(!repeat)update(d=>{saveReply(d,task.id,thought==='retry')});
    finish(true);
  };
  const speaker=task.category==='ทำงานเป็นทีม'?'เพื่อนร่วมงาน':'ลูกค้า';
  return <div className="camp-page reply-page">
    <div className="camp-row">
      <h1>เขียนตอบที่ร้าน</h1><a className="camp-link" href="#/practice/write">ฝึกเขียน <Icon name="next" size={16}/></a>
    </div>
    <label className="reply-select">
      <span>วันนี้ {count} / {replyPrompts.length} สถานการณ์</span>
      <select aria-label="เลือกสถานการณ์" value={task.id} onChange={e=>jump(replyPrompts.find(x=>x.id===e.target.value)!)}>
        {categories.map(c=><optgroup label={c} key={c}>{replyPrompts.filter(x=>x.category===c).map(x=>
          <option key={x.id} value={x.id}>{done.has(replyKey(x.id))?'✓ ':retry.has(replyKey(x.id))?'↻ ':''}{x.level} · {x.goal}</option>
        )}</optgroup>)}
      </select>
    </label>
    <div className="reply-task">
      <section className="camp-paper reply-cue">
        <img src={asset(serviceScene(task.category))} alt=""/>
        <div>
          <span className="reply-number">01 · {task.category} · {task.level}{retry.has(replyKey(task.id))?' · ซ้อมอีกครั้ง':''}</span>
          <h2>ฟัง{speaker}ก่อน</h2>
          <div className="reply-buttons">
            <Listen onEnded={()=>listen(true)} onUnavailable={()=>fail(true)} title="ฟังเสียง" src={shiftAudio(task.id,'line')} line={task.line}/>
            <Listen onEnded={()=>listen(true)} onUnavailable={()=>fail(true)} title="ฟังช้า" src={shiftAudio(task.id,'line')} line={task.line} slow/>
          </div>
          {(open||original)&&<p lang="en" className="reply-speech">{task.line}</p>}
          {!original&&<button className="camp-link" aria-expanded={open} onClick={()=>{listen(true);read(!open)}}>{open?'ปิดบทพูด':error?'อ่านแทนได้เลย':'เปิดบทพูด'}</button>}
        </div>
      </section>

      <section className="camp-paper reply-pad">
        <span className="reply-number">02 · YOUR TURN</span>
        <h2>คุณจะตอบว่าอะไร</h2>
        {!first?<p role="status">ฟังให้จบก่อนพิมพ์ หรือเปิดบทพูดเพื่ออ่านแทนได้</p>:
          <>
            <label>พิมพ์เป็นภาษาอังกฤษอย่างน้อย 2 คำ
              <textarea rows={3} lang="en" value={text} onChange={e=>type(e.target.value)}
                autoComplete="off" autoCorrect="off" maxLength={450} readOnly={saved} placeholder="Write a short reply…"/>
            </label>
            {!canCompare&&text.trim().length>0&&<p role="status">ลองเขียนคำตอบสั้น ๆ ของคุณเอง ใช้คำต่างกันอย่างน้อย 2 คำ</p>}
            {!original&&<>
              <p>คำตอบนี้เก็บบนหน้าจอเท่านั้น เมื่อเปลี่ยนโจทย์หรือออกจากหน้านี้ข้อความจะหายไป</p>
              <button className="camp-action" disabled={!canCompare} onClick={()=>{stopAll();compare(text.trim())}}>เทียบกับตัวอย่าง <Icon name="arrow" size={17}/></button>
            </>}
          </>}
        {original&&<section className="reply-review" ref={note} tabIndex={-1}>
          <span className="reply-number">03 · ลองสังเกต</span>
          <p lang="en" className="reply-speech">{task.answer.slice(0,task.start)}<mark>{task.answer.slice(task.start,task.start+task.phrase.length)}</mark>{task.answer.slice(task.start+task.phrase.length)}</p>
          <Listen line={task.answer} title="ฟังตัวอย่าง" src={shiftAudio(task.id,'answer')}/>
          <p>{task.note}</p>
          {text.trim()!==original&&<details><summary>ดูคำตอบครั้งแรก</summary><p lang="en">{original}</p></details>}
          {saved?<div className="reply-end">
            <p role="status">{repeat?'จบรอบซ้อม':thought==='retry'?'เก็บไว้ซ้อมวันถัดไปแล้ว':'บันทึกรอบฝึกแล้ว'} · {count} สถานการณ์วันนี้</p>
            <button className="camp-action" onClick={()=>jump(next)}>ลองอีกข้อ <Icon name="arrow" size={16}/></button>
            <button className="camp-link" onClick={()=>go('/practice')}>กลับหน้าฝึกภาษา</button>
          </div>:<>
            <p>ตัวอย่างนี้เป็นคำตอบหนึ่งแบบ ลองปรับประโยคด้านบน{repeat?'อีกครั้ง':'แล้วประเมินด้วยตัวเอง'}</p>
            {!repeat&&<div className="reply-buttons" role="group" aria-label="ประเมินด้วยตัวเอง">
              <button className="camp-quiet" aria-pressed={thought==='plain'} onClick={()=>reflect('plain')}>สื่อสารได้แล้ว</button>
              <button className="camp-quiet" aria-pressed={thought==='retry'} onClick={()=>reflect('retry')}>เก็บไว้ซ้อมวันถัดไป</button>
            </div>}
            <button className="camp-action" disabled={(!repeat&&!thought)||!canCompare} onClick={submit}>
              {repeat?'จบรอบซ้อม':'บันทึกการฝึก · 5 XP'}
            </button>
            <small>{repeat?'วันนี้บันทึกข้อนี้แล้ว ซ้อมซ้ำได้โดยคงผลครั้งแรกไว้':'นับวันละครั้งต่อสถานการณ์ ไม่นำผลประเมินตนเองไปคิดคะแนนวัดระดับ'}</small>
          </>}
        </section>}
      </section>
    </div>
  </div>;
}
export default function ReplyPage({id}:{id?:string}){
  const member=useMemberKey();
  return member?<Exercise key={JSON.stringify([member,id])} id={id}/>:<p role="status">กำลังเปิดแบบฝึก…</p>;
}
