import { useStore } from './store';
import { usePlan } from './usePlan';
import { addDays, thaiDate, thaiRange, daysBetween } from './dates';
import { classWeek, DAY_TH, hasTimetable, nextClass, timetable } from './timetable';
import type { Term } from './curriculum';
import { campusDraft } from './campusProgress';
import { nextInCourse } from './campusPlan';
import { Companion } from './Companion';
import { weekCalendar } from './weekCalendar';
import { CampusHeader, useCampusClock, useCampusList, courseName } from './CampusShell';
import { Icon } from './Icon';

type Clock = ReturnType<typeof useCampusClock>;

export function NextClass({now,term,compact=false}:{now:Clock;term:Term;compact?:boolean}) {
  const next=nextClass(now.date,now.time,term);
  const days=next ? daysBetween(now.date,next.date) : 0;
  const running=next && !days && next.slot.start<=now.time;
  const to=compact?'#/plan/week':next?'#/course/'+next.slot.code:'#/calendar';
  return <a className="bu-next camp-paper" href={to}>
    <div className="camp-row">
      <span className="bu-label"><Icon name="clock" size={18}/>{running?'กำลังเรียน':next?'คาบถัดไป':'ตารางเรียน'}</span>
      {next && <span className="bu-stamp">{days===0?'วันนี้':days===1?'พรุ่งนี้':DAY_TH[next.slot.day]+' '+thaiDate(next.date)}</span>}
    </div>
    {next ? <>
      <h2>{next.slot.code} · {courseName(next.slot.code)}</h2>
      <p>{next.slot.start}–{next.slot.end} น. · ห้อง {next.slot.room}</p>
    </> : <h2>{now.date>term.end?'สิ้นสุดภาค 1/1 แล้ว':'ไม่มีคาบที่เหลือในภาคนี้'}</h2>}
    <strong>{compact?'ดูตารางทั้งสัปดาห์':next?'เปิดรายวิชา':'ดูปฏิทิน'}<Icon name="arrow" size={18}/></strong>
  </a>;
}

export default function CampusWeek() {
  const {s,p}=useStore();
  const {terms}=usePlan();
  const term=hasTimetable(s.profile.cohort) ? terms.find(t=>t.id===timetable.half) : undefined;
  const now=useCampusClock();
  const next=term && nextClass(now.date,now.time,term);
  const {filters,setFilters,follow}=useCampusList('/plan/week',{anchor:''});
  const start=next?.date??now.date;
  const header=<CampusHeader route="/plan/week" title="ตารางเรียน BU"/>;
  if (!term) return <div className="bu-page camp-page" onClick={follow}>
    {header}
    <section className="camp-paper bu-empty">
      <Companion pose="read" size={108} interactive/>
      <h2>ยังไม่มีตารางของรุ่น {s.profile.cohort}</h2>
      <p>ตอนนี้มีข้อมูลเวลาและห้องเรียนเฉพาะรุ่น 1/1 ช่วงแรกของปี 2570</p>
      <a className="bu-button" href="#/plan">ดูวิชาของฉัน<Icon name="next"/></a>
    </section>
  </div>;
  const week=classWeek(term,filters.anchor || start);
  const reset=classWeek(term,start);
  const shift=(delta:number)=>setFilters({anchor:addDays(week.start,delta*7)});
  const download=()=>{
    const file=new Blob([weekCalendar(week.sessions,courseName)],{type:'text/calendar;charset=utf-8'});
    const a=document.createElement('a');
    a.download='Early-Bird-BU-'+week.from+'.ics'; a.href=URL.createObjectURL(file);
    a.click();
    window.setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };
  return <div className="bu-page camp-page" onClick={follow}>
    {header}
    <div className="bu-week-layout">
      <div className="bu-week-side">
        <NextClass now={now} term={term}/>
        <aside className="camp-paper bu-meta">
          <h2>ปี 1 · ภาค 1/1</h2>
          <p>{thaiRange(term.start,term.end)}{term.edited && ' · ปรับวันเอง'}</p>
          <p>เรียน {new Set(timetable.classes.map(c=>c.day)).size} วันต่อสัปดาห์ · เวลาไทย</p>
          <a className="camp-link" href="#/settings/dates">ปรับวันเปิดและปิดภาค<Icon name="next" size={16}/></a>
        </aside>
      </div>
      <section className="camp-paper bu-sessions">
        <div className="bu-pager">
          <button disabled={week.n<=1} onClick={()=>shift(-1)} aria-label="สัปดาห์ก่อน"><Icon name="previous"/></button>
          <div aria-live="polite">
            <small>สัปดาห์ {week.n} จาก {week.count} · เวลาไทย</small>
            <h2>{thaiRange(week.from,week.to)}</h2>
          </div>
          <button disabled={week.n>=week.count} onClick={()=>shift(1)} aria-label="สัปดาห์ถัดไป"><Icon name="next"/></button>
        </div>
        {week.start!==reset.start && <button className="camp-link" onClick={()=>setFilters({anchor:''})}>
          <Icon name="repeat" size={15}/>กลับสัปดาห์{next?'ที่มีคาบถัดไป':'สุดท้าย'}
        </button>}
        <ol className="bu-session-list">
          {week.sessions.map(({date,slot},i)=>{
            const {code}=slot;
            const unit=nextInCourse(p,code);
            const current=next?.date===date && slot===next.slot;
            const inProgress=current && now.date===date && slot.start<=now.time;
            const past=date<now.date || (date===now.date && slot.end<=now.time);
            return <li key={date+slot.start} className={current?'is-next':''}>
              {date!==week.sessions[i-1]?.date && <h3>{DAY_TH[slot.day]} {thaiDate(date,false)}</h3>}
              <div className="bu-period">
                <div><b>{slot.start}–{slot.end}</b>
                  <small>กลุ่ม {slot.section}</small>
                </div>
                <div>
                  <div className="bu-room">
                    <span>{code}</span>
                    <b><Icon name="pin" size={15}/>{slot.room}</b>
                    {current && <em>{inProgress?'ตอนนี้':'คาบถัดไป'}</em>}
                  </div>
                  <a className="bu-class-link" href={'#/course/'+code}>{courseName(code)}</a>
                </div>
                {unit && <a className="bu-take" href={'#/course/'+code+'/'+unit} aria-label={'เปิดบทเรียน '+code+' '+slot.start}>
                  {campusDraft(p,unit)?'เรียนต่อ':past || p.units[unit] ? 'ทบทวน':'เตรียมเรียน'}<Icon name="next" size={15}/>
                </a>}
              </div>
            </li>;
          })}
        </ol>
        {!week.sessions.length && <p className="bu-note">ไม่มีคาบในช่วงวันที่นี้</p>}
        <div className="bu-export">
          <div><b>ตารางปกติ · {week.sessions.length} คาบ</b>
            <p>ตรวจวันหยุดและประกาศย้ายห้องกับ BU ก่อนใช้</p>
          </div>
          <button className="camp-quiet" onClick={download} disabled={!week.sessions.length}>
            <Icon name="download" size={17}/>บันทึกสัปดาห์นี้ (.ics)
          </button>
        </div>
      </section>
    </div>
    <details className="bu-info camp-paper">
      <summary>ที่มาของตาราง ห้องเรียน และวันสอบ</summary>
      <p>{timetable.source}</p><p>{timetable.rooms_th}</p>
      <p>{timetable.exams_th}</p><p>{timetable.links_th}</p>
      <p>ไฟล์ปฏิทินมีเฉพาะคาบที่แสดงในสัปดาห์นี้ ไม่มีชื่อหรือรหัสนักศึกษา การนำเข้าไฟล์ซ้ำอาจสร้างนัดหมายซ้ำได้</p>
    </details>
  </div>;
}
