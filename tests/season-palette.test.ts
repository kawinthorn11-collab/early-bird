import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles.css', 'utf8');
const block = (re: RegExp) => { const m = css.match(re); assert.ok(m, `token block ${re} exists`); return Object.fromEntries([...m[1].matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((x) => [x[1], x[2]])); };
const baseLight = block(/^:root \{([^}]*)\}/m), baseDark = block(/^:root\[data-theme="dark"\] \{([^}]*)\}/m);
const xmasDarkMedia = block(/:root\[data-season="christmas"\]:not\(\[data-theme="light"\]\) \{([^}]*)\}/);
const xmasDark = block(/:root\[data-season="christmas"\]\[data-theme="dark"\] \{([^}]*)\}/);
assert.deepEqual(xmasDarkMedia, xmasDark, 'both dark Christmas blocks carry the same tokens');
const light = { ...baseLight, ...block(/:root\[data-season="christmas"\] \{([^}]*)\}/) };
const xmasLight = block(/:root\[data-season="christmas"\] \{([^}]*)\}/);
const dark = { ...baseLight, ...baseDark, ...xmasLight, ...xmasDark };

const lin = (c: number) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const rgb = (h: string) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16)));
const lum = (h: string) => { const [r, g, b] = rgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const oklab = (h: string) => { const [r, g, b] = rgb(h); const [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0514 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map(Math.cbrt);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const distance = (a: string, b: string) => { const p = oklab(a), q = oklab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 100; };

for (const [mode, t] of [['light', light], ['dark', dark]] as const) {
  const need = (fg: string, bg: string, min: number) => assert.ok(contrast(t[fg] ?? fg, t[bg] ?? bg) >= min, `${mode}: ${fg} on ${bg} is ${contrast(t[fg] ?? fg, t[bg] ?? bg).toFixed(2)}, needs ${min}`);
  for (const bg of ['paper', 'surface', 'sunk', 'snow']) for (const fg of ['ink', 'muted', 'blue', 'pink-ink', 'night']) need(fg, bg, 4.5);
  for (const bg of ['paper', 'surface']) need('pink', bg, 3);
  need('on-accent', 'blue', 4.5);
  // talk/slang fill is cranberry in season, and its text colour is --on-accent
  need('on-accent', 'pink-ink', 4.5);
  for (const bg of ['paper', 'surface']) for (const fg of ['ok', 'no']) need(fg, bg, 4.5);
  for (const bg of ['pink', 'yellow']) need('#1c1a20', bg, 4.5);
  if (mode === 'light') for (const tk of ['night', 'pink-ink']) need('#ffffff', tk, 4.5);
  assert.ok(distance(t['pink-ink'], t.red) >= 14, `${mode}: talk and IELTS track colours stay apart`);
}
console.log('season palette tests passed');
