import { LocalEdition } from './LocalEdition';
import { BookPractice } from './BookPractice';
import { useLoans } from './LoanDesk';
import { StudyFocus } from './StudyFocus';
import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react';
import { asset, sfx, speak, stopAll } from './audio';
import { useStore } from './store';
import { go, scrollStudy } from './ui';
import { bookFile, findBook, needsPublisherReader, pdfUrl, relatedEditions } from './bookCatalog';
import {
  bookUrl, cardKey, firstUnread, initialPage, GENRES, inkTokens, knownWordCount,
  openPage, readPage, savedWords, saveWord, sentenceAt, STYLES, wordFamiliarity, wordKey,
  type Book, type Edition, type Familiarity,
} from './reading';
import { Icon } from './Icon';
import { Cover, Favorite, LoanStatus } from './BookControls';
const PdfSpread = lazy(() => import('./PdfSpread'));
import { Coach, Listen, ResponseBox } from './Response';
import { Companion } from './Companion';

type Selection = { word: string; sentence: string; page?: number };
type Gloss = Record<string, string>;
let dictionary: Gloss | null = null;
let extra: Gloss | null = null;

async function getFile<T>(path: string): Promise<T> {
  const r = await fetch(path);
  if (!r.ok) throw new Error('File unavailable');
  return r.json();
}

const FAM_LABEL: Record<Familiarity, string> = {
  unseen: 'คำใหม่',
  new: 'เพิ่งเก็บ · Stage 0',
  learning: 'กำลังจำ · Stage 1–2',
  familiar: 'คุ้นแล้ว · Stage 3',
  known: 'จำแม่น · Mastered',
};

/** Lemmatize basic English inflections when an exact dictionary headword isn't found. */
function lookupGloss(raw: string, sources: (Gloss | null | undefined)[]): string {
  const key = wordKey(raw).replace(/'s$/, '');
  const candidates = [...new Set([wordKey(raw), key])];
  if (key.endsWith('ies') && key.length > 4) candidates.push(key.slice(0, -3) + 'y');
  if (key.endsWith('ied') && key.length > 4) candidates.push(key.slice(0, -3) + 'y');
  if (key.endsWith('es') && key.length > 3) candidates.push(key.slice(0, -2), key.slice(0, -1));
  if (key.endsWith('s') && key.length > 3 && !key.endsWith('ss')) candidates.push(key.slice(0, -1));
  if (key.endsWith('ed') && key.length > 4) {
    const stem = key.slice(0, -2);
    candidates.push(stem, stem + 'e');
    if (stem.length > 2 && stem.at(-1) === stem.at(-2)) candidates.push(stem.slice(0, -1));
  }
  if (key.endsWith('ing') && key.length > 5) {
    const stem = key.slice(0, -3);
    candidates.push(stem, stem + 'e');
    if (stem.length > 2 && stem.at(-1) === stem.at(-2)) candidates.push(stem.slice(0, -1));
  }
  if (key.endsWith('ly') && key.length > 4) candidates.push(key.slice(0, -2));
  for (const cand of candidates) {
    for (const src of sources) {
      if (src && Object.hasOwn(src, cand) && typeof src[cand] === 'string') return src[cand];
    }
  }
  return '';
}

/** Non-blocking floating Eng→Eng popover (never dims/freezes the reading spread). */
function WordPopover({ pick, meaning, book, page, close }: {
  pick: Selection; meaning: string; book: Book; page: number; close: () => void;
}) {
  const { p, update } = useStore();
  const card = p.bookWords?.[cardKey(pick.word)];
  const exists = !!card && 'word' in card;
  const fam = wordFamiliarity(card);
  const [custom, setCustom] = useState('');
  const [edit, setEdit] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const definition = edit ? custom.trim() : meaning;

  useEffect(() => {
    setEdit(false);
    setCustom('');
    setJustSaved(false);
  }, [pick.word, pick.sentence]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [close]);

  const canSave = /[A-Za-z]/.test(definition) && !/[\u0E00-\u0E7F]/.test(definition);
  const handleSave = () => {
    if (!canSave) return;
    update(pp => saveWord(pp, { ...pick, meaning: definition, book: book.id, page }));
    sfx('ok');
    setJustSaved(true);
  };

  return (
    <aside className="eb-word-popover" role="region" aria-label={`ความหมายของ ${pick.word}`}>
      <div className="eb-word-pop-head">
        <div className="eb-word-pop-title">
          <span className="eb-kicker">English → English</span>
          <span className="eb-fam-pill" data-fam={fam}>{FAM_LABEL[fam]}</span>
        </div>
        <button type="button" className="eb-close" aria-label="ปิดคำศัพท์" onClick={close}>×</button>
      </div>

      <div className="eb-word-pop-main">
        <h2 lang="en">{pick.word}</h2>
        <div className="eb-actions">
          <Listen line={pick.word} title="ฟังคำ" />
          <Listen line={pick.sentence} title="ฟังประโยค" slow />
        </div>
      </div>

      {meaning ? (
        <p className="ink-meaning" lang="en">{meaning}</p>
      ) : (
        <p className="eb-word-missing" role="status">
          ยังไม่มีคำนี้ในพจนานุกรมในเครื่อง — กดถามความหมาย Eng→Eng จาก AI ด้านล่างหรือเขียนเองได้เลย
        </p>
      )}

      <blockquote className="eb-word-quote" lang="en">{pick.sentence}</blockquote>

      {!exists && (
        <div className="eb-word-pop-edit">
          <button type="button" className="eb-link" onClick={() => { setEdit(!edit); if (!custom) setCustom(meaning); }}>
            {edit ? 'ใช้ความหมายเดิม' : '✏️ เขียนความหมาย Eng→Eng เอง'}
          </button>
          {edit && (
            <label className="eb-field">
              My Eng→Eng definition
              <textarea
                lang="en"
                maxLength={180}
                rows={2}
                placeholder="Explain this word in simple English…"
                value={custom}
                onChange={e => setCustom(e.target.value)}
              />
            </label>
          )}
        </div>
      )}

      <div className="eb-actions eb-word-pop-actions">
        {exists ? (
          <>
            <b role="status" className="eb-kicker">✓ {justSaved ? 'บันทึกพร้อมประโยคหน้านี้แล้ว!' : 'อยู่ในสมุดคำศัพท์แล้ว'}</b>
            <button type="button" className="eb-tool" onClick={close}>อ่านต่อ →</button>
          </>
        ) : (
          <button type="button" className="eb-primary" disabled={!canSave} onClick={handleSave}>
            เก็บคำพร้อมประโยค
          </button>
        )}
        <button type="button" className="eb-link" onClick={() => go('/words')}>สมุดคำศัพท์</button>
      </div>

      <Coach
        key={pick.word + ':' + page}
        mode="meaning"
        task={`Explain the English word "${pick.word}" in 1-2 short, simple English sentences (English->English only, no Thai) for this exact context, plus 1 fresh everyday example.\nContext sentence: ${pick.sentence}`}
      />
    </aside>
  );
}

function Ink({ text, onWord }: { text: string; onWord: (pick: Selection) => void }) {
  const { p } = useStore();
  const [active, setActive] = useState(0);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => { setActive(0); }, [text]);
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
    const fam = wordFamiliarity(card);
    const before = text.slice(end, index);
    const lead = before.match(/[“‘(]+$/)?.[0] ?? '';
    const tail = text.slice(index + word.length).match(/^[.,!?…”’:)]+/)?.[0] ?? '';
    parts.push(
      before.slice(0, before.length - lead.length),
      <span key={index} className="ink-token">{lead}<button
        ref={el => { btns.current[idx] = el; }}
        type="button"
        tabIndex={idx === Math.min(active, Math.max(0, total - 1)) ? 0 : -1}
        className={fam !== 'unseen' ? 'ink-saved' : ''}
        data-fam={fam}
        onFocus={() => setActive(idx)}
        onKeyDown={e => onKey(e, idx)}
        onClick={() => { setActive(idx); onWord({ word, sentence: sentenceAt(text, index) }); }}
      >
        {word}
      </button>{tail}</span>,
    );
    end = index + word.length + tail.length;
  });
  return <>{parts}{text.slice(end)}</>;
}

function Credits({ detail, book }: { detail: Edition; book: Book }) {
  if (book.original) return <details className="ink-credit">
    <summary>Denali Stories · Early Bird · {book.words} คำ</summary>
    <p>เรื่องแต่งสำหรับฝึกภาษาอังกฤษโดย Early Bird · ภาพประกอบสร้างด้วย AI · เสียงอ่านจาก Kokoro</p>
    <p>ระดับ {book.level} โดยประมาณ · เฉลี่ย {book.sentence} คำต่อประโยค · ใน PDF มีหน้าฝึกพูดพร้อมเฉลยท้ายเรื่อง</p>
    <a href={pdfUrl(book.id)} download>ดาวน์โหลด PDF พร้อมแบบฝึกหัด</a>
  </details>;
  return (
    <details className="ink-credit">
      <summary>ผู้สร้างหนังสือ · {detail.author} · {book.words.toLocaleString()} คำ</summary>
      <p>เขียนโดย {detail.author} · ภาพโดย {detail.illustrator} {detail.other && ' · ' + detail.other}</p>
      <p>
        {detail.rights} · <a href={'https://github.com/global-asp/asp-source/blob/master/en/' + encodeURIComponent(detail.file)} target="_blank" rel="noreferrer">ต้นฉบับภาษาอังกฤษ</a>
        {' · '}<a href={`https://github.com/global-asp/asp-imagebank/tree/master/medium/${book.id}`} target="_blank" rel="noreferrer">ภาพประกอบ</a>
        {' · '}<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>
      </p>
      <p>Early Bird นำเรื่องและภาพของ African Storybook มาจัดหน้าใหม่ เพิ่มเสียงอ่าน คำถามและความหมาย Eng→Eng ระดับ {book.level} โดยประมาณ · เฉลี่ย {book.sentence} คำต่อประโยค</p>
    </details>
  );
}

function Missing({ retry }: { retry?: () => void }) {
  return (
    <div className="eb-paper eb-empty">
      <h2>{retry ? 'ยังโหลดหนังสือไม่ได้' : 'ไม่พบหนังสือเล่มนี้'}</h2>
      {retry && <button className="eb-primary" onClick={retry}>ลองอีกครั้ง</button>}
      <button className="eb-tool" onClick={() => go('/books')}>กลับห้องสมุด</button>
    </div>
  );
}

/** Reading and borrowing are independent. */
export function Reader({ id, start }: { id: string; start?: string }) {
  const book = findBook(id);
  if (!book) return <Missing />;
  if (book.pdf) return <OpenBook key={id} book={book} start={Number(start)} />;
  return <PictureBook key={id} book={book} start={start} />;
}

function PictureBook({ book, start, preview }: { book: Book; start?: string; preview?: boolean }) {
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
  return <OpenBook book={book} detail={detail} start={preview ? 1 : Number(start)} preview={preview} />;
}

function OpenBook({ book, detail, start, preview }: { book: Book; detail?: Edition; start: number; preview?: boolean }) {
  const { p, update, s, setSettings } = useStore();
  const { id, pages } = book;
  const mark = p.books?.[id];
  const [page, setPage] = useState(() => initialPage(book, mark, start));
  const [pick, setPick] = useState<Selection>();
  const [gloss, setGloss] = useState(dictionary);
  const [more, setMore] = useState(extra);
  const [end, setEnd] = useState(false);
  const [blind, setBlind] = useState(false);
  const [broken, setBroken] = useState(false);
  const [autoNext, setAutoNext] = useState(false);
  const [scrollMode, setScrollMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [readError, setReadError] = useState(false);
  const [pdfReady, setReady] = useState(0);
  const [localCopy, setLocalCopy] = useState<File>();
  const top = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const autoRun = useRef(0);

  const openCopy = (file: File) => {
    stopAll();
    setReady(0);
    setLocalCopy(file);
    scrollStudy(0);
    top.current?.focus({preventScroll:true});
  };
  const text = detail?.pages[page - 1] ?? '';
  const count = mark?.read.length ?? 0;
  const words = savedWords(p);
  const known = knownWordCount(p);
  const editions = relatedEditions(book);
  const { member } = useLoans();
  const external = !localCopy && needsPublisherReader(book) && (!member || member === 'guest');
  const mine = words.filter(w => w.book === id);
  const total = pages;
  const scale = s.readingSize ?? 1;
  const sound = `books/${id}/${page}.webm`;

  useEffect(() => {
    if (preview) return;
    scrollStudy(0);
    top.current?.focus({ preventScroll: true });
  }, [id, preview]);

  // Load BOTH dictionaries for ALL books (picture books + PDFs) so Eng→Eng coverage is maximal.
  useEffect(() => {
    if (!dictionary) {
      getFile<Gloss>(asset('books/meanings.json')).then(d => { dictionary = d; setGloss(d); }).catch(() => {});
    }
    if (!extra) {
      getFile<Gloss>(asset('books/english-plus.json')).then(d => { extra = d; setMore(d); }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!settingsOpen) return;
    const onDown = (e: PointerEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) setSettingsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSettingsOpen(false); };
    addEventListener('pointerdown', onDown);
    addEventListener('keydown', onKey);
    return () => { removeEventListener('pointerdown', onDown); removeEventListener('keydown', onKey); };
  }, [settingsOpen]);

  useEffect(() => {
    if (!preview && (page > 1 || mark?.at) && (!book.pdf || pdfReady === page)) update(pp => openPage(pp, id, page));
  }, [page, id, preview, pdfReady]);
  useEffect(() => () => { autoRun.current++; stopAll(); }, [page,id]);

  const move = (n: number) => {
    autoRun.current++;
    setAutoPlaying(false);
    stopAll(); setPick(undefined); setEnd(false); setBroken(false);
    if (n > 0 && n <= total) {
      setPage(n);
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
    else { stopAll(); setAutoPlaying(false); setEnd(true); scrollStudy(); }
  };

  // A stopped or unavailable recording never earns reading credit or advances the page.
  useEffect(() => {
    if (!autoNext || !autoPlaying || book.pdf || !detail || end || scrollMode || pick) return;
    const runId = ++autoRun.current;
    const line = detail.pages[page - 1] ?? '';
    const src = `books/${id}/${page}.webm`;
    let finished = false;
    let timer = 0;
    setReadError(false);
    void speak(line, 'will', { src,
      onEnded: () => { finished = true; },
      onUnavailable: () => { if (autoRun.current === runId) setReadError(true); },
    }).then(() => {
      if (autoRun.current !== runId) return;
      if (!finished) { setAutoPlaying(false); return; }
      timer = window.setTimeout(() => {
        if (autoRun.current !== runId) return;
        if (page === pages) { next(); return; }
        update(pp => readPage(pp, book, page));
        setBroken(false);
        setPage(page + 1);
        if (Number.isInteger(start)) history.replaceState(history.state, '', '#' + bookUrl(id, page + 1));
      }, 700);
    });
    return () => { autoRun.current++; window.clearTimeout(timer); stopAll(); };
  }, [autoNext, autoPlaying, page, book.pdf, detail, end, scrollMode, pick]);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.defaultPrevented || external || pick || preview || end || scrollMode || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('input,select,textarea,dialog,.ink-line')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      if (e.key === 'ArrowLeft' && page > 1) { e.preventDefault(); move(page - 1); }
    };
    addEventListener('keydown', keys);
    return () => removeEventListener('keydown', keys);
  });

  const onSwipe = (dir: -1 | 1) => {
    if (dir === 1) next();
    else if (page > 1) move(page - 1);
  };

  const onSpreadTouchStart = (e: ReactTouchEvent) => {
    if (e.touches.length !== 1 || scrollMode) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onSpreadTouchEnd = (e: ReactTouchEvent) => {
    if (!touchStart.current || scrollMode) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      onSwipe(dx < 0 ? 1 : -1);
    }
  };

  const missing = firstUnread({ page, at: 0, read: [...(mark?.read ?? []), page] }, pages);
  const pickedPage = pick?.page ?? page;
  const definitionKey = pick && wordKey(pick.word);
  const meaning = pick
    ? (book.pdf && book.pdf.term === definitionKey
      ? book.pdf.meaning
      : lookupGloss(pick.word, [detail?.senses?.[pickedPage], gloss, more]))
    : '';

  const typeSize = (
    <div className="ink-size">
      <button type="button" className="eb-link" disabled={scale <= 0.85} onClick={() => setSettings({ readingSize: +(scale - 0.15).toFixed(2) })} aria-label="ย่อตัวอักษร">A−</button>
      <button type="button" className="eb-link" disabled={scale >= 1.45} onClick={() => setSettings({ readingSize: +(scale + 0.15).toFixed(2) })} aria-label="ขยายตัวอักษร">A+</button>
    </div>
  );

  const renderText = (sText: string) => (
    <Ink text={sText} onWord={word => setPick(word.sentence === book.pdf?.term ? { ...word, sentence: book.hook } : word)} />
  );

  const pct = Math.min(100, Math.round((Math.max(count, page) / Math.max(1, pages)) * 100));

  return (
    <div className={'eb-reader' + (pick ? ' has-popover' : '')} data-preview={preview || undefined} tabIndex={-1} ref={top}>
      {!preview && (
        <>
          <header className="reader-studio-bar">
            <button type="button" className="eb-link reader-back" aria-label={history.state?.ebBack==='/' ? 'กลับชั้นหนังสือวันนี้' : 'กลับห้องสมุด'} onClick={() => go(history.state?.ebBack==='/' ? '/' : '/books')}>
              ← <span className="reader-back-label">{history.state?.ebBack==='/' ? 'ชั้นหนังสือ' : 'ห้องสมุด'}</span>
            </button>
            <div className="reader-studio-title">
              <strong lang="en">{book.title}</strong>
              <small>
                {book.level} · หน้า {page}/{pages} · รู้จัก {known} คำ
              </small>
            </div>
            <div className="reader-studio-tools">
              <div className="reader-settings-wrap" ref={settingsRef}>
                <button
                  type="button"
                  className="eb-tool reader-gear-btn"
                  aria-expanded={settingsOpen}
                  aria-haspopup="dialog"
                  title="ตั้งค่าการอ่าน"
                  onClick={() => setSettingsOpen(v => !v)}
                >
                  Aa ▾
                </button>
                {settingsOpen && (
                  <div className="reader-settings-sheet" role="dialog" aria-label="ตั้งค่าการอ่าน">
                    <div className="reader-set-row">
                      <span>ขนาดตัวอักษร</span>
                      {typeSize}
                    </div>
                    {!book.pdf && (
                      <>
                        <label className="reader-set-check">
                          <input
                            type="checkbox"
                            checked={autoNext}
                            onChange={e => {
                              const on = e.target.checked;
                              setAutoNext(on);
                              if (!on) { setAutoPlaying(false); stopAll(); }
                            }}
                          />
                          <span>ฟังจบแล้วพลิกหน้าอัตโนมัติ</span>
                        </label>
                        <label className="reader-set-check">
                          <input
                            type="checkbox"
                            checked={scrollMode}
                            onChange={e => {
                              setScrollMode(e.target.checked);
                              setAutoPlaying(false);
                              stopAll();
                            }}
                          />
                          <span>เลื่อนอ่านต่อเนื่อง</span>
                        </label>
                      </>
                    )}
                    <div className="reader-set-row">
                      <span>โหมดโฟกัส</span>
                      <StudyFocus compact />
                    </div>
                    <div className="reader-set-row">
                      <span>สมุดศัพท์ ({words.length} คำ)</span>
                      <button type="button" className="eb-link" onClick={() => go('/words')}>เปิดสมุด ↗</button>
                    </div>
                    <div className="reader-set-row">
                      <span>เล่มโปรด</span>
                      <Favorite book={book} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>
          <div className="reader-thin-progress" aria-hidden="true">
            <i style={{ width: `${pct}%` }} />
          </div>
        </>
      )}

      {readError && autoNext && <p role="alert">เล่นเสียงหน้านี้ไม่ได้ ลองกดฟังอีกครั้งหรือพลิกหน้าเอง</p>}
      {end ? (
        <section className="eb-paper ink-done">
          <Companion pose="win" size={118}/>
          <span className="eb-kicker">✓ อ่านจบ {pages} หน้า · เก็บ {mine.length} คำ · รู้จักแล้ว {known} คำ</span>
          <h2>ลองเล่าโดยไม่เปิดหนังสือ</h2>
          <p className="ink-question" lang="en">{book.question}</p>
          <Listen line={book.question} src={book.original ? "books/" + id + "/question.webm" : undefined} title="ฟังคำถาม" />
          <ResponseBox
            id={'retell-' + id}
            label={book.title}
            task={book.question}
            example={book.answer}
            sound={book.original ? "books/" + id + "/answer.webm" : undefined}
            hint={mine.length ? 'Try using ' + mine[0].word + ' in your answer.' : 'Think about who was there and what happened.'}
          />
          {detail?.phrase && <section className="folio-say">
            <h3>ลองพูดในสถานการณ์ใหม่</h3>
            <strong lang="en">{detail.phrase}</strong>
            <p lang="en">{detail.meaning}</p>
            <Listen line={detail.phrase} src={'books/' + id + '/phrase.webm'} title="ฟังแล้วพูดตาม"/>
            <p lang="en"><b>Your turn</b> · {detail.practice}</p>
          </section>}
          <div className="eb-actions">
            <button className="eb-tool" onClick={() => move(1)}>อ่านอีกครั้ง</button>
            <button className="eb-tool" onClick={() => go('/words/review')}>ทวนคำศัพท์</button>
            <button className="eb-tool" onClick={() => go('/books')}>เลือกเล่มต่อไป →</button>
          </div>
        </section>
      ) : (
        <>
          {book.pdf?.year && <small className="edition-year">เอกสารปี {book.pdf.year} · ใช้ฝึกภาษา ข้อมูลบริการและราคาอาจเปลี่ยนไปแล้ว</small>}
          {book.pdf?.start && !external && (
            <nav className="read-start" aria-label="ทางลัดในหนังสือ">
              {page === book.pdf.start
                ? <span><Icon name="save" size={16} /> หน้าแนะนำ {page} · <b lang="en">{book.pdf.term}</b></span>
                : <button className="eb-link" onClick={() => move(book.pdf?.start ?? 1)}>ข้ามไปหน้าแนะนำ {book.pdf.start}</button>}
              {page > 1 && <button className="eb-link" onClick={() => move(1)}>ดูหน้าปก</button>}
            </nav>
          )}

          {book.pdf && external ? (
            <section className="publisher-room">
              <div className="publisher-intro camp-paper">
                <span className="camp-book"><Cover book={book} eager/></span>
                <div>
                  <small>{book.pdf.publisher} · {pages} หน้า</small>
                  <h2 lang="en">{book.title}</h2>
                  <p>เปิดอ่านฟรีที่เว็บไซต์ผู้จัดทำ หรือเข้าสู่ระบบเพื่ออ่านทีละหน้าและแตะคำศัพท์ใน Early Bird</p>
                  <div className="eb-actions">
                    <a className="eb-primary" href={book.pdf.url + '#page=' + page} target="_blank" rel="noreferrer">เปิด PDF หน้า {page} ↗</a>
                    <button className="camp-link" onClick={()=>go('/account/books/'+id)}>เข้าสู่ระบบ</button>
                  </div>
                </div>
                <LocalEdition book={book} onOpen={openCopy}/>
              </div>
              <BookPractice book={book} renderText={renderText}/>
            </section>
          ) : book.pdf ? (
            <Suspense fallback={<div className="pad center" role="status">เปิดตัวอ่าน PDF…</div>}>
              <PdfSpread
                book={book}
                localCopy={localCopy}
                onOpen={openCopy}
                page={page}
                scale={scale}
                onReady={setReady}
                renderText={renderText}
                changeSize={typeSize}
                onWord={setPick}
                onSwipe={onSwipe}
              />
            </Suspense>
          ) : scrollMode && detail ? (
            <div className="ink-scroll-book">
              {detail.pages.map((pgText, idx) => {
                const pgNum = idx + 1;
                const pgSound = `books/${id}/${pgNum}.webm`;
                return (
                  <article key={pgNum} className="ink-spread eb-paper ink-scroll-page">
                    <div className="ink-art">
                      <img src={bookFile(id, pgNum + '.jpg')} alt={`${book.title} · ภาพประกอบหน้า ${pgNum}`} loading={idx < 2 ? 'eager' : 'lazy'} />
                    </div>
                    <div className="ink-right">
                      <div className="ink-tools">
                        <span className="eb-kicker">หน้า {pgNum}/{total}</span>
                        <Listen line={pgText} src={pgSound} title="ฟังหน้านี้" />
                        <Listen line={pgText} src={pgSound} slow />
                      </div>
                      <p lang="en" className="ink-line" style={{ fontSize: `calc(${scale} * clamp(${pgText.length > 280 ? 18 : 21}px, 2.3vw, ${pgText.length > 280 ? 21 : 27}px))` }}>
                        <Ink text={pgText} onWord={choice => setPick({ ...choice, page: pgNum })} />
                      </p>
                    </div>
                  </article>
                );
              })}
              <div className="ink-scroll-finish">
                <button
                  type="button"
                  className="eb-primary"
                  onClick={() => {
                    stopAll(); setPick(undefined);
                    update(pp => { for (let n = 1; n <= pages; n++) readPage(pp, book, n); });
                    setEnd(true);
                    scrollStudy();
                  }}
                >
                  ✓ อ่านจบครบ {pages} หน้าแล้ว →
                </button>
              </div>
            </div>
          ) : (
            <div
              className="ink-spread eb-paper"
              onTouchStart={onSpreadTouchStart}
              onTouchEnd={onSpreadTouchEnd}
            >
              <div className="ink-art">
                {broken && preview ? <Cover book={book} /> : broken ? (
                  <a href={pdfUrl(id)} target="_blank" rel="noreferrer">ดูภาพใน PDF ↗</a>
                ) : (
                  <img
                    key={page}
                    src={bookFile(id, page + '.jpg')}
                    alt={`${book.title} · ภาพประกอบหน้า ${page}`}
                    onError={() => setBroken(true)}
                  />
                )}
              </div>
              <div className="ink-right">
                <div className="ink-tools">
                  {autoNext ? (
                    <button
                      type="button"
                      className="eb-primary eb-play"
                      data-start-audio
                      aria-pressed={autoPlaying}
                      onClick={() => {
                        if (autoPlaying) { autoRun.current++; stopAll(); setAutoPlaying(false); }
                        else setAutoPlaying(true);
                      }}
                    >
                      <span aria-hidden="true">{autoPlaying ? '■' : '▶'}</span>
                      {autoPlaying ? 'หยุดอ่านต่อเนื่อง' : 'ฟังต่อเนื่องอัตโนมัติ'}
                    </button>
                  ) : (
                    <>
                      <Listen key={sound} line={text} src={sound} title="ฟังหน้านี้" />
                      <Listen key={'slow-' + sound} line={text} src={sound} slow />
                    </>
                  )}
                  <button
                    type="button"
                    className="eb-link"
                    aria-pressed={autoNext}
                    data-start-audio
                    title="ฟังจบหน้าแล้วพลิกหน้าอัตโนมัติ"
                    onClick={() => {
                      const nextVal = !autoNext;
                      setAutoNext(nextVal);
                      if (nextVal) setAutoPlaying(true);
                      else { autoRun.current++; stopAll(); setAutoPlaying(false); }
                    }}
                  >
                    <Icon name="repeat" size={16}/> {autoNext ? 'ปิดเล่นต่อเนื่อง' : 'เล่นต่อเนื่อง'}
                  </button>
                  <button className="eb-link" aria-pressed={blind} onClick={() => setBlind(!blind)}>
                    {blind ? 'ดูข้อความ' : 'ซ่อนข้อความ'}
                  </button>
                </div>
                {blind ? (
                  <button className="ink-blind" onClick={() => setBlind(false)}>
                    ฟังแล้วลองนึกคำที่ได้ยิน<br /><b>แตะเพื่อดูข้อความ</b>
                  </button>
                ) : (
                  <p
                    lang="en"
                    key={page}
                    className="ink-line"
                    style={{ fontSize: `calc(${scale} * clamp(${text.length > 280 ? 18 : 21}px, 2.4vw, ${text.length > 280 ? 21 : 29}px))` }}
                  >
                    <Ink text={text} onWord={setPick} />
                  </p>
                )}
                <div className="eb-between ink-type">
                  <small>แตะคำเพื่อดูความหมายภาษาอังกฤษและบันทึก</small>
                </div>
              </div>
            </div>
          )}

          {!preview && !scrollMode && !external && (
            <>
              <nav className="ink-nav" aria-label="เปลี่ยนหน้า">
                <button className="eb-tool" disabled={page === 1} onClick={() => move(page - 1)}>← ก่อนหน้า</button>
                <select aria-label="ไปที่หน้า" value={page} onChange={e => move(+e.target.value)}>
                  {Array.from({ length: total }, (_, i) => (
                    <option value={i + 1} key={i}>{i + 1} / {total}{mark?.read.includes(i + 1) ? ' ✓' : ''}</option>
                  ))}
                </select>
                <button className="eb-primary" data-start-audio disabled={!!book.pdf && pdfReady !== page} onClick={next}>
                  {page === total ? (missing ? 'หน้าที่ข้าม' : 'อ่านจบ') : 'ถัดไป'} →
                </button>
              </nav>
              <div className="eb-between ink-bottom">
                <small role="status">
                  อ่านแล้ว {count}/{pages} หน้า · เก็บเล่มนี้ {mine.length} คำ ·
                  <span className="fam-legend">
                    <i data-fam="new">ใหม่</i>
                    <i data-fam="learning">กำลังจำ</i>
                    <i data-fam="familiar">คุ้นแล้ว</i>
                  </span>
                </small>
                <a className="eb-link" href={pdfUrl(id) + '#page=' + (page + (book.pdf ? 0 : 1))} target="_blank" rel="noreferrer">
                  เปิด PDF ↗
                </a>
              </div>
            </>
          )}
        </>
      )}

      {!preview && <LoanStatus book={book}/>}
      {detail && <Credits book={book} detail={detail} />}
      {editions.length > 0 && <nav className="ink-versions camp-paper" aria-label="ฉบับอื่นของหนังสือ">
        <b>ฉบับอื่นของเรื่องนี้</b>
        {editions.map(ed => <a href={'#/read/' + ed.id} key={ed.id}>
          <span lang="en">{ed.title}</span><small>{ed.pages} หน้า · {p.books?.[ed.id]?.at ? 'อ่านต่อ' : 'เปิดอ่าน'} ↗</small>
        </a>)}
      </nav>}
      {book.pdf && (
        <details className="ink-credit">
          <summary>{book.pdf.publisher} · ที่มาและพจนานุกรม</summary>
          <p>เอกสารภาษาอังกฤษจาก <a href={book.pdf.url} target="_blank" rel="noreferrer">{book.pdf.publisher}</a> · ระดับโดยประมาณ {book.level} · ประมาณ {book.words.toLocaleString()} คำ · ตัวอย่างและคำถามฝึกเขียนโดย Early Bird</p>
          {book.pdf.rights && <p lang="en">{book.pdf.rights}</p>}
          <p>คำอธิบายบางส่วนคัดเลือกจาก <a href="https://en-word.net/" target="_blank" rel="noreferrer">Open English Wordnet 2025</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
        </details>
      )}

      {pick && (
        <WordPopover
          pick={pick}
          meaning={typeof meaning === 'string' ? meaning : ''}
          page={pickedPage}
          book={book}
          close={() => setPick(undefined)}
        />
      )}
    </div>
  );
}
