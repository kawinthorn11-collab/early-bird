import { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { go } from './ui';
import { bookCoverUrl, bookFile, findBook, isVisualMagazine } from './bookCatalog';
import { bookMark, bookUrl, GENRES, readMinutes, STYLES, type Book } from './reading';
import { useLoans } from './LoanDesk';
import { dueDate, LOAN_DAYS, MAX_LOANS, remaining, type Loan } from './loans';
import { Icon, type SymbolName } from './Icon';
import { FieldArt, type Drawing } from './FieldArt';
import { GoogleButton } from './Account';
import { accountReady } from './membership';
import { Listen } from './Response';
import { LESSON_STOPS, stageTitle } from './path';

const emblems: Partial<Record<Book['category'], SymbolName>> = {
  psychology: 'heart', career: 'speech', english: 'book', writing: 'journal', learning: 'target',
  alaska: 'mountain', service: 'coffee', kitchen: 'cutlery', money: 'coin', culture: 'book',
  space: 'rocket', earth: 'mountain', weather: 'sun', ocean: 'wave', nature: 'paw', flight: 'rocket', people: 'user',
};

const coverArt: Partial<Record<Book['category'], Drawing>> = {
  english: 'books', psychology: 'mind', writing: 'words', money: 'money', career: 'chat', service: 'coffee', learning: 'words',
};

const spines: Partial<Record<Book['category'], string>> = {
  english: 'ENGLISH', psychology: 'MIND', money: 'FINANCE', writing: 'WRITING', learning: 'STUDY',
  career: 'CAREER', alaska: 'ALASKA', service: 'SERVICE', kitchen: 'KITCHEN',
  space: 'NASA SPACE', earth: 'EARTH', weather: 'WEATHER', ocean: 'OCEAN', flight: 'FLIGHT', culture: 'CULTURE',
};

function editionKindLabel(book: Book) {
  if (!book.pdf) return 'ILLUSTRATED';
  if (book.style === 'magazine') return 'VISUAL MAG';
  if (book.category === 'alaska') return 'ALASKA GUIDE';
  if (book.style === 'recipe') return 'COOKBOOK';
  if (book.pages > 250) return 'BU REFERENCE';
  if (book.style === 'guide') return 'GUIDE';
  return 'WORKBOOK';
}

export function RelatedStage({ book }: { book: Book }) {
  const stop = LESSON_STOPS.find(s => s.id === book.pdf?.lesson);
  return stop ? (
    <a className="book-stage" href={'#' + stop.to}>
      <Icon name="trail" size={20} /><span>ฝึกต่อใน{stageTitle(stop)} · {stop.title}</span><Icon name="next" size={16} />
    </a>
  ) : null;
}

export function Cover({ book, eager = false }: { book: Book; eager?: boolean }) {
  const [imgErr, setImgErr] = useState(false);
  const drawing = coverArt[book.category];
  if (book.pdf) {
    if (book.cover && !imgErr) {
      const visual = isVisualMagazine(book);
      return (
        <span className={`real-pdf-cover${visual ? ' is-visual-ed' : ''}`}>
          <img
            alt=""
            width="400"
            height="533"
            src={bookCoverUrl(book)}
            loading={eager ? 'eager' : 'lazy'}
            onError={() => setImgErr(true)}
          />
          {visual && <i className="lib-cover-badge" aria-hidden="true">🎨 ภาพ</i>}
        </span>
      );
    }
    const tint = parseInt(book.pdf.sha256.slice(0, 2), 16) % 3;
    const visual = isVisualMagazine(book);
    const imprint = spines[book.category] ?? (book.pdf.publisher.includes('NASA') ? 'NASA' : 'ENGLISH');
    const pubShort = book.pdf.publisher.split('·')[0].trim();
    return (
      <span
        className={`bound-cover bound-${book.category} bound-tint-${tint}${visual ? ' is-visual-ed' : ''}`}
        lang="en"
      >
        <span className="bound-top-row">
          <span className="bound-imprint">{imprint}</span>
        </span>
        <span className={book.title.length > 56 ? 'bound-longer' : book.title.length > 35 ? 'bound-long' : ''}>
          {book.title}
        </span>
        <span className="bound-emblem">
          {drawing ? <FieldArt name={drawing} /> : <Icon name={emblems[book.category] ?? 'book'} size={46} />}
        </span>
        <span className="bound-footer">
          <span className="bound-kind-pill">{editionKindLabel(book)}</span>
          <span className="bound-pub">{pubShort}</span>
        </span>
      </span>
    );
  }
  return (
    <span className={`lib-cover lib-${book.category}`}>
      <img alt="" width="380" height="380" src={bookFile(book.id, '0.jpg')} loading={eager ? 'eager' : 'lazy'} />
      <i className="lib-cover-badge" aria-hidden="true">🎨 ภาพ</i>
      <span lang="en">{book.title}</span>
    </span>
  );
}

export function Favorite({ book }: { book: Book }) {
  const { p, update } = useStore();
  const on = !!p.books?.[book.id]?.favorite;
  return (
    <button
      type="button"
      className="lib-heart"
      title={on ? 'เอาออกจากเล่มโปรด' : 'เพิ่มในเล่มโปรด'}
      aria-label={`เล่มโปรด ${book.title}`}
      aria-pressed={on}
      onClick={() => update(pp => {
        const mark = bookMark(pp, book.id);
        mark.favorite = !on;
        mark.favoriteAt = Date.now();
      })}
    >
      <Icon name="heart" filled={on} size={19} />
    </button>
  );
}

export function DeskNotice() {
  const { message, status, refresh } = useLoans();
  if (status === 'loading') return null;
  if (!message) return null;
  return (
    <div role="alert" className="desk-warn">
      {message}
      {status === 'error' && <button className="eb-tool" onClick={refresh}>ลองอีกครั้ง</button>}
    </div>
  );
}

export function ReturnBook({ loan, onReturn }: { loan: Loan; onReturn?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { giveBack, busy, message } = useLoans();
  const book = findBook(loan.book);
  const title = book?.title ?? loan.book;
  const [error, setError] = useState(false);
  return <>
    <button type="button" className="eb-link desk-return" disabled={busy} aria-label={'คืนหนังสือ ' + title}
      onClick={() => { setError(false); dialog.current?.showModal(); }}>นำออกจากชั้น</button>
    <dialog ref={dialog} className="eb-dialog desk-dialog" aria-label="ยืนยันนำออกจากชั้น" onCancel={e => { if (busy) e.preventDefault(); }}>
      <div>
        <span className="eb-kicker">จัดชั้นหนังสือ</span>
        <h2 lang="en">{title}</h2>
        <p>หน้าที่อ่านและคำศัพท์ที่เก็บไว้ยังอยู่ครบ กลับมาเปิดอ่านต่อได้ทุกเมื่อ</p>
        {error && <p role="alert">{message || 'ทำรายการไม่สำเร็จ ลองอีกครั้ง'}</p>}
        <div className="eb-actions">
          <button className="eb-tool" autoFocus disabled={busy} onClick={() => dialog.current?.close()}>เก็บไว้ก่อน</button>
          <button className="eb-primary" disabled={busy} onClick={async () => {
            if (await giveBack(loan)) { dialog.current?.close(); onReturn?.(); }
            else setError(true);
          }}>{busy ? 'กำลังบันทึก…' : 'ยืนยัน'}</button>
        </div>
      </div>
    </dialog>
  </>;
}

export function LoanStrip({ loan }: { loan: Loan }) {
  const { now } = useLoans();
  return <div className="desk-strip">
    <span><Icon name="clock" size={16} /> {remaining(loan.due, now)} · {dueDate(loan.due)}</span>
    <ReturnBook loan={loan} onReturn={() => go('/books')} />
  </div>;
}

/** V2 Zero-Friction Continue Reading rail (replaces the old 3-slot loan lockout shelf). */
export function LoanShelf({ onReturn }: { onReturn?: (title: string) => void } = {}) {
  const { p } = useStore();
  void onReturn;
  const active = Object.entries(p.books ?? {})
    .filter(([, m]) => m.at > 0 && !m.finished)
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, 6)
    .map(([id, mark]) => ({ book: findBook(id), mark }))
    .filter((x): x is { book: Book; mark: NonNullable<typeof p.books>[string] } => !!x.book);

  if (!active.length) return null;

  return (
    <section className="loan-shelf continue-shelf" id="loans" aria-label="อ่านต่อจากเดิม">
      <div className="loan-line">
        <span className="loan-title"><Icon name="book" /> อ่านต่อจากเดิม</span>
        <span className="loan-amount">กำลังอ่าน {active.length} เล่ม · เปิดอ่านทันทีไม่ต้องยืม</span>
      </div>
      <div className="loan-items continue-rail">
        {active.map(({ book, mark }) => {
          const pct = Math.min(100, Math.round(((mark.read.length || mark.page) / Math.max(1, book.pages)) * 100));
          return (
            <article key={book.id} className="loan-item continue-card">
              <button
                type="button"
                className="loan-turn"
                data-start-audio
                onClick={() => go(bookUrl(book.id, mark.page))}
              >
                <Cover book={book} eager />
                <span>
                  <b lang="en">{book.title}</b>
                  <small>{book.level} · หน้า {mark.page}/{book.pages} · ⏱ {readMinutes(book)} นาที</small>
                  <span className="continue-bar" aria-hidden="true"><i style={{ width: `${Math.max(8, pct)}%` }} /></span>
                  <strong>อ่านต่อหน้า {mark.page} <Icon name="arrow" size={14} /></strong>
                </span>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** Kept exported for backward compatibility; opens straight into the reader in 1 tap. */
export function Checkout({ book, preview }: { book: Book; preview?: React.ReactNode }) {
  const { p } = useStore();
  const { status } = useLoans();
  const [show, setShow] = useState(false);
  const sample = useRef<HTMLHeadingElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!show) return;
    sample.current?.focus({ preventScroll: true });
    sample.current?.scrollIntoView({ block: 'start' });
  }, [show]);
  const mark = p.books?.[book.id];
  const visitor = status === 'visitor';
  return (
    <div className="checkout">
      <button className="eb-link" onClick={() => go('/books')}><Icon name="left" size={17} /> กลับห้องสมุด</button>
      <section className="checkout-main eb-paper">
        <div className="checkout-cover"><Cover book={book} eager /></div>
        <div className="checkout-info">
          <div className="checkout-title">
            <div className="eb-between">
              <span className="eb-kicker">{book.level} · {GENRES[book.category]} · {STYLES[book.style]}</span>
              <Favorite book={book} />
            </div>
            <h1 lang="en">{book.title}</h1>
            <div className="desk-meta">
              {book.pages} หน้า · ⏱ ~{readMinutes(book)} นาที · {book.pdf ? 'PDF ต้นฉบับ' : 'หนังสือภาพ + เสียงอ่าน'}
            </div>
          </div>
          <p className="checkout-hook" lang="en">{book.hook}</p>
          {book.pdf && <small className="desk-meta" lang="en">{book.pdf.publisher}</small>}
          <div className="eb-actions">
            <Listen line={book.hook} title="ฟังคำแนะนำ" />
            {preview && <button ref={previewButton} className="eb-tool" aria-expanded={show} onClick={() => setShow(!show)}>{show ? 'ปิดตัวอย่าง' : 'ลองอ่านหน้าแรก'}</button>}
          </div>
          <button
            type="button"
            data-start-audio
            className="eb-primary borrow-button"
            onClick={() => go(bookUrl(book.id, mark?.page || 1))}
          >
            <Icon name="book" /> {mark?.at && !mark.finished ? `อ่านต่อหน้า ${mark.page}` : 'เปิดอ่านทันที'} <Icon name="arrow" />
          </button>
          {visitor && (
            <div className="desk-signin">
              <p>เข้าสู่ระบบเพื่อซิงก์หน้าที่อ่านและคำศัพท์ข้ามเครื่อง ({MAX_LOANS}–{LOAN_DAYS} วันไม่จำกัด)</p>
              {accountReady && <GoogleButton />}
            </div>
          )}
          {book.pdf && (
            <div className="desk-sample">
              <span>{book.pdf.start && <>หน้าแนะนำ {book.pdf.start} · </>}คำศัพท์ประจำเล่ม</span>
              <p lang="en"><b>{book.pdf.term}</b> · {book.pdf.meaning}</p>
              <small lang="en">{book.question}</small>
              <RelatedStage book={book} />
            </div>
          )}
        </div>
      </section>
      {show && (
        <div className="checkout-preview">
          <h2 tabIndex={-1} ref={sample}>ตัวอย่างหน้าแรก</h2>
          {preview}
          <button className="eb-tool" onClick={() => {
            setShow(false);
            previewButton.current?.focus({ preventScroll: true });
            previewButton.current?.scrollIntoView({ block: 'center' });
          }}>กลับไปที่ปก</button>
        </div>
      )}
    </div>
  );
}
