import { useStore } from './store';
import { DenaliPhoto } from './Denali';
import { Trail } from './Trail';
import { Icon } from './Icon';
import { TodayLesson, EnergyPicker } from './TodayLesson';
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
import { asset } from './audio';
import type { ReactNode } from 'react';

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
    <div className="diary eb-paper">
      <div className="eb-between">
        <h2>สัปดาห์นี้</h2>
        <small>{week.filter((d) => d.active).length}/7 วัน · {week.reduce((sum, d) => sum + d.min, 0)} นาที</small>
      </div>
      <ol className="week-dots">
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
    </div>
  );
}

export function Lodge({ extras, unitId }: { extras: ReactNode; unitId?: string }) {
  const { p, s } = useStore();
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
  void extras;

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

  // Zero-Friction Cozy Bento Home
  return (
    <div className="lodge cabin-home">
      <TodayLesson
        next={core}
        draft={courseDraft(p, core.id)}
        gated={signed === false && core.day > FREE_DAYS}
        done={!!p.b2?.eps[core.id]}
      />

      <EnergyPicker />

      <div className="cabin-bento">
        <div className="cabin-bento-left">
          <PetCompanionCard nextPath="/shift-loop" />
          <Week />
        </div>
        <aside className="cabin-bento-right">
          <div className="denali-postcard eb-paper cabin-postcard">
            <div className="cabin-postcard-head">
              <span className="eyeline"><Icon name="mountain" size={15} /> เป้าหมายปีใหม่ของเรา</span>
              <span className="cabin-date-chip">{thaiDate(day, false)}</span>
            </div>
            <DenaliPhoto />
            <div className="cabin-postcard-foot">
              <a className="lodge-address" href="https://www.49thstatebrewing.com/denali/" target="_blank" rel="noreferrer">
                <Icon name="pin" size={15} /> 49th State Brewing · Denali ↗
              </a>
              <button type="button" className="eb-link" onClick={() => go('/journal')}>
                {waiting ? `รอทวน ${waiting}` : 'บันทึก & Notion'} <Icon name="next" size={14} />
              </button>
            </div>
            {s.focusNext && <p className="cabin-focus-note">“{s.focusNext}”</p>}
          </div>
        </aside>
      </div>

      <section className="cabin-explore" aria-labelledby="today-topics">
        <div className="lodge-section-title">
          <h2 id="today-topics">ไปต่อที่ไหนดี</h2>
          <button type="button" className="eb-link" onClick={() => go('/shift-loop/blitz')}>
            ⚡ ทวนศัพท์ไว 90 วิ <Icon name="arrow" size={15} />
          </button>
        </div>
        <div className="lodge-cards">
          <button type="button" className="home-tile eb-paper" onClick={() => go('/path')}>
            <i className="tile-image"><img src={asset('denali/morning.webp')} alt="" loading="lazy" /></i>
            <span>
              <small>เส้นทางเดนาลี & BU · สัปดาห์ {core.week}</small>
              <b>ผ่านแล้ว {doneCount}/{LESSON_STOPS.length} ด่าน</b>
              <em>เปิดแผนที่ <Icon name="arrow" size={15} /></em>
            </span>
          </button>

          <button type="button" className="home-tile eb-paper tile-library" onClick={() => go(loan ? bookUrl(reading.id) : '/books')}>
            <i className="tile-image">
              {loan ? <Cover book={reading} eager /> : <img src={asset('denali/reading-pals.webp')} alt="" loading="lazy" />}
            </i>
            <span>
              <small>{loan ? `อ่านค้างไว้ · ${remaining(loan.due, now)}` : `ห้องสมุดภาพ · ${BOOKS.length} เล่ม`}</small>
              <b>{loan ? reading.title : 'หยิบหนังสือภาพอ่านเพลิน'}</b>
              <em>{loan ? 'อ่านต่อ' + (page ? ' หน้า ' + page : '') : 'เปิดอ่านทันที'} <Icon name="arrow" size={15} /></em>
            </span>
          </button>

          <button type="button" className="home-tile eb-paper tile-words" onClick={() => go(due ? '/words/review' : '/words')}>
            <i className="tile-image"><span className="vocab-slip">Aa<Icon name="save" size={17} /></span></i>
            <span>
              <small>คลังศัพท์ Eng → Eng · {words.length} คำ</small>
              <b>{due ? `ถึงรอบทวน ${due} คำ` : 'สะสมศัพท์จากการอ่าน'}</b>
              <em>{due ? 'ลุยทวนเลย' : 'เปิดคลังศัพท์'} <Icon name="arrow" size={15} /></em>
            </span>
          </button>
        </div>
      </section>

      <div className="lodge-foot">
        <button type="button" className="eb-link" onClick={() => go('/account')}>
          {signed ? 'จัดการบัญชีและเชื่อม Notion' : 'เข้าบัญชีเพื่อซิงก์การเรียนข้ามเครื่อง'} <Icon name="arrow" size={16} />
        </button>
        <button type="button" className="eb-link" onClick={() => go('/privacy')}>ความเป็นส่วนตัว</button>
      </div>
    </div>
  );
}
