import { useEffect, useState } from 'react';
import { useStore } from './store';
import { go, studyY, scrollStudy } from './ui';
import { asset } from './audio';
import { BOOKS, PDF_BOOKS, PICTURE_BOOKS } from './bookCatalog';
import { bookUrl, GENRES, savedWords, STYLES, type Book } from './reading';
import { todayISO } from './dates';
import { useLoans } from './LoanDesk';
import { LOAN_DAYS, MAX_LOANS } from './loans';
import { Cover, Favorite, LoanShelf } from './BookControls';
import { Icon } from './Icon';

const shelves = ['ทุกเล่ม', 'PDF มาใหม่', 'หนังสือภาพ', 'กำลังอ่าน', 'เล่มโปรด', 'อ่านจบแล้ว'] as const;
const defaults = { q: '', genre: '', style: '', level: '', shelf: 'ทุกเล่ม', limit: 24, sort: 'pick' };
let lastFilter = defaults;
let backY = 0;
const picks = [PDF_BOOKS[1], PICTURE_BOOKS[0], PDF_BOOKS[0], PDF_BOOKS[3], PICTURE_BOOKS[1], PDF_BOOKS[4]];
const ordered = [...new Set([...picks,...PICTURE_BOOKS.flatMap((book,i) =>
  (i % 4 === 0 && PDF_BOOKS[i/4]) ? [book,PDF_BOOKS[i/4]] : [book])])];
const folded = (s:string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^ก-๙a-z0-9]+/g,' ').trim();

function ShelfBook({ book, eager }: { book: Book; eager: boolean }) {
  const { p } = useStore();
  const { loans } = useLoans();
  const borrowed = loans.some(l => l.book === book.id);
  const m = p.books?.[book.id];
  return <article className="lib-book">
    <button type="button" className="lib-open" onClick={() => { backY = studyY(); go(bookUrl(book.id)); }}>
      <Cover book={book} eager={eager} />
      <span className="lib-book-info"><b>{book.level}</b>{book.pages} หน้า <span aria-hidden="true">·</span> {book.pdf ? 'PDF' : 'ภาพ + เสียง'}</span>
      <span className="lib-book-kind">{GENRES[book.category]}</span>
      <span className={'lib-book-cta' + (borrowed ? ' is-on' : '')}>
        {borrowed ? m?.finished ? 'อ่านอีกครั้ง' : m?.at ? `อ่านต่อหน้า ${m.page}` : 'เปิดอ่าน' : m?.finished ? 'อ่านจบแล้ว · ยืมใหม่' : m?.at ? 'ยืมเพื่ออ่านต่อ' : 'ดูและยืม'}
        <Icon name="next" size={14} />
      </span>
    </button>
    <Favorite book={book} />
  </article>;
}

export function Library() {
  const { p } = useStore();
  const { returned } = useLoans();
  const [f, set] = useState(lastFilter);
  const [filtersOpen, toggleFilters] = useState(false);
  const applied = [f.level,f.style,f.genre,f.sort !== 'pick'].filter(Boolean).length;
  const change = (values: Partial<typeof f>) => {
    backY = 0;
    lastFilter = { ...f, limit: 24, ...values };
    set(lastFilter);
  };
  useEffect(() => {
    const y = returned ? 0 : backY;
    backY = 0;
    if (!y) return;
    const raf = requestAnimationFrame(() => scrollStudy(y));
    return () => cancelAnimationFrame(raf);
  }, []);
  const words = savedWords(p);
  const due = words.filter(w => w.due <= todayISO()).length;
  const counts = (book: Book) => {
    const m = p.books?.[book.id];
    if (f.shelf === 'กำลังอ่าน') return m?.at && !m.finished;
    if (f.shelf === 'เล่มโปรด') return m?.favorite;
    if (f.shelf === 'อ่านจบแล้ว') return m?.finished;
    if (f.shelf === 'PDF มาใหม่') return !!book.pdf;
    if (f.shelf === 'หนังสือภาพ') return !book.pdf;
    return true;
  };
  const text = folded(f.q);
  const list = ordered.filter(b => counts(b) && (!f.level || f.level === b.level)
    && (!f.genre || b.category === f.genre) && (!f.style || b.style === f.style)
    && text.split(' ').every(q => folded([b.title,GENRES[b.category],b.category,b.hook,STYLES[b.style],
      b.pdf?.publisher,b.pdf?.term,b.level,'PDF',b.category === 'service' ? 'ร้านอาหาร restaurant งานบริการ' : ''].join(' ')).includes(q)));
  if (f.sort === 'short') list.sort((a,b) => a.pages - b.pages || a.words - b.words);
  else if (f.sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
  else if (f.sort === 'level') list.sort((a,b) => a.level.localeCompare(b.level) || a.words - b.words);
  else if (f.shelf === 'กำลังอ่าน') list.sort((a,b) => p.books![b.id].at - p.books![a.id].at);
  const filtered = f.genre || f.style || f.level || f.q || f.shelf !== 'ทุกเล่ม' || f.sort !== 'pick';
  return <div className="eb-library">
    <header className="library-intro">
      <div>
        <span className="eyeline"><Icon name="book" size={17} /> DENALI LIBRARY</span>
        <h1>ห้องสมุดภาษาอังกฤษ</h1>
        <p>เลือกอ่าน {BOOKS.length} เล่ม · {Object.keys(GENRES).length} หมวด <span>ยืมได้สูงสุด {MAX_LOANS} เล่ม ครั้งละ {LOAN_DAYS} วัน</span></p>
        <button className="eb-tool" onClick={() => go('/words')}><Icon name="save" size={16}/> สมุดคำศัพท์ {words.length} คำ{due > 0 && <span> · ทวน {due}</span>}</button>
      </div>
      <img className="library-pals" alt="พีทกับพั้นช์อ่านหนังสือด้วยกัน" src={asset('denali/reading-pals.webp')} width={1536} height={1024}/>
    </header>
    <LoanShelf />
    <section aria-label="ค้นหาบนชั้นหนังสือ" className="stacks">
      <div className="stacks-head">
        <h2>เลือกหนังสือ</h2>
        <button className="eb-link filter-switch" aria-expanded={filtersOpen} aria-controls="shelf-filters" onClick={() => toggleFilters(!filtersOpen)}>
          <Icon name="filter" size={18}/>{filtersOpen ? 'ซ่อนตัวกรอง' : 'หมวดและระดับ'}{applied > 0 && ' (' + applied + ')'}
        </button>
        <label className="stacks-search"><Icon name="search" size={19} />
          <input type="search" aria-label="ค้นหาหนังสือ" placeholder="ชื่อเรื่อง หมวด หรือคำที่สนใจ" value={f.q} onChange={e => change({ q: e.target.value })} /></label>
      </div>
      <div className="lib-rail" role="group" aria-label="ชั้นหนังสือ">{shelves.map(shelf =>
        <button key={shelf} aria-pressed={f.shelf === shelf} onClick={() => change({ shelf })}>
          {shelf === 'เล่มโปรด' && <Icon name="heart" size={15} />}{shelf}{shelf === 'PDF มาใหม่' ? ' ' + PDF_BOOKS.length : shelf === 'หนังสือภาพ' ? ' ' + PICTURE_BOOKS.length : ''}
        </button>)}</div>
      <div id="shelf-filters" className="stacks-filters" data-open={filtersOpen}>
        <select aria-label="หมวดหนังสือ" value={f.genre} onChange={e => change({ genre: e.target.value })}>
          <option value="">ทุกหมวด</option>
          {Object.entries(GENRES).map(([k, value]) => <option key={k} value={k}>{value} ({BOOKS.filter(b => b.category === k).length})</option>)}
        </select>
        <select aria-label="ระดับภาษา" value={f.level} onChange={e => change({ level: e.target.value })}>
          <option value="">ทุกระดับ</option>
          {['A1','A2','B1','B2'].map(x => <option key={x}>{x}</option>)}
        </select>
        <select aria-label="สไตล์การเขียน" value={f.style} onChange={e => change({ style: e.target.value })}>
          <option value="">ทุกสไตล์</option>
          {Object.entries(STYLES).map(([k, value]) => <option key={k} value={k}>{value}</option>)}
        </select>
        <select aria-label="เรียงหนังสือ" value={f.sort} onChange={e => change({ sort: e.target.value })}>
          <option value="pick">แนะนำ</option><option value="short">เรื่องสั้นก่อน</option><option value="title">ชื่อ A–Z</option><option value="level">ง่ายไปยาก</option>
        </select>
      </div>
      <div className="stacks-count">
        <small aria-live="polite">{filtered ? 'พบ ' : 'ทั้งหมด '}{list.length} เล่ม · ระดับภาษาโดยประมาณ</small>
        {filtered && <button className="eb-link" onClick={() => change(defaults)}><Icon name="close" size={16}/> ล้างตัวกรอง</button>}
      </div>
      {list.length ? <div className="cover-grid">
        {list.slice(0,f.limit).map((book,i) => <ShelfBook book={book} key={book.id} eager={i<6}/>)}
      </div> : <div className="eb-paper eb-empty">
        <Icon name="book" size={36} />
        <h2>{f.shelf === 'เล่มโปรด' ? 'ยังไม่มีเล่มโปรดที่ตรงกัน' : 'ไม่พบหนังสือในชั้นนี้'}</h2>
        <p>ลองเปลี่ยนคำค้น หรือเลือกดูจากทุกหมวด</p>
        <button className="eb-tool" onClick={() => change(defaults)}>ดูทุกเล่ม</button>
      </div>}
      {list.length > f.limit && <button className="sb-all" onClick={() => change({ limit: f.limit + 24 })}>ดูเพิ่มอีก {Math.min(list.length - f.limit, 24)} เล่ม ↓</button>}
    </section>
    <details className="stacks-notes">
      <summary>วิธียืมคืน ระดับภาษา และแหล่งที่มา</summary>
      <p>ยืมได้ครั้งละ 7 วันเต็มตามเวลาระบบ ระบบคืนอัตโนมัติ หรือกดคืนเองก่อนกำหนดได้ หากยังอ่านไม่จบ ยืมเล่มเดิมอีกครั้งเพื่ออ่านต่อจากหน้าที่คั่นไว้</p>
      <p>ระดับ A1–B2 เป็นค่าประมาณจากคำศัพท์ รูปประโยคและเนื้อหาหลัก บางเล่มมีคำเฉพาะทางหรือคู่มือครูที่ยากกว่าระดับที่แสดง</p>
      <p>หนังสือภาพจาก <a href="https://github.com/global-asp/asp-source/tree/master/en" target="_blank" rel="noreferrer">African Storybook</a> · จัดหน้าใหม่สำหรับ Early Bird · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a></p>
      <p>เล่มใหม่เปิดจาก PDF ที่หน่วยงานเจ้าของเผยแพร่ บางเล่มเป็นเอกสารเก่า ใช้ฝึกภาษา ตรวจข้อมูลปัจจุบันกับเจ้าของเรื่องก่อนเดินทาง</p>
      <a href={asset('books/catalog-all.csv')} download="Early-Bird-Library.csv">รายชื่อทั้ง {BOOKS.length} เล่มและแหล่งที่มา (CSV)</a>
    </details>
  </div>;
}
