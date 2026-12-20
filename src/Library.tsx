import { useEffect, useState } from 'react';
import { useStore } from './store';
import { go } from './ui';
import { asset } from './audio';
import { BOOKS, bookFile, pdfUrl } from './bookCatalog';
import { bookMark, bookUrl, GENRES, readingChoice, savedWords, STYLES, type Book } from './reading';
import { todayISO } from './dates';

const shelves = ['ทุกเล่ม', 'กำลังอ่าน', 'เล่มโปรด', 'อ่านจบแล้ว'] as const;
const defaults = { q: '', genre: '', style: '', level: '', shelf: 'ทุกเล่ม', limit: 24, sort: 'pick' };
let lastFilter = defaults;
let backY = 0;

export function Cover({ book, eager = false }: { book: Book; eager?: boolean }) {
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
    })}>{on ? '♥' : '♡'}</button>;
}

function ShelfBook({ book }: { book: Book }) {
  const { p } = useStore();
  const m = p.books?.[book.id];
  const status = m?.finished ? 'อ่านจบแล้ว' : m?.at ? `หน้า ${m.page}/${book.pages}` : `${book.pages} หน้า`;
  return <article className="lib-book">
    <button type="button" className="lib-open" data-start-audio onClick={() => { backY = window.scrollY; go(bookUrl(book.id)); }}>
      <Cover book={book} />
      <span className="lib-book-info"><b>{book.level}</b>{status}</span>
      <span className="lib-book-kind">{GENRES[book.category]} · {STYLES[book.style]}</span>
    </button>
    <Favorite book={book} />
  </article>;
}

export function Library() {
  const { p } = useStore();
  const [f, set] = useState(lastFilter);
  const change = (values: Partial<typeof f>) => {
    backY = 0;
    lastFilter = { ...f, limit: 24, ...values };
    set(lastFilter);
  };
  useEffect(() => {
    const y = backY;
    backY = 0;
    if (!y) return;
    const raf = requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' }));
    return () => cancelAnimationFrame(raf);
  }, []);
  const words = savedWords(p);
  const due = words.filter(w => w.due <= todayISO()).length;
  const chosen = readingChoice(BOOKS, p);
  const current = p.books?.[chosen.id];
  const counts = (book: Book) => {
    const m = p.books?.[book.id];
    if (f.shelf === 'กำลังอ่าน') return m?.at && !m.finished;
    if (f.shelf === 'เล่มโปรด') return m?.favorite;
    if (f.shelf === 'อ่านจบแล้ว') return m?.finished;
    return true;
  };
  const text = f.q.toLowerCase().trim();
  const list = BOOKS.filter(b => counts(b) && (!f.level || f.level === b.level)
    && (!f.genre || b.category === f.genre) && (!f.style || b.style === f.style)
    && [b.title, GENRES[b.category], b.hook, STYLES[b.style]].join(' ').toLowerCase().includes(text));
  if (f.sort === 'short') list.sort((a, b) => a.words - b.words);
  else if (f.sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
  else if (f.shelf === 'กำลังอ่าน') list.sort((a, b) => p.books![b.id].at - p.books![a.id].at);
  const filtered = f.genre || f.style || f.level || text || f.shelf !== 'ทุกเล่ม';
  return <div className="eb-library">
    <header className="lib-heading">
      <h1>ห้องสมุด <small>{BOOKS.length} เล่ม</small></h1>
      <button className="eb-tool" onClick={() => go('/words')}>สมุดคำศัพท์ <b>{words.length}</b>{due > 0 && <span>ทวน {due}</span>}</button>
    </header>
    {!filtered && <section className="lib-feature eb-paper">
      <button className="lib-spot" data-start-audio onClick={() => go(bookUrl(chosen.id))} aria-label={`อ่าน ${chosen.title}`}><Cover book={chosen} eager /></button>
      <div className="lib-intro">
        <span className="eb-kicker">{current?.at && !current.finished ? 'อ่านต่อจากครั้งก่อน' : 'ลองอ่านวันนี้'} · {chosen.level} · {chosen.pages} หน้า</span>
        <h2 lang="en">{chosen.title}</h2>
        <p lang="en">{chosen.hook}</p>
        <div className="eb-actions">
          <button data-start-audio className="eb-primary" onClick={() => go(bookUrl(chosen.id))}>{current?.at && !current.finished ? `อ่านต่อหน้า ${current.page}` : 'เริ่มอ่าน'} <span>→</span></button>
          <a className="eb-link" href={pdfUrl(chosen.id)} target="_blank" rel="noreferrer">เปิด PDF ↗</a>
        </div>
      </div>
      <div className="lib-pick">
        <span className="eb-kicker">อยากลองแนวอื่น?</span>
        {(['travel', 'people', 'animals'] as const).map((genre, i) => {
          const book = BOOKS.find(b => b.category === genre && b.id !== chosen.id && !p.books?.[b.id]?.finished) ?? BOOKS[i];
          return <button data-start-audio key={genre} onClick={() => go(bookUrl(book.id))}><img src={bookFile(book.id, '0.jpg')} alt="" />
            <span><small>{GENRES[book.category]} · {book.level}</small><b lang="en">{book.title}</b></span></button>;
        })}
      </div>
    </section>}
    <div className="lib-rail" role="group" aria-label="ชั้นหนังสือ">{shelves.map(shelf =>
      <button key={shelf} aria-pressed={f.shelf === shelf} onClick={() => change({ shelf })}>{shelf}</button>)}</div>
    <div className="lib-filters">
      <input type="search" aria-label="ค้นหาหนังสือ" placeholder="ค้นหาชื่อหรือเรื่องที่สนใจ" value={f.q} onChange={e => change({ q: e.target.value })} />
      <select aria-label="หมวดหนังสือ" value={f.genre} onChange={e => change({ genre: e.target.value })}>
        <option value="">ทุกหมวด</option>
        {Object.entries(GENRES).map(([k, value]) => <option key={k} value={k}>{value}</option>)}
      </select>
      <select aria-label="ระดับภาษา" value={f.level} onChange={e => change({ level: e.target.value })}>
        <option value="">ทุกระดับ</option>
        {['A1', 'A2', 'B1', 'B2'].map(x => <option key={x}>{x}</option>)}
      </select>
      <select aria-label="สไตล์การเขียน" value={f.style} onChange={e => change({ style: e.target.value })}>
        <option value="">ทุกสไตล์</option>
        {Object.entries(STYLES).map(([k, value]) => <option key={k} value={k}>{value}</option>)}
      </select>
      <select aria-label="เรียงหนังสือ" value={f.sort} onChange={e => change({ sort: e.target.value })}>
        <option value="pick">แนะนำ</option><option value="short">เรื่องสั้นก่อน</option><option value="title">ชื่อ A–Z</option>
      </select>
    </div>
    <div className="lib-results">
      <span role="status">{list.length} เล่ม</span>
      {filtered && <button className="eb-link" onClick={() => change(defaults)}>ล้างตัวกรอง</button>}
      <details><summary>ระดับภาษาโดยประมาณ</summary><p>เทียบช่วง A1–B2 จากความยาวประโยค ความถี่ของคำที่พบในภาษาอังกฤษ และปริมาณข้อความต่อหน้า ภาพช่วยเดาความหมายได้แม้มีศัพท์ใหม่</p></details>
    </div>
    {!!list.length && <div className="lib-grid">{list.slice(0, f.limit).map(book => <ShelfBook key={book.id} book={book} />)}</div>}
    {!list.length && <div className="eb-paper eb-empty">
      <h2>{f.shelf === 'เล่มโปรด' ? 'แตะ ♡ ที่ปกเพื่อเก็บเล่มโปรด' : f.shelf === 'อ่านจบแล้ว' ? 'อ่านครบทุกหน้าแล้วเล่มนั้นจะมาอยู่ที่นี่' : 'ยังไม่พบเล่มที่ตรงกัน'}</h2>
      <button className="eb-tool" onClick={() => change(defaults)}>ดูหนังสือทั้งหมด</button>
    </div>}
    {list.length > f.limit && <button className="sb-all" onClick={() => change({ limit: f.limit + 24 })}>ดูเพิ่มอีก {Math.min(list.length - f.limit, 24)} เล่ม</button>}
    <p className="lib-credit"><a href={asset('books/catalog.csv')} download="Early-Bird-Library.csv">ดาวน์โหลดรายชื่อทั้ง {BOOKS.length} เล่มพร้อมลิงก์ PDF (CSV)</a><br />
      ภาพและเรื่องจาก <a href="https://github.com/global-asp/asp-source/tree/master/en" target="_blank" rel="noreferrer">African Storybook</a> · จัดหน้าใหม่สำหรับ Early Bird · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a></p>
  </div>;
}
