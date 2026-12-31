import { useEffect, useState, type CSSProperties } from 'react';
import { useStore } from './store';
import { seasonYear } from './season';

/** Repeatable 0..1 noise, so the lights and the snow keep the same hand-placed look on every visit. */
const rnd = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
const f1 = (n: number) => n.toFixed(1);

const SPAN = 56;
const INKS = ['pink', 'yellow', 'blue', 'yellow', 'pink-ink', 'blue'] as const;
const LIGHTS = Array.from({ length: 48 }, (_, i) => {
  const x0 = i * SPAN, x1 = x0 + SPAN, cx = x0 + SPAN / 2 + (rnd(i) - 0.5) * 14, cy = 6 + rnd(i + 99) * 4;
  // the bulb hangs where the sagging string is lowest, the midpoint of its curve
  return { cx, cy, x1, bx: (x0 + 2 * cx + x1) / 4, by: 0.5 + cy / 2, tilt: (rnd(i + 7) - 0.5) * 32, ink: INKS[i % INKS.length] };
});
const STRING = 'M0 1' + LIGHTS.map((l) => `Q${f1(l.cx)} ${f1(l.cy)} ${l.x1} 1`).join('');
const GLASS = 'M-1.8 2.2C-3.6 3.7-2.9 7.1 0 9.3C2.9 7.1 3.6 3.7 1.8 2.2Z';

const FLAKES = Array.from({ length: 44 }, (_, i) => {
  const star = i % 5 === 2;
  return {
    star,
    style: {
      '--x': `${f1((i * 61.8) % 100)}%`,
      '--s': `${f1(star ? 8 + rnd(i + 3) * 3 : 3 + rnd(i + 3) * 4)}px`,
      '--fall': `${f1(20 + rnd(i + 5) * 14)}s`,
      '--delay': `${f1(-rnd(i + 11) * 34)}s`,
      '--w': `${f1(4 + rnd(i + 13) * 10)}px`,
      '--sway': `${f1(3.5 + rnd(i + 17) * 3)}s`,
    } as CSSProperties,
  };
});

/** December issue decoration: a string of printed lights under the header. */
export function Season() {
  return (
    <div className="xmas-garland" aria-hidden="true">
      <svg width={LIGHTS.length * SPAN} height="17">
        <path className="xmas-string" d={STRING} />
        {LIGHTS.map((l, i) => (
          <g key={i} className={`bulb b-${l.ink}`} transform={`translate(${f1(l.bx)} ${f1(l.by)}) rotate(${f1(l.tilt)})`}>
            <path className="bulb-off" d={GLASS} transform="translate(1.2 0.9)" />
            <path className="bulb-glass" d={GLASS} />
            <rect className="bulb-cap" x="-1.8" y="-0.4" width="3.6" height="2.9" rx="0.7" />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Slow snow behind the pages. Rendered outside the header: a header with backdrop-filter would trap a fixed layer inside it. */
export function Snow() {
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const f = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  return (
    <div className={`snow ${hidden ? 'paused' : ''}`} aria-hidden="true">
      {FLAKES.map((f, i) => <i key={i} className={f.star ? 'star' : undefined} style={f.style} />)}
    </div>
  );
}

/** One-time nudge beside the sound toggle: browsers block autoplay, so the Christmas music waits for a tap. */
export function SoundHint() {
  const { s, setSettings } = useStore();
  const year = seasonYear();
  const seen = s.xmasHintYear === year;
  useEffect(() => { if (s.music && !seen) setSettings({ xmasHintYear: year }); }, [s.music, seen]);
  if (s.music || seen) return null;
  return (
    <div className="xmas-hint">
      <button onClick={() => setSettings({ music: true, adaptiveMusic:false, musicTrack: 'xmas', xmasHintYear: year })}>เปิดเพลงคริสต์มาส<br />เบา ๆ</button>
      <button className="xmas-hint-x" aria-label="ปิดคำแนะนำ" onClick={() => setSettings({ xmasHintYear: year })}>×</button>
    </div>
  );
}
