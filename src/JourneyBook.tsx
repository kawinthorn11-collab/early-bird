import {useEffect,useMemo,useRef,useState} from 'react';
import {useStore} from './store';
import {useMemberKey} from './membership';
import {go,scrollStudy} from './ui';
import {Icon,type SymbolName} from './Icon';
import {Listen} from './Listen';
import {HAS_SERVER,stopAll} from './audio';
import {avatarSrc} from './avatars';
import {addDays,thaiDate,todayISO} from './dates';
import {skills} from './journey';
import {tableLink,useNotion,sameLink,notionReady,connectNotion,type NotionLink} from './notion';
import {areas,partOf,release,deckMarkdown,validDeck,type Area,type Deck,type DeckPart} from './notionDeck';
import {comparison,drills,focusRoute,type WeekAdvice} from './notionWeek';
import {makeReport,weeklySection} from './journeyReport';
import {askWeek,publishDeck} from './reportApi';
import {useBookIndex} from './useBookIndex';
import {Cover} from './BookControls';
import type {Progress} from './types';
import './journey-book.css';

type Report=ReturnType<typeof makeReport>;
const marks:Record<Area,SymbolName>={daily:'calendar',words:'save',misses:'repeat',speech:'speak',books:'book',grammar:'journal',exams:'target',week:'wave',month:'layers',bu:'trail',road:'mountain'};
function ActivityWeek({p,report}:{p:Progress;report:Report}){
  const {week,day}=report;
  const bars=Array.from({length:7},(_,i)=>{
    const key=addDays(day,i-6),entry=p.days[key],time=entry?.min??0;
    return {key,time,active:!!entry&&(entry.done.length>0||time>0)};
  });
  const max=Math.max(...bars.map(d=>d.time),1);
  return <section className="camp-paper logbook-chart">
    <div className="logbook-head"><h2>เวลาที่ได้ฝึก</h2>
      <button className="camp-link" onClick={()=>go('/skills')}>ดู 6 ทักษะ <Icon name="next" size={16}/></button>
    </div>
    <div className="logbook-stats">
      <span><b>{week.days}</b> จาก 7 วัน</span><span><b>{week.minutes}</b> นาที</span>
    </div>
    <ol aria-label="เวลาเรียนรายวัน">{bars.map(({key,time,active})=>
      <li key={key} data-active={active} aria-label={thaiDate(key,false)+' ฝึก '+time+' นาที'+(active&&!time?' มีกิจกรรม':'')}>
        <strong>{time||'–'}</strong>
        <div><i style={{height:active?'max(6px,'+time*100/max+'%)':'3px'}}/></div>
        <span>{key===day?'วันนี้':Number(key.slice(8))}</span>
      </li>)}
    </ol>
    <p className="logbook-hint">{comparison(week)}</p>
  </section>;
}

function WeekCoach({report,advice,give,signed}:{report:Report;advice?:WeekAdvice;give:(v?:WeekAdvice)=>void;signed:boolean}){
  const {s}=useStore(),request=useRef<AbortController>();
  const [busy,lock]=useState(false),[message,say]=useState('');
  const {week}=report,focus=advice?.focus??week.focus;
  useEffect(()=>()=>{request.current?.abort();request.current=undefined},[]);
  const ask=async()=>{
    if(busy){request.current?.abort();request.current=undefined;lock(false);return}
    const ctrl=new AbortController();request.current=ctrl;
    const timer=setTimeout(()=>ctrl.abort(),55000);
    lock(true);say('');
    try{
      const result=await askWeek(week,ctrl.signal);
      if(request.current!==ctrl)return;
      if(!result)throw Error();
      give(result);
    }catch{
      if(request.current===ctrl)say('ยังรับคำแนะนำจาก AI ไม่ได้ ฝึกตามแผนในเครื่องด้านบนได้เลย');
    }finally{
      clearTimeout(timer);
      if(request.current===ctrl){request.current=undefined;lock(false)}
    }
  };
  return <section className="camp-paper logbook-coach">
    <img src={avatarSrc(s.avatar,'read',true)} alt=""/>
    <span className="logbook-caption">{advice?'MR.PETE · AI':'แผนจากแอป'}</span>
    <h2>สัปดาห์หน้าเน้น{skills[focus]}</h2>
    {advice&&<p lang="en">{advice.coach}</p>}
    <p>{drills[focus]}</p>
    {advice&&<p className="logbook-advice" lang="en">{advice.practice}</p>}
    <button className="camp-action" onClick={()=>go(focusRoute[focus])}>เริ่มฝึก<Icon name="arrow" size={17}/></button>
    <details>
      <summary><Icon name="wave" size={17}/>{advice?'คำแนะนำ AI และข้อมูลที่ใช้':'ขอคำแนะนำรายสัปดาห์จาก AI'}</summary>
      <p>เมื่อกดขอ จะส่งเฉพาะจำนวนวัน นาที ผลรวมแยกทักษะ จำนวนครั้งฝึกพูด และจำนวนคำที่ต้องทวนให้ Mr.Pete แผนที่ได้จะอยู่ในหมวดสรุป 7 วัน</p>
      <ul className="logbook-scores">{week.counts.map(c=><li key={c.skill}>{skills[c.skill]} · {c.first}/{c.n} ถูกเอง · พลาด {c.wrong+c.otherMisses}</li>)}</ul>
      <p>คำถึงคิว {week.due} คำ · ติดขัด {week.difficult} คำ · ประเมินการพูดเอง {week.self} ครั้ง</p>
      <p>จำนวนข้อถูกเองคิดจากรอบที่ตรวจได้ จำนวนข้อพลาดรวมแบบฝึกอื่นด้วย</p>
      {!signed&&!HAS_SERVER?<button className="camp-quiet" onClick={()=>go('/account')}>เข้าสู่ระบบเพื่อใช้ AI</button>:
        <button type="button" className="camp-quiet" onClick={ask}>{busy?'กำลังถาม · ยกเลิก':advice?'ขอใหม่':'ส่งสถิติให้ AI ช่วยวางแผน'}</button>}
      {advice&&!busy&&<button className="camp-link" onClick={()=>{give(undefined);say('')}}>กลับมาใช้แผนในเครื่อง</button>}
      {message&&<p role="status">{message}</p>}
    </details>
  </section>;
}

function Picks({report}:{report:Report}){
  const {next,phrase}=report;
  const words=report.week.difficult;
  return <div className="logbook-picks">
    <section className="camp-paper">
      <div className="logbook-head"><h3>ลองพูดวันนี้</h3><Listen line={phrase.line} src={phrase.src} title="ฟัง"/></div>
      <p lang="en">{phrase.line}</p>
      <button className="camp-link" onClick={()=>go('/lab/'+phrase.id)}>ฝึกเทียบเสียง <Icon name="next" size={16}/></button>
    </section>
    {next&&<section className="camp-paper logbook-next">
      <span className="camp-book"><Cover book={next}/></span>
      <div><h3>เล่มถัดไป · {next.level}</h3>
        <p lang="en">{next.title}</p>
        <button className="camp-link" onClick={()=>go('/read/'+next.id+'/1')}>เปิดอ่าน <Icon name="next" size={16}/></button></div>
    </section>}
    <section className="camp-paper">
      <h3>คำที่ถึงคิว</h3>
      <p>{words?'ติดขัด '+words+' คำ ลองนึกความหมายก่อนดูเฉลย':report.week.due?'ถึงรอบทวน '+report.week.due+' คำ':'วันนี้ยังไม่มีคำค้างทวน'}</p>
      <button className="camp-link" onClick={()=>go('/memory')}>สมุดความจำ <Icon name="next" size={16}/></button>
    </section>
  </div>;
}

function Lines({part}:{part:DeckPart}){
  return <ul className="logbook-lines">{part.items.map((item,i)=>
    <li key={i} data-task={!!item.task}>
      <span>{item.text}</span>
      {item.path&&<a href={'#'+item.path} aria-label={'เปิดฝึก · '+item.text}>เปิดฝึก <Icon name="next" size={15}/></a>}
    </li>
  )}</ul>;
}

function ExportPage({deck,link,back}:{deck:Deck;link:NotionLink|null;back:()=>void}){
  const [busy,lock]=useState(false),[receipt,result]=useState<{page:string;existing:boolean}>(),[message,say]=useState('');
  const request=useRef<AbortController>(),heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    scrollStudy();heading.current?.focus({preventScroll:true});
    return ()=>{request.current?.abort();request.current=undefined};
  },[]);
  const submit=async()=>{
    if(!link?.db||busy||request.current)return;
    const controller=new AbortController();request.current=controller;
    const timer=setTimeout(()=>controller.abort(),35000);
    lock(true);say('');
    try{
      const sent=await publishDeck(deck,link,controller);
      if(controller===request.current&&sameLink(link))result(sent);
    }catch(e){
      if(controller===request.current)say(controller.signal.aborted?'ยังยืนยันผลไม่ได้ สามารถส่งตัวอย่างเดิมซ้ำเพื่อตรวจหน้าที่บันทึกไว้':
        e instanceof Error&&/[ก-๙]/.test(e.message)?e.message:'ยังติดต่อ Notion ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง');
    }finally{
      clearTimeout(timer);
      if(controller===request.current){request.current=undefined;lock(false)}
    }
  };
  const download=()=>{
    const url=URL.createObjectURL(new Blob([deckMarkdown(deck)],{type:'text/markdown;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='Early-Bird-'+deck.date+'.md';
    document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),5000);
  };
  return <div className="logbook-preview">
    <section className="camp-paper">
      <span className="logbook-caption">ตัวอย่างก่อนส่ง · {deck.sections.length} หมวด</span>
      <h1 tabIndex={-1} ref={heading}>My English Journey</h1>
      <p>ข้อมูลถึง {thaiDate(deck.date)}</p>
      {deck.sections.map(part=><section className="logbook-preview-part" key={part.id}>
        <h2>{partOf(part.id)[1]}</h2><p className="logbook-hint">{partOf(part.id)[2]}</p><Lines part={part}/>
      </section>)}
    </section>
    <aside className="camp-paper">
      <h2>เก็บสรุปฉบับนี้</h2>
      {link?.db?<><p>ส่งเฉพาะหมวดที่แสดง ไปยัง <a target="_blank" rel="noreferrer" href={tableLink(link.db)}>{link.ws||'สมุด Notion ที่เชื่อมไว้'} ↗</a> เป็นหนึ่งหน้า ตัวอย่างเดิมที่เคยส่งจะเปิดหน้าเดิม</p>
        {receipt?<div role="status"><p>{receipt.existing?'พบหน้าที่เคยส่งไว้แล้ว':'บันทึกเข้า Notion แล้ว'}</p>
          <a className="logbook-open" href={tableLink(receipt.page)} target="_blank" rel="noreferrer">เปิดหน้าใน Notion ↗</a>
        </div>:<button type="button" disabled={busy} className="camp-action" onClick={submit}>
          {busy?'กำลังบันทึก…':'ยืนยันส่งเข้า Notion'}
        </button>}</>:<><p>เก็บเป็นไฟล์ได้ทันที หรือเชื่อม Notion แล้วกลับมาเลือกหมวดอีกครั้ง</p>
          {notionReady&&<button className="camp-action" onClick={()=>link?go('/journal'):connectNotion()}>{link?'เลือกสมุดปลายทาง':'เชื่อม Notion'}</button>}</>}
      {message&&<p role="alert">{message}</p>}
      <button className="camp-quiet" onClick={download}><Icon name="download" size={18}/>ดาวน์โหลด .md</button>
      <button disabled={busy} className="camp-link" onClick={back}><Icon name="left" size={17}/>กลับไปเลือกหมวด</button>
    </aside>
  </div>;
}

function Notebook({link,member}:{link:NotionLink|null;member:string}){
  const {p}=useStore(),index=useBookIndex();
  // Freeze the reviewed evidence until the learner reopens the report.
  const [snapshot]=useState(()=>({p,day:todayISO()}));
  const report=useMemo(()=>makeReport(snapshot.p,snapshot.day,index),[snapshot,index]);
  const [advice,give]=useState<WeekAdvice>(),[selected,choose]=useState<Area[]>([]),[preview,view]=useState<Deck>();
  const list=useRef<HTMLElement>(null);
  const parts=report.sections.map(s=>s.id==='week'?weeklySection(report.week,advice):s);
  const deck=release(report.day,parts,selected);
  useEffect(()=>()=>stopAll(),[]);
  const review=()=>{
    if(!validDeck(deck))return;
    stopAll();view(deck);
  };
  const back=()=>{
    view(undefined);
    window.requestAnimationFrame(()=>list.current?.scrollIntoView({block:'start'}));
  };
  if(preview)return <ExportPage deck={preview} link={link} back={back}/>;
  return <>
    <header className="logbook-head">
      <div><span className="logbook-caption">{thaiDate(report.from,false)} – {thaiDate(report.day)}</span><h1>สมุด 7 วัน</h1></div>
      <button className="camp-link" onClick={()=>go('/journal')}><Icon name="left" size={17}/>บันทึกทั้งหมด</button>
    </header>
    <div className="logbook-panels">
      <ActivityWeek p={snapshot.p} report={report}/>
      <WeekCoach report={report} advice={advice} give={give} signed={member!=='guest'}/>
    </div>
    <Picks report={report}/>
    <section className="camp-paper logbook-index" ref={list}>
      <div className="logbook-head">
        <div><span className="logbook-caption">MY ENGLISH JOURNEY</span><h2>เลือกหมวดสำหรับรายงาน</h2></div>
        <button className="camp-link" onClick={()=>choose(selected.length===areas.length?[]:areas.map(a=>a[0]))}>
          {selected.length===areas.length?'ยกเลิกทั้งหมด':'เลือกทั้ง 11 หมวด'}
        </button>
      </div>
      <p>กดชื่อหมวดเพื่อดูเนื้อหา เลือกเฉพาะที่อยากส่งเข้า Notion หรือดาวน์โหลด</p>
      <div className="logbook-sections">
        {parts.map(section=>{
          const {id}=section,active=selected.includes(id),[,en,th]=partOf(id);
          return <div key={id} className="logbook-part" data-selected={active}>
            <label><input type="checkbox" checked={active} aria-label={'รวม'+th+'ในรายงาน'}
              onChange={()=>choose(active?selected.filter(k=>k!==id):[...selected,id])}/></label>
            <details>
              <summary>
                <span><Icon name={marks[id]} size={20}/></span>
                <span>{th}<small lang="en">{en}</small></span><Icon name="down" size={18}/>
              </summary>
              <Lines part={section}/>
            </details>
          </div>;
        })}
      </div>
      <div className="logbook-head logbook-confirm">
        <p><Icon name="lock" size={16}/> เลือก {selected.length} จาก {areas.length} หมวด · ยังไม่ส่งข้อมูล</p>
        <button className="camp-action" disabled={!validDeck(deck)} onClick={review}>ดูตัวอย่างก่อนส่ง <Icon name="arrow" size={16}/></button>
      </div>
      <p className="logbook-hint">ข้อมูลเฉพาะในแอปจะไม่ติดไปกับรายงาน เช่น เสียงอัด คำตอบของคุณ ห้องเรียนคู่ และแชตส่วนตัว ตัวเลือกนี้แยกจาก <a href="#/journal">บันทึกอัตโนมัติ</a></p>
    </section>
  </>;
}
export default function JourneyBook(){
  const member=useMemberKey(),link=useNotion();
  return <div className="camp-page logbook-page">
    {member===null?<p role="status">เปิดสมุดการเรียน…</p>:
      <Notebook key={JSON.stringify([member,link?.db])} link={link} member={member}/>}
  </div>;
}
