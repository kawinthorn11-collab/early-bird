import { useEffect, useRef, useState, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react';
import { getDocument, GlobalWorkerOptions, Util, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { Listen } from './Response';
import { Icon } from './Icon';
import { asset, stopAll } from './audio';
import { duckMusic } from './music';
import { postLibrary } from './loans';
import { useLoans } from './LoanDesk';
import { cardKey, inkTokens, sentenceAt, wordFamiliarity, type Book } from './reading';
import { pdfUrl } from './bookCatalog';
import { readingBlocks } from './pdfText';
import { readPublisherPdf } from './pdfStream';
import { RelatedStage } from './BookControls';
import { useStore } from './store';

GlobalWorkerOptions.workerSrc = worker;
const resources = new URL(import.meta.env.DEV ? '/node_modules/pdfjs-dist/' : asset('pdfjs/'), document.baseURI);
const direct = new Set(['assets.science.nasa.gov', 'www.nps.gov', 'www.fdic.gov', 'www.nasa.gov', 'files.consumerfinance.gov']);

type PdfWordSpan = {
  key: string;
  word: string;
  sentence: string;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
};

const ZOOM_STEPS = [75, 100, 125, 150] as const;
type ZoomPct = (typeof ZOOM_STEPS)[number];

// Publisher URLs and the per-book relay only come from our reviewed catalog.
// V2: Zero-friction — guests and signed-in readers try direct publisher access first when
// allowed, and signed-in users transparently auto-register a loan only if the relay asks for one.
export async function publisherBytes(
  book: Book,
  member: string | null,
  outer: AbortSignal,
  progress: (percent: number) => void,
  autoBorrow?: () => Promise<boolean>,
) {
  const { url, bytes } = book.pdf!;
  const host = new URL(url).hostname;
  const signed = !!member && member !== 'guest';
  const source = (signal: AbortSignal) => fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit', signal });
  const relay = (signal: AbortSignal) => postLibrary(member!, { action: 'pdf', book: book.id }, signal);
  const order = host === 'www.cci.health.wa.gov.au'
    ? [source]
    : !signed
      ? [source]
      : direct.has(host)
        ? [source, relay]
        : [relay, source];

  let triedBorrow = false;
  for (let idx = 0; idx < order.length; idx++) {
    const get = order[idx];
    if (outer.aborted) throw new Error('aborted');
    const controller = new AbortController();
    const stop = () => controller.abort();
    outer.addEventListener('abort', stop, { once: true });
    let idle = setTimeout(stop, 50000);
    let last = 0;
    progress(0);
    try {
      const response = await get(controller.signal);
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        if (get === relay && response.status === 403 && !triedBorrow && autoBorrow) {
          triedBorrow = true;
          if (await autoBorrow()) { idx--; continue; }
        }
        continue;
      }
      const buffer = await readPublisherPdf(response, bytes, n => {
        clearTimeout(idle);
        idle = setTimeout(stop, 50000);
        const percent = Math.min(99, Math.floor(100 * n / bytes));
        if (percent !== last) { last = percent; progress(percent); }
      });
      progress(100);
      return buffer;
    } catch (err) {
      if (outer.aborted) throw err;
    } finally {
      clearTimeout(idle);
      outer.removeEventListener('abort', stop);
    }
  }
  throw new Error('source');
}

type Props = {
  book: Book;
  page: number;
  scale: number;
  onReady: (page: number) => void;
  renderText: (s: string) => ReactNode;
  changeSize: ReactNode;
  onWord?: (pick: { word: string; sentence: string }) => void;
  onSwipe?: (dir: -1 | 1) => void;
};

export default function PdfSpread({ book, page, scale, onReady, renderText, changeSize, onWord, onSwipe }: Props) {
  const { p } = useStore();
  const { member, borrow } = useLoans();
  const [doc, setDoc] = useState<PDFDocumentProxy>();
  const [error, fail] = useState(false);
  const [retry, restart] = useState(0);
  const [percent, report] = useState(0);
  const [shown, show] = useState<{ page: number; blocks: string[]; overlays: PdfWordSpan[] }>();
  const [paragraph, setParagraph] = useState(0);
  const [zoomPct, setZoomPct] = useState<ZoomPct>(100);
  const [blind, hide] = useState(false);
  const sheet = useRef<HTMLCanvasElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [readingAloud, setReadingAloud] = useState(false);
  const [ttsRate, setTtsRate] = useState<0.8 | 1 | 1.15>(1);
  const [autoNextPage, setAutoNextPage] = useState(false);
  const ttsSession = useRef(0);

  const stopReadAloud = () => {
    ttsSession.current++;
    setReadingAloud(false);
    try { window.speechSynthesis?.cancel(); } catch {}
    duckMusic(false);
  };

  useEffect(() => () => stopReadAloud(), []);
  useEffect(() => {
    // Stop previous page utterance unless auto-next continues onto the new page.
    if (!autoNextPage && readingAloud) stopReadAloud();
  }, [page]);

  const pickEnglishVoice = () => {
    try {
      const voices = window.speechSynthesis?.getVoices() ?? [];
      return voices.find(v => /en-US/i.test(v.lang) && /Samantha|Ava|Aria|Jenny|Google US|Natural/i.test(v.name))
        ?? voices.find(v => /en-US/i.test(v.lang))
        ?? voices.find(v => /^en/i.test(v.lang))
        ?? null;
    } catch { return null; }
  };

  const toggleReadAloud = () => {
    if (readingAloud) { stopReadAloud(); return; }
    const text = blocks.join(' ').trim();
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    stopAll();
    const mySession = ++ttsSession.current;
    const chunks = text.match(/[^.!?]+[.!?]*/g)?.map(s => s.trim()).filter(Boolean) ?? [text];
    const voice = pickEnglishVoice();
    setReadingAloud(true);
    duckMusic(true);

    const speakChunk = (idx: number) => {
      if (ttsSession.current !== mySession) return;
      if (idx >= chunks.length) {
        if (autoNextPage && onSwipe && page < book.pages) {
          onSwipe(1);
          setTimeout(() => {
            if (ttsSession.current === mySession) {
              setReadingAloud(false);
              duckMusic(false);
            }
          }, 120);
        } else {
          setReadingAloud(false);
          duckMusic(false);
        }
        return;
      }
      const u = new SpeechSynthesisUtterance(chunks[idx]);
      u.lang = voice?.lang ?? 'en-US';
      if (voice) u.voice = voice;
      u.rate = ttsRate;
      u.onend = () => speakChunk(idx + 1);
      u.onerror = () => { if (ttsSession.current === mySession) stopReadAloud(); };
      try {
        window.speechSynthesis.speak(u);
      } catch {
        stopReadAloud();
      }
    };
    try { window.speechSynthesis.cancel(); } catch {}
    speakChunk(0);
  };
  const pdf = book.pdf!;
  const loaded = shown?.page === page;
  const blocks = loaded ? shown.blocks : [];
  const overlays = loaded ? shown.overlays : [];
  const snippet = blocks[paragraph] ?? '';
  const wide = zoomPct > 100;

  useEffect(() => {
    const abort = new AbortController();
    let task: ReturnType<typeof getDocument> | undefined;
    let mounted = true;
    fail(false);
    setDoc(undefined);
    publisherBytes(book, member, abort.signal, n => { if (mounted) report(n); }, () => borrow(book.id))
      .then(data => {
        if (!mounted) return;
        task = getDocument({
          data, useWasm: false,
          standardFontDataUrl: new URL('standard_fonts/', resources).href,
          wasmUrl: new URL('wasm/', resources).href,
        });
        return task.promise;
      })
      .then(result => {
        if (mounted && result) {
          if (result.numPages !== book.pages) throw new Error('edition');
          setDoc(result);
        }
      })
      .catch(() => {
        if (mounted) fail(true);
      });
    return () => {
      mounted = false;
      abort.abort();
      if (task) void task.destroy();
    };
  }, [member, book, retry]);

  useEffect(() => {
    const canvas = sheet.current;
    if (!doc || !canvas) return;
    let live = true;
    let drawing: { cancel: () => void } | undefined;
    show(undefined); setParagraph(0); hide(false); fail(false); onReady(0);
    const run = async () => {
      const source = await doc.getPage(page);
      if (!live) return;
      const size = source.getViewport({ scale: 1 });
      const max = Math.max(size.width, size.height);
      const targetPx = zoomPct >= 150 ? 2550 : zoomPct >= 125 ? 2100 : 1600;
      const renderScale = Math.min(3, targetPx / max);
      const viewport = source.getViewport({ scale: renderScale });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const task = source.render({ canvas, viewport, annotationMode: 0 });
      drawing = task;
      await task.promise;
      if (!live) return;
      const text = await source.getTextContent().catch(() => null);
      if (!live) return;
      const items = text?.items ?? [];
      const plain = items.map(x => 'str' in x ? x.str + (x.hasEOL ? '\n' : ' ') : '').join('');
      const cleanBlocks = readingBlocks(plain, book.id);
      const fullContext = cleanBlocks.join(' ') || plain.replace(/\s+/g, ' ').trim();

      // Build clickable word spans directly aligned with the rendered PDF canvas.
      const spans: PdfWordSpan[] = [];
      let itemIdx = 0;
      for (const raw of items) {
        if (!('str' in raw) || !raw.str.trim()) continue;
        const tx = Util.transform(viewport.transform, raw.transform);
        const fontHeight = Math.max(8, Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]));
        const itemWidth = Math.max(fontHeight * 0.5, (raw.width || 0) * viewport.scale);
        const itemLeft = tx[4];
        const itemTop = tx[5] - fontHeight * 0.88;
        const totalChars = Math.max(1, raw.str.length);
        const matches = Array.from(raw.str.matchAll(inkTokens));
        for (const m of matches) {
          const word = m[0];
          const start = m.index ?? 0;
          const x = itemLeft + (start / totalChars) * itemWidth;
          const w = Math.max(fontHeight * 0.45, (word.length / totalChars) * itemWidth);
          const leftPct = (x / viewport.width) * 100;
          const topPct = (itemTop / viewport.height) * 100;
          const widthPct = (w / viewport.width) * 100;
          const heightPct = ((fontHeight * 1.18) / viewport.height) * 100;
          if (leftPct < -2 || topPct < -2 || leftPct > 100 || topPct > 100 || widthPct <= 0.2 || heightPct <= 0.2) continue;
          const ctxOffset = fullContext.toLowerCase().indexOf(word.toLowerCase());
          const sent = ctxOffset >= 0 ? sentenceAt(fullContext, ctxOffset) : raw.str.trim();
          spans.push({
            key: `${page}-${itemIdx}-${start}`,
            word,
            sentence: sent || book.hook,
            leftPct: Math.max(0, leftPct),
            topPct: Math.max(0, topPct),
            widthPct: Math.min(100 - Math.max(0, leftPct), widthPct),
            heightPct: Math.min(100 - Math.max(0, topPct), heightPct),
          });
        }
        itemIdx++;
      }

      show({ page, blocks: cleanBlocks, overlays: spans });
      source.cleanup();
      onReady(page);
    };
    run().catch(() => { if (live) fail(true); });
    return () => { live = false; drawing?.cancel(); stopAll(); };
  }, [doc, page, zoomPct, onReady, book.id]);

  const onTouchStart = (e: ReactTouchEvent) => {
    if (e.touches.length !== 1 || zoomPct > 100) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: ReactTouchEvent) => {
    if (!touchStart.current || !onSwipe || zoomPct > 100) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onSwipe(dx < 0 ? 1 : -1);
    }
  };

  return (
    <section className={'pdf-spread eb-paper' + (wide ? ' pdf-wide' : '')}>
      <div className="pdf-left">
        <div className="eb-between pdf-toolbar">
          <small>
            PDF · หน้า {page} / {book.pages}
            {loaded && overlays.length > 0 && ' · แตะคำบนหน้า PDF ได้เลย'}
          </small>
          <div className="pdf-zoom-group" role="group" aria-label="ขนาดหน้า PDF">
            {ZOOM_STEPS.map(z => (
              <button
                key={z}
                type="button"
                className={'pdf-zoom-btn' + (zoomPct === z ? ' is-on' : '')}
                aria-pressed={zoomPct === z}
                onClick={() => setZoomPct(z)}
              >
                {z}%
              </button>
            ))}
          </div>
        </div>
        <div className="pdf-frame" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          {!loaded && !error && (
            <div className="pdf-load">
              <Icon name="pdf" size={28} />
              <span role="status">
                {doc || percent === 100 ? 'กำลังเปิดหน้า ' + page : 'กำลังโหลด PDF ' + (pdf.bytes / 1e6).toFixed(1) + ' MB'}
              </span>
              {!doc && percent < 100 && (
                <>
                  <progress aria-label="กำลังดาวน์โหลดหนังสือ" value={percent || undefined} max={100} />
                  <small>{percent ? percent + '%' : 'กำลังเชื่อมต่อกับผู้จัดทำ…'}</small>
                </>
              )}
            </div>
          )}
          {error && (
            <div className="pdf-load" role="alert">
              <p>เว็บต้นทางยังไม่ส่งไฟล์ PDF ตรงเข้าหน้านี้ได้</p>
              <div className="eb-actions">
                <button className="eb-tool" onClick={() => { setDoc(undefined); show(undefined); fail(false); restart(n => n + 1); }}>
                  ลองโหลดใหม่
                </button>
                <a className="eb-primary" rel="noreferrer" target="_blank" href={pdfUrl(book.id) + '#page=' + page}>
                  เปิด PDF ต้นฉบับ ↗
                </a>
              </div>
              <small>คุณยังฝึกฟังและเก็บศัพท์ประจำเล่มจากแถบด้านข้างได้ทันที</small>
            </div>
          )}
          <div
            className="pdf-canvas-stage"
            hidden={!loaded || error}
            style={{ width: zoomPct === 75 ? '75%' : zoomPct === 100 ? '100%' : `${zoomPct}%` }}
          >
            <canvas ref={sheet} aria-label={book.title + ' หน้า ' + page} />
            {loaded && !error && onWord && overlays.length > 0 && (
              <div className="pdf-word-layer" aria-label="คำศัพท์ที่แตะได้บนหน้า PDF">
                {overlays.map(sp => {
                  const fam = wordFamiliarity(p.bookWords?.[cardKey(sp.word)]);
                  return (
                    <button
                      key={sp.key}
                      type="button"
                      className="pdf-tap-word"
                      data-fam={fam}
                      style={{
                        left: `${sp.leftPct}%`,
                        top: `${sp.topPct}%`,
                        width: `${sp.widthPct}%`,
                        height: `${sp.heightPct}%`,
                      }}
                      title={`แตะดูความหมาย: ${sp.word}`}
                      aria-label={sp.word}
                      onClick={e => {
                        e.stopPropagation();
                        onWord({ word: sp.word, sentence: sp.sentence });
                      }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="pdf-side">
        <div className="eb-between">
          <h2>อ่านและเก็บศัพท์ Eng→Eng</h2>
          {changeSize}
        </div>
        {snippet && (
          <div className="pdf-text">
            <div className="eb-actions pdf-read-bar">
              <button
                type="button"
                className={'pdf-tts-btn' + (readingAloud ? ' is-playing' : '')}
                aria-pressed={readingAloud}
                onClick={toggleReadAloud}
              >
                <Icon name={readingAloud ? 'wave' : 'headset'} size={16} />
                <span>{readingAloud ? 'หยุดอ่าน' : 'ฟังอ่านหน้านี้'}</span>
              </button>
              <button
                type="button"
                className="pdf-rate-btn"
                title="ปรับความเร็วเสียงอ่าน"
                onClick={() => setTtsRate(r => (r === 0.8 ? 1 : r === 1 ? 1.15 : 0.8))}
              >
                {ttsRate}×
              </button>
              {onSwipe && (
                <button
                  type="button"
                  className={'pdf-autonext-btn' + (autoNextPage ? ' is-on' : '')}
                  aria-pressed={autoNextPage}
                  onClick={() => setAutoNextPage(v => !v)}
                >
                  พลิกอัตโนมัติ
                </button>
              )}
              <Listen line={snippet} title="ฟังย่อหน้านี้" />
              <button className="eb-link" aria-pressed={blind} onClick={() => hide(!blind)}>
                {blind ? 'แสดงข้อความ' : 'ซ่อนข้อความ'}
              </button>
            </div>
            <div className="pdf-scroll" key={page + '-' + paragraph}>
              {blind ? (
                <button className="ink-blind" onClick={() => hide(false)}>ฟังแล้วพูดตาม · แตะเพื่อดูข้อความ</button>
              ) : (
                <p lang="en" className="ink-line" style={{ fontSize: (19 * scale) + 'px' }}>{renderText(snippet)}</p>
              )}
            </div>
            {blocks.length > 1 && (
              <div className="pdf-para eb-between">
                <button className="eb-link" disabled={!paragraph} onClick={() => { stopAll(); setParagraph(n => n - 1); }}>← ก่อนหน้า</button>
                <small>ข้อความ {paragraph + 1}/{blocks.length}</small>
                <button className="eb-link" disabled={paragraph + 1 >= blocks.length} onClick={() => { stopAll(); setParagraph(n => n + 1); }}>ถัดไป →</button>
              </div>
            )}
            <small>แตะคำบนหน้า PDF หรือในข้อความด้านบนเพื่อดูความหมายภาษาอังกฤษทันที</small>
          </div>
        )}
        {loaded && !snippet && <p>หน้านี้เป็นภาพหรือไม่มีข้อความให้เลือก ลองเก็บศัพท์จากประโยคฝึกด้านล่าง</p>}
        <div className="pdf-notes">
          <span className="eb-kicker">คำศัพท์ประจำเล่ม</span>
          <p className="ink-line" lang="en">{renderText(pdf.term)} · {pdf.meaning}</p>
          <p className="ink-line" lang="en">{renderText(book.hook)}</p>
          <Listen line={book.hook} title="ฟังประโยคตัวอย่าง" />
          <details>
            <summary>ฝึกเล่าเป็นภาษาอังกฤษ</summary>
            <p className="ink-line" lang="en">{renderText(book.question)}</p>
            <details>
              <summary>ดูตัวอย่างคำตอบ</summary>
              <p className="ink-line" lang="en">{renderText(book.answer)}</p>
              <Listen line={book.answer} title="ฟังแล้วพูดตาม" />
            </details>
          </details>
          <RelatedStage book={book} />
        </div>
      </div>
    </section>
  );
}
