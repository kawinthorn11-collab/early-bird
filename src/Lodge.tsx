import { useStore } from './store';
import { DenaliPhoto } from './Denali';
import { Trail } from './Trail';
import { Icon } from './Icon';
import { TodayLesson, Shortcuts } from './TodayLesson';
import { FREE_DAYS, useSignedIn } from './membership';
import { continueAt, LESSON_STOPS } from './path';
import { useCourseQueue } from './courseQueue';
import { courseDraft } from './courseProgress';
import { go } from './ui';
import { thaiDate, todayISO, addDays } from './dates';
import { checkPath, dueStages, finalId, guideId, guidePath, nextInUnit, recommendedUnit, stagePath, units } from './microPractice';
import { BOOKS, PICTURE_BOOKS, findBook } from './bookCatalog';
import { Cover } from './BookControls';
import { bookUrl, savedWords, readingChoice } from './reading';
import { useLoans } from './LoanDesk';
import { remaining } from './loans';
import { PetCompanionCard } from './Pet';
import { asset } from './audio';
import { useState, type ReactNode } from 'react';

const weekdays = ['จ','อ','พ','พฤ','ศ','ส','อา'];
export function Week() {
  const { p } = useStore();
  const date = todayISO();
  const mon = addDays(date,-((new Date(date + 'T12:00:00').getDay()+6)%7));
  const week = weekdays.map((label,i)=>{
    const d = addDays(mon,i), day = p.days[d];
    return { label, d, active: !!(day?.done.length || day?.min), min: day?.min ?? 0 };
  });
  return <div className="diary eb-paper">
    <div className="eb-between">
      <h2>สัปดาห์นี้</h2>
      <small>{week.filter(d=>d.active).length}/7 วัน · {week.reduce((sum,d)=>sum+d.min,0)} นาที</small>
    </div>
    <ol className="week-dots">{week.map(d=><li key={d.d} className={(d.active?'active ':'')+(d.d===date?'now':'')} aria-label={thaiDate(d.d,false)+(d.active?' เรียนแล้ว':' ยังไม่เรียน')}>
      {d.label}<i>{d.active?<Icon name="check" size={15}/>:Number(d.d.slice(-2))}</i>
    </li>)}</ol>
  </div>;
}

export function Lodge({ extras, unitId }: { extras:ReactNode; unitId?:string }) {
  const { p,s } = useStore();
  const signed = useSignedIn();
  const [expanded,expand]=useState(false);
  const { loans, now, status, message, refresh } = useLoans();
  const day = todayISO();
  const core = continueAt(p,stop=>signed!==false || stop.day<=FREE_DAYS);
  const done = p.days[day]?.done ?? [];
  const unit = units.find(u=>String(u.id)===unitId) ?? recommendedUnit(p,day);
  const next = nextInUnit(p,unit,day);
  const reviews = dueStages(p,day);
  const daily = done.includes('mini-snack');
  const read = done.includes('reading');
  const learned = done.includes('book-word') || done.includes('word-review');
  const words = savedWords(p);
  const due = words.filter(w=>w.due<=day).length;
  const waiting=reviews.length+due+useCourseQueue().due.length;
  const loan = [...loans].sort((a,b)=>(p.books?.[b.book]?.at ?? 0)-(p.books?.[a.book]?.at ?? 0))[0];
  const reading = (loan && findBook(loan.book)) || readingChoice(PICTURE_BOOKS,p);
  const page = p.books?.[reading.id]?.page;
  const practiced = daily
    || done.some(x => /^(retell|shift|b2|unit|lesson|toeic)-/.test(x) || ['quick-run', 'speak', 'daily-q', 'interview', 'toeic'].includes(x))
    || (p.toeic ?? []).some(r => r.date === day);
  const progress = [read, learned, practiced];
  const count = progress.filter(Boolean).length;
  const activity = reviews[0]?.id===guideId(unit.id) ? guidePath(unit.id) : next===finalId(unit.id) ? checkPath(unit.id) : stagePath(next);
  const goals = [
    {name:'จบ 1 ด่าน',done:progress[2],path:activity},
    {name:'อ่าน 1 หน้า',done:read,path:bookUrl(reading.id)},
    {name:due?'ทวน 1 คำ':'เก็บ 1 คำ',done:learned,path:due?'/words/review':learned?'/words':bookUrl(reading.id)},
  ];
  return <div className="lodge">
    {!unitId && <>
      <TodayLesson next={core} draft={courseDraft(p,core.id)} gated={signed===false && core.day>FREE_DAYS} done={!!p.b2?.eps[core.id]}/>
      <PetCompanionCard nextPath={core.to}/>
      <Shortcuts words={words.length} due={due} mini={activity}/>
    </>}
    <div className="trail-heading">
      <div><span role="heading" aria-level={unitId?1:2} className="denali-name"><Icon name="mountain" size={24}/> ฝึกงานที่เดนาลี</span>
        <span className="trail-today">{thaiDate(day,false)}{s.focusRoutine && ' · '+s.focusRoutine+' น.'}</span>
      </div>
      <button className="eb-link" onClick={()=>go('/journal')}>
        <Icon name={waiting?'repeat':'journal'} size={18}/>{waiting?'รอทวน '+waiting+' รายการ':'บันทึกของฉัน'}<Icon name="next" size={16}/>
      </button>
    </div>
    <div className="trail-layout">
      <Trail unit={unit}/>
      <aside className="trail-aside">
        <div className="denali-postcard eb-paper">
          <DenaliPhoto/>
          <a className="lodge-address" href="https://www.49thstatebrewing.com/denali/" target="_blank" rel="noreferrer"><Icon name="pin" size={16}/>49th State Brewing · Denali ↗</a>
        </div>
        <section className="trail-goals eb-paper">
          <div className="daily-title">
            <div className="daily-circle" style={{'--done':count*120+'deg'} as React.CSSProperties}><i>{count}/3</i></div>
            <h2>{count===3?'ครบแล้ววันนี้':'เป้าหมายวันนี้'}</h2>
          </div>
          {s.focusNext && <p className="next-note">{s.focusNext}</p>}
          <div className="tick-line">
            {goals.map(goal=><button key={goal.name} className={goal.done?'done':''} onClick={()=>go(goal.path)} aria-label={goal.name + (goal.done?' เสร็จแล้ว':'')}>
              <i>{goal.done && <Icon name="check" size={15}/>}</i>{goal.name}<Icon name="next" size={16}/>
            </button>)}
          </div>
        </section>
        <Week/>
      </aside>
    </div>
    <section aria-labelledby="today-topics">
      <div className="lodge-section-title"><h2 id="today-topics">เลือกฝึกต่อ</h2>
        <button className="eb-link" onClick={()=>go('/more')}>ดูทั้งหมด <Icon name="arrow" size={16}/></button></div>
      {status === 'error' && (
        <div className="eb-paper eb-between" role="status" style={{ marginBottom: 12, padding: '10px 14px', gap: 12 }}>
          <small>{message || 'โหลดชั้นยืมหนังสือไม่สำเร็จ ลองเชื่อมต่ออีกครั้ง'}</small>
          <button type="button" className="eb-link" onClick={refresh}>ลองใหม่</button>
        </div>
      )}
      <div className="lodge-cards">
        <button className="home-tile eb-paper" onClick={()=>go('/path')}>
          <i className="tile-image"><img src={asset('denali/morning.webp')} alt="" loading="lazy"/></i>
          <span><small>หลักสูตร BU · สัปดาห์ {core.week}</small><b>แผนที่ {LESSON_STOPS.length} ด่าน</b>
            <em>เลือกบทเรียน <Icon name="arrow" size={15}/></em></span>
        </button>
        <button className="home-tile eb-paper tile-library" onClick={()=>go(loan ? bookUrl(reading.id) : '/books')}>
          <i className="tile-image">{loan?<Cover book={reading} eager/>:<img src={asset('denali/reading-pals.webp')} alt="" loading="lazy"/>}</i>
          <span><small>{loan ? `ชั้นยืม · ${remaining(loan.due,now)}` : `ห้องสมุด · ${BOOKS.length} เล่ม`}</small>
            <b>{loan ? reading.title : 'เลือกหนังสือที่ชอบ'}</b><em>{loan ? 'อ่านต่อ'+(page?'หน้า '+page:'') : status==='visitor'?'ลองอ่านฟรี':'ยืมได้ 7 วัน'} <Icon name="arrow" size={15}/></em></span>
        </button>
        <button className="home-tile eb-paper tile-words" onClick={()=>go('/words')}>
          <i className="tile-image"><span className="vocab-slip">Aa<Icon name="save" size={17}/></span></i>
          <span><small>สมุดคำศัพท์ · {words.length} คำ</small><b>{due ? 'ถึงรอบทวน '+due+' คำ':'English → English'}</b>
            <em>{due ? 'เริ่มทวน' : 'เปิดสมุด'} <Icon name="arrow" size={15}/></em></span>
        </button>
      </div>
    </section>
    <details className="lodge-extras" onToggle={e=>expand(e.currentTarget.open)}>
      <summary>คลิปฝึกและวลีประจำวัน</summary>
      {expanded && extras}
    </details>
    <div className="lodge-foot">
      <button className="eb-link" onClick={()=>go('/account')}>{signed?'จัดการบัญชีและเชื่อม Notion':'เข้าบัญชีเพื่อยืมหนังสือและซิงก์การเรียน'} <Icon name="arrow" size={16}/></button>
      <button className="eb-link" onClick={()=>go('/privacy')}>ความเป็นส่วนตัว</button>
    </div>
  </div>;
}
