import { Fragment, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import confetti from 'canvas-confetti';
import { reducedMotion } from './motion';
import { sfx } from './audio';

export const go = (path: string) => {
  if (history.state?.ebBack === path && history.length > 1) history.back();
  else if (location.hash==='#'+path) scrollStudy();
  else location.hash=path;
};
export const scrollStudy = (top=0) => {
  const view=document.querySelector<HTMLElement>('.docked .study-viewport');
  (view ?? window).scrollTo({top,behavior:'instant'});
};
export const studyY = () => document.querySelector<HTMLElement>('.docked .study-viewport')?.scrollTop ?? window.scrollY;

// Each collection owns its filters and position in the current history entry.
// A new visit from a shortcut starts fresh, even if another clip/book is open.
type Shelf = '/' | `/course/${string}` | '/words' | '/plan/words' | '/plan' | '/plan/week' | '/calendar' | '/advisor' | '/books' | '/books/listen' | '/books/phrases' | '/games' | '/cinema' | '/path/videos' | '/path/roles' | '/path/roles/denali' | '/path/find';
export function listState<T extends object>(shelf:Shelf, initial:T): {filters:T; y?:number} {
  const state=history.state?.ebList;
  return state?.shelf===shelf ? {filters:{...initial,...state.filters},y:state.y} : {filters:initial};
}
export function openFromList(shelf:Shelf, filters:object, path:string, seed?: {phrase?:string;sentence?:number}) {
  if (location.hash==='#'+path) return;
  history.replaceState({...history.state, ebList:{shelf,filters,y:studyY()}},'');
  go(path);
  history.replaceState({...history.state, ebBack:shelf,ebSeed:seed},'');
}

type Tap = MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>;
const PAPER = ['var(--pink)', 'var(--blue)', 'var(--yellow)', 'var(--green)'];

/** Where the tap landed; keyboard activation has no pointer, so use the element's centre. */
function pointOf(e: Tap) {
  if ('clientX' in e && (e.clientX || e.clientY)) return { x: e.clientX, y: e.clientY };
  const r = e.currentTarget.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Paper scraps and a ring fly out from the tap point. Lives on <body>, so it survives a page change. */
export function burst(e: Tap, color?: string) {
  sfx('tap');
  if (reducedMotion()) return;
  const { x, y } = pointOf(e);
  const el = document.createElement('div');
  el.className = 'fx-burst';
  el.style.cssText = `left:${x}px;top:${y}px`;
  el.innerHTML = '<b></b>' + Array.from({ length: 12 }, (_, i) =>
    `<i style="--a:${i * 30 + Math.random() * 20}deg;--d:${50 + Math.random() * 50}px;--c:${i % 3 === 0 && color ? color : PAPER[i % 4]}"></i>`).join('');
  document.body.append(el);
  setTimeout(() => el.remove(), 800);
}

/** Opening a lesson: burst, a colour wipe grows from the finger with the week stamped on it, then the route changes underneath. */
export function launch(to: string, e: Tap, { color = 'var(--pink)', label = '', withBurst = true }: { color?: string; label?: string; withBurst?: boolean } = {}) {
  if (withBurst) burst(e, color); else sfx('tap');
  if (reducedMotion()) { go(to); return; }
  const { x, y } = pointOf(e);
  const el = document.createElement('div');
  el.className = 'fx-wipe';
  el.style.cssText = `--x:${x}px;--y:${y}px;--c:${color}`;
  el.innerHTML = label ? `<span>${label.replace(/[<&]/g, '')}</span>` : '';
  document.body.append(el);
  setTimeout(() => { go(to); scrollStudy(); el.classList.add('out'); }, 420);
  setTimeout(() => el.remove(), 1000);
}

/** Render **bold** and __blank__ markers in content strings. */
export function rich(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|~~[^~]+~~)/g).map((part, i) =>
    part.startsWith('**') ? <b key={i} className="hl">{part.slice(2, -2)}</b>
      : part.startsWith('~~') ? <s key={i}>{part.slice(2, -2)}</s> : <Fragment key={i}>{part}</Fragment>);
}

/** A clickable card bursts paper on tap unless `onClick` takes over the effect itself (it receives the event). */
export function Card({ children, className = '', onClick, style }: { children: ReactNode; className?: string; onClick?: (e: Tap) => void; style?: CSSProperties }) {
  const fire = (e: Tap) => { if (onClick!.length === 0) burst(e); onClick!(e); };
  return <div className={`card ${className} ${onClick ? 'clickable' : ''}`} style={style} onClick={onClick && fire}
    {...(onClick && { role: 'button', tabIndex: 0, onKeyDown: (e: KeyboardEvent<HTMLElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(e); } } })}>{children}</div>;
}

export function Steps({ labels, at }: { labels: string[]; at: number }) {
  return (
    <div className="track">
      <ol className="steps" style={{ '--n': labels.length, '--at': Math.min(at, labels.length - 1) } as CSSProperties}>
        {labels.map((l, i) => <li key={l} className={i < at ? 'done' : i === at ? 'now' : ''}><span>{i < at ? <Check size={14} label="ผ่านแล้ว" /> : i + 1}</span><em>{l}</em></li>)}
      </ol>
      <div className="steps-cap">ขั้น {Math.min(at + 1, labels.length)}/{labels.length} · {labels[Math.min(at, labels.length - 1)]}</div>
    </div>
  );
}

const ICONS = {
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  speaker: 'M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
  check: 'M5 12.5l4.5 4.5L19 7',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M9 5v14M15 5v14',
  stop: 'M6.5 6.5h11v11h-11z',
  prev: 'M18 6l-9 6 9 6zM6 5v14',
  next: 'M6 6l9 6-9 6zM18 5v14',
  expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  replay: 'M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5',
  timer: 'M12 9v4l2.5 1.5M9.5 2.5h5M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
  trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8',
};

export function Icon({ name, size = 18 }: { name: keyof typeof ICONS; size?: number }) {
  return <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={ICONS[name]} {...(name === 'check' && { className: 'draw', pathLength: 1 })} /></svg>;
}

/** A check or cross that draws itself in, for answer feedback. */
export function Check({ size = 18, label, cross = false }: { size?: number; label?: string; cross?: boolean }) {
  return <svg className="tick" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
    <path className="draw" pathLength={1} d={cross ? 'M7 7l10 10M17 7L7 17' : ICONS.check} /></svg>;
}

/** Small speaker button that reads `text` aloud. */
export function Listen({ onClick, label = 'ฟัง' }: { onClick: () => void; label?: string }) {
  return <button className="link icon-btn" aria-label={label} title={label} onClick={onClick}><Icon name="speaker" /></button>;
}

export function Back({ to = '/' }: { to?: string }) {
  return <button className="ghost back" onClick={() => go(to)}>← กลับ</button>;
}

export function Disclaimer() {
  return <p className="disclaimer">ไม่ใช่เว็บไซต์ทางการของมหาวิทยาลัยกรุงเทพ</p>;
}

export function celebrate(big = false) {
  confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, disableForReducedMotion: true });
  if (!big) return;
  [250, 600].forEach((ms) => setTimeout(() => {
    confetti({ particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.75 }, disableForReducedMotion: true });
    confetti({ particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.75 }, disableForReducedMotion: true });
  }, ms));
}

/** A coloured glow around the screen edge for an answer; a short buzz on wrong where the phone supports it. */
export function flash(ok: boolean) {
  if (!ok) navigator.vibrate?.(40);
  if (reducedMotion()) return;
  const el = document.createElement('div');
  el.className = `fx-flash ${ok ? 'ok' : 'no'}`;
  document.body.append(el);
  setTimeout(() => el.remove(), 650);
}

const cheers = ['เก่งมาก', 'แบบนี้แหละ', 'ถูกเผง', 'สบายมาก', 'โอ้โห ไวด้วย', 'ใช่เลย'];
const comforts = ['ไม่เป็นไรนะ ผิดตอนซ้อมดีกว่าผิดตอนสอบ', 'เกือบแล้ว! ดูเหตุผลข้างล่างนิดนึง', 'ข้อนี้จะกลับมาให้แก้มือในวันพรุ่งนี้', 'จุดนี้หลอกคนเยอะมาก ไม่ใช่เราคนเดียว'];
export const cheer = () => cheers[Math.floor(Math.random() * cheers.length)];
export const comfort = () => comforts[Math.floor(Math.random() * comforts.length)];

export const LETTERS = ['1', '2', '3', '4'];
