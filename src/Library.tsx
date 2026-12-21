import { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { go, listState, openFromList, scrollStudy } from './ui';
import { asset } from './audio';
import { BOOKS, PDF_BOOKS, PICTURE_BOOKS, SHELF_ORDER, TOPIC_SHORTCUTS } from './bookCatalog';
import { bookUrl, GENRES, savedWords, STYLES, type Book } from './reading';
import { todayISO } from './dates';
import { useLoans } from './LoanDesk';
import { LOAN_DAYS, MAX_LOANS } from './loans';
import { Cover, Favorite, LoanShelf } from './BookControls';
import { Icon } from './Icon';
import { FieldArt } from './FieldArt';

const collectionArt = { english:'books', psychology:'mind', money:'money' } as const;

const shelves = ['ทุกเล่ม', 'ต้นฉบับ PDF', 'หนังสือภาพ', 'กำลังอ่าน', 'เล่มโปรด', 'อ่านจบแล้ว'] as const;
const defaults = { q: '', genre: '', style: '', level: '', shelf: 'ทุกเล่ม', limit: 24, sort: 'pick' };
const folded = (s:string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^ก-๙a-z0-9]+/g,' ').trim();

function ShelfBook({ book, eager, open }: { book: Book; eager: boolean; open: () => void }) {
  const { p } = useStore();
  const { loans } = useLoans();
  const borrowed = loans.some(l => l.book === book.id);
  const m = p.books?.[book.id];
  return <article className="lib-book">
    <button type="button" className="lib-open" onClick={open}>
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

export function Library({ subject }: { subject?: string }) {
  const { p } = useStore();
  const { returned, loans } = useLoans();
  const [entry] = useState(() => listState('/books', subject && Object.hasOwn(GENRES, subject)
    ? { ...defaults, genre: subject } : defaults));
  const [f, set] = useState(entry.filters);
  const [filtersOpen, toggleFilters] = useState(false);
  const stacks = useRef<HTMLElement>(null);
  const showBooks = () => stacks.current?.scrollIntoView({ block: 'start' });
  const applied = [f.level,f.style,f.genre,f.sort !== 'pick'].filter(Boolean).length;
  const change = (values: Partial<typeof f>) => {
    const next = { ...f, limit: 24, ...values };
    if (next.genre !== f.genre) {
      history.replaceState(history.state, '', '#/books' + (next.genre ? '/' + next.genre : ''));
    }
    set(next);
    if ('genre' in values && !filtersOpen) requestAnimationFrame(showBooks);
  };
  useEffect(() => {
    if (returned || (entry.y===undefined && (!subject || !f.genre))) return;
    const raf = requestAnimationFrame(() => entry.y!==undefined ? scrollStudy(entry.y) : showBooks());
    return () => cancelAnimationFrame(raf);
  }, []);
  const labels = [
    GENRES[f.genre as keyof typeof GENRES], f.level, STYLES[f.style as keyof typeof STYLES],
    f.sort === 'short' ? 'เรื่องสั้นก่อน' : f.sort === 'title' ? 'ชื่อ A–Z' : f.sort === 'level' ? 'ง่ายไปยาก' : '',
  ].filter(Boolean);
  const words = savedWords(p);
  const due = words.filter(w => w.due <= todayISO()).length;
  const counts = (book: Book) => {
    const m = p.books?.[book.id];
    if (f.shelf === 'กำลังอ่าน') return m?.at && !m.finished;
    if (f.shelf === 'เล่มโปรด') return m?.favorite;
    if (f.shelf === 'อ่านจบแล้ว') return m?.finished;
    if (f.shelf === 'ต้นฉบับ PDF') return !!book.pdf;
    if (f.shelf === 'หนังสือภาพ') return !book.pdf;
    return true;
  };
  const text = folded(f.q);
  const list = SHELF_ORDER.filter(b => counts(b) && (!f.level || f.level === b.level)
    && (!f.genre || b.category === f.genre) && (!f.style || b.style === f.style)
    && text.split(' ').every(q => folded([b.title,GENRES[b.category],b.category,b.hook,STYLES[b.style],
      b.pdf?.publisher,b.pdf?.term,b.level,'PDF',
      b.category === 'english' ? 'เรียนภาษาอังกฤษ grammar ภาษาอังกฤษพื้นฐาน ไวยากรณ์' : '',
      b.category === 'money' ? 'การเงิน การออม ธุรกิจ finance financial เงิน' : '',b.category === 'service' ? 'ร้านอาหาร restaurant งานบริการ' : ''].join(' ')).includes(q)));
  if (f.sort === 'short') list.sort((a,b) => a.pages - b.pages || a.words - b.words);
  else if (f.sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
  else if (f.sort === 'level') list.sort((a,b) => a.level.localeCompare(b.level) || a.words - b.words);
  else if (f.shelf === 'กำลังอ่าน') list.sort((a,b) => p.books![b.id].at - p.books![a.id].at);
  const filtered = f.genre || f.style || f.level || f.q || f.shelf !== 'ทุกเล่ม' || f.sort !== 'pick';
  return <div className="eb-library">
    <header className="library-intro">
      <div>
        <h1>ห้องสมุด<span>ภาษาอังกฤษ</span></h1>
        <p>{BOOKS.length} เล่ม · {Object.keys(GENRES).length} หมวด <span>ยืมได้ {MAX_LOANS} เล่ม ครั้งละ {LOAN_DAYS} วัน</span></p>
        <button className="eb-tool" onClick={() => go(due ? '/words/review' : '/words')}><Icon name="save" size={16}/>
          {due ? 'ทวนศัพท์ '+due+' คำ' : 'สมุดคำศัพท์'+(words.length?' · '+words.length:'')}
        </button>
      </div>
      <img className="library-pals" alt="พีทกับพั้นช์อ่านหนังสือด้วยกัน" src={asset('denali/reading-pals.webp')} width={1536} height={1024}/>
    </header>
    <LoanShelf />
    <section ref={stacks} aria-label="ค้นหาบนชั้นหนังสือ" className="stacks">
      <div className="stacks-head">
        <h2>เลือกหนังสือ</h2>
        <label className="stacks-search"><Icon name="search" size={19} />
          <input type="search" aria-label="ค้นหาหนังสือ" placeholder="ชื่อเรื่อง หมวด หรือคำศัพท์" value={f.q} onChange={e => change({ q: e.target.value })} /></label>
        <button className="eb-tool filter-switch" aria-expanded={filtersOpen} aria-controls="shelf-filters" onClick={() => toggleFilters(!filtersOpen)}>
          <Icon name="filter" size={18}/>{filtersOpen ? 'ซ่อน' : <><span>หมวดและระดับ</span><span>ตัวกรอง</span></>}{applied > 0 && ' (' + applied + ')'}
        </button>
      </div>
      <div className="stacks-subjects" role="group" aria-label="เลือกหมวดยอดนิยม">
        {TOPIC_SHORTCUTS.map(({ key, label }) =>
          <button key={key} data-topic={key} aria-pressed={f.genre === key}
            onClick={() => change({ genre: f.genre === key ? '' : key })}>
            <FieldArt name={collectionArt[key]} /><span>{label}</span><small>{BOOKS.filter(b => b.category === key).length} เล่ม</small>
          </button>)}
      </div>
      <div className="lib-rail" role="group" aria-label="ชั้นหนังสือ">{shelves.map(shelf =>
        <button key={shelf} aria-pressed={f.shelf === shelf} onClick={() => change({ shelf })}>
          {shelf === 'เล่มโปรด' && <Icon name="heart" size={15} />}{shelf}{shelf === 'ต้นฉบับ PDF' ? ' ' + PDF_BOOKS.length : shelf === 'หนังสือภาพ' ? ' ' + PICTURE_BOOKS.length : ''}
        </button>)}</div>
      <div id="shelf-filters" className="stacks-filters" data-open={filtersOpen}>
        <select aria-label="หมวดหนังสือ" value={f.genre} onChange={e => change({ genre: e.target.value })}>
          <option value="">ทุกหมวด</option>
          {Object.entries(GENRES).map(([k, value]) => <option key={k} value={k}>{value} ({BOOKS.filter(b => b.category === k).length})</option>)}
        </select>
        <select aria-label="ระดับภาษา" value={f.level} onChange={e => change({ level: e.target.value })}>
          <option value="">ทุกระดับ</option>
          {['A1','A2','B1','B2','C1'].map(x => <option key={x}>{x}</option>)}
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
        <small role="status"><b>{filtered ? 'พบ ' : 'ทั้งหมด '}{list.length} เล่ม</b>{labels.length ? ' · '+labels.join(' · ') : ' · ระดับภาษาโดยประมาณ'}</small>
        {filtered ? <button className="eb-link" onClick={() => change(defaults)}><Icon name="close" size={16}/> ล้างตัวกรอง</button> :
          loans.length>0 && <button className="eb-link" onClick={()=>scrollStudy()}>ชั้นยืมของฉัน ↑</button>}
      </div>
      {list.length ? <div className="cover-grid">
        {list.slice(0,f.limit).map((book,i) => <ShelfBook book={book} key={book.id} eager={i<6} open={()=>openFromList('/books', f, bookUrl(book.id))}/>)}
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
      <p>ระดับ A1–C1 เป็นค่าประมาณจากคำศัพท์ รูปประโยคและเนื้อหาหลัก บางเล่มมีคำเฉพาะทางหรือคู่มือครูที่ยากกว่าระดับที่แสดง</p>
      <p>หนังสือภาพจาก <a href="https://github.com/global-asp/asp-source/tree/master/en" target="_blank" rel="noreferrer">African Storybook</a> · จัดหน้าใหม่สำหรับ Early Bird · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a></p>
      <p>ต้นฉบับ PDF เปิดจากผู้จัดทำ เช่น <a href="https://openlibrary.ecampusontario.ca/" target="_blank" rel="noreferrer">eCampusOntario</a> · <a href="https://www.consumerfinance.gov/consumer-tools/educator-tools/your-money-your-goals/" target="_blank" rel="noreferrer">CFPB</a> · <a href="https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself" target="_blank" rel="noreferrer">CCI</a> สำหรับอ่านส่วนตัว ใช้ฝึกภาษา เนื้อหาบางเล่มอิงข้อมูลหรือกฎของประเทศผู้จัดทำ</p>
      <a href={asset('books/catalog-all.csv')} download="Early-Bird-Library.csv">รายชื่อทั้ง {BOOKS.length} เล่มและแหล่งที่มา (CSV)</a>
    </details>
  </div>;
}
