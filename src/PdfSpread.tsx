import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { Listen } from './Response';
import { Icon } from './Icon';
import { asset, stopAll } from './audio';
import { postLibrary } from './loans';
import { useLoans } from './LoanDesk';
import type { Book } from './reading';
import { pdfUrl } from './bookCatalog';

GlobalWorkerOptions.workerSrc = worker;
const resources = new URL(import.meta.env.DEV ? '/node_modules/pdfjs-dist/' : asset('pdfjs/'), document.baseURI);
const direct = new Set(['assets.science.nasa.gov','www.nps.gov','www.fdic.gov','www.nasa.gov']);

// Publisher URLs and the per-book relay only come from our reviewed catalog.
// The Firestore token is only ever sent to our own library service.
export async function publisherBytes(book: Book, member: string, signal: AbortSignal) {
  const url = book.pdf!.url;
  const source = () => fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit', signal });
  const relay = () => postLibrary(member, { action:'pdf', book:book.id }, signal);
  const order = direct.has(new URL(url).hostname) ? [source, relay] : [relay, source];
  for (const get of order) {
    try {
      const response = await get();
      if (!response.ok) {
        if (get === relay && [401,403].includes(response.status)) throw new Error('loan');
        continue;
      }
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength <= 18_000_000 && new TextDecoder().decode(buffer.slice(0, 5)) === '%PDF-') return buffer;
    } catch (err) {
      if (signal.aborted || (err as Error)?.message === 'loan') throw err;
    }
  }
  throw new Error('source');
}

type Props = {
  book: Book; page: number; scale: number; onReady: (page:number) => void;
  renderText: (s:string) => ReactNode; changeSize: ReactNode;
};

function splitParagraphs(lines: string) {
  const blocks: string[] = [];
  for (const segment of lines.replace(/([a-z])-\s*\n\s*([a-z])/gi,'$1$2').replace(/\s+/g,' ').trim().match(/[^.!?]+[.!?]*/g) ?? []) {
    const s = segment.trim();
    if (!s) continue;
    const end = blocks.length - 1;
    if (end >= 0 && blocks[end].length + s.length < 440) blocks[end] += ' ' + s;
    else blocks.push(s);
  }
  return blocks;
}

export default function PdfSpread({ book, page, scale, onReady, renderText, changeSize }: Props) {
  const { member, refresh } = useLoans();
  const [doc, setDoc] = useState<PDFDocumentProxy>();
  const [error, fail] = useState(false);
  const [retry, restart] = useState(0);
  const [shown, show] = useState<{ page:number; blocks:string[] }>();
  const [paragraph, setParagraph] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [blind, hide] = useState(false);
  const sheet = useRef<HTMLCanvasElement>(null);
  const pdf = book.pdf!;
  const loaded = shown?.page === page;
  const blocks = loaded ? shown.blocks : [];
  const snippet = blocks[paragraph] ?? '';
  useEffect(() => {
    if (!member || member === 'guest') return;
    const abort = new AbortController();
    let task: ReturnType<typeof getDocument> | undefined;
    let mounted = true;
    const timeout = setTimeout(() => abort.abort(), 50000);
    publisherBytes(book,member,abort.signal).then(data => {
      if (!mounted) return;
      task = getDocument({
        data, useWasm: false,
        standardFontDataUrl: new URL('standard_fonts/',resources).href,
        wasmUrl: new URL('wasm/',resources).href,
      });
      return task.promise;
    }).then(result => {
      if (mounted && result) {
        if (result.numPages !== book.pages) throw new Error('edition');
        setDoc(result);
      }
    }).catch(e => {
      if (mounted) { fail(true); if (e?.message === 'loan') refresh(); }
    }).finally(() => clearTimeout(timeout));
    return () => {
      mounted = false; clearTimeout(timeout); abort.abort();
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
      const size = source.getViewport({scale:1});
      const max = Math.max(size.width, size.height);
      const scale = Math.min(3, (zoom ? 2550 : 1600) / max);
      const viewport = source.getViewport({ scale });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const task = source.render({ canvas, viewport, annotationMode:0 });
      drawing = task;
      await task.promise;
      if (!live) return;
      const text = await source.getTextContent().catch(() => null);
      if (!live) return;
      const plain = text?.items.map(x => 'str' in x ? x.str + (x.hasEOL ? '\n' : ' ') : '').join('') ?? '';
      show({page, blocks: splitParagraphs(plain)});
      source.cleanup();
      onReady(page);
    };
    run().catch(() => { if (live) fail(true); });
    return () => { live = false; drawing?.cancel(); stopAll(); };
  }, [doc,page,zoom,onReady]);

  return <section className={'pdf-spread eb-paper' + (zoom ? ' pdf-wide' : '')}>
    <div className="pdf-left">
      <div className="eb-between">
        <small>PDF · หน้า {page} / {book.pages}</small>
        <button className="eb-link" aria-pressed={zoom} onClick={() => setZoom(!zoom)}><Icon name="expand" size={15}/>{zoom ? 'ย่อกลับ' : 'ขยายหน้า'}</button>
      </div>
      <div className="pdf-frame">
        {!loaded && !error && <div className="pdf-load" role="status"><Icon name="pdf" size={28}/>{doc ? 'กำลังเปิดหน้า ' + page : 'กำลังโหลด PDF ' + (pdf.bytes / 1e6).toFixed(1) + ' MB…'}</div>}
        {error && <div className="pdf-load" role="alert"><p>ยังแสดง PDF หน้านี้ไม่ได้</p>
          <button className="eb-tool" onClick={() => { setDoc(undefined); show(undefined); fail(false); restart(n=>n+1); }}>โหลดใหม่</button>
          <a className="eb-link" rel="noreferrer" target="_blank" href={pdfUrl(book.id)+'#page='+page}>เปิด PDF จากผู้จัดทำ ↗</a></div>}
        <canvas ref={sheet} hidden={!loaded || error} aria-label={book.title + ' หน้า ' + page}/>
      </div>
    </div>
    <div className="pdf-side">
      <div className="eb-between">
        <h2>อ่านและเก็บศัพท์</h2>
        {changeSize}
      </div>
      {snippet && <div className="pdf-text">
        <div className="eb-actions">
          <Listen line={snippet} title="ฟังข้อความ" />
          <Listen line={snippet} slow />
          <button className="eb-link" aria-pressed={blind} onClick={() => hide(!blind)}>{blind?'แสดงข้อความ':'ซ่อนข้อความ'}</button>
        </div>
        <div className="pdf-scroll" key={page + '-' + paragraph}>
          {blind ? <button className="ink-blind" onClick={() => hide(false)}>ฟังแล้วพูดตาม · แตะเพื่อดูข้อความ</button> :
            <p lang="en" className="ink-line" style={{fontSize:(19*scale)+'px'}}>{renderText(snippet)}</p>}
        </div>
        {blocks.length > 1 && <div className="pdf-para eb-between">
          <button className="eb-link" disabled={!paragraph} onClick={() => { stopAll(); setParagraph(n=>n-1); }}>← ก่อนหน้า</button>
          <small>ข้อความ {paragraph+1}/{blocks.length}</small>
          <button className="eb-link" disabled={paragraph+1>=blocks.length} onClick={() => { stopAll(); setParagraph(n=>n+1); }}>ถัดไป →</button>
        </div>}
        <small>แตะคำเพื่อเก็บศัพท์ · ข้อความจากหน้าสแกนอาจคลาดเคลื่อน ดูต้นฉบับประกอบ</small>
      </div>}
      {loaded && !snippet && <p>หน้านี้เป็นภาพหรือไม่มีข้อความให้เลือก ลองเก็บศัพท์จากประโยคฝึกด้านล่าง</p>}
      <div className="pdf-notes">
        <span className="eb-kicker">คำศัพท์ประจำเล่ม</span>
        <p className="ink-line" lang="en">{renderText(pdf.term)} · {pdf.meaning}</p>
        <p className="ink-line" lang="en">{renderText(book.hook)}</p>
        <Listen line={book.hook} title="ฟังประโยคตัวอย่าง"/>
        <details><summary>ฝึกเล่าเป็นภาษาอังกฤษ</summary>
          <p className="ink-line" lang="en">{renderText(book.question)}</p>
          <details><summary>ดูตัวอย่างคำตอบ</summary>
            <p className="ink-line" lang="en">{renderText(book.answer)}</p>
            <Listen line={book.answer} title="ฟังแล้วพูดตาม"/>
          </details>
        </details>
      </div>
    </div>
  </section>;
}
