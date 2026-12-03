// Merges caption timings (scripts/clips/raw) with the Thai study notes (scripts/clips/notes) into src/clips.json.
// Only sentence start times leave raw/, never caption text. Fails on any note that does not match its clip.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const list = JSON.parse(readFileSync(join(dir, 'list.json'), 'utf8'));
const LEVELS = ['A2', 'B1', 'B2', 'C1'];
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const norm = (s) => decode(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/(^| )'+|'+( |$)/g, ' ').replace(/\s+/g, ' ').trim();
const errors = [], clips = [];

for (const [kind, ids] of Object.entries(list)) for (const id of ids) {
  const rawFile = join(dir, 'raw', `${id}.json`), noteFile = join(dir, 'notes', `${id}.json`);
  if (!existsSync(rawFile)) continue;
  if (!existsSync(noteFile)) { errors.push(`${id}: no notes yet`); continue; }
  const raw = JSON.parse(readFileSync(rawFile, 'utf8')), n = JSON.parse(readFileSync(noteFile, 'utf8'));
  const bad = (m) => errors.push(`${id}: ${m}`);
  const said = ` ${norm(raw.lines.map((l) => l.t).join(' '))} `;
  if (!LEVELS.includes(n.level)) bad(`level ${n.level}`);
  if (!n.sections?.length) bad('no sections');
  n.sections?.forEach((s, i) => {
    if (!(s.at >= 0 && s.at < raw.duration)) bad(`section ${i} at ${s.at} is outside the clip`);
    if (i && s.at <= n.sections[i - 1].at) bad(`section ${i} is out of order`);
    if (!s.title_th || (s.detail_th ?? '').length < 40) bad(`section ${i} detail is too thin`);
  });
  n.phrases?.forEach((p, i) => {
    const w = p.en.trim().split(/\s+/).length;
    if (w > (kind === 'song' ? 2 : 10)) bad(`phrase ${i} "${p.en}" is ${w} words`);
    if (/[฀-๿]/.test(p.en)) bad(`phrase ${i} has Thai in en`);
    if (!said.includes(` ${norm(p.en)} `)) bad(`phrase ${i} "${p.en}" is not in the captions`);
  });
  const cuts = [];
  for (const l of raw.lines) if (!cuts.length || l.s - cuts[cuts.length - 1] >= 2) cuts.push(Math.round(l.s * 10) / 10);
  const end = Math.ceil(raw.lines[raw.lines.length - 1].e);
  clips.push({ id, kind, title: raw.title, title_th: n.title_th, channel: raw.channel, level: n.level, minutes: Math.max(1, Math.round(raw.duration / 60)),
    about_th: n.about_th, sections: n.sections, phrases: n.phrases, tips_th: n.tips_th ?? [], cuts: [...cuts, end] });
}

if (errors.length) { console.error(errors.join('\n')); if (!process.argv.includes('--partial')) process.exit(1); }
clips.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
writeFileSync(fileURLToPath(new URL('../../src/clips.json', import.meta.url)), JSON.stringify(clips));
console.log(`${clips.length} clips written to src/clips.json`);
