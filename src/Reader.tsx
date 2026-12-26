import { StudyFocus } from './StudyFocus';
import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { asset, stopAll } from './audio';
import { useStore } from './store';
import { go, scrollStudy } from './ui';
import { bookFile, findBook, pdfUrl } from './bookCatalog';
import { bookUrl, cardKey, firstUnread, initialPage, GENRES, inkTokens, openPage, readPage, savedWords, saveWord, sentenceAt, STYLES, wordKey, type Book, type Edition } from './reading';
import { Icon } from './Icon';
import { Checkout, Cover, DeskNotice, Favorite, LoanStrip } from './BookControls';
import { useLoans } from './LoanDesk';
import type { Loan } from './loans';
const PdfSpread = lazy(() => import('./PdfSpread'));
import { Coach, Listen, ResponseBox } from './Response';
import { FocusSound } from './FocusSound';

type Selection = { word: string; sentence: string };
type Gloss = Record<string, string>;
let dictionary: Gloss | null = null;
let extra: Gloss | null = null;

async function getFile<T,>(path: string): Promise<T> {
  const r = await fetch(path);
  if (!r.ok) throw new Error('File unavailable');
  return r.json();
}

function WordPopup({ pick, meaning, book, page, close }: {
  pick: Selection; meaning: string; book: Book; page: number; close: () => void;
}) {
  const { p, update } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const saved = p.bookWords?.[cardKey(pick.word)];
  const exists = saved && 'word' in saved;
  const [custom, set] = useState('');
  const [edit, setEdit] = useState(false);
  const definition = edit ? custom.trim() : meaning;
  useEffect(() => {
    dispatchEvent(new Event('eb-listen')); stopAll();
    ref.current?.showModal();
    return () => stopAll();
  }, []);
  const hide = () => ref.current?.close();
  return <dialog ref={ref} className="eb-dialog" aria-labelledby="word-heading" onClose={close} onClick={e => {
    if (e.target === ref.current) hide();
  }}>
    <div>
      <div className="eb-between"><span className="eb-kicker">English → English</span>
        <button type="button" className="eb-close" aria-label="ปิดคำศัพท์" onClick={hide}>×</button></div>
      <div className="eb-actions"><h2 id="word-heading" lang="en">{pick.word}</h2><Listen line={pick.word} title="ฟังคำ" /></div>
      {meaning ? <p className="ink-meaning" lang="en">{meaning}</p> :
        <p role="status">ยังไม่มีคำนี้ในพจนานุกรม เขียนความหมายเองหรือถาม Mr.Pete ได้</p>}
      <blockquote lang="en">{pick.sentence}</blockquote>
      <Listen line={pick.sentence} title="ฟังทั้งประโยค" slow />
      {!exists && <button className="eb-link" onClick={() => { setEdit(!edit); if (!custom) set(meaning); }}>
        {edit ? 'ใช้ความหมายเดิม' : 'เขียนความหมายเอง'}</button>}
      {edit && !exists && <label className="eb-field">My definition
        <textarea lang="en" maxLength={180} rows={2} value={custom} onChange={e => set(e.target.value)} />
      </label>}
      <div className="eb-actions">
        {exists ? <><b role="status" className="eb-kicker">✓ อยู่ในสมุดแล้ว</b><button className="eb-tool" onClick={hide}>อ่านต่อ →</button></> :
          <button className="eb-primary" disabled={!/[A-Za-z]/.test(definition) || /[\u0E00-\u0E7F]/.test(definition)}
            onClick={() => update(pp => saveWord(pp, { ...pick, meaning: definition, book: book.id, page }))}>＋ เก็บคำนี้</button>}
        <button className="eb-link" onClick={() => go('/words')}>สมุดคำศัพท์</button>
      </div>
      <Coach mode="meaning" task={`Word: ${pick.word}\nSentence: ${pick.sentence}`} />
      <small>ความหมายสั้น ๆ ช่วยเดาคำ อาจไม่ตรงกับทุกบริบท</small>
    </div>
  </dialog>;
}

function Ink({ text, onWord }: { text: string; onWord: (pick: Selection) => void }) {
  const { p } = useStore();
  const [active, setActive] = useState(0);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => { setActive(0); btns.current = []; }, [text]);
  const matches = Array.from(text.matchAll(inkTokens));
  const total = matches.length;
  const onKey = (e: ReactKeyboardEvent<HTMLButtonElement>, idx: number) => {
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = Math.min(total - 1, idx + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = Math.max(0, idx - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = total - 1;
    if (next < 0 || next === idx) return;
    e.preventDefault();
    e.stopPropagation();
    setActive(next);
    btns.current[next]?.focus();
  };
  const parts: ReactNode[] = [];
  let end = 0;
  matches.forEach((match, idx) => {
    const index = match.index!;
    const word = match[0];
    const card = p.bookWords?.[cardKey(word)];
    parts.push(
      text.slice(end, index),
      <button
        key={index}
        ref={(el) => { btns.current[idx] = el; }}
        type="button"
        tabIndex={idx === Math.min(active, Math.max(0, total - 1)) ? 0 : -1}
        className={card && 'word' in card ? 'ink-saved' : ''}
        onFocus={() => setActive(idx)}
        onKeyDown={(e) => onKey(e, idx)}
        onClick={() => { setActive(idx); onWord({ word, sentence: sentenceAt(text, index) }); }}
      >
        {word}
      </button>,
    );
    end = index + word.length;
  });
  return <>{parts}{text.slice(end)}</>;
}

function Credits({ detail, book }: { detail: Edition; book: Book }) {
  return <details className="ink-credit"><summary>ผู้สร้างหนังสือ · {detail.author} · {book.words.toLocaleString()} คำ</summary>
    <p>เขียนโดย {detail.author} · ภาพโดย {detail.illustrator} {detail.other && ' · ' + detail.other}</p>
    <p>{detail.rights} · <a href={'https://github.com/global-asp/asp-source/blob/master/en/' + encodeURIComponent(detail.file)} target="_blank" rel="noreferrer">ต้นฉบับภาษาอังกฤษ</a>
      {' · '}<a href={`https://github.com/global-asp/asp-imagebank/tree/master/medium/${book.id}`} target="_blank" rel="noreferrer">ภาพประกอบ</a>
      {' · '}<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a></p>
    <p>Early Bird นำเรื่องและภาพของ African Storybook มาจัดหน้าใหม่ ปรับปก เพิ่มเสียงสังเคราะห์ คำถามและความหมายคำศัพท์ ระดับ {book.level} โดยประมาณ · เฉลี่ย {book.sentence} คำต่อประโยค</p>
  </details>;
}

function Missing({ retry }: { retry?: () => void }) {
  return <div className="eb-paper eb-empty"><h2>{retry ? 'ยังโหลดหนังสือไม่ได้' : 'ไม่พบหนังสือเล่มนี้'}</h2>
    {retry && <button className="eb-primary" onClick={retry}>ลองอีกครั้ง</button>}
    <button className="eb-tool" onClick={() => go('/books')}>กลับห้องสมุด</button></div>;
}

export function Reader({ id, start }: { id: string; start?: string }) {
  const book = findBook(id);
  const { loans, status } = useLoans();
  const loan = loans.find(l => l.book === id);
  if (!book) return <Missing />;
  if (status === 'loading' || status === 'error') return <section className="eb-paper eb-empty">
    <DeskNotice/><button className="eb-link" onClick={() => go('/books')}>กลับห้องสมุด</button></section>;
  if (!loan) return <Checkout book={book} preview={!book.pdf && <PictureBook book={book} preview />} />;
  if (book.pdf) return <OpenBook key={id} book={book} loan={loan} start={Number(start)} />;
  return <PictureBook key={id} book={book} loan={loan} start={start} />;
}

function PictureBook({ book, start, loan, preview }: { book:Book; start?:string; loan?:Loan; preview?:boolean }) {
  const id = book.id;
  const [detail, set] = useState<Edition>();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!book) return;
    let live = true;
    getFile<Edition>(bookFile(id, 'pages.json')).then(d => {
      if (d.id !== id || d.pages.length !== book.pages) throw new Error();
      if (live) set(d);
    }).catch(() => live && fail(true));
    return () => { live = false; };
  }, [book, attempt, id]);
  if (!book) return <Missing />;
  if (failed) return <Missing retry={() => { fail(false); retry(attempt + 1); }} />;
  if (!detail) return <p role="status" className="center pad">กำลังเปิด {book.title}…</p>;
  return <OpenBook book={book} detail={detail} start={preview ? 1 : Number(start)} loan={loan} preview={preview} />;
}

function OpenBook({ book, detail, start, loan, preview }: { book: Book; detail?: Edition; start: number; loan?:Loan; preview?:boolean }) {
  const { p, update, s, setSettings } = useStore();
  const { id, pages } = book;
  const mark = p.books?.[id];
  const [page, setPage] = useState(() => initialPage(book, mark, start));
  const [pick, setPick] = useState<Selection>();
  const [gloss, setGloss] = useState(dictionary);
  const [end, setEnd] = useState(false);
  const [blind, setBlind] = useState(false);
  const [broken, setBroken] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const [pdfReady, setReady] = useState(0);
  const [more, setMore] = useState(extra);
  const text = detail?.pages[page - 1] ?? '';
  const count = mark?.read.length ?? 0;
  const words = savedWords(p);
  const mine = words.filter(w => w.book === id);
  const total = pages;
  const scale = s.readingSize ?? 1;
  const sound = `books/${id}/${page}.webm`;
  useEffect(() => {
    if (preview) return;
    scrollStudy(0);
    top.current?.focus({ preventScroll:true });
  }, [id, preview]);
  useEffect(() => {
    if (book.pdf && !extra) getFile<Gloss>(asset('books/english-plus.json')).then(d => { extra = d; setMore(d); }).catch(() => {});
    if (dictionary) return;
    getFile<Gloss>(asset('books/meanings.json')).then(d => { dictionary = d; setGloss(d); }).catch(() => {});
  }, [page]);
  useEffect(() => {
    // Loading a cover alone should not add a book to the learner's reading history.
    if (!preview && (page > 1 || mark?.at) && (!book.pdf || pdfReady === page)) update(pp => openPage(pp, id, page));
    return () => stopAll();
  }, [page, id, preview, pdfReady]);

  const move = (n: number) => {
    stopAll(); setPick(undefined); setEnd(false); setBroken(false);
    if (n > 0 && n <= total) {
      setPage(n);
      // Keep deep links in step with the visible page without adding a Back entry per page.
      if (Number.isInteger(start)) history.replaceState(history.state, '', '#' + bookUrl(id, n));
    }
    scrollStudy(0);
    top.current?.focus({ preventScroll: true });
  };
  const next = () => {
    if (preview || (book.pdf && pdfReady !== page)) return;
    const missing = firstUnread({ page, at: 0, read: [...(mark?.read ?? []), page] }, pages);
    update(pp => readPage(pp, book, page));
    if (page < pages) move(page + 1);
    else if (missing) move(missing);
    else { stopAll(); setEnd(true); scrollStudy(); }
  };
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.defaultPrevented || pick || preview || end || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('input,select,textarea,dialog,.ink-line')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      if (e.key === 'ArrowLeft' && page > 1) { e.preventDefault(); move(page - 1); }
    };
    addEventListener('keydown', keys);
    return () => removeEventListener('keydown', keys);
  });
  const missing = firstUnread({ page, at: 0, read: [...(mark?.read ?? []), page] }, pages);
  const definition = pick && wordKey(pick.word);
  const meaning = definition && book.pdf?.term === definition ? book.pdf.meaning :
    definition ? detail?.senses?.[page]?.[definition] ?? (book.pdf ? more?.[definition] : undefined) ?? gloss?.[definition] : '';
  const typeSize = <div className="ink-size">
    <button className="eb-link" disabled={scale <= 0.85} onClick={() => setSettings({ readingSize: +(scale - 0.15).toFixed(2) })} aria-label="ย่อตัวอักษร">A−</button>
    <button className="eb-link" disabled={scale >= 1.45} onClick={() => setSettings({ readingSize: +(scale + 0.15).toFixed(2) })} aria-label="ขยายตัวอักษร">A+</button>
  </div>;
  const renderText = (s:string) => <Ink text={s} onWord={word=>setPick(word.sentence === book.pdf?.term ? { ...word,sentence:book.hook } : word)} />;
  return <div className="eb-reader" data-preview={preview || undefined} tabIndex={-1} ref={top}>
    {!preview && <><header className="eb-between ink-bar">
      <button className="eb-link" onClick={() => go('/books')}>← ห้องสมุด</button>
      <div className="eb-actions"><FocusSound /><button className="eb-tool" onClick={() => go('/words')}>ศัพท์ {words.length}</button>
        <StudyFocus/></div>
    </header>
    <div className="ink-heading">
      <div><span className="eb-kicker">{book.level} · {GENRES[book.category]} · {STYLES[book.style]}</span>
        <h1 lang="en">{book.title}</h1></div>
      <Favorite book={book} />
    </div>
    {loan && <LoanStrip loan={loan}/>}</>}
    {end ? <section className="eb-paper ink-done">
      <span className="eb-kicker">✓ อ่านจบ {pages} หน้า · เก็บ {mine.length} คำ</span>
      <h2>ลองเล่าโดยไม่เปิดหนังสือ</h2>
      <p className="ink-question" lang="en">{book.question}</p>
      <Listen line={book.question} title="ฟังคำถาม" />
      <ResponseBox id={'retell-' + id} label={book.title} task={book.question} example={book.answer} hint={mine.length ? 'Try using ' + mine[0].word + ' in your answer.' : 'Think about who was there and what happened.'} />
      <div className="eb-actions"><button className="eb-tool" onClick={() => move(1)}>อ่านอีกครั้ง</button>
        <button className="eb-tool" onClick={() => go('/words')}>ทวนคำศัพท์</button>
        <button className="eb-tool" onClick={() => go('/shift')}>ลองตอบลูกค้า</button></div>
    </section> : <>
      {book.pdf?.start && <nav className="read-start" aria-label="ทางลัดในหนังสือ">
        {page === book.pdf.start
          ? <span><Icon name="save" size={16} /> หน้าแนะนำ {page} · <b lang="en">{book.pdf.term}</b></span>
          : <button className="eb-link" onClick={() => move(book.pdf!.start!)}>หน้าแนะนำ {book.pdf.start}</button>}
        {page > 1 && <button className="eb-link" onClick={() => move(1)}>ดูหน้าปก</button>}
      </nav>}
      {book.pdf ? <Suspense fallback={<div className="pad center" role="status">เปิดตัวอ่าน PDF…</div>}>
        <PdfSpread book={book} page={page} scale={scale} onReady={setReady} renderText={renderText} changeSize={typeSize} />
      </Suspense> : <div className="ink-spread eb-paper">
        <div className="ink-art">{broken && preview ? <Cover book={book} /> : broken ? <a href={pdfUrl(id)} target="_blank" rel="noreferrer">ดูภาพใน PDF ↗</a> :
          <img key={page} src={bookFile(id, page + '.jpg')} alt={`${book.title} · ภาพประกอบหน้า ${page}`} onError={() => setBroken(true)} />}</div>
        <div className="ink-right">
          <div className="ink-tools">
            <Listen key={sound} line={text} src={sound} title="ฟังหน้านี้" />
            <Listen key={'slow-' + sound} line={text} src={sound} slow />
            <button className="eb-link" aria-pressed={blind} onClick={() => setBlind(!blind)}>{blind ? 'ดูข้อความ' : 'ซ่อนข้อความ'}</button>
          </div>
          {blind ? <button className="ink-blind" onClick={() => setBlind(false)}>ฟังแล้วลองนึกคำที่ได้ยิน<br /><b>แตะเพื่อดูข้อความ</b></button> :
            <p lang="en" key={page} className="ink-line" style={{ fontSize: `calc(${scale} * clamp(${text.length > 280 ? 18 : 21}px, 2.4vw, ${text.length > 280 ? 21 : 29}px))` }}>
              <Ink text={text} onWord={setPick} />
            </p>}
          <div className="eb-between ink-type"><small>แตะคำเพื่อดูความหมายภาษาอังกฤษ</small>{typeSize}</div>
        </div>
      </div>}
      {!preview && <><nav className="ink-nav" aria-label="เปลี่ยนหน้า">
        <button className="eb-tool" disabled={page === 1} onClick={() => move(page - 1)}>← ก่อนหน้า</button>
        <select aria-label="ไปที่หน้า" value={page} onChange={e => move(+e.target.value)}>{Array.from({length:total},(_, i) =>
          <option value={i + 1} key={i}>{i + 1} / {total}{mark?.read.includes(i + 1) ? ' ✓' : ''}</option>)}</select>
        <button className="eb-primary" disabled={!!book.pdf && pdfReady !== page} onClick={next}>{page === total ? missing ? 'หน้าที่ข้าม' : 'อ่านจบ' : 'ถัดไป'} →</button>
      </nav>
      <progress aria-label="หน้าที่อ่านแล้ว" max={pages} value={count} />
      <div className="eb-between ink-bottom"><small role="status">อ่านแล้ว {count} จาก {pages} หน้า · เก็บ {mine.length} คำ</small>
        <a className="eb-link" href={pdfUrl(id) + '#page=' + (page + (book.pdf ? 0 : 1))} target="_blank" rel="noreferrer">เปิด PDF ↗</a></div></>}
    </>}
    {detail && <Credits book={book} detail={detail} />}
    {book.pdf && <details className="ink-credit"><summary>{book.pdf.publisher} · ที่มาและพจนานุกรม</summary>
      <p>เอกสารภาษาอังกฤษจาก <a href={book.pdf.url} target="_blank" rel="noreferrer">{book.pdf.publisher}</a> · ระดับโดยประมาณ {book.level} · ประมาณ {book.words.toLocaleString()} คำ · ตัวอย่างและคำถามฝึกเขียนโดย Early Bird</p>
      <p>คำอธิบายบางส่วนคัดเลือกจาก <a href="https://en-word.net/" target="_blank" rel="noreferrer">Open English Wordnet 2025</a> โดย Open English Wordnet Community และเพิ่มเติมรูปคำ · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
    </details>}
    {pick && <WordPopup pick={pick} meaning={typeof meaning === 'string' ? meaning : ''} page={page} book={book} close={() => setPick(undefined)} />}
  </div>;
}
