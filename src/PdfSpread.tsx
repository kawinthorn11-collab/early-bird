import { useEffect, useRef, useState, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react';
import { getDocument, GlobalWorkerOptions, Util, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { Listen } from './Response';
import { Icon } from './Icon';
import { asset, speak, stopAll } from './audio';
import { postLibrary } from './loans';
import {dueHighlight} from './bookMatch';
import {offlinePdf,openBookUrl,editionIntegrity} from './readingCache';
import { useLoans } from './LoanDesk';
import { pageWord, inkTokens, sentenceAt, wordFamiliarity, type Book } from './reading';
import { pdfUrl } from './bookCatalog';
import { readingBlocks, spacedPdfItems, speechSegments, type SpacingHints } from './pdfText';
import { readPublisherPdf } from './pdfStream';
import { LocalEdition } from './LocalEdition';
import { BookPractice } from './BookPractice';
import { picturePage } from './pictureReadings';
import { useStore } from './store';

GlobalWorkerOptions.workerSrc = worker;
const resources = new URL(import.meta.env.DEV ? '/node_modules/pdfjs-dist/' : asset('pdfjs/'), document.baseURI);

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
// Reading is independent of circulation. Never take out a loan to retry a download.
export async function publisherBytes(
  book: Book,
  member: string | null,
  outer: AbortSignal,
  progress: (percent: number) => void,
) {
  const { url, bytes } = book.pdf!;
  const hosted=openBookUrl(book);
  if(hosted||book.pdf!.document==='picture'){
    const saved=await offlinePdf(book);
    if(saved?.ok){
      const copy=await saved.arrayBuffer();
      if(outer.aborted)throw Error('aborted');
      if(copy.byteLength===bytes){progress(100);return copy}
    }
  }
  const host = new URL(url).hostname;
  const signed = !!member && member !== 'guest';
  const source = (signal: AbortSignal) => fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit', signal });
  const relay = (signal: AbortSignal) => postLibrary(member!, { action: 'pdf', book: book.id }, signal);
  // The unchanged picture-book files are served on the app origin.
  const picture = (signal: AbortSignal) => fetch(asset('books/pictures/'+book.id+'.pdf'),{credentials:'omit',signal});
  const shared = (signal:AbortSignal) => fetch(hosted!, {
    signal,credentials:'omit',referrerPolicy:'no-referrer',integrity:editionIntegrity(book),redirect:'error',
  });
  const order = hosted ? [shared,source] : book.pdf?.document==='picture' ? [picture,source] :
    book.pdf?.directOnly || host === 'www.cci.health.wa.gov.au'
    ? [source]
    : !signed
      ? [source]
      : !book.pdf?.prefersRelay
        ? [source, relay]
        : [relay, source];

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
  localCopy?: File;
  onOpen: (file: File) => void;
  page: number;
  scale: number;
  onReady: (page: number) => void;
  renderText: (s: string) => ReactNode;
  changeSize: ReactNode;
  onWord?: (pick: { word: string; sentence: string }) => void;
  onSwipe?: (dir: -1 | 1) => void;
  onProgress: (seconds:number|null) => void;
  exercise: ReactNode;
  onMove: (page:number) => void;
};

export default function PdfSpread({ book, localCopy, onOpen, page, scale, onReady, renderText, changeSize, onWord, onSwipe, onProgress, exercise, onMove }: Props) {
  const { p } = useStore();
  const { member } = useLoans();
  const pdf=book.pdf!;
  const picture=pdf.document==='picture';
  const narration=picturePage(book.id,page);
  const [original, showOriginal]=useState(false);
  const [doc, setDoc] = useState<PDFDocumentProxy>();
  const spacing = useRef<SpacingHints>();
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
  const [speechError, setSpeechError] = useState(false);
  const ttsSession = useRef(0);
  const pendingPage = useRef<number>();
  const nextEnabled = useRef(autoNextPage);
  nextEnabled.current = autoNextPage;
  const rateControl = useRef<(value:number)=>void>();
  const currentRate = useRef(ttsRate);
  currentRate.current = ttsRate;

  const stopReadAloud = () => {
    ttsSession.current++;
    pendingPage.current = undefined;
    setReadingAloud(false);
    stopAll();
  };

  useEffect(() => {
    const reset = () => {
      ttsSession.current++;
      pendingPage.current = undefined;
      setReadingAloud(false);
    };
    addEventListener('eb-listen', reset);
    return () => { removeEventListener('eb-listen',reset); ttsSession.current++; stopAll(); };
  }, []);

  const startReadAloud = async () => {
    if (!blocks.length) return;
    dispatchEvent(new Event('eb-listen'));
    const run = ++ttsSession.current;
    setSpeechError(false);
    setReadingAloud(true);
    try {
      for (let i = 0; i < blocks.length; i++) {
        setParagraph(i);
        // Short utterances avoid browser voice timeouts in long PDF paragraphs.
        for (const text of narration ? [blocks[i]] : speechSegments(blocks[i])) {
          let ended = false;
          await speak(text, 'liam', {
            src:narration?.src,
            rateControl:narration ? rateControl : undefined,
            onProgress:narration ? onProgress : undefined,
            rate:narration ? currentRate.current : currentRate.current / .95,
            onEnded: () => { ended = true; },
            onUnavailable: () => { if (ttsSession.current === run) setSpeechError(true); },
          });
          if (ttsSession.current !== run || !ended) return;
        }
      }
      if (onSwipe && nextEnabled.current) {
        if (page < book.pages - (picture ? 1 : 0)) pendingPage.current = page + 1;
        onSwipe(1);
      }
    } catch {
      if (ttsSession.current === run) setSpeechError(true);
    } finally {
      if (ttsSession.current === run) setReadingAloud(false);
    }
  };
  const loaded = shown?.page === page;
  const blocks = !loaded ? [] : narration ? [narration.text] : picture ? [] : shown.blocks;
  const overlays = loaded && (!picture || narration) ? shown.overlays : [];
  const snippet = blocks[paragraph] ?? '';
  const hasIllustration=picture && page<book.pages;
  const framed=hasIllustration && (!original || blind);
  const wide = !framed && zoomPct > 100;
  useEffect(() => {
    if (pendingPage.current !== page || error || !nextEnabled.current) {
      pendingPage.current = undefined;
      if (readingAloud) stopReadAloud();
      return;
    }
    if (!loaded) return;
    pendingPage.current = undefined;
    if (blocks.length) void startReadAloud();
  }, [page, loaded, error]);
  useEffect(() => { setSpeechError(false); }, [page]);

  useEffect(() => {
    const abort = new AbortController();
    let task: ReturnType<typeof getDocument> | undefined;
    let mounted = true;
    fail(false);
    setDoc(undefined);
    show(undefined);
    onReady(0);
    report(localCopy ? 100 : 0);
    const hints = pdf.url.startsWith('https://files.eric.ed.gov/')
      ? fetch(asset('books/spacing/'+book.id+'.json'),{signal:abort.signal})
        .then(r => r.ok ? r.json() as Promise<SpacingHints> : undefined).catch(()=>undefined)
      : undefined;
    const bytes = localCopy ? localCopy.arrayBuffer()
      : publisherBytes(book, member, abort.signal, n => { if (mounted) report(n); });
    Promise.all([bytes, hints])
      .then(([data, hints]) => {
        if (!mounted) return;
        spacing.current = hints;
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
  }, [member, book, retry, localCopy]);

  useEffect(() => {
    const canvas = sheet.current;
    if (!doc || !canvas) return;
    let live = true;
    let drawing: { cancel: () => void } | undefined;
    show(undefined); setParagraph(0); if (!narration) hide(false); fail(false); onReady(0);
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
      const items = spacedPdfItems((text?.items ?? []).filter(x=>'str' in x), spacing.current?.[page]);
      const plain = items.map(x => 'str' in x ? x.str + (x.hasEOL ? '\n' : ' ') : '').join('');
      const cleanBlocks = readingBlocks(plain, book.id);
      const fullContext = narration?.text || cleanBlocks.join(' ') || plain.replace(/\s+/g, ' ').trim();
      const positions = Array.from(fullContext.matchAll(inkTokens));
      let position = 0;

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
          // A repeated word belongs with the sentence at this point on the page.
          // Small lookahead only, so a repeated header cannot consume all later words.
          const match = positions.slice(position,position+5).findIndex(token => token[0].toLowerCase() === word.toLowerCase());
          const ctxOffset = match === -1 ? -1 : positions[position+match].index;
          if (match !== -1) position += match+1;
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
    if (e.touches.length !== 1 || wide) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: ReactTouchEvent) => {
    if (!touchStart.current || !onSwipe || wide) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onSwipe(dx < 0 ? 1 : -1);
    }
  };

  return (
    <section className={'pdf-spread eb-paper' + (wide ? ' pdf-wide' : '') + (picture ? ' picture-spread' : '')}>
      <div className="pdf-left">
        {picture && <div className="picture-head">
          {page>1 ? <button type="button" className="camp-link" onClick={()=>onMove(1)}><Icon name="book" size={16}/> หน้าปก</button>
            : <small>{book.level} · {book.pages-2} หน้าเนื้อหา</small>}
          {hasIllustration && !blind && <button type="button" className="camp-link" onClick={()=>showOriginal(!original)}>
            <Icon name={original?'layers':'pdf'} size={17}/>{original?'ภาพขยาย':'PDF เต็มหน้า'}
          </button>}
        </div>}
        {!framed && <div className="eb-between pdf-toolbar">
          <small>
            {localCopy ? 'PDF ในเครื่อง' : 'PDF'} · หน้า {page} / {book.pages}
            {loaded && !blind && overlays.length > 0 && !picture && ' · แตะคำบนหน้า PDF ได้เลย'}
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
        </div>}
        <div className={'pdf-frame'+(framed?' picture-view':'')+(page===1?' picture-cover':'')} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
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
              <p>{localCopy ? 'เปิดหน้านี้จากไฟล์ในเครื่องไม่ได้' : 'ยังเปิด PDF จากเว็บไซต์ผู้จัดทำไม่ได้'}</p>
              <div className="eb-actions">
                <button className="eb-tool" onClick={() => { setDoc(undefined); show(undefined); fail(false); restart(n => n + 1); }}>
                  ลองโหลดใหม่
                </button>
                <a className="eb-primary" rel="noreferrer" target="_blank" href={pdfUrl(book.id) + '#page=' + page}>
                  เปิด PDF ต้นฉบับ ↗
                </a>
              </div>
              <LocalEdition book={book} onOpen={onOpen}/>
              <button className="camp-link" onClick={() => {
              const el = document.getElementById('pdf-practice');
              el?.focus({preventScroll:true}); el?.scrollIntoView({block:'center'});
            }}><Icon name="headset" size={17}/> ฝึกฟังและตอบจากเล่มนี้</button>
            </div>
          )}
          <div
            className="pdf-canvas-stage"
            hidden={!loaded || error}
            style={framed ? undefined : { width: zoomPct === 75 ? '75%' : zoomPct === 100 ? '100%' : `${zoomPct}%` }}
          >
            <canvas ref={sheet} aria-label={book.title + ' หน้า ' + page} />
            {loaded && !error && !framed && onWord && overlays.length > 0 && (
              <div className="pdf-word-layer" aria-label="คำศัพท์ที่แตะได้บนหน้า PDF">
                {overlays.map(sp => {
                  const card=pageWord(p,sp.word,book.id,page);
                  const fam = wordFamiliarity(card);
                  return (
                    <button
                      key={sp.key}
                      type="button"
                      className="pdf-tap-word"
                      data-fam={fam}
                      data-review={dueHighlight(card)||undefined}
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
        {picture && page===1 && <section className="picture-intro">
          <small>หนังสือภาพพร้อมเสียง</small>
          <h2 lang="en">{book.title}</h2>
          <div className="picture-byline" lang="en">By {pdf.author} · Illustrated by {pdf.illustrator}</div>
          <p>ฟังพร้อมภาพ แตะคำเพื่อดูความหมายภาษาอังกฤษหรือเก็บไว้ฝึกพูด</p>
          <div className="eb-actions">
            <button type="button" className="eb-primary" data-start-audio disabled={!loaded || error} onClick={()=>{
              stopReadAloud();
              setAutoNextPage(true);
              pendingPage.current=page+1;
              onSwipe?.(1);
            }}><Icon name="headset" size={19}/> ฟังทั้งเรื่อง</button>
            <button type="button" className="eb-tool" disabled={!loaded || error} onClick={()=>{
              setAutoNextPage(false);
              onSwipe?.(1);
            }}>เริ่มอ่าน <Icon name="next" size={16}/></button>
          </div>
        </section>}
        {picture && page===book.pages && <section className="picture-intro">
          <small>ท้ายเรื่อง · {book.title}</small>
          <h2>เล่าด้วยคำของตัวเอง</h2>
          <p>ลองฟังคำถามแล้วตอบเป็นภาษาอังกฤษสั้น ๆ ก่อนดูตัวอย่าง</p>
        </section>}
        {(!picture || narration) && <div className="eb-between pdf-reading-title">
          <h2>{picture ? 'ฟังแล้วอ่านตาม' : 'อ่านและเก็บศัพท์ Eng→Eng'}</h2>
          {narration && <button className="eb-link" aria-pressed={blind} onClick={()=>hide(!blind)}>
            {blind?'แสดงข้อความ':'ซ่อนข้อความ'}
          </button>}
          {changeSize}
        </div>}
        {spacing.current && snippet && <small className="pdf-scan">ข้อความจากไฟล์สแกนอาจสะกดผิด ลองเทียบกับภาพต้นฉบับก่อนเก็บคำ</small>}
        {snippet && (
          <div className="pdf-text">
            <div className="eb-actions pdf-read-bar">
              <button
                type="button"
                className={'pdf-tts-btn' + (readingAloud ? ' is-playing' : '')}
                aria-pressed={readingAloud}
                data-start-audio
                onClick={() => readingAloud ? stopReadAloud() : void startReadAloud()}
              >
                <Icon name={readingAloud ? 'wave' : 'headset'} size={16} />
                <span>{readingAloud ? 'หยุดอ่าน' : 'ฟังหน้านี้'}</span>
              </button>
              <button
                type="button"
                className="pdf-rate-btn"
                title="ปรับความเร็วเสียงอ่าน" aria-label={'ความเร็วเสียงอ่าน '+ttsRate+' เท่า'}
                onClick={() => {
                  const value=ttsRate===0.8 ? 1 : ttsRate===1 ? 1.15 : 0.8;
                  setTtsRate(value);
                  rateControl.current?.(value);
                }}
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
              {!narration && <Listen line={snippet} title="ฟังย่อหน้านี้" />}
              {!narration && <button className="eb-link" aria-pressed={blind} onClick={() => hide(!blind)}>
                {blind ? 'แสดงข้อความ' : 'ซ่อนข้อความ'}
              </button>}
            </div>
            {speechError && <p className="eb-audio-error" role="status">เครื่องนี้ยังอ่านหน้านี้ไม่สำเร็จ ลองฟังคำและประโยคฝึกด้านล่างได้</p>}
            <div className="pdf-scroll" data-page-text={narration ? page : undefined} key={page + '-' + paragraph}>
              {blind ? (
                <button className="ink-blind" onClick={() => hide(false)}>ฟังแล้วพูดตาม · แตะเพื่อดูข้อความ</button>
              ) : (
                <p lang="en" className="ink-line" style={{ fontSize: (19 * scale/16) + 'rem' }}>{renderText(snippet)}</p>
              )}
            </div>
            {blocks.length > 1 && (
              <div className="pdf-para eb-between">
                <button className="eb-link" aria-label="ย่อหน้าก่อนหน้า" disabled={!paragraph} onClick={() => { stopReadAloud(); setParagraph(n => n - 1); }}>← ก่อนหน้า</button>
                <small>ข้อความ {paragraph + 1}/{blocks.length}</small>
                <button className="eb-link" aria-label="ย่อหน้าถัดไป" disabled={paragraph + 1 >= blocks.length} onClick={() => { stopReadAloud(); setParagraph(n => n + 1); }}>ถัดไป →</button>
              </div>
            )}
            {exercise}
            {!blind && <small>{framed?'แตะคำเพื่อดูความหมายภาษาอังกฤษ':'แตะคำใน PDF หรือในข้อความเพื่อดูความหมายภาษาอังกฤษ'}</small>}
          </div>
        )}
        {loaded && !picture && !snippet && <p>หน้านี้เป็นภาพหรือไม่มีข้อความให้เลือก ลองเก็บศัพท์จากประโยคฝึกด้านล่าง</p>}
        {picture && page<book.pages ?
          <details className="picture-activity"><summary>ฝึกคำศัพท์และตอบคำถาม</summary>
            {pdf.start && page!==pdf.start && <button type="button" className="camp-link" onClick={()=>onMove(pdf.start!)}>ไปหน้าแนะนำ {pdf.start} <Icon name="next" size={16}/></button>}
            <BookPractice book={book} renderText={renderText}/>
          </details> : <BookPractice book={book} renderText={renderText}/>}
      </div>
    </section>
  );
}
