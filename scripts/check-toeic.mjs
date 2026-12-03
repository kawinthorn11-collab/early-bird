// node scripts/check-toeic.mjs — checks every TOEIC test in content/toeic against the real format and against answer patterns
// a test-taker could exploit (key position, key always longest or shortest). Exits 1 on any failure.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../content/toeic/', import.meta.url));
const COUNTS = { 1: 6, 2: 25, 3: 39, 4: 30, 5: 30, 6: 16, 7: 54 };
const VOICES = new Set(['liam', 'will', 'brian', 'chris', 'eric', 'george']);
let bad = 0;
const fail = (m) => { bad++; console.log('✗', m); };
for (const test of readdirSync(root)) {
  const blocks = readdirSync(join(root, test)).flatMap((f) => JSON.parse(readFileSync(join(root, test, f), 'utf8')));
  const qs = [];
  for (const b of blocks) {
    if (b.part === 1) qs.push({ n: b.n, part: 1, opts: b.statements.map((s) => s[1]), a: b.answer, audio: b.statements });
    else if (b.part === 2) qs.push({ n: b.n, part: 2, opts: b.responses.map((s) => s[1]), a: b.answer, audio: [b.q, ...b.responses] });
    else if (b.part === 3 || b.part === 4) b.questions.forEach((q, i) => qs.push({ n: b.n[i], part: b.part, opts: q.options, a: q.answer, audio: i ? [] : b.lines }));
    else if (b.part === 5) qs.push({ n: b.n, part: 5, opts: b.options, a: b.answer });
    else b.questions.forEach((q) => qs.push({ n: q.n, part: b.part, opts: q.options, a: q.answer }));
  }
  const ns = qs.map((q) => q.n).sort((x, y) => x - y);
  if (ns.length !== 200 || ns.some((n, i) => n !== i + 1)) fail(`${test}: items are not exactly 1-200 (${ns.length})`);
  for (const [p, c] of Object.entries(COUNTS)) { const k = qs.filter((q) => q.part === +p).length; if (k !== c) fail(`${test} part ${p}: ${k} items, real test has ${c}`); }
  for (const q of qs) {
    if (q.opts.length !== (q.part === 2 ? 3 : 4)) fail(`${test} #${q.n}: ${q.opts.length} options`);
    if (!(q.a >= 0 && q.a < q.opts.length)) fail(`${test} #${q.n}: answer out of range`);
    for (const [v, x] of q.audio ?? []) {
      if (!VOICES.has(v)) fail(`${test} #${q.n}: voice ${v} is not an allowed male voice`);
      if (/[฀-๿]/.test(x)) fail(`${test} #${q.n}: Thai in audio`);
      const caps = (x.match(/\b[A-Z]{2,}\b/g) ?? []).filter((w) => !['TV', 'UK', 'US', 'OK', 'ID', 'CEO'].includes(w));
      if (caps.length) fail(`${test} #${q.n}: all-caps ${caps.join(',')} would be spelled out`);
    }
  }
  for (const part of [[1, 2, 3, 4], [5, 6, 7]]) {
    const group = qs.filter((q) => part.includes(q.part) && q.opts.length === 4);
    const pos = [0, 1, 2, 3].map((k) => group.filter((q) => q.a === k).length / group.length);
    if (Math.max(...pos) > 0.32) fail(`${test} parts ${part.join('')}: one letter is the key ${Math.round(Math.max(...pos) * 100)}% of the time`);
  }
  for (const p of [3, 4, 5, 6, 7]) {
    const group = qs.filter((q) => q.part === p);
    const len = (q) => q.opts.map((o) => o.length);
    const longest = group.filter((q) => { const l = len(q); return l[q.a] > Math.max(...l.filter((_, k) => k !== q.a)); }).length / group.length;
    const shortest = group.filter((q) => { const l = len(q); return l[q.a] < Math.min(...l.filter((_, k) => k !== q.a)); }).length / group.length;
    console.log(`${test} part ${p}: key longest ${Math.round(longest * 100)}% · key shortest ${Math.round(shortest * 100)}%`);
    if (longest > 0.34) fail(`${test} part ${p}: the key is the longest option too often`);
    if (shortest > 0.4) fail(`${test} part ${p}: the key is the shortest option too often (${Math.round(shortest * 100)}%)`);
  }
}
console.log(bad ? `${bad} problem(s)` : 'all TOEIC checks passed');
process.exit(bad ? 1 : 0);
