import { useEffect, useLayoutEffect, useState } from 'react';
import { LoginGate } from './Account';
import { asset, stopAll } from './audio';
import { CourseTabs } from './CourseTabs';
import { rolePath, roleRounds, type Round } from './dialoguePractice';
import { FieldArt, type Drawing } from './FieldArt';
import { FirstShiftMap } from './FirstShiftMap';
import { firstShift, shiftIndex, shiftPath, shiftProgress } from './firstShift';
import { Icon } from './Icon';
import { loadEpisode } from './lessonBank';
import { FREE_DAYS, useSignedIn } from './membership';
import { catalogue, completedJobs, defaultFilter, findRoles, rehearsed, roleTopics, type Card } from './roleCatalogue';
import { RolePractice } from './RolePractice';
import { useStore } from './store';
import { go, listState, openFromList, scrollStudy } from './ui';
import './role-shelf.css';

const shelf='/path/roles';
const briefTopic:Record<string,string>={work:'งาน',life:'ชีวิต',study:'เรียน',travel:'เดินทาง'};
const art:Record<Card['topic'],Drawing>={work:'coffee',travel:'words',study:'books',life:'chat'};
let last='';

function ActingRoom({card,guided}:{card:Card;guided:boolean}) {
  const signed=useSignedIn();
  const allowed=card.stop.day<=FREE_DAYS || signed===true;
  const {p}=useStore();
  const index=shiftIndex(card.key);
  const back=guided?shiftPath:shelf;
  const [turn,present]=useState<Round>();
  const [failed,fail]=useState(false);
  const [done,finish]=useState(false);
  const job=guided ? firstShift[index] : undefined;
  const upcoming=guided && done ? shiftProgress(completedJobs(p)).next : undefined;
  const leave=()=>{
    if (!upcoming || upcoming===job) return go(back);
    // Replace this job so Back still lands on the seven-stop map.
    const onMap=history.state?.ebBack===shiftPath;
    location.replace('#'+rolePath(upcoming.key,true));
    if(onMap)history.replaceState({...history.state, ebBack:shiftPath},'');
  };
  useEffect(()=>{
    if(!allowed)return;
    let active=true;
    loadEpisode(card.stop.id).then(ep=>{
      const scene=roleRounds(ep).find(r=>r.key===card.key);
      if(active) scene ? present(scene) : fail(true);
    }).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;stopAll();};
  },[card,allowed]);
  if(!allowed)return <LoginGate day={card.stop.day} checking={signed===null} back={back}/>;
  return <section className="course-room role-room">
    <div className="cw-bar">
      <button className="eb-link" onClick={()=>go(back)}><Icon name="left" size={16}/> {guided?"กะแรก":"เลือกฉาก"}</button>
      <span>ด่าน {card.stage} · {card.level} · {card.stop.id}</span>
    </div>
    <article className="cw-card eb-paper">
      <div className="role-title">
        <FieldArt name={art[card.topic]}/>
        <div><span className="eb-kicker">{job?'กะแรก · งาน '+(index+1)+'/7':roleTopics[card.topic]} · {card.count} ช่วงพูด</span>
          <h1>{job?.title??card.stop.title}</h1></div>
      </div>
      {failed ? <div role="alert">เปิดบทพูดไม่ได้ <button className="eb-tool" onClick={()=>location.reload()}>โหลดใหม่</button></div> :
       turn ? <RolePractice round={turn} job={job} onDone={finish}/> : <p role="status">กำลังเปิดฉาก…</p>}
      {done && <p className="role-saved" role="status"><Icon name="check" size={18}/> เก็บรอบนี้ในบันทึกแล้ว · คะแนนด่านหลักยังเท่าเดิม</p>}
      <div className="cw-foot">
        <button className="eb-link" onClick={()=>go(card.stop.to)}>เปิดด่านหลัก</button>
        <button className={done?'eb-primary':'eb-tool'} onClick={leave}>{upcoming?'งานถัดไป':guided?(done?'ดูกะที่จบแล้ว':'เลือกงานอื่น'):'เลือกฉากอื่น'} <Icon name="arrow" size={16}/></button>
      </div>
    </article>
  </section>;
}

function ShiftMap() {
  const {p}=useStore();
  const signed=useSignedIn();
  const done=completedJobs(p);
  const [entry]=useState(()=>listState(shiftPath,{}));
  useLayoutEffect(()=>{
    if(entry.y===undefined)return;
    const frame=requestAnimationFrame(()=>scrollStudy(entry.y));
    return ()=>cancelAnimationFrame(frame);
  },[entry]);
  const open=(key:string)=>openFromList(shiftPath,{},rolePath(key,true));
  return <FirstShiftMap done={done} open={open} exit={()=>go(shelf)} guest={signed===false}/>;
}

function Browse() {
  const signed=useSignedIn();
  const {p}=useStore();
  const [entry]=useState(()=>listState(shelf,defaultFilter));
  const [f,set]=useState(entry.filters);
  const completed=rehearsed(p);
  const {completed:work}=shiftProgress(completedJobs(p));
  const ready=signed===true;
  const list=findRoles(f,completed,FREE_DAYS);
  const available=list.filter(c=>ready || c.stop.day<=FREE_DAYS);
  const update=(patch:Partial<typeof f>)=>set({...f,limit:defaultFilter.limit,...patch});
  const open=(c:Card)=>{last=c.key;openFromList(shelf,f,rolePath(c.key));};
  const draw=()=>{
    const others=available.filter(c=>c.key!==last);
    const pool=others.length ? others : available;
    if(pool.length)open(pool[Math.floor(Math.random()*pool.length)]);
  };
  useLayoutEffect(()=>{
    if(entry.y===undefined)return;
    const raf=requestAnimationFrame(()=>scrollStudy(entry.y));
    return ()=>cancelAnimationFrame(raf);
  },[entry]);
  const filters=!!(f.q||f.status||f.topic||f.level);
  return <section className="path-lodge wayfinder role-shelf">
    <header className="way-header">
      <div className="way-title"><h1>สวมบทสนทนา</h1><span>{completed.size} / {catalogue.length} ฉาก</span></div>
      <CourseTabs active="roles"/>
    </header>
    <div className="cinema-spot role-lead">
      <img width="150" height="100" src={asset('denali/pete-punch.webp')} alt=""/>
      <div><h2>ฟังก่อน ลองพูดตาม</h2>
        <p>{available.length?'ซ้อมได้โดยไม่เปิดไมค์':'เข้าระบบหรือเปลี่ยนตัวกรองเพื่อสุ่ม'}</p></div>
      <button className="eb-primary" disabled={!available.length} onClick={draw}><Icon name="dice" size={20}/> สุ่มฉาก</button>
    </div>
    <button type="button" className="first-entry" onClick={()=>openFromList(shelf,f,shiftPath)}>
      <Icon name="cutlery" size={19}/> กะแรกที่เดนาลี
      <span>{work===7?'ผ่านแล้ว':work+' / 7 งาน'}</span><Icon name="next" size={16}/>
    </button>
    <div className="path-filters">
      <label className="stacks-search"><Icon name="search"/>
        <input type="search" aria-label="ค้นหาฉาก" value={f.q} onChange={e=>update({q:e.target.value})}
          placeholder="เช่น ขอเปลี่ยนกะ · tap water · T03"/>
      </label>
      <select aria-label="ระดับของฉาก" value={f.level} onChange={e=>update({level:e.target.value})}>
        <option value="">ทุกระดับ</option>
        {['A2','B1','B2','C1'].map(l=><option key={l}>{l}</option>)}
      </select>
      <select aria-label="สถานะการซ้อม" value={f.status} onChange={e=>update({status:e.target.value})}>
        <option value="">ทุกสถานะ</option>
        {(!ready || f.status==='free') && <option value="free">ด่านฟรี</option>}
        <option value="new">ยังไม่ส่งคำตอบ</option>
        <option value="done">ตอบแล้ว</option>
      </select>
    </div>
    <div className="role-topics" role="group" aria-label="สถานการณ์">
      {Object.entries({'':'ทั้งหมด',...roleTopics}).map(([key,label])=>
        <button key={key} className="eb-tool" aria-pressed={key===f.topic} aria-label={label} onClick={()=>update({topic:key})}>
          <span>{label}</span><span>{briefTopic[key]??label}</span>
        </button>)}
    </div>
    <div className="eb-between role-count">
      <b role="status">{filters?'พบ '+list.length+' ฉาก':'เลือกได้ '+catalogue.length+' ฉาก'}</b>
      {filters && <button className="eb-link" onClick={()=>set(defaultFilter)}>ล้างตัวกรอง</button>}
    </div>
    {!list.length && <div className="eb-empty eb-paper"><p>ยังไม่มีฉากที่ตรงกับตัวเลือกนี้</p>
      <button className="eb-tool" onClick={()=>set(defaultFilter)}>ดูทุกฉาก</button></div>}
    <ol className="role-grid">
      {list.slice(0,f.limit).map(c=>
        <li key={c.key}><button type="button" className="role-card" onClick={()=>open(c)} data-topic={c.topic}>
          <i><FieldArt name={art[c.topic]}/></i>
          <small>{c.level} · {c.stop.id} · {c.count} ช่วงพูด</small>
          <strong lang="en">{c.head}</strong>
          <span>{c.goal}</span>
          <em lang="en">{c.names.join(' · ')}</em>
          <b>{signed===false && c.stop.day>FREE_DAYS ? <><Icon name="lock" size={15}/> เข้าระบบ</> :
            completed.has(c.key) ? <><Icon name="check" size={16}/> ซ้อมอีก</> :
            <>เปิดฉาก <Icon name="next" size={16}/></>}</b>
        </button></li>
      )}
    </ol>
    {list.length>f.limit && <button className="sb-all" onClick={()=>update({limit:f.limit+12})}>อีก {Math.min(list.length-f.limit,12)} ฉาก ↓</button>}
  </section>;
}

export default function RoleShelf({selected,jobKey}:{selected?:string;jobKey?:string}){
  const guided=selected==='denali';
  if(guided && (!jobKey || shiftIndex(jobKey)<0))return <ShiftMap/>;
  const key=guided?jobKey:selected;
  const card=key && catalogue.find(c=>c.key===key);
  return card ? <ActingRoom card={card} key={(guided?'job':'role')+card.key} guided={guided}/> : <Browse/>;
}
