// Fetches each listed YouTube clip's details and English captions with yt-dlp, and splits the captions into timed sentences.
// Output goes to scripts/clips/raw/<id>.json, which stays out of git: the caption text belongs to the channel.
// Only sentence times (not text) reach the app. Usage: node scripts/clips/fetch.mjs [id ...]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url)), raw = join(dir, 'raw'), tmp = join(raw, 'tmp');
mkdirSync(tmp, { recursive: true });
const list = JSON.parse(readFileSync(join(dir, 'list.json'), 'utf8'));
const kindOf = Object.fromEntries(Object.entries(list).flatMap(([k, ids]) => ids.map((id) => [id, k])));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(kindOf);

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const sec = (t) => { const [h, m, s] = t.split(':'); return +h * 3600 + +m * 60 + +s; };

/** Words with start times from a YouTube VTT; rolling auto-captions repeat each line, so only the timed words count. */
export function words(vtt) {
  const out = [];
  const cues = vtt.split(/\n\n+/).map((b) => b.split('\n')).filter((b) => b.some((l) => l.includes('-->')));
  const timed = cues.some((b) => b.some((l) => /<\d\d:\d\d:\d\d\.\d+>/.test(l)));
  for (const b of cues) {
    const at = sec(b.find((l) => l.includes('-->')).split(' --> ')[0]);
    const text = b.slice(b.findIndex((l) => l.includes('-->')) + 1);
    if (timed) {
      const line = text.find((l) => /<\d\d:\d\d:\d\d\.\d+>/.test(l) || /<c>/.test(l));
      if (!line) continue;
      let t = at;
      for (const part of line.split(/(<\d\d:\d\d:\d\d\.\d+>)/)) {
        const m = /^<(\d\d:\d\d:\d\d\.\d+)>$/.exec(part);
        if (m) { t = sec(m[1]); continue; }
        for (const w of decode(part.replace(/<\/?c>/g, '')).trim().split(/\s+/).filter(Boolean)) out.push({ t, w });
      }
    } else {
      const ws = decode(text.join(' ').replace(/<[^>]+>/g, '')).trim().split(/\s+/).filter(Boolean);
      const end = sec(b.find((l) => l.includes('-->')).split(' --> ')[1].split(' ')[0]);
      ws.forEach((w, i) => out.push({ t: at + ((end - at) * i) / ws.length, w }));
    }
  }
  return out;
}

/** Sentences: break at end punctuation, at a pause over 1.2 s, or after 12 s. */
export function sentences(ws) {
  const out = []; let cur = [];
  const flush = (end) => { if (cur.length) out.push({ s: +cur[0].t.toFixed(2), e: +end.toFixed(2), t: cur.map((x) => x.w).join(' ') }); cur = []; };
  ws.forEach((x, i) => {
    const next = ws[i + 1];
    cur.push(x);
    if (!next) return flush(x.t + 1);
    if (/[.?!]["”’)]*$/.test(x.w) || next.t - x.t > 1.2 || next.t - cur[0].t > 12) flush(next.t);
  });
  return out;
}

for (const id of ids) {
  const file = join(raw, `${id}.json`);
  if (existsSync(file)) { console.log(`${id} already fetched`); continue; }
  try {
    const meta = JSON.parse(execFileSync('yt-dlp', ['--skip-download', '--ignore-no-formats-error', '--write-subs', '--write-auto-subs', '--sub-langs', 'en,en-US,en-GB', '--sub-format', 'vtt', '-o', join(tmp, id), '--dump-json', '--no-simulate', `https://www.youtube.com/watch?v=${id}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }));
    const subs = readdirSync(tmp).filter((f) => f.startsWith(id) && f.endsWith('.vtt'));
    const manual = subs.find((f) => meta.subtitles && Object.keys(meta.subtitles).some((l) => f.endsWith(`.${l}.vtt`)));
    const pick = manual ?? subs[0];
    if (!pick) { console.log(`${id} has no English captions, skipped`); continue; }
    const lines = sentences(words(readFileSync(join(tmp, pick), 'utf8')));
    writeFileSync(file, JSON.stringify({ id, kind: kindOf[id], title: meta.title, channel: meta.channel, duration: meta.duration, embed: meta.playable_in_embed, captions: manual ? 'manual' : 'auto', lines }, null, 1));
    console.log(`${id} ${kindOf[id]} ${meta.duration}s ${lines.length} sentences (${manual ? 'manual' : 'auto'}) ${meta.title}`);
  } catch (e) { console.log(`${id} failed: ${String(e.message).split('\n')[0]}`); }
}
rmSync(tmp, { recursive: true, force: true });
