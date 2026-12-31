import { useEffect, useState } from 'react';
import './book-room-plus.css';
import { useStore } from './store';
import { go, listState, openFromList, scrollStudy, studyY } from './ui';
import { BOOKS, JOURNEY_TOPICS, JOURNEY_BOOKS, needsPublisherReader, TOPIC_SHORTCUTS } from './bookCatalog';
import { defaults, examGroups, examFilter, workshopFormats, workshopFormat, sections, shelves, shelfItems, searchBooks, onShelf, type Filters, type Shelf } from './bookSearch';
import { bookUrl, GENRES, readMinutes, savedWords, STYLES, type Book } from './reading';
import { todayISO } from './dates';
import { Cover, Favorite, LoanShelf } from './BookControls';
import { useLoans } from './LoanDesk';
import { MAX_LOANS, LOAN_DAYS } from './loans';
import { Icon } from './Icon';
import { Companion } from './Companion';

function ShelfBook({ book, eager, open }: { book: Book; eager: boolean; open: () => void }) {
  const { p } = useStore();
  const mark = p.books?.[book.id];
  const { status } = useLoans();
  const percent = mark?.finished ? 100 : Math.floor((mark?.read.length ?? 0) / book.pages * 100);
  return <article className="folio-card">
    <button type="button" className="folio-open" onClick={open} data-start-audio
      aria-label={(mark?.at && !mark.finished ? 'อ่านต่อ ' : 'เปิดอ่าน ') + book.title}>
      <span className="camp-book"><Cover book={book} eager={eager}/></span>
      <span className="folio-meta"><b>{book.level}</b>
        <Icon name={book.pdf ? 'pdf' : 'headset'} size={15}/>
        {book.pdf?.document==='picture' ? 'PDF + เสียง' : book.pdf ? status === 'visitor' && needsPublisherReader(book) ? 'PDF ↗' : 'PDF' : 'เสียง'} · {book.pdf ? book.pages + ' หน้า' : readMinutes(book) + ' นาที'}
      </span>
      <strong lang="en">{book.title}</strong>
      <small>{mark?.finished ? 'อ่านจบแล้ว' : mark?.at ? 'อ่านต่อหน้า ' + mark.page + ' / ' + book.pages : GENRES[book.category]}</small>
      {percent > 0 && <span className="folio-progress" aria-label={'อ่านแล้ว ' + percent + '%'}><i style={{width: percent + '%'}}/></span>}
    </button>
    <Favorite book={book}/>
  </article>;
}

const primary: Shelf[] = ['all', 'journey', 'workshop', 'denali', 'audio', 'pdf', 'favorite', 'reading'];
const levels = [...new Set(BOOKS.map(b => b.level))].sort();

export function Library({ subject, format }: { subject?: string; format?:string }) {
  const { p } = useStore();
  const { status, loans } = useLoans();
  const [entry] = useState(() => listState('/books', {
    ...defaults, shelf: subject === 'journey' ? 'journey' as const : subject === 'workshop' ? 'workshop' as const : defaults.shelf,
    exam: subject==='journey'?examGroups.find(([key])=>key===format)?.[0]:undefined,
    format: subject==='workshop' ? workshopFormats.find(([k])=>k===format)?.[0] : undefined,
    genre: subject==='journey'?JOURNEY_TOPICS.find(t=>t.key===format)?.key??'':subject && Object.hasOwn(GENRES, subject) ? subject : '',
  }));
  const [f, set] = useState<Filters>(() => ({
    ...entry.filters, shelf: shelves.includes(entry.filters.shelf) ? entry.filters.shelf : 'all',
  }));
  const [more, expand] = useState(() => Boolean(f.style || f.sort !== 'pick' || !primary.includes(f.shelf)));
  const words = savedWords(p);
  const due = words.filter(w => w.due <= todayISO()).length;
  const list = searchBooks(f, p.books);
  const formats = f.shelf==='workshop' && f.format ? searchBooks({...f,format:''},p.books) : list;
  const filtered = Boolean(f.q || f.level || f.genre || f.style || f.shelf !== 'all' || f.sort !== 'pick');
  const open = (b: Book) => openFromList('/books', f, bookUrl(b.id));
  const count = (shelf: Shelf) => shelfItems(shelf).filter(b => onShelf(b, shelf, p.books)).length;
  const change = (patch: Partial<Filters>) => {
    const next = { ...f, limit: defaults.limit, ...patch };
    if (next.shelf!=='workshop') next.format='';
    if (next.shelf!=='journey') next.exam='';
    else {
      if(!JOURNEY_TOPICS.some(t=>t.key===next.genre))next.genre='';
      if(patch.genre!==undefined)next.exam='';
      if(patch.exam)next.genre='';
    }
    const sub=next.exam||next.genre;
    const topic = next.shelf==='journey'?'journey'+(sub?'/'+sub:''):next.shelf === 'workshop' ? 'workshop'+(next.format?'/'+next.format:'') : next.genre;
    history.replaceState({ ...history.state, ebList: { shelf: '/books', filters: next } }, '', '#/books' + (topic ? '/' + topic : ''));
    set(next);
  };

  useEffect(() => {
    if (entry.y === undefined) return;
    const frame = requestAnimationFrame(() => scrollStudy(entry.y));
    return () => cancelAnimationFrame(frame);
  }, [entry]);

  return <div className="camp-page folio">
    <header className="folio-heading">
      <Companion pose="read" size={118}/>
      <div><h1>ห้องสมุด</h1><p><span className="folio-language">ภาษาอังกฤษ </span>{BOOKS.length} เล่ม <span>·</span> {Object.keys(GENRES).length} หมวด</p></div>
      <button className="camp-quiet" onClick={() => go(due ? '/words/review' : '/words')}>
        <Icon name="save" size={17}/>{due ? 'ทวน ' + due + ' คำ' : 'สมุดศัพท์' + (words.length ? ' · ' + words.length : '')}
      </button>
    </header>

    <nav className="br-shortcuts" aria-label="ชั้นของฉัน">
      <button className="camp-link" onClick={()=>go('/books/smart')}><Icon name="layers" size={16}/>แนะนำสำหรับฉัน</button>
      <button className="camp-link" onClick={()=>go('/cinema')}><Icon name="film" size={16}/>ดูวิดีโอ</button>
      <button className="camp-link" onClick={()=>go('/books/queue')}><Icon name="headset" size={16}/>ฟังต่อเนื่อง</button>
      <button className="camp-link" onClick={()=>go('/books/offline')}><Icon name="download" size={16}/>ออฟไลน์</button>
    </nav>
    <LoanShelf open={open}/>

    <section aria-label="ค้นหาหนังสือ" className="folio-tools">
      <div className="folio-form" role="search" aria-label="ค้นหาในห้องสมุด">
        <label className="folio-search">
          <Icon name="search" size={21}/>
          <input type="search" placeholder="ค้นหาชื่อหนังสือ หัวข้อ หรือผู้จัดทำ" value={f.q}
            aria-label="ค้นหาในห้องสมุด" onChange={e => change({q:e.target.value})}/>
        </label>
        <select aria-label="ระดับภาษา" value={f.level} onChange={e => change({ level:e.target.value })}>
          <option value="">ทุกระดับ</option>
          {levels.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <select aria-label="หมวดหนังสือ" value={f.genre} onChange={e => change({ genre:e.target.value })}>
          <option value="">ทุกหมวด</option>
          {Object.entries(GENRES).filter(([k])=>f.shelf!=='journey'||JOURNEY_TOPICS.some(x=>x.key===k)).map(([key,v]) => <option key={key} value={key}>{v}</option>)}
        </select>
        <button type="button" className="camp-quiet folio-refine" aria-label="ตัวกรองเพิ่มเติม" aria-expanded={more}
          aria-controls="folio-more" onClick={() => expand(v => !v)}>
          <Icon name="filter" size={19}/><span>ตัวกรอง</span>{(f.style || f.sort !== 'pick' || !primary.includes(f.shelf)) && <i/>}
        </button>
      </div>

      <div className="folio-more" id="folio-more" hidden={!more}>
        <label>ชั้นหนังสือ<select value={f.shelf} onChange={e => change({shelf:e.target.value as Shelf})}>
          {shelves.map(k => <option key={k} value={k}>{sections[k]} ({count(k)})</option>)}
        </select></label>
        <label>รูปแบบการเขียน<select value={f.style} onChange={e => change({style:e.target.value})}>
          <option value="">ทุกรูปแบบ</option>
          {Object.entries(STYLES).map(([key,v]) => <option key={key} value={key}>{v}</option>)}
        </select></label>
        <label>เรียงตาม<select value={f.sort} onChange={e => change({sort:e.target.value})}>
          <option value="pick">แนะนำ</option><option value="short">เรื่องสั้นก่อน</option>
          <option value="level">ง่ายไปยาก</option><option value="title">ชื่อ A–Z</option>
        </select></label>
        <div className="folio-topics">
          {TOPIC_SHORTCUTS.map(t => <button className="camp-link" key={t.key} aria-pressed={f.genre === t.key}
            onClick={() => change({...defaults,genre:f.genre === t.key ? '' : t.key})}>
            <Icon name={t.icon} size={16}/>{t.label}
          </button>)}
        </div>
      </div>

      <nav className="folio-tabs" aria-label="เลือกชั้นหนังสือ">
        {primary.map(k => <button key={k} aria-pressed={f.shelf === k} onClick={() => change({ shelf:k })}>
          {k === 'favorite' && <Icon name="heart" size={16}/>}
          {k === 'audio' && <Icon name="headset" size={16}/>}
          {sections[k]} {['denali','journey','workshop','reading'].includes(k) && <span>{count(k)}</span>}
        </button>)}
        <button className="folio-listen" onClick={()=>openFromList('/books',f,'/books/listen',{phrase:f.q})}>
          <Icon name="headset" size={17}/>ค้นประโยค
        </button>
      </nav>
    </section>

    <section className="folio-results" aria-label="ผลการค้นหาหนังสือ">
      <div className="camp-row">
        <h2 aria-live="polite" aria-atomic="true">{f.q ? 'ผลการค้นหา' : f.exam ? examGroups.find(([k])=>k===f.exam)?.[1] : f.genre ? GENRES[f.genre as keyof typeof GENRES] : f.shelf === 'all' ? 'เลือกเล่มที่อยากอ่าน' : sections[f.shelf]}
          <small> {list.length} เล่ม</small>
        </h2>
        {filtered ? <button className="camp-link" onClick={() => change(defaults)}><Icon name="close" size={15}/>ล้างตัวกรอง</button>
          : <small>แตะปกเพื่ออ่าน · ระดับภาษาโดยประมาณ</small>}
      </div>
      {f.shelf==='journey' && <div className="br-collection">
        <div className="br-subjects" role="group" aria-label="เลือกหมวดในชั้นมาใหม่">
          {JOURNEY_TOPICS.map(({key,count})=><button type="button" key={key} aria-pressed={f.genre===key}
            onClick={()=>change({genre:f.genre===key?'':key})}>{GENRES[key]} <span>{count}</span></button>)}
        </div>
        <div className="br-exams" role="group" aria-label="ตัวอย่างจากผู้จัดสอบ">
          {examGroups.map(([key,label])=><button className="camp-link" key={key} aria-pressed={f.exam===key}
            onClick={()=>change({exam:f.exam===key?'':key})}>{label} <span>{JOURNEY_BOOKS.filter(b=>examFilter(b,key)).length}</span></button>)}
        </div>
        <p className="folio-workshop">{f.exam?'PDF จากผู้จัดสอบโดยตรง · เสียงแบบฝึกและคำถามในเว็บเขียนแยกสำหรับฝึกภาษา':
          'แตะปกเพื่อเริ่มที่หน้าฝึก · ระดับภาษาโดยประมาณ'}{status==='visitor'&&list.some(needsPublisherReader)?' · PDF ↗ เปิดที่เว็บผู้จัดทำ':''}</p>
      </div>}
      {f.shelf === 'workshop' && <div className="folio-editions" role="group" aria-label="เลือกประเภท PDF">
        {workshopFormats.map(([key,label])=>{
          const matches=formats.filter(b=>workshopFormat(b)===key).length;
          return <button type="button" key={key} aria-pressed={key===f.format} disabled={!matches && key!==f.format}
            onClick={()=>change({format:f.format===key?'':key})}>
            {label} <span>{matches}</span>
          </button>;
        })}
      </div>}
      {f.shelf === 'workshop' && list.length > 0 && <p className="folio-workshop">
        {f.format==='picture'?'แตะปกเพื่อฟังทั้งเรื่อง หรือเลือกอ่านทีละหน้าและเก็บคำศัพท์':
          'เริ่มที่หน้าฝึก ฟังตัวอย่าง แล้วลองตอบเป็นภาษาอังกฤษ'}
        {status==='visitor' && list.some(needsPublisherReader) && <> · PDF ↗ เปิดที่เว็บผู้จัดทำ</>}
      </p>}
      {list.length === 0 ? <div className="camp-paper folio-empty">
        <Companion size={118} pose="hello"/>
        <h3>{f.shelf === 'favorite' && !count('favorite') ? 'แตะหัวใจบนหนังสือเพื่อเก็บไว้ที่นี่'
          : f.shelf === 'reading' && !count('reading') ? 'เมื่ออ่านถึงหน้าถัดไป จะกลับมาอ่านต่อได้ที่นี่'
          : 'ไม่พบเล่มที่ตรงกับตัวกรองนี้'}</h3>
        <button className="camp-action" onClick={() => change(defaults)}>ดูหนังสือทั้งหมด</button>
      </div> : <div className="folio-grid">
        {list.slice(0, f.limit).map((b,i) => <ShelfBook key={b.id} book={b} eager={i < 6} open={() => open(b)}/>)}
      </div>}
      {list.length > f.limit && <button className="camp-quiet folio-load" onClick={() => {
        const y = studyY();
        change({limit:f.limit + defaults.limit});
        requestAnimationFrame(() => scrollStudy(y));
      }}>ดูเพิ่มอีก {Math.min(defaults.limit,list.length - f.limit)} เล่ม <Icon name="down" size={16}/></button>}
    </section>

    <footer className="folio-help">
      <strong>อ่านฟรีได้ทันที</strong>
      {status === 'visitor' && <span>PDF ↗ เปิดที่เว็บไซต์ผู้จัดทำ มีแบบฝึกฟังใน Early Bird ทุกเล่ม</span>}
      <span>กด “ยืมเล่มนี้” ในหน้าอ่านเพื่อเก็บไว้บนชั้น {LOAN_DAYS} วัน สูงสุด {MAX_LOANS} เล่ม</span>
      {status === 'visitor' && <button className="camp-link" onClick={() => go('/account/books')}>เข้าสู่ระบบเพื่อยืม</button>}
      {status === 'ready' && <span>ยืมอยู่ {loans.length}/{MAX_LOANS} เล่ม</span>}
      <a href={import.meta.env.BASE_URL + 'books/catalog-all.csv'} download><Icon name="download" size={15}/> รายชื่อ แหล่งที่มา และคำถามฝึกพูด (CSV)</a>
    </footer>
  </div>;
}
