// Small motion pieces in the spirit of Magic UI (magicui.design), rebuilt in plain React + CSS for this app's paper look.
// Every one settles to a still, readable state under prefers-reduced-motion.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { reducedMotion } from './motion';

/** A light that runs around the parent's border (Magic UI "Border Beam"). The parent needs position: relative. */
export const Beam = ({ slow = false }: { slow?: boolean }) => <span className={`fx-beam ${slow ? 'slow' : ''}`} aria-hidden="true" />;

/** A glint that sweeps across a button every few seconds (Magic UI "Shiny Button"). */
export const Shine = () => <span className="fx-shine" aria-hidden="true" />;

const shown = new Map<string, number>();
/** A number that rolls from the value last shown under `id` to the new one (Magic UI "Number Ticker"); survives a remount. */
export function Ticker({ value, id, ms = 700 }: { value: number; id: string; ms?: number }) {
  const [v, setV] = useState(() => shown.get(id) ?? value);
  useEffect(() => {
    const a = shown.get(id) ?? value;
    shown.set(id, value);
    if (a === value || reducedMotion()) { setV(value); return; }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(a + (value - a) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, id, ms]);
  return <>{v}</>;
}

/** Circular progress that fills to `value / max` (Magic UI "Animated Circular Progress Bar"). */
export function Ring({ value, max, size = 44, children, label }: { value: number; max: number; size?: number; children?: ReactNode; label: string }) {
  const pct = max ? Math.min(100, (100 * value) / max) : 0;
  return (
    <span className={`fx-ring ${pct >= 100 ? 'full' : ''}`} style={{ width: size, height: size } as CSSProperties} role="img" aria-label={label}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="15.5" pathLength={100} className="fx-ring-bg" />
        <circle cx="18" cy="18" r="15.5" pathLength={100} className="fx-ring-fg" style={{ strokeDashoffset: 100 - pct }} />
      </svg>
      <b aria-hidden="true">{children}</b>
    </span>
  );
}

/** An endless ribbon that pauses under the pointer (Magic UI "Marquee"). Content is rendered twice so the loop has no seam. */
export function Marquee({ children, reverse = false, seconds = 40, label }: { children: ReactNode; reverse?: boolean; seconds?: number; label: string }) {
  return (
    <div className={`fx-marquee ${reverse ? 'rev' : ''}`} style={{ '--s': `${seconds}s` } as CSSProperties} role="region" aria-label={label}>
      <div className="fx-marquee-track">{children}</div>
      <div className="fx-marquee-track" aria-hidden="true" {...{ inert: '' }}>{children}</div>
    </div>
  );
}

/** Cycles through short lines, each one dropping in (Magic UI "Word Rotate"). */
export function WordRotate({ words, ms = 3200 }: { words: ReactNode[]; ms?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (words.length < 2 || reducedMotion()) return;
    const t = setInterval(() => setI((n) => (n + 1) % words.length), ms);
    return () => clearInterval(t);
  }, [words.length, ms]);
  return <span className="fx-rotate"><span key={i}>{words[i % words.length]}</span></span>;
}

/** Text with a slowly drifting colour gradient (Magic UI "Aurora Text"). */
export const Aurora = ({ children }: { children: ReactNode }) => <span className="fx-aurora">{children}</span>;

/** Emojis that circle the child (Magic UI "Orbiting Circles"). */
export function Orbit({ items, radius = 140, children }: { items: string[]; radius?: number; children: ReactNode }) {
  return (
    <div className="fx-orbit" style={{ '--r': `${radius}px` } as CSSProperties}>
      {children}
      {items.map((x, i) => <span key={i} className="fx-orbit-dot" style={{ '--k': i / items.length } as CSSProperties} aria-hidden="true">{x}</span>)}
    </div>
  );
}

/**
 * One listener for the whole app: any element with class "fx-glow" gets a soft glow that follows the pointer
 * (Magic UI "Magic Card"). CSS reads --mx / --my; leaving the card parks the glow off-card.
 * Gated by hover capability, prefers-reduced-motion (live), RAF throttling, and skipped on unified Lodge shells.
 */
export function useSpotlight() {
  useEffect(() => {
    const hoverMq = matchMedia('(hover: hover)');
    const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
    let last: HTMLElement | null = null;
    let raf = 0;
    let pending: PointerEvent | null = null;

    const park = () => { last?.style.setProperty('--mx', '-999px'); last = null; };
    const flush = () => {
      raf = 0;
      const e = pending;
      pending = null;
      if (!e || !hoverMq.matches || reduceMq.matches || document.querySelector('.app-shell.docked')) { park(); return; }
      const el = (e.target as Element | null)?.closest?.<HTMLElement>('.fx-glow') ?? null;
      if (el !== last) park();
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
      last = el;
    };
    const move = (e: PointerEvent) => {
      if (!hoverMq.matches || reduceMq.matches) return;
      pending = e;
      if (!raf) raf = requestAnimationFrame(flush);
    };
    const onPrefChange = () => { if (reduceMq.matches || !hoverMq.matches) park(); };

    addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', park);
    reduceMq.addEventListener('change', onPrefChange);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', park);
      reduceMq.removeEventListener('change', onPrefChange);
      park();
    };
  }, []);
}

const TILT = '.card.clickable, .sb-hero, .sb-postcard, .pet-card, .trail-card, .clip-card, .note, .side-tools button, .sk, .side-card, .pt-card, .plan-row, .phrase';
/** In the 3D look outside the unified Lodge shell, the card under the pointer leans toward it. CSS reads --rx / --ry. */
export function useTilt() {
  useEffect(() => {
    const hoverMq = matchMedia('(hover: hover)');
    const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
    let last: HTMLElement | null = null;
    let raf = 0;
    let pending: PointerEvent | null = null;

    const flat = () => { last?.style.removeProperty('--rx'); last?.style.removeProperty('--ry'); last = null; };
    const flush = () => {
      raf = 0;
      const e = pending;
      pending = null;
      if (!e || !hoverMq.matches || reduceMq.matches || document.documentElement.dataset.look !== '3d' || document.querySelector('.app-shell.docked')) {
        flat();
        return;
      }
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(TILT) ?? null;
      if (el !== last) flat();
      if (!el) return;
      const r = el.getBoundingClientRect();
      const k = Math.min(1, 380 / Math.max(r.width, r.height)) * 7;
      el.style.setProperty('--rx', `${(((e.clientX - r.left) / r.width) - 0.5) * 2 * k}deg`);
      el.style.setProperty('--ry', `${(0.5 - ((e.clientY - r.top) / r.height)) * 2 * k}deg`);
      last = el;
    };
    const move = (e: PointerEvent) => {
      if (!hoverMq.matches || reduceMq.matches) return;
      pending = e;
      if (!raf) raf = requestAnimationFrame(flush);
    };
    const onPrefChange = () => { if (reduceMq.matches || !hoverMq.matches) flat(); };

    addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', flat);
    reduceMq.addEventListener('change', onPrefChange);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', flat);
      reduceMq.removeEventListener('change', onPrefChange);
      flat();
    };
  }, []);
}
