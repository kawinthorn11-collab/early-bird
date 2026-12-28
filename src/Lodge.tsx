import { useStore } from './store';
import { DenaliPhoto } from './Denali';
import { Trail } from './Trail';
import { Icon } from './Icon';
import { TodayLesson, ShortPractices } from './TodayLesson';
import { FREE_DAYS, useSignedIn } from './membership';
import { continueAt, LESSON_STOPS } from './path';
import { useCourseQueue } from './courseQueue';
import { courseDraft } from './courseProgress';
import { go } from './ui';
import { thaiDate, todayISO, addDays } from './dates';
import { recommendedUnit, units } from './microPractice';
import { BOOKS, PICTURE_BOOKS, findBook } from './bookCatalog';
import { Cover } from './BookControls';
import { bookUrl, savedWords, readingChoice } from './reading';
import { useLoans } from './LoanDesk';
import { remaining } from './loans';
import { PetCompanionCard } from './Pet';
import { GENRES } from './reading';
import { ILLUSTRATED_QUICK_PICKS } from './bookCatalog';
import { useState, type ReactNode } from 'react';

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
  const { loans, now } = useLoans();
  const day = todayISO();
  const core = continueAt(p, (stop) => signed !== false || stop.day <= FREE_DAYS);
  const unit = units.find((u) => String(u.id) === unitId) ?? recommendedUnit(p, day);
  const words = savedWords(p);
  const due = words.filter((w) => w.due <= day).length;
  const waiting = due + useCourseQueue().due.length;
  const loan = [...loans].sort((a, b) => (p.books?.[b.book]?.at ?? 0) - (p.books?.[a.book]?.at ?? 0))[0];
  const reading = (loan && findBook(loan.book)) || readingChoice(PICTURE_BOOKS, p);
  const page = p.books?.[reading.id]?.page;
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

  const picks = [...new Set([
    ...loans.map(l => findBook(l.book)), ...['9101', '9102', '9103', '9104'].map(findBook),
    reading, ...ILLUSTRATED_QUICK_PICKS,
  ].filter((b): b is typeof reading => !!b))].slice(0, 4);
  return <div className="camp-today camp-page">
    <div className="camp-home-head camp-row">
      <div><Icon name="sun" size={22}/><strong>{s.name ? 'สวัสดี ' + s.name : 'เรียนวันนี้'}</strong>
        <span>{thaiDate(day, false)}</span></div>
      <button className="camp-link" onClick={() => go('/path')}>ผ่านแล้ว {doneCount} / {LESSON_STOPS.length} ด่าน <Icon name="next" size={16}/></button>
    </div>
    <TodayLesson next={core} draft={courseDraft(p, core.id)}
      gated={signed === false && core.day > FREE_DAYS} done={!!p.b2?.eps[core.id]} />
    <ShortPractices id={core.kind === 'ep' && (signed || core.day <= FREE_DAYS) ? core.id : undefined} />
    <div className="camp-overview">
      <div className="camp-stack">
        <section className="camp-paper camp-shelf" aria-labelledby="camp-shelf-h">
          <div className="camp-row"><h2 id="camp-shelf-h">{loan ? 'อ่านต่อจากชั้นของคุณ' : 'หนังสือภาพพร้อมเสียง'}</h2>
            <button className="camp-link" onClick={() => go('/books')}>ทั้งหมด {BOOKS.length} เล่ม <Icon name="next" size={16}/></button>
          </div>
          {loan && <button className="camp-reading" onClick={() => go(bookUrl(reading.id))}>
            <Icon name="book" size={18}/><b>{reading.title}</b><span>{page ? 'หน้า ' + page + ' · ' : ''}{remaining(loan.due, now)}</span>
          </button>}
          <div className="camp-picks">
            {picks.map(book => <button key={book.id} onClick={() => go(bookUrl(book.id))} title={book.title}>
              <span className="camp-book"><Cover book={book}/></span>
              <b lang="en">{book.title}</b><small>{book.level} · {GENRES[book.category]}</small>
            </button>)}
          </div>
        </section>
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
