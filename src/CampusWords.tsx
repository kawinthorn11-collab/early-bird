import { useMemo } from 'react';
import { useStore } from './store';
import { asset } from './audio';
import { useCampusList,courseName } from './CampusShell';
import { todayISO } from './dates';
import { Icon } from './Icon';
import { go, openFromList } from './ui';
import { campusWords, termCourses, termCount, dayWord, filterCampusWords, type WordFilter } from './campusWordIndex';
import './campus-words.css';

const format=(n:number)=>n.toLocaleString('en');
const size=24;
const tabs=[['all','ทุกคำ'],['new','ยังไม่เก็บ'],['saved','เก็บแล้ว']] as const;

export default function CampusWords() {
  const {p}=useStore();
  const {filters,setFilters,follow}=useCampusList('/plan/words',{q:'',code:'',status:'all' as WordFilter,limit:size,offset:0});
  const {q,code,status,limit,offset}=filters;
  const update=(edit:Partial<typeof filters>)=>setFilters({...filters,limit:size,...edit});
  const results=useMemo(()=>filterCampusWords(p,q,code,status),[p,q,code,status]);
  const pick=dayWord(todayISO(),offset);
  const random=()=>{
    if (results.length) openFromList('/plan/words',filters,results[Math.floor(Math.random()*results.length)].ref.path);
  };
  const previous=history.state?.ebBack==='/words'?'/words':'/plan';
  return <div className="camp-page bu-page bw-page" onClick={follow}>
    <div className="camp-row bw-top">
      <button className="camp-link" onClick={()=>go(previous)}>
        <Icon name="previous" size={17}/>{previous==='/words'?'สมุดศัพท์':'แผนเรียน BU'}</button>
      <button className="camp-link" onClick={()=>go(previous==='/words'?'/plan':'/words')}>
        <Icon name={previous==='/words'?'calendar':'save'} size={16}/>{previous==='/words'?'แผนเรียน BU':'สมุดศัพท์'}</button>
    </div>
    <header>
      <h1>คลังศัพท์ BU</h1>
      <p>{format(termCount)} คำและวลี · {format(campusWords.length)} รายการจาก {termCourses.length} วิชา</p>
    </header>
    <section className="bw-feature" aria-label="คำแนะนำวันนี้">
      <img alt="" src={asset('camp/scenes/vocab.webp')} fetchPriority="high"/>
      <div>
        <span className="bu-label"><Icon name="sun" size={17}/>English for Work &amp; Travel</span>
        <h2 lang="en" key={pick.key}>{pick.label}</h2>
        <div>
          <a className="bu-button" href={'#'+pick.ref.path}><Icon name="headset" size={18}/>ลองฟังคำนี้</a>
          <button className="camp-link" onClick={()=>setFilters({...filters,offset:offset+1})}><Icon name="repeat" size={16}/>เปลี่ยนคำ</button>
        </div>
      </div>
    </section>
    <section className="bw-library" aria-label="ค้นในคลังคำศัพท์">
      <div className="bw-tools">
        <div className="bu-search">
          <Icon name="search" size={18}/>
          <input type="search" value={q} aria-label="ค้นศัพท์ BU" placeholder="ค้นคำ ความหมาย หรือรหัสวิชา" onChange={e=>update({q:e.target.value})}/>
          {q && <button aria-label="ล้างคำค้น" onClick={()=>update({q:''})}><Icon name="close" size={16}/></button>}
        </div>
        <select aria-label="กรองคลังศัพท์ตามวิชา" value={code} onChange={e=>update({code:e.target.value})}>
          <option value="">ทุกวิชา</option>
          {termCourses.map(c=><option key={c} value={c}>{c} · {courseName(c)}</option>)}
        </select>
      </div>
      <div className="camp-row bw-filter">
        <div className="bu-years" role="group" aria-label="กรองคำที่เก็บ">
          {tabs.map(([k,name])=><button key={k} onClick={()=>update({status:k})} aria-pressed={k===status}>{name}</button>)}
        </div>
        <button className="camp-link" onClick={random} disabled={!results.length}><Icon name="repeat" size={16}/>สุ่มฝึก</button>
      </div>
      <p className="bu-note" aria-live="polite">{format(results.length)} รายการ · คำเดียวกันอาจใช้ต่างกันในแต่ละวิชา</p>
      {results.length?<ul className="bw-cards">
        {results.slice(0,limit).map(({label,ref,key})=>{
          const card=p.bookWords?.[key];
          return <li key={key}><a className="camp-paper" href={'#'+ref.path}>
            <div className="bw-label">
              <small>{ref.code} · หน่วย {ref.unit.id.split('-U')[1]}</small>
              {card && 'word' in card && <span><Icon name="check" size={14}/>เก็บแล้ว</span>}
            </div>
            <b lang="en">{label}</b>
            <div><small>{ref.unit.title_th}</small><Icon name="next" size={17}/></div>
          </a></li>;
        })}
      </ul>:<div className="camp-paper bw-empty">
        <Icon name="book" size={27}/>
        <h2>{!q && !code && status==='saved'?'ยังไม่มีคำที่เก็บจากคลังนี้':'ไม่พบคำตามตัวกรอง'}</h2>
        <p className="bu-note">{status==='saved'?'ลองฟังหนึ่งคำ แล้วกดเก็บคำจากบัตรความหมาย':'ลองใช้คำสั้นลง หรือค้นหาจากทุกวิชา'}</p>
        <button className="camp-quiet" onClick={()=>update({q:'',status:'all',code:''})}>ดูทุกคำ</button>
      </div>}
      {results.length>limit && <button className="camp-quiet bw-more" onClick={()=>setFilters({...filters,limit:limit+size})}>
        ดูอีก {Math.min(results.length-limit,size)} รายการ<Icon name="down" size={17}/>
      </button>}
    </section>
  </div>;
}
