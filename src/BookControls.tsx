import { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { go } from './ui';
import { bookFile, findBook } from './bookCatalog';
import { bookMark, bookUrl, GENRES, STYLES, type Book } from './reading';
import { useLoans } from './LoanDesk';
import { dueDate, LOAN_DAYS, MAX_LOANS, remaining, type Loan } from './loans';
import { Icon, type SymbolName } from './Icon';
import { FieldArt, type Drawing } from './FieldArt';
import { GoogleButton } from './Account';
import { accountReady } from './membership';
import { Listen } from './Response';
import { LESSON_STOPS, stageTitle } from './path';

const emblems: Partial<Record<Book['category'],SymbolName>> = {
  psychology: 'heart', career: 'speech', english: 'book', writing: 'journal', learning: 'target',
  alaska: 'mountain', service: 'coffee', kitchen: 'cutlery', money: 'coin', culture: 'book',
  space: 'rocket', earth: 'mountain', weather: 'sun', ocean: 'wave', nature: 'paw', flight: 'rocket', people: 'user',
};

const coverArt: Partial<Record<Book['category'],Drawing>> = {
  english:'books', psychology:'mind', writing:'words', money:'money', career:'chat', service:'coffee', learning:'words',
};

const spines: Partial<Record<Book['category'], string>> = {
  english: 'ENGLISH', psychology: 'MIND', money: 'FINANCE', writing: 'WRITING', learning: 'STUDY',
  career: 'CAREER', alaska: 'ALASKA', service: 'SERVICE',
};

export function RelatedStage({ book }: { book: Book }) {
  const stop = LESSON_STOPS.find(s => s.id === book.pdf?.lesson);
  return stop ? <a className="book-stage" href={'#' + stop.to}>
    <Icon name="trail" size={20}/><span>ฝึกต่อใน{stageTitle(stop)} · {stop.title}</span><Icon name="next" size={16}/>
  </a> : null;
}

export function Cover({ book, eager = false }: { book: Book; eager?: boolean }) {
  const drawing = coverArt[book.category];
  if (book.pdf) return <span className={`bound-cover bound-${book.category} bound-tint-${parseInt(book.pdf.sha256.slice(0, 2), 16) % 3}`} lang="en">
    <span className="bound-line" /><span className="bound-imprint">{spines[book.category] ?? (book.pdf.publisher.includes('NASA') ? 'NASA' : 'ENGLISH')} · PDF</span>
    <span className={book.title.length > 56 ? 'bound-longer' : book.title.length > 35 ? 'bound-long' : ''}>{book.title}</span>
    <span className="bound-emblem">{drawing ? <FieldArt name={drawing}/> : <Icon name={emblems[book.category] ?? 'book'} size={46} />}</span>
    <span className="bound-line" />
  </span>;
  return <span className={`lib-cover lib-${book.category}`}>
    <img alt="" width="380" height="380" src={bookFile(book.id, '0.jpg')} loading={eager ? 'eager' : 'lazy'} />
    <span lang="en">{book.title}</span>
  </span>;
}

export function Favorite({ book }: { book: Book }) {
  const { p, update } = useStore();
  const on = !!p.books?.[book.id]?.favorite;
  return <button type="button" className="lib-heart" title={on ? 'เอาออกจากเล่มโปรด' : 'เพิ่มในเล่มโปรด'}
    aria-label={`เล่มโปรด ${book.title}`} aria-pressed={on}
    onClick={() => update(pp => {
      const mark = bookMark(pp, book.id);
      mark.favorite = !on;
      mark.favoriteAt = Date.now();
    })}><Icon name="heart" filled={on} size={19} /></button>;
}

export function DeskNotice() {
  const { message, status, refresh } = useLoans();
  if (status === 'loading') return <p className="desk-loading" role="status">กำลังตรวจรายการยืม…</p>;
  if (!message) return null;
  return <div role="alert" className="desk-warn">{message}
    {status === 'error' && <button className="eb-tool" onClick={refresh}>ลองอีกครั้ง</button>}</div>;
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
    <dialog ref={dialog} className="eb-dialog desk-dialog" aria-label="ยืนยันคืนหนังสือ" onCancel={e => { if (busy) e.preventDefault(); }}>
      <div>
        <span className="eb-kicker">คืนหนังสือก่อนกำหนด</span>
        <h2 lang="en">{title}</h2>
        <p>คืนแล้วจะมีช่องว่างเพิ่ม 1 เล่ม หน้าที่อ่านและคำศัพท์ยังอยู่ ยืมใหม่เมื่อต้องการอ่านต่อได้เลย</p>
        {error && <p role="alert">{message || 'ยังคืนไม่ได้ ลองอีกครั้ง'}</p>}
        <div className="eb-actions">
          <button className="eb-tool" autoFocus disabled={busy} onClick={() => dialog.current?.close()}>อ่านต่อก่อน</button>
          <button className="eb-primary" disabled={busy} onClick={async () => {
            if (await giveBack(loan)) { dialog.current?.close(); onReturn?.(); }
            else setError(true);
          }}>{busy ? 'กำลังคืน…' : 'ยืนยันคืนหนังสือ'}</button>
        </div>
      </div>
    </dialog>
  </>;
}

export function LoanStrip({ loan }: { loan: Loan }) {
  const { now } = useLoans();
  return <div className="desk-strip">
    <span><Icon name="clock" size={16}/> {remaining(loan.due, now)} · คืนอัตโนมัติ {dueDate(loan.due)}</span>
    <ReturnBook loan={loan} onReturn={() => go('/books')} />
  </div>;
}

export function LoanShelf({ onReturn }: { onReturn?: (title:string) => void } = {}) {
  const { p } = useStore();
  const { loans, now, status, returned: lastId } = useLoans();
  const returned = lastId && !onReturn && findBook(lastId)?.title;
  return <section className="loan-shelf" data-status={status} id="loans" aria-label="ชั้นยืมของฉัน">
    <div className="loan-line">
      <span className="loan-title"><Icon name="book"/> ชั้นยืมของฉัน</span>
      {status === 'ready' && <span className="loan-amount" aria-label={`ยืมอยู่ ${loans.length} จาก ${MAX_LOANS} เล่ม`}>
        <span className="loan-meter" aria-hidden="true">{Array.from({length:MAX_LOANS},(_,i) => <i className={i<loans.length?'used':''} key={i} />)}</span>
        {loans.length}/{MAX_LOANS} เล่ม</span>}
    </div>
    <DeskNotice />
    {returned && <div className="loan-success" role="status"><Icon name="check" size={16}/>คืน {returned} แล้ว</div>}
    {status === 'visitor' && <div className="loan-guest"><p>ดูตัวอย่างได้ฟรี เข้าสู่ระบบเพื่อยืม</p>
      <button className="eb-tool" onClick={() => go('/account/books')}>เข้าสู่ระบบ <Icon name="arrow" size={16}/></button></div>}
    {status === 'ready' && !loans.length && <p className="shelf-free">เลือกปกที่ชอบแล้วกด “ยืมและอ่าน”</p>}
    {!!loans.length && <div className="loan-items">{loans.map(loan => {
      const book = findBook(loan.book);
      const mark = p.books?.[loan.book];
      return <article key={loan.receipt} className="loan-item">
        <button className="loan-turn" disabled={!book || status !== 'ready'} onClick={() => go(bookUrl(loan.book))}>
          {book && <Cover book={book} eager/>}
          <span><b lang="en">{book?.title ?? loan.book}</b>
            <small className={loan.due - now < 86400000 ? 'loan-soon' : ''}>{remaining(loan.due, now)} · คืน {dueDate(loan.due)}</small>
            <strong>{mark?.finished ? 'อ่านอีกครั้ง' : mark?.at ? 'อ่านต่อหน้า ' + mark.page : 'เปิดอ่าน'} <Icon name="arrow" size={14}/></strong>
          </span>
        </button>
        <ReturnBook loan={loan} onReturn={() => onReturn?.(book?.title ?? loan.book)} />
      </article>;
    })}</div>}
  </section>;
}

export function Checkout({ book, preview }: { book: Book; preview?: React.ReactNode }) {
  const { p } = useStore();
  const { loans, status, borrow, busy } = useLoans();
  const [show, setShow] = useState(false);
  const sample = useRef<HTMLHeadingElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);
  const [returned,setReturned] = useState('');
  useEffect(() => {
    if (!show) return;
    sample.current?.focus({ preventScroll:true });
    sample.current?.scrollIntoView({ block:'start' });
  }, [show]);
  const mark = p.books?.[book.id];
  const full = loans.length >= MAX_LOANS;
  const visitor = status === 'visitor';
  return <div className="checkout">
    <button className="eb-link" onClick={() => go('/books')}><Icon name="left" size={17}/> กลับห้องสมุด</button>
    <section className="checkout-main eb-paper">
      <div className="checkout-cover"><Cover book={book} eager /></div>
      <div className="checkout-info">
        <div className="checkout-title">
          <div className="eb-between">
            <span className="eb-kicker">{book.level} · {GENRES[book.category]} · {STYLES[book.style]}</span>
            <Favorite book={book} />
          </div>
          <h1 lang="en">{book.title}</h1>
          <div className="desk-meta">{book.pages} หน้า · {book.pdf ? 'PDF ต้นฉบับ · ' + (book.pdf.bytes / 1e6).toFixed(1) + ' MB' : 'หนังสือภาพ · เสียงอ่านทุกหน้า · PDF'}</div>
        </div>
        <p className="checkout-hook" lang="en">{book.hook}</p>
        {book.pdf && <small className="desk-meta" lang="en">{book.pdf.publisher}</small>}
        <div className="eb-actions">
          <Listen line={book.hook} title="ฟังคำแนะนำ" />
          {preview && <button ref={previewButton} className="eb-tool" aria-expanded={show} onClick={() => setShow(!show)}>{show ? 'ปิดตัวอย่าง' : 'ลองอ่านหน้าแรก'}</button>}
        </div>
        <div className="checkout-due">
          <span><Icon name="clock" size={18}/>{LOAN_DAYS} วัน · คืนอัตโนมัติ</span>
          <span>{status === 'ready' ? `ยืมอยู่ ${loans.length}/${MAX_LOANS} เล่ม` : `สูงสุด ${MAX_LOANS} เล่มต่อบัญชี`}</span>
        </div>
        <DeskNotice />
        {returned && <div className="loan-success" role="status"><Icon name="check" size={16}/>คืน {returned} แล้ว</div>}
        {visitor && <div className="desk-signin"><p>ลงชื่อเข้าใช้เพื่อยืมเล่มนี้และอ่านต่อได้ทุกเครื่อง</p>
          {accountReady && <GoogleButton />} <button className="eb-link" onClick={() => go('/account/books/'+book.id)}>เข้าสู่ระบบด้วยอีเมล</button></div>}
        {status === 'ready' && (full
          ? <button className="eb-primary" onClick={() => go('/books')}>ยืมครบแล้ว ไปคืนหนังสือ <Icon name="arrow" /></button>
          : <button className="eb-primary borrow-button" disabled={busy} onClick={() => { void borrow(book.id); }}>
            <Icon name="book" />{busy ? 'กำลังยืม…' : mark?.at && !mark.finished ? `ยืมและอ่านต่อหน้า ${mark.page}` : 'ยืมและอ่าน'} <Icon name="arrow"/></button>)}
        {book.pdf && <div className="desk-sample">
          <span>{book.pdf.start && <>หน้าแนะนำ {book.pdf.start} · </>}คำศัพท์ประจำเล่ม</span>
          <p lang="en"><b>{book.pdf.term}</b> · {book.pdf.meaning}</p>
          <small lang="en">{book.question}</small>
          <RelatedStage book={book} /></div>}
      </div>
    </section>
    {show && <div className="checkout-preview"><h2 tabIndex={-1} ref={sample}>ตัวอย่างหน้าแรก</h2>{preview}
      <button className="eb-tool" onClick={() => {
        setShow(false);
        previewButton.current?.focus({ preventScroll:true });
        previewButton.current?.scrollIntoView({ block:'center' });
      }}>กลับไปที่ปก</button>
    </div>}
    {full && <LoanShelf onReturn={setReturned} />}
    <p className="desk-rule">คืนก่อนกำหนดได้ตลอด หน้าที่อ่านและคำศัพท์ที่เก็บไว้จะยังอยู่</p>
  </div>;
}
