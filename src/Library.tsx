import { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { go, listState, openFromList, scrollStudy } from './ui';
import { asset } from './audio';
import {
  BOOKS,
  DENALI_PACK_BOOKS,
  ILLUSTRATED_QUICK_PICKS,
  isIllustratedBook,
  isMicroWarmup,
  isTextbookRef,
  isVisualMagazine,
  PICTURE_BOOKS,
  SHELF_ORDER,
  TOPIC_SHORTCUTS,
} from './bookCatalog';
import { bookUrl, GENRES, knownWordCount, readMinutes, savedWords, STYLES, type Book } from './reading';
import { todayISO } from './dates';
import { Cover, Favorite, LoanShelf } from './BookControls';
import { FocusAudioPill } from './FocusSound';
import { Icon } from './Icon';
import { FieldArt } from './FieldArt';

const collectionArt = { english: 'books', psychology: 'mind', money: 'money' } as const;

const shelves = [
  'แนะนำ (ภาพก่อน)',
  'หนังสือภาพ',
  'นิตยสาร & คู่มือภาพ',
  'A1 วอร์มอัป 1 นาที',
  'ตำราอ้างอิง BU',
  'เล่มโปรด',
  'อ่านจบแล้ว',
  'ทุกเล่ม',
] as const;

const defaults = { q: '', genre: '', style: '', level: '', shelf: 'แนะนำ (ภาพก่อน)', limit: 24, sort: 'pick' };
const folded = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^ก-๙a-z0-9]+/g, ' ').trim();

function ShelfBook({ book, eager, open, compact = false }: { book: Book; eager: boolean; open: () => void; compact?: boolean }) {
  const { p } = useStore();
  const m = p.books?.[book.id];
  const mins = readMinutes(book);
  const pct = m?.finished ? 100 : m?.at ? Math.min(99, Math.round(((m.read.length || m.page) / Math.max(1, book.pages)) * 100)) : 0;
  const visual = isIllustratedBook(book);
  return (
    <article className={'lib-book' + (compact ? ' is-carousel-card' : '')}>
      <button type="button" className="lib-open" data-start-audio onClick={open}>
        <Cover book={book} eager={eager} />
        <span className="lib-book-info">
          <b>{book.level}</b>
          <span>⏱ {mins} น.</span>
          <span>{!book.pdf ? '🎧 เสียง' : visual ? '🎨 ภาพ' : 'PDF'}</span>
        </span>
        <span className="lib-book-kind">{GENRES[book.category]}</span>
        {pct > 0 && (
          <span className="lib-book-progress" aria-label={`อ่านไปแล้ว ${pct}%`}>
            <i style={{ width: `${pct}%` }} />
          </span>
        )}
        <span className={'lib-book-cta' + (m?.at && !m.finished ? ' is-on' : '')}>
          {m?.finished ? 'อ่านอีกครั้ง' : m?.at ? `อ่านต่อหน้า ${m.page}` : 'เปิดอ่านเลย'}
          <Icon name="next" size={14} />
        </span>
      </button>
      <Favorite book={book} />
    </article>
  );
}

function CarouselSection({
  title,
  kicker,
  books,
  onOpen,
  onSeeAll,
}: {
  title: string;
  kicker: string;
  books: Book[];
  onOpen: (book: Book) => void;
  onSeeAll?: () => void;
}) {
  if (!books.length) return null;
  return (
    <section className="lib-carousel-sec" aria-label={title}>
      <div className="lib-carousel-head">
        <div>
          <span className="eb-kicker">{kicker}</span>
          <h2>{title}</h2>
        </div>
        {onSeeAll && (
          <button type="button" className="eb-link" onClick={onSeeAll}>
            ดูทั้งหมด <Icon name="next" size={14} />
          </button>
        )}
      </div>
      <div className="lib-carousel-track">
        {books.map((book, i) => (
          <ShelfBook key={book.id} book={book} eager={i < 4} compact open={() => onOpen(book)} />
        ))}
      </div>
    </section>
  );
}

export function Library({ subject }: { subject?: string }) {
  const { p } = useStore();
  const [entry] = useState(() => listState('/books', subject && Object.hasOwn(GENRES, subject)
    ? { ...defaults, genre: subject, shelf: 'ทุกเล่ม' } : defaults));
  const [f, set] = useState(() => ({
    ...defaults,
    ...entry.filters,
    shelf: shelves.includes(entry.filters.shelf as (typeof shelves)[number]) ? entry.filters.shelf : defaults.shelf,
  }));
  const [filtersOpen, toggleFilters] = useState(false);
  const stacks = useRef<HTMLElement>(null);
  const showBooks = () => stacks.current?.scrollIntoView({ block: 'start' });
  const applied = [f.level, f.style, f.genre, f.sort !== 'pick'].filter(Boolean).length;

  const change = (values: Partial<typeof f>) => {
    const next = { ...f, limit: 24, ...values };
    if (next.genre !== f.genre) {
      history.replaceState(history.state, '', '#/books' + (next.genre ? '/' + next.genre : ''));
    }
    set(next);
    if ('genre' in values && !filtersOpen) requestAnimationFrame(showBooks);
  };

  useEffect(() => {
    if (entry.y === undefined && (!subject || !f.genre)) return;
    const raf = requestAnimationFrame(() => entry.y !== undefined ? scrollStudy(entry.y) : showBooks());
    return () => cancelAnimationFrame(raf);
  }, []);

  const labels = [
    GENRES[f.genre as keyof typeof GENRES], f.level, STYLES[f.style as keyof typeof STYLES],
    f.sort === 'short' ? 'เรื่องสั้นก่อน' : f.sort === 'title' ? 'ชื่อ A–Z' : f.sort === 'level' ? 'ง่ายไปยาก' : '',
  ].filter(Boolean);

  const words = savedWords(p);
  const due = words.filter(w => w.due <= todayISO()).length;
  const known = knownWordCount(p);
  const visualPdfCount = BOOKS.filter(b => isVisualMagazine(b) && !isTextbookRef(b)).length;
  const warmupCount = BOOKS.filter(isMicroWarmup).length;
  const refCount = BOOKS.filter(isTextbookRef).length;

  const matchesShelf = (book: Book) => {
    const m = p.books?.[book.id];
    if (f.shelf === 'แนะนำ (ภาพก่อน)') return !isTextbookRef(book) && !isMicroWarmup(book);
    if (f.shelf === 'หนังสือภาพ') return !book.pdf && !isMicroWarmup(book);
    if (f.shelf === 'นิตยสาร & คู่มือภาพ') return isVisualMagazine(book) && !isTextbookRef(book);
    if (f.shelf === 'A1 วอร์มอัป 1 นาที') return isMicroWarmup(book);
    if (f.shelf === 'ตำราอ้างอิง BU') return isTextbookRef(book);
    if (f.shelf === 'เล่มโปรด') return !!m?.favorite;
    if (f.shelf === 'อ่านจบแล้ว') return !!m?.finished;
    return true;
  };

  const text = folded(f.q);
  const list = SHELF_ORDER.filter(b => matchesShelf(b) && (!f.level || f.level === b.level)
    && (!f.genre || b.category === f.genre) && (!f.style || b.style === f.style)
    && text.split(' ').every(q => folded([
      b.title, GENRES[b.category], b.category, b.hook, STYLES[b.style],
      b.pdf?.publisher, b.pdf?.term, b.level, 'PDF',
      b.category === 'english' ? 'เรียนภาษาอังกฤษ grammar ภาษาอังกฤษพื้นฐาน ไวยากรณ์' : '',
      b.category === 'money' ? 'การเงิน การออม ธุรกิจ finance financial เงิน' : '',
      b.category === 'service' ? 'ร้านอาหาร restaurant งานบริการ' : '',
      b.category === 'alaska' ? 'เดนาลี อลาสก้า denali alaska' : '',
    ].join(' ')).includes(q)));

  if (f.sort === 'short') list.sort((a, b) => a.pages - b.pages || a.words - b.words);
  else if (f.sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
  else if (f.sort === 'level') list.sort((a, b) => a.level.localeCompare(b.level) || a.words - b.words);

  const filtered = Boolean(f.genre || f.style || f.level || f.q || f.shelf !== defaults.shelf || f.sort !== 'pick');
  const openBook = (book: Book) => openFromList('/books', f, bookUrl(book.id));

  const shelfBadge = (shelf: (typeof shelves)[number]) => {
    if (shelf === 'หนังสือภาพ') return ' ' + (PICTURE_BOOKS.length - warmupCount);
    if (shelf === 'นิตยสาร & คู่มือภาพ') return ' ' + visualPdfCount;
    if (shelf === 'A1 วอร์มอัป 1 นาที') return ' ' + warmupCount;
    if (shelf === 'ตำราอ้างอิง BU') return ' ' + refCount;
    if (shelf === 'ทุกเล่ม') return ' ' + BOOKS.length;
    return '';
  };

  return (
    <div className="eb-library">
      <header className="library-intro">
        <div>
          <h1>ห้องสมุด<span>ภาษาอังกฤษ</span></h1>
          <p>
            {BOOKS.length} เล่ม · หนังสือภาพและนิตยสารนำก่อน
            <span>แตะปกแล้วอ่านทันที · เก็บศัพท์ Eng→Eng</span>
          </p>
          <div className="library-hero-tools">
            <button className="eb-tool" onClick={() => go(due ? '/words/review' : '/words')}>
              <Icon name="save" size={16} />
              {due ? `⚡ ทวนศัพท์ ${due} คำ` : 'สมุดคำศัพท์' + (words.length ? ` · ${words.length}` : '')}
            </button>
            {known > 0 && <span className="lib-known-pill">✨ รู้จักแล้ว {known} คำ</span>}
            <FocusAudioPill />
          </div>
        </div>
        <img
          className="library-pals"
          alt="พีทกับพั้นช์อ่านหนังสือด้วยกัน"
          src={asset('denali/reading-pals.webp')}
          width={1536}
          height={1024}
        />
      </header>

      <LoanShelf />

      {!filtered && (
        <div className="lib-curated">
          <CarouselSection
            kicker="🎨 Illustrated First · อ่านจบใน 3–5 นาที"
            title="หนังสือภาพอ่านเพลิน (มีเสียงอ่านทุกหน้า)"
            books={ILLUSTRATED_QUICK_PICKS}
            onOpen={openBook}
            onSeeAll={() => { change({ shelf: 'หนังสือภาพ' }); requestAnimationFrame(showBooks); }}
          />
          <CarouselSection
            kicker="🏔️ Denali & Work-and-Travel Pack"
            title="เดนาลี อะแลสกา งานบริการ & ชีวิตจริง"
            books={DENALI_PACK_BOOKS}
            onOpen={openBook}
            onSeeAll={() => { change({ shelf: 'นิตยสาร & คู่มือภาพ' }); requestAnimationFrame(showBooks); }}
          />
        </div>
      )}

      <section ref={stacks} aria-label="ค้นหาบนชั้นหนังสือ" className="stacks">
        <div className="stacks-head">
          <h2>เลือกจากชั้นหนังสือ</h2>
          <label className="stacks-search">
            <Icon name="search" size={19} />
            <input
              type="search"
              aria-label="ค้นหาหนังสือ"
              placeholder="ชื่อเรื่อง หมวด เดนาลี หรือระดับ A2–B2"
              value={f.q}
              onChange={e => change({ q: e.target.value, shelf: f.q ? f.shelf : 'ทุกเล่ม' })}
            />
          </label>
          <button
            className="eb-tool filter-switch"
            aria-expanded={filtersOpen}
            aria-controls="shelf-filters"
            onClick={() => toggleFilters(!filtersOpen)}
          >
            <Icon name="filter" size={18} />
            {filtersOpen ? 'ซ่อน' : <><span>หมวดและระดับ</span><span>ตัวกรอง</span></>}
            {applied > 0 && ' (' + applied + ')'}
          </button>
        </div>

        <div className="stacks-subjects" role="group" aria-label="เลือกหมวดยอดนิยม">
          {TOPIC_SHORTCUTS.map(({ key, label }) => (
            <button
              key={key}
              data-topic={key}
              aria-pressed={f.genre === key}
              onClick={() => change({ genre: f.genre === key ? '' : key, shelf: f.genre === key ? defaults.shelf : 'ทุกเล่ม' })}
            >
              <FieldArt name={collectionArt[key]} />
              <span>{label}</span>
              <small>{BOOKS.filter(b => b.category === key).length} เล่ม</small>
            </button>
          ))}
        </div>

        <div className="lib-rail" role="group" aria-label="ชั้นหนังสือ">
          {shelves.map(shelf => (
            <button
              key={shelf}
              aria-pressed={f.shelf === shelf}
              onClick={() => change({ shelf })}
            >
              {shelf === 'เล่มโปรด' && <Icon name="heart" size={15} />}
              {shelf}{shelfBadge(shelf)}
            </button>
          ))}
        </div>

        <div id="shelf-filters" className="stacks-filters" data-open={filtersOpen}>
          <select aria-label="หมวดหนังสือ" value={f.genre} onChange={e => change({ genre: e.target.value, shelf: e.target.value ? 'ทุกเล่ม' : f.shelf })}>
            <option value="">ทุกหมวด</option>
            {Object.entries(GENRES).map(([k, value]) => (
              <option key={k} value={k}>{value} ({BOOKS.filter(b => b.category === k).length})</option>
            ))}
          </select>
          <select aria-label="ระดับภาษา" value={f.level} onChange={e => change({ level: e.target.value })}>
            <option value="">ทุกระดับ</option>
            {['A1', 'A2', 'B1', 'B2', 'C1'].map(x => <option key={x}>{x}</option>)}
          </select>
          <select aria-label="สไตล์การเขียน" value={f.style} onChange={e => change({ style: e.target.value })}>
            <option value="">ทุกสไตล์</option>
            {Object.entries(STYLES).map(([k, value]) => <option key={k} value={k}>{value}</option>)}
          </select>
          <select aria-label="เรียงหนังสือ" value={f.sort} onChange={e => change({ sort: e.target.value })}>
            <option value="pick">แนะนำ (ภาพก่อน)</option>
            <option value="short">เรื่องสั้นก่อน</option>
            <option value="title">ชื่อ A–Z</option>
            <option value="level">ง่ายไปยาก</option>
          </select>
        </div>

        <div className="stacks-count">
          <small role="status">
            <b>{filtered ? 'พบ ' : 'แสดง '}{list.length} เล่ม</b>
            {labels.length ? ' · ' + labels.join(' · ') : ' · แตะปกเพื่ออ่านทันที'}
          </small>
          {filtered && (
            <button className="eb-link" onClick={() => change(defaults)}>
              <Icon name="close" size={16} /> ล้างตัวกรอง
            </button>
          )}
        </div>

        {list.length ? (
          <div className="cover-grid">
            {list.slice(0, f.limit).map((book, i) => (
              <ShelfBook book={book} key={book.id} eager={i < 6} open={() => openBook(book)} />
            ))}
          </div>
        ) : (
          <div className="eb-paper eb-empty">
            <Icon name="book" size={36} />
            <h2>{f.shelf === 'เล่มโปรด' ? 'ยังไม่มีเล่มโปรดที่ตรงกัน' : 'ไม่พบหนังสือในชั้นนี้'}</h2>
            <p>ลองเปลี่ยนคำค้น หรือเลือกดูจากทุกหมวด</p>
            <button className="eb-tool" onClick={() => change({ ...defaults, shelf: 'ทุกเล่ม' })}>ดูทุกเล่ม</button>
          </div>
        )}

        {list.length > f.limit && (
          <button className="sb-all" onClick={() => change({ limit: f.limit + 24 })}>
            ดูเพิ่มอีก {Math.min(list.length - f.limit, 24)} เล่ม ↓
          </button>
        )}
      </section>

      <details className="stacks-notes">
        <summary>ระดับภาษาและแหล่งที่มาของหนังสือเปิดทั้ง {BOOKS.length} เล่ม</summary>
        <p>หนังสือทุกเล่มเปิดอ่านได้ทันทีไม่จำกัดจำนวน หน้าที่อ่านและคำศัพท์ Eng→Eng บันทึกอัตโนมัติในบัญชีของคุณ</p>
        <p>ระดับ A1–C1 เป็นค่าประมาณจากคำศัพท์และโครงสร้างประโยค เพื่อให้เลือกอ่านได้เหมาะกับจังหวะของตัวเอง</p>
        <p>หนังสือภาพจาก <a href="https://github.com/global-asp/asp-source/tree/master/en" target="_blank" rel="noreferrer">African Storybook</a> · จัดหน้าใหม่พร้อมเสียงอ่านสำหรับ Early Bird · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a></p>
        <p>PDF เปิดจากผู้จัดทำ เช่น <a href="https://www.nps.gov/dena/" target="_blank" rel="noreferrer">NPS Denali</a> · <a href="https://science.nasa.gov/kids/earth/eo-kids/" target="_blank" rel="noreferrer">NASA EO Kids</a> · <a href="https://openlibrary.ecampusontario.ca/" target="_blank" rel="noreferrer">eCampusOntario</a> · <a href="https://www.consumerfinance.gov/" target="_blank" rel="noreferrer">CFPB</a> · <a href="https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself" target="_blank" rel="noreferrer">CCI</a></p>
        <a href={asset('books/catalog-all.csv')} download="Early-Bird-Library.csv">รายชื่อทั้ง {BOOKS.length} เล่มและแหล่งที่มา (CSV)</a>
      </details>
    </div>
  );
}
