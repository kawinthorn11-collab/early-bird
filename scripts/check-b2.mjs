// node scripts/check-b2.mjs — checks the Road to B2 content (content/b2) and prints how many voice characters it needs.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from './lib.mjs';

const VOICES = ['guide', 'ake', 'kind', 'strict', 'asian', 'reader', 'will', 'jess', 'charlie', 'lily', 'george', 'liam', 'chris', 'eric', 'brian'];
const KINDS = ['title', 'points', 'formula', 'examples', 'timeline', 'compare', 'fix', 'dialogue', 'chart', 'exam', 'tip'];
const TRACKS = ['grammar', 'talk', 'toeic', 'ielts', 'vocab', 'sound', 'slang'];
const errors = [];
const err = (f, m) => errors.push(`${f}: ${m}`);
const load = async (d) => {
  const dir = path.join(ROOT, 'content/b2', d);
  const fs = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.json')).sort();
  return Promise.all(fs.map(async (f) => { try { return { f, j: JSON.parse(await readFile(path.join(dir, f), 'utf8')) }; } catch (e) { err(f, `bad JSON: ${e.message}`); return null; } })).then((x) => x.filter(Boolean));
};

/** Answer key quality: one right option inside the list, positions spread, and the right option not usually the longest. */
function checkQs(f, qs, where) {
  if (!qs.length) return;
  const pos = [0, 0, 0, 0]; let longest = 0;
  qs.forEach((q, i) => {
    if (!Array.isArray(q.o) || q.o.length < 3) err(f, `${where} q${i + 1} needs 3+ options`);
    if (!(q.a >= 0 && q.a < q.o.length)) err(f, `${where} q${i + 1} answer out of range`);
    if (new Set(q.o).size !== q.o.length) err(f, `${where} q${i + 1} has duplicate options`);
    if (!q.why) err(f, `${where} q${i + 1} has no explanation`);
    pos[q.a] = (pos[q.a] ?? 0) + 1;
    if (q.o.some((o) => /^not given$/i.test(o))) return; // True/False/Not Given has a fixed option set
    const lens = q.o.map((o) => o.length);
    if (lens[q.a] === Math.max(...lens) && lens.filter((l) => l === lens[q.a]).length === 1) longest++;
  });
  if (qs.length >= 6 && longest > qs.length / 2) err(f, `${where}: the right answer is the longest option in ${longest}/${qs.length}`);
  if (qs.length >= 8 && Math.max(...pos) > qs.length * 0.45) err(f, `${where}: answers bunch on one position ${JSON.stringify(pos)}`);
}

const eps = await load('episodes');
const mocks = await load('mocks');
const weeks = new Map();
const chars = {}; // week -> voice characters
const add = (w, n) => { chars[w] = (chars[w] ?? 0) + n; };
for (const { f, j } of eps) {
  if (`${j.id}.json` !== f) err(f, 'id must match the file name');
  if (!TRACKS.includes(j.track)) err(f, `unknown track ${j.track}`);
  if (!['A2', 'B1', 'B2', 'C1'].includes(j.level)) err(f, `unknown level ${j.level}`);
  for (const k of ['title_th', 'title_en', 'goal_th']) if (!j[k]) err(f, `missing ${k}`);
  if (!(j.week >= 1 && j.week <= 52)) err(f, `week ${j.week} out of 1-52`); weeks.set(j.week, j.id);
  j.scenes.forEach((s, i) => {
    const at = `scene ${i + 1}`;
    if (!KINDS.includes(s.k)) err(f, `${at} unknown kind ${s.k}`);
    if (!Array.isArray(s.say) || !s.say.length) err(f, `${at} needs narration (say)`);
    if (s.k === 'exam' && s.say.length < 2) err(f, `${at} exam needs 2+ say lines (the last one reveals the answer)`);
    if (s.k === 'exam') checkQs(f, [{ q: s.q, o: s.o, a: s.a, why: s.why }], at);
    if (s.v && !VOICES.includes(s.v)) err(f, `${at} unknown voice ${s.v}`);
    if (s.k === 'dialogue') { s.cast.forEach((c) => VOICES.includes(c.v) || err(f, `${at} unknown voice ${c.v}`)); s.turns.forEach(([w]) => s.cast[w] || err(f, `${at} turn speaker ${w} missing`)); }
    if (s.k === 'chart') s.series.forEach((x) => x.data.length === s.labels.length || err(f, `${at} series ${x.name} length`));
    if (s.k === 'timeline') s.marks.forEach((m) => (m.at >= 0 && m.at <= 100) || err(f, `${at} mark out of range`));
    add(j.week, s.say.join('').length);
    if (s.k === 'examples') add(j.week, s.items.map(([en]) => en.replace(/\*\*/g, '')).join('').length);
    if (s.k === 'dialogue') add(j.week, s.turns.map((t) => t[1]).join('').length);
  });
  if (j.quiz.length < 8) err(f, `quiz has ${j.quiz.length} questions, want 8+`);
  checkQs(f, j.quiz, 'quiz');
}
for (const { f, j } of mocks) {
  if (`${j.id}.json` !== f) err(f, 'id must match the file name');
  weeks.set(j.week, j.id);
  j.sections.forEach((s, i) => {
    (s.audio ?? []).forEach(([v]) => VOICES.includes(v) || err(f, `section ${i + 1} unknown voice ${v}`));
    add(j.week, (s.audio ?? []).map((l) => l[1]).join('').length);
    if (!s.qs.length && !s.task) err(f, `section ${i + 1} has no questions and no task`);
    checkQs(f, s.qs, `section ${i + 1}`);
  });
}
const last = Math.max(...weeks.keys());
for (let w = 1; w <= last; w++) if (!weeks.has(w)) err('plan', `week ${w} has nothing (weeks must run 1-${last} without gaps)`);
const total = Object.values(chars).reduce((a, b) => a + b, 0);
console.log(`${eps.length} episodes, ${mocks.length} mocks, weeks used ${weeks.size}/52. Voice characters: ${total} (avg ${Math.round(total / Math.max(1, weeks.size))}/week)`);
if (process.argv.includes('--weeks')) console.log(Object.entries(chars).map(([w, n]) => `W${w}:${n}`).join(' '));
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
console.log('b2 content OK');
