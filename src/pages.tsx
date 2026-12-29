import { useStore } from './store';
import { usePlan, readiness } from './usePlan';
import { SLOTS, SLOT_RULE_TH, calendar, courseByCode, slotOptions, termOfCourse, totalCredits, type PlanItem, type Term, type CalTermId } from './curriculum';
import { unitHeading } from './courseOutline';
import { timetable, hasTimetable } from './timetable';
import { daysBetween, thaiDate, thaiRange } from './dates';
import type { TermStatus, Schedule } from './schedule';
import { Icon } from './Icon';
import { Companion } from './Companion';
import { CampusHeader, useCampusClock, useCampusList, courseName, Ready } from './CampusShell';
import CampusWeek, { NextClass } from './CampusWeek';
import { campusDraft, campusLabel, latestCampus } from './campusProgress';
import { searchPlan } from './campusPlan';

const STATUS:Record<TermStatus,string> = {
  'pre-study':'เตรียมล่วงหน้า', now:'กำลังเรียน', past:'จบภาคแล้ว', later:'ภาคถัดไป',
};
const shortTerm = (t:Term) => t.label.replace(/^ปี \d+ /,'');

function Preparation({sched}:{sched:Schedule}) {
  const {p}=useStore();
  const due=sched.todayUnits.find(q=>!p.units[q.unitId]);
  const resume=latestCampus(p,id=>!!unitHeading(id) && id.split('-')[0] in sched.courseMode);
  const draft=resume && campusDraft(p,resume);
  const q=resume?{unitId:resume,code:resume.split('-')[0]}:due ?? sched.queue.find(q=>!p.units[q.unitId]);
  const heading=q && unitHeading(q.unitId);
  const {pace,nextDue}=sched;
  const done=!!sched.todayUnits.length && !due && !draft;
  return <section className="bu-prep camp-paper">
    <div>
      <span className="bu-label"><Icon name={done?'check':'book'} size={18}/>
        {draft?'เรียนต่อ · '+campusLabel(draft):done?'ครบเป้าวันนี้แล้ว':due?'เตรียมเรียนวันนี้':nextDue?'รอบถัดไป '+thaiDate(nextDue,false):'ทบทวนวิชาของฉัน'}
      </span>
      {q && heading ? <>
        <h2>{heading.title_th}</h2>
        <p>{q.code} · {courseName(q.code)}</p>
        <div className="bu-cta">
          <a className="bu-button" data-start-audio href={'#/course/'+q.code+'/'+q.unitId}>
            <Icon name="play" size={17}/>{draft?'กลับไปเรียนต่อ':(due?'เริ่มเรียน':'เรียนล่วงหน้า')+' · '+heading.minutes+' นาที'}
          </a>
          {pace && <small>{pace.everyDays>1?'1 หน่วยทุก '+pace.everyDays+' วัน':'วันละ '+pace.perDay+' หน่วย'}</small>}
        </div>
      </> : <>
        <h2>ไม่มีหน่วยที่ต้องเตรียมเพิ่ม</h2>
        <p>เลือกวิชาด้านล่างเพื่อกลับไปฟังหรือทบทวนได้ทุกเมื่อ</p>
      </>}
    </div>
    <Companion size={145} pose={done?'win':'read'} interactive/>
  </section>;
}

export function PlanPage({week=false}:{week?:boolean}) {
  return week?<CampusWeek/>:<MyPlan/>;
}
function MyPlan() {
  const {s}=useStore();
  const {terms,sched}=usePlan();
  const now=useCampusClock();
  const term=hasTimetable(s.profile.cohort)?terms.find(t=>t.id===timetable.half):undefined;
  const years=[...new Set(terms.map(t=>t.year))];
  const order=new Map(terms.map((t,i)=>[t.id,i]));
  const current=terms.find(t=>t.end>=now.date)?.year??years[years.length-1];
  const {filters:{year,query},setFilters,follow}=useCampusList('/plan',{year:current,query:''});
  const results=searchPlan(terms,year,query);
  const count=results.reduce((sum,t)=>sum+t.rows.length,0);
  const search=(value:string)=>setFilters({year:value && !query ? 0 : year,query:value});
  return <div className="bu-page camp-page" onClick={follow}>
    <CampusHeader route="/plan" title="แผนเรียน BU"/>
    <div className="bu-preview">
      <Preparation sched={sched}/>
      {term ? <NextClass now={now} term={term} compact/> :
        <a className="camp-paper bu-next" href="#/calendar">
          <span className="bu-label"><Icon name="calendar"/>ปฏิทินการศึกษา</span>
          <h2>{sched.nextStart?.term.label??'ดูวันสำคัญ'}</h2>
          {sched.nextStart && <p>เริ่ม {thaiDate(sched.nextStart.term.start)}
            {sched.nextStart.term.edited?' · ปรับเอง':sched.nextStart.term.estimate?' · ประมาณการ':''}</p>}
          <strong>ดูปฏิทิน BU<Icon name="next"/></strong>
        </a>}
    </div>
    <a href="#/plan/words" className="bu-words-open">
      <Icon name="headset" size={22}/><span>คลังศัพท์ BU</span>
      <small>ค้นคำและฟังประโยคตัวอย่าง</small><Icon name="next" size={17}/>
    </a>
    <section className="bu-directory">
      <div className="camp-row">
        <h2>รายวิชาตามแผน</h2>
        <small>รวม {totalCredits(terms)} หน่วยกิต</small>
      </div>
      <div className="bu-filters">
        <div className="bu-years" role="group" aria-label="เลือกชั้นปี">
          {[...years,0].map(y=><button key={y} aria-pressed={year===y} onClick={()=>setFilters({year:y,query})}>
            {y?'ปี '+y:'ทุกปี'}
          </button>)}
        </div>
        <div className="bu-search">
          <Icon name="search" size={19}/>
          <input type="text" value={query} placeholder="รหัสหรือชื่อวิชา" aria-label="ค้นหาวิชาในแผน"
            onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Escape') search('');}}/>
          {query && <button onClick={()=>search('')} aria-label="ล้างคำค้น"><Icon name="close" size={17}/></button>}
        </div>
      </div>
      <p aria-live="polite" className={query?'bu-note':'sr-only'}>
        {query?'พบ '+count+' รายการ'+(year?' ในปี '+year:' จากทุกปี'):'แสดง '+count+' รายการ'}
      </p>
      {!results.length && <div className="camp-paper bu-empty">
        <h3>ไม่พบวิชาในแผนที่เลือก</h3>
        {year!==0 && <button className="camp-quiet" onClick={()=>setFilters({year:0,query})}>ค้นหาทุกปี</button>}
        <a href="#/advisor" className="camp-link">ดูตัวเลือกวิชาอื่น<Icon name="next" size={16}/></a>
      </div>}
      {years.map(y=>{
        const matching=results.filter(({term})=>term.year===y);
        if (!matching.length) return null;
        const credit=totalCredits(terms.filter(t=>t.year===y));
        return <section key={y} className="bu-year">
          <div className="camp-row">
            <h3>ปี {y} · ปีการศึกษา {2569+y}</h3>
            <small>{credit} หน่วยกิตทั้งปี</small>
          </div>
          {matching.map(({term:t,rows})=><section key={t.id} className="bu-term camp-paper">
            <div className="bu-term-head">
              <h3>{shortTerm(t)}</h3>
              <span className="bu-tag" data-status={sched.termStatus[t.id]}>{STATUS[sched.termStatus[t.id]]}</span>
              <span>{thaiRange(t.start,t.end)}{t.edited?' · ปรับเอง':t.estimate?' · ประมาณการ':''}</span>
              <b>{t.credits} หน่วยกิต</b>
            </div>
            <ul>
              {rows.map(it=><PlanRow key={it.kind==='course'?it.code:it.id} it={it} at={order.get(t.id)!} terms={terms} order={order}/>)}
            </ul>
          </section>)}
        </section>;
      })}
    </section>
    <footer className="bu-note">
      <p>อ้างอิงแผนการศึกษาปี 2570 · แถบเปอร์เซ็นต์แสดงความคืบหน้าในการเตรียมเรียนบน Early Bird</p>
      <p>วันที่ปี 2–4 เป็นค่าประมาณ โปรดตรวจสอบกับมหาวิทยาลัยก่อนลงทะเบียน</p>
    </footer>
  </div>;
}

function Prereqs({ code, at, terms, order }: { code: string; at: number; terms: Term[]; order: Map<string, number> }) {
  const pre = courseByCode(code)?.prerequisite ?? [];
  if (!pre.length) return null;
  return (
    <span className="bu-needs">
      {pre.map((x) => {
        const t = termOfCourse(terms, x);
        const ok = !!t && order.get(t.id)! < at;
        return <a key={x} href={`#/course/${x}`} className={`bu-need ${ok ? '' : 'warn'}`} title={ok ? `เรียน ${x} ใน${t!.label}` : `ต้องผ่าน ${x} ก่อน`}><span aria-hidden="true">←</span> ต้องผ่าน {x}{t ? ` (${t.label})` : ''}</a>;
      })}
    </span>
  );
}

function PlanRow({ it, at, terms, order }: { it: PlanItem; at: number; terms: Term[]; order: Map<string, number> }) {
  const { p, s, setSettings } = useStore();
  if (it.kind === 'course') return (
    <li className="bu-course">
      <a href={`#/course/${it.code}`} className="bu-course-link">
        <span className="bu-code">{it.code}</span>
        <span className="bu-title"><b>{it.course.name_th}</b><span className="bu-note">{it.course.name_en}</span></span>
        <span className="bu-credits">{it.credits}<small>นก.</small></span>
        <Ready r={readiness(p, it.code)} /><Icon name="next" size={16}/>
      </a>
      <Prereqs code={it.code} at={at} terms={terms} order={order} />
    </li>
  );
  const choose = (v: string) => setSettings({ profile: { ...s.profile, slots: { ...s.profile.slots, [it.id]: v } } });
  const options = slotOptions(it.slot);
  return (
    <li className="bu-course slot">
      <div className="bu-slot-head">
        <span className="bu-code">{it.id}</span>
        <span className="bu-title"><b>{SLOTS[it.slot].th}</b><span className="bu-note">{it.label} · {it.choice?'เลือกแล้ว':'รอเลือก'}</span></span>
        <span className="bu-credits">{it.credits}<small>นก.</small></span>
      </div>
      <label className="bu-pick">
        <span className="sr-only">เลือกวิชาสำหรับ {it.label}</span>
        {options.length ? (
          <select value={it.choice ?? ''} onChange={(e) => choose(e.target.value)}>
            <option value="">ยังไม่เลือก</option>
            {it.slot === 'ME'
              ? [...new Set(options.flatMap((c) => c.me_groups ?? []))].map((g) => <optgroup key={g} label={g}>{options.filter((c) => c.me_groups?.includes(g)).map((c) => <option key={c.code} value={c.code}>{c.code} {c.name_th}</option>)}</optgroup>)
              : options.map((c) => <option key={c.code} value={c.code}>{c.code} {c.name_th}</option>)}
          </select>
        ) : <input value={it.choice ?? ''} placeholder="พิมพ์ชื่อวิชาที่เลือก" onChange={(e) => choose(e.target.value)} />}
      </label>
      {it.course ? <a className="camp-link" href={`#/course/${it.course.code}`}>ดูคำอธิบาย {it.course.code} →</a> : <p className="bu-note">{SLOT_RULE_TH[it.slot]} <a href="#/advisor">ดูคำแนะนำ →</a></p>}
      {it.course && <Prereqs code={it.course.code} at={at} terms={terms} order={order} />}
    </li>
  );
}

const cellEnd = (c: { from: string; to?: string }) => c.to ?? c.from;
const countdown = (today: string, c: { from: string; to?: string }) => {
  if (c.from <= today && today <= cellEnd(c)) return c.to ? 'อยู่ในช่วงนี้' : 'วันนี้';
  const d = daysBetween(today, c.from);
  return d > 0 ? `อีก ${d} วัน` : 'ผ่านแล้ว';
};

export function CalendarPage() {
  const { terms } = usePlan();
  const {date:today} = useCampusClock();
  const {filters,setFilters,follow}=useCampusList('/calendar',{term:'' as CalTermId|''});
  // the first date that has not finished yet, across the whole table
  const upcoming = calendar.rows
    .flatMap((r) => calendar.terms.flatMap((t) => (r.cells[t.id] ?? []).map((c) => ({ r, t, c }))))
    .filter((x) => cellEnd(x.c) >= today)
    .sort((a, b) => (a.c.from < b.c.from ? -1 : a.c.from > b.c.from ? 1 : 0))[0];
  const term=filters.term || upcoming?.t.id || '1';
  const { s } = useStore();
  const fresh = s.profile.cohort === '1/1' ? calendar.freshman : null;
  const prep = terms.find((t) => t.season === 't1-1' && t.year === 1);
  return (
    <div className="bu-page camp-page" onClick={follow}>
      <CampusHeader title="ปฏิทิน BU 2570" route="/calendar"/>
      {upcoming && <div className="bu-due camp-paper">
        <span className="bu-label"><Icon name="calendar" size={18}/>กำหนดการใกล้ที่สุด</span>
        <h2>{upcoming.r.th}</h2>
        <p>{upcoming.t.th} · {upcoming.c.text}{upcoming.c.time ? ' '+upcoming.c.time : ''}</p>
        <b>{countdown(today,upcoming.c)}</b>
      </div>}
      {fresh && (
        <section className="camp-paper bu-fresh">
          <h2>{fresh.th}</h2>
          <p>{fresh.how_th}</p>
          <ol className="bu-fresh-list">
            {fresh.items.map((it) => {
              const past = (it.to ?? it.from) < today && it.precision !== 'unknown';
              return (
                <li key={it.th} className={past ? 'past' : ''}>
                  <span className="bu-date">{it.text}</span>
                  <span>
                    <b>{it.th}</b>
                    {it.precision !== 'day' && <span className="bu-tag">{it.precision === 'month' ? 'รู้แค่เดือน' : 'ยังไม่ประกาศ'}</span>}
                    {it.precision === 'day' && <span className="bu-when">{countdown(today, it)}</span>}
                    {it.note_th && <small>{it.note_th}</small>}
                  </span>
                </li>
              );
            })}
          </ol>
          {prep && <p className="bu-note">ระบบใช้วันภาค 1/1 เป็น {thaiRange(prep.start, prep.end)}{prep.edited ? ' (ตามที่คุณแก้)' : prep.estimate ? ' (ประมาณการ)' : ' (ตามตารางเรียนที่ได้รับ)'} <a href="#/settings/dates">ปรับวัน</a></p>}
        </section>
      )}
      <section className="bu-calendar camp-paper">
      <h2>ปฏิทินปริญญาตรี</h2>
      <div className="bu-cal-tabs" role="group" aria-label="เลือกภาคการศึกษา">
        {calendar.terms.map(t=><button key={t.id} aria-pressed={t.id===term} onClick={()=>setFilters({term:t.id})}>
          {t.id==='S'?'ฤดูร้อน':'ภาค '+t.id}
        </button>)}
      </div>
      <table className="bu-table" data-term={term}>
        <thead>
          <tr><th scope="col">กำหนดการ</th>{calendar.terms.map((t) => <th key={t.id} scope="col" data-t={t.id}>{t.th}</th>)}</tr>
        </thead>
        <tbody>
          {calendar.rows.map((r) => (
            <tr key={r.th} className={r.key === 'start' || r.key === 'end' ? 'key' : ''}>
              <th scope="row">{r.th}{r.sub && <small>{r.sub}</small>}</th>
              {calendar.terms.map((t) => {
                const cells = r.cells[t.id];
                return (
                  <td key={t.id} data-t={t.id}>
                    {!cells ? <span className="muted">-</span> : cells.map((c) => {
                      const past = cellEnd(c) < today;
                      const isNext = upcoming?.c === c;
                      return (
                        <div key={c.text} className={`bu-cell ${past ? 'past' : ''} ${isNext ? 'next' : ''}`}>
                          <span className="bu-date">{c.text}</span>
                          {c.time && <span className="cal-time">{c.time}</span>}
                          <span className="bu-when">{countdown(today, c)}</span>
                        </div>
                      );
                    })}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      </section>
      <footer className="bu-note">
        <p>ข้อมูลปฏิทิน ณ 9 พ.ย. 2569 · <a href="https://www.bu.ac.th/th/calendar/bachelor-degree/2027" target="_blank" rel="noreferrer">ที่มา มหาวิทยาลัยกรุงเทพ ↗</a> {calendar.note_th}</p>
        <p>ติดตามวันสอบและวันปฐมนิเทศจากประกาศคณะหรือระบบลงทะเบียน BU</p>
      </footer>
    </div>
  );
}
