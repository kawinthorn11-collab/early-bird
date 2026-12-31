import { useStore } from './store';
import { DenaliPhoto } from './Denali';
import { Trail } from './Trail';
import { Icon } from './Icon';
import {GuestNotebookLink} from './GuestNotebookLink';
import { useGuestDownload } from './GuestDownload';
import { SavedDrills, useDownloads } from './SavedDrills';
import { Companion } from './Companion';
import { asset } from './audio';
import {PersonalStart} from './DaySetup';
import { TodayLesson, ShortPractices } from './TodayLesson';
import { FREE_DAYS, useSignedIn } from './membership';
import { continueAt, LESSON_STOPS } from './path';
import { useCourseQueue } from './courseQueue';
import { courseDraft } from './courseProgress';
import { go } from './ui';
import { thaiDate, todayISO, addDays } from './dates';
import { recommendedUnit, units } from './microPractice';
import { TodayShelf } from './TodayShelf';
import { savedWords } from './reading';
import { PetCompanionCard } from './Pet';
import { lazy, Suspense, useState, type ReactNode } from 'react';

const CampusResume=lazy(()=>import('./CampusResume'));

const weekdays = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];

export function Week() {
  const { p } = useStore();
  const date = todayISO();
  const mon = addDays(date, -((new Date(date + 'T12:00:00').getDay() + 6) % 7));
  const week = weekdays.map((label, i) => {
    const d = addDays(mon, i), day = p.days[d];
    return { label, d, active: !!(day?.done.length || day?.min), min: day?.min ?? 0 };
  });
  return (
    <div className="camp-diary camp-paper">
      <div className="camp-row">
        <h2>สัปดาห์นี้</h2>
        <button className="camp-link" onClick={() => go('/journal')}>ดูบันทึก <Icon name="next" size={15}/></button>
      </div>
      <ol className="camp-week">
        {week.map((d) => (
          <li
            key={d.d}
            className={(d.active ? 'active ' : '') + (d.d === date ? 'now' : '')}
            aria-label={thaiDate(d.d, false) + (d.active ? ' เรียนแล้ว' : ' ยังไม่เรียน')}
          >
            {d.label}
            <i>{d.active ? <Icon name="check" size={15} /> : Number(d.d.slice(-2))}</i>
          </li>
        ))}
      </ol>
      <p>เรียนแล้ว <b>{week.filter(d => d.active).length} วัน</b> · {week.reduce((sum, d) => sum + d.min, 0)} นาที</p>
    </div>
  );
}

export function Lodge({ extras, unitId }: { extras: ReactNode; unitId?: string }) {
  const { p, s } = useStore();
  const [showExtras, revealExtras] = useState(false);
  const signed = useSignedIn();
  const downloads=useDownloads();
  const guests=useGuestDownload();
  // Pick the home layout once. A signal change must not unmount an open preview or discard an answer.
  const [travel,showTravel]=useState(()=>!navigator.onLine);
  const day = todayISO();
  const core = continueAt(p, (stop) => signed !== false || stop.day <= FREE_DAYS);
  const unit = units.find((u) => String(u.id) === unitId) ?? recommendedUnit(p, day);
  const words = savedWords(p);
  const due = words.filter((w) => w.due <= day).length;
  const waiting = due + useCourseQueue().due.length;
  const doneCount = LESSON_STOPS.filter((stop) => p.b2?.eps[stop.id]).length;


  // Dedicated /unit/:id view keeps the full interactive Denali Trail
  if (unitId) {
    return (
      <div className="lodge">
        <div className="trail-heading">
          <div>
            <span role="heading" aria-level={1} className="denali-name">
              <Icon name="mountain" size={24} /> ฝึกงานที่เดนาลี
            </span>
            <span className="trail-today">{thaiDate(day, false)}</span>
          </div>
          <button type="button" className="eb-link" onClick={() => go('/')}>
            <Icon name="left" size={16} /> กลับหน้าหลัก
          </button>
        </div>
        <div className="trail-layout">
          <Trail unit={unit} />
          <aside className="trail-aside">
            <div className="denali-postcard eb-paper">
              <DenaliPhoto />
              <a className="lodge-address" href="https://www.49thstatebrewing.com/denali/" target="_blank" rel="noreferrer">
                <Icon name="pin" size={16} /> 49th State Brewing · Denali ↗
              </a>
            </div>
            <Week />
          </aside>
        </div>
      </div>
    );
  }

  const savedListening=guests.ready&&<section className="camp-paper local-guests" data-offline={!guests.online}>
    <div><h2>ฟังลูกค้าให้ทัน</h2><p>เก็บไว้แล้ว 60 สถานการณ์ · 3 แบบ</p></div>
    <button className="camp-action" onClick={()=>go('/session/voices')}><Icon name="headset" size={18}/>ฟังลูกค้า</button>
    {!guests.online&&<GuestNotebookLink/>}
  </section>;
  if (travel && (downloads.length||guests.ready)) return <div className="camp-page local-today">
    <section className="camp-hero">
      <img className="camp-vista" src={asset('thumbs/denali.webp')} alt=""/>
      <div className="camp-intro">
        <span className="eb-kicker">EARLY BIRD · DENALI</span>
        <h1>ฝึกต่อได้<br/>แม้ไม่มีเน็ต</h1>
        <p>ฟังทีละวลี แล้วลองตอบด้วยคำของคุณเอง</p>
      </div>
      <div className="camp-traveller"><Companion pose="listen" size={205}/></div>
    </section>
    {savedListening}
    <SavedDrills signed={signed} ids={downloads}/>
    <div className="local-note">
      <p>คำตอบจะเก็บไว้ในเครื่อง{signed?' และซิงก์กับบัญชีเมื่อเชื่อมต่ออีกครั้ง':''}</p>
      <button className="camp-link" onClick={()=>showTravel(false)}>ดูหน้าแรกทั้งหมด <Icon name="next" size={16}/></button>
    </div>
  </div>;
  return <div className="camp-today camp-page">
    <div className="camp-home-head camp-row">
      <div><Icon name="sun" size={22}/><strong>{s.name ? 'สวัสดี ' + s.name : 'เรียนวันนี้'}</strong>
        <span>{thaiDate(day, false)}</span></div>
      <button className="camp-link" onClick={() => go('/path')}>ผ่านแล้ว {doneCount} / {LESSON_STOPS.length} ด่าน <Icon name="next" size={16}/></button>
    </div>
    <TodayLesson next={core} draft={courseDraft(p, core.id)}
      gated={signed === false && core.day > FREE_DAYS} done={!!p.b2?.eps[core.id]} />
    {p.campusRuns && Object.values(p.campusRuns).some(r=>r.draft) && <Suspense fallback={null}><CampusResume/></Suspense>}
    <PersonalStart/>
    <ShortPractices id={core.kind === 'ep' && (signed || core.day <= FREE_DAYS) ? core.id : undefined} />
    {savedListening}
    <SavedDrills signed={signed} ids={downloads}/>
    <div className="camp-overview">
      <div className="camp-stack">
        <TodayShelf day={day}/>
        <section className="camp-paper camp-review">
          <div className="camp-row"><h2>ฝึกให้จำได้</h2>
            <button className="camp-link" onClick={() => go('/journal')}>บันทึกและ Notion <Icon name="next" size={16}/></button></div>
          <button onClick={() => go(due ? '/words/review' : '/words')}>
            <Icon name="save" size={21}/><b>สมุดศัพท์</b>
            <span>{due ? 'ถึงรอบทวน ' + due + ' คำ' : words.length + ' คำ · English to English'}</span>
            <Icon name="next" size={16}/>
          </button>
          <button onClick={() => go(waiting > due ? '/path/review' : '/radio')}>
            <Icon name={waiting > due ? 'repeat' : 'wave'} size={21}/><b>{waiting > due ? 'บทเรียนที่ต้องทวน' : 'วิทยุเดนาลี'}</b>
            <span>{waiting > due ? waiting - due + ' ข้อ' : 'ฟังต่อเนื่อง'}</span><Icon name="next" size={16}/>
          </button>
          {s.focusNext && <p>{s.focusNext}</p>}
        </section>
      </div>
      <aside className="camp-stack">
        <PetCompanionCard />
        <Week/>
      </aside>
    </div>
    <DenaliPhoto home/>
    <details className="camp-paper camp-more-practice" onToggle={e => revealExtras(e.currentTarget.open)}>
      <summary>แผนวันนี้และสำนวนเพิ่มเติม</summary>
      {showExtras && extras}
    </details>
    <div className="camp-row camp-home-foot">
      <button className="camp-link" onClick={() => go('/account')}>{signed ? 'บัญชีและการซิงก์' : 'เข้าสู่ระบบเพื่อบันทึกข้ามเครื่อง'}</button>
      <button className="camp-link" onClick={() => go('/privacy')}>ความเป็นส่วนตัว</button>
    </div>
  </div>;
}
