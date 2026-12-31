import {useEffect,useMemo,useRef,useState} from 'react';
import {localChoices,type LocalCard} from './localPractice';
import {stopAll} from './audio';
import {Listen} from './Listen';
import {Icon} from './Icon';
import './local-coach.css';

function stopSample(){
  dispatchEvent(new Event('eb-listen'));
  stopAll();
}

function Drill({card}:{card:LocalCard}){
  const [read,show]=useState(false),[heard,hear]=useState(false),[choice,choose]=useState('');
  const feedback=useRef<HTMLDivElement>(null);
  useEffect(()=>()=>{stopSample()},[]);
  useEffect(()=>{
    if(!choice)return;
    feedback.current?.focus({preventScroll:true});
    feedback.current?.scrollIntoView({block:'nearest'});
  },[choice]);
  return <section className="quick-local-card">
    <strong lang="en">{card.question}</strong>
    <div className="quick-local-row">
      <Listen src={card.voice} line={card.line} title="ฟังประโยค" onEnded={()=>hear(true)} onUnavailable={()=>show(true)}/>
      <Listen src={card.voice} line={card.line} title="ฟังช้า" slow onEnded={()=>hear(true)} onUnavailable={()=>show(true)}/>
      <button className="camp-link" aria-expanded={read} onClick={()=>{show(!read);hear(true)}}>{read?'ซ่อนข้อความ':'อ่านแทน'}</button>
    </div>
    {(read||choice)&&<p className="quick-local-line" lang="en">{card.line}</p>}
    {!choice&&(read||heard)&&<div className="quick-local-picks" role="group" aria-label="เลือกใจความ">
      {card.choices.map(x=><button key={x} lang="en" onClick={()=>{stopSample();choose(x)}}>{x}<Icon name="next" size={17}/></button>)}
    </div>}
    {choice&&<div tabIndex={-1} ref={feedback} className="quick-local-feedback">
      <p><b>{choice===card.correct?'ได้ใจความแล้ว':'ลองสังเกตอีกครั้ง'}</b> · <span lang="en">{card.correct}</span></p>
      <p>{card.tip}</p>
      <p className="quick-local-line" lang="en">{card.example}</p>
      <div className="quick-local-row">
        {card.model&&<Listen src={card.model} line={card.example} title="ฟังคำตอบแล้วพูดตาม"/>}
        <a className="camp-link" href={'#'+card.path}>{card.day?'เรียนด่านนี้':'ลองเขียนตอบ'} <Icon name="next" size={16}/></a>
      </div>
    </div>}
  </section>;
}

/** An in-app exercise, never an AI reply. Suggestions stay out of tutor history. */
export function LocalCoach({signed,failed='',from}:{signed:boolean;failed?:string;from?:string}){
  const [query,change]=useState('');
  const [id,pick]=useState('');
  const {matched,items}=useMemo(()=>localChoices(query||failed,signed,from),[query,failed,signed,from]);
  const card=items.find(c=>c.id===id)??items[0];
  if(!card)return null;
  const select=(key:string)=>{stopSample();pick(key)};
  return <aside className="quick-local" aria-label="ฝึกจากบทเรียน">
    <div className="quick-local-row">
      <Icon name="headset" size={20}/><h2>ฝึกจากบทเรียน</h2>
      <small>ไม่ใช้ AI · ไม่ใช้โควตา</small>
    </div>
    <input type="search" value={query} onChange={e=>{select('');change(e.target.value)}} maxLength={120} autoComplete="off"
      placeholder="ลองค้น “ฟังไม่ทัน” หรือ “past simple”" aria-label="ค้นหาแบบฝึกในเครื่อง"/>
    <p role="status">{query||failed?matched?'ลองฝึกจากคำที่เกี่ยวข้อง':'ยังไม่เจอหัวข้อนี้ ลองจากสถานการณ์เหล่านี้ได้':'ฟังหนึ่งประโยคแล้วเลือกความหมาย เลือกเรื่องใหม่ได้เสมอ'}</p>
    <div className="quick-local-row">
      <select aria-label="เรื่องที่อยากฝึก" value={card.id} onChange={e=>select(e.target.value)}>
        {items.map(c=><option key={c.id} value={c.id}>{c.day?c.id+' · ':''}{c.label}</option>)}
      </select>
      {items.length>1&&<button type="button" className="camp-link" onClick={()=>select(items[(items.indexOf(card)+1)%items.length].id)}>เปลี่ยนข้อ <Icon name="next" size={16}/></button>}
    </div>
    <Drill key={card.id} card={card}/>
  </aside>;
}
