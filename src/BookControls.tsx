import { useRef, useState } from 'react';
import { useStore } from './store';
import { go } from './ui';
import { bookCoverUrl, findBook, isVisualMagazine } from './bookCatalog';
import { bookMark, type Book } from './reading';
import { useLoans } from './LoanDesk';
import { dueDate, LOAN_DAYS, MAX_LOANS, remaining, type Loan } from './loans';
import { Icon } from './Icon';
import { LibraryJacket } from './LibraryJacket';
import { printDesign } from './libraryPrint';
import { LESSON_STOPS, stageTitle } from './path';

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
  if (book.pdf) {
    if (book.cover && !book.jacket && !imgErr) {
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
        </span>
      );
    }
    return <LibraryJacket book={book} design={printDesign(book)}/>;
  }
  return (
    <span className={`lib-cover lib-${book.category}${book.original ? " denali-edition" : ""}`}>
      <img alt="" width="380" height="380" src={bookCoverUrl(book)} loading={eager ? 'eager' : 'lazy'} />
      {!book.original && <span lang="en">{book.title}</span>}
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
      onClick={() => { setError(false); dialog.current?.showModal(); }}>คืนหนังสือ</button>
    <dialog ref={dialog} className="eb-dialog desk-dialog" aria-label="ยืนยันคืนหนังสือ" onClick={e => { if (e.target === dialog.current && !busy) dialog.current?.close(); }} onCancel={e => { if (busy) e.preventDefault(); }}>
      <div>
        <span className="eb-kicker">คืนหนังสือเล่มนี้</span>
        <h2 lang="en">{title}</h2>
        <p>หน้าที่อ่านและคำศัพท์ที่เก็บไว้ยังอยู่ครบ กลับมาเปิดอ่านต่อได้ทุกเมื่อ</p>
        {error && <p role="alert">{message || 'ทำรายการไม่สำเร็จ ลองอีกครั้ง'}</p>}
        <div className="eb-actions">
          <button className="eb-tool" autoFocus disabled={busy} onClick={() => dialog.current?.close()}>เก็บไว้ก่อน</button>
          <button className="eb-primary" disabled={busy} onClick={async () => {
            if (await giveBack(loan)) { dialog.current?.close(); onReturn?.(); }
            else setError(true);
          }}>{busy ? 'กำลังคืน…' : 'ยืนยันคืนหนังสือ'}</button>
        </div>
      </div>
    </dialog>
  </>;
}


/** Active on both the library shelf and reader. At most one return dialog per book. */
export function LoanStatus({ book }: { book: Book }) {
  const { now, loans, busy, status, borrow, returned } = useLoans();
  const current = loans.find(l => l.book === book.id);
  return <div className="camp-loan-row">
    <div className="camp-loan-tools" aria-live="polite">
      {current ? <>
        <span><Icon name="calendar" size={16}/> คืนภายใน {dueDate(current.due)} · {remaining(current.due, now)}</span>
        <ReturnBook loan={current}/>
      </> : <>
        <span>{returned === book.id ? 'คืนหนังสือแล้ว' : 'ยืมได้ครั้งละ ' + LOAN_DAYS + ' วัน'} · สูงสุด {MAX_LOANS} เล่ม</span>
        {status === 'visitor'
          ? <button className="camp-link" onClick={() => go('/account/books/' + book.id)}>เข้าสู่ระบบเพื่อยืม</button>
          : status === 'loading' ? <span>กำลังเช็กชั้นยืม…</span>
          : status === 'ready' && (loans.length >= MAX_LOANS
              ? <button className="camp-link" onClick={() => go('/books/loans')}>ชั้นเต็ม · ไปคืนหนังสือ</button>
              : <button className="camp-link" disabled={busy} onClick={() => void borrow(book.id)}>
                  <Icon name="book" size={16}/>{busy ? 'กำลังยืม…' : 'ยืมเล่มนี้'}
                </button>)}
      </>}
    </div>
    <DeskNotice/>
  </div>;
}

export function LoanShelf({ open }: { open: (book: Book) => void }) {
  const { loans, now, returned } = useLoans();
  return <>
    <DeskNotice/>
    {returned && <p className="camp-returned" role="status">คืนหนังสือ <b lang="en">{findBook(returned)?.title}</b> แล้ว หน้าที่อ่านและคำศัพท์ยังอยู่ครบ</p>}
    {!!loans.length && <section className="camp-loans camp-paper" aria-label="หนังสือที่ยืม">
      <div className="camp-row">
        <h2>กำลังยืม <small>{loans.length} / {MAX_LOANS} เล่ม</small></h2>
        <small>คืนอัตโนมัติใน {LOAN_DAYS} วัน</small>
      </div>
      <div className="camp-loan-list">
        {loans.map(loan => {
          const book = findBook(loan.book);
          return <article key={loan.receipt}>
            {book && <button type="button" className="camp-loan-open" onClick={() => open(book)}>
              <span className="camp-book"><Cover book={book} eager/></span>
              <b lang="en">{book.title}</b>
            </button>}
            <small>{remaining(loan.due, now)} · {dueDate(loan.due)}</small>
            <ReturnBook loan={loan}/>
          </article>;
        })}
      </div>
    </section>}
  </>;
}
