// node scripts/tts/voice-jobs.mjs G27 X09 > jobs.json — the voiced lines of these episodes with their audio files, for check_voice.py
import { readFile } from 'node:fs/promises';
import { audioKey } from '../lib.mjs';

const man = JSON.parse(await readFile('public/audio/manifest.json', 'utf8'));
const jobs = [];
const add = (v, t) => { t = t.trim(); jobs.push({ text: t, file: man[audioKey(v, t)] ? `public/audio/${man[audioKey(v, t)]}` : null }); };
for (const id of process.argv.slice(2)) {
  const e = JSON.parse(await readFile(`content/b2/episodes/${id}.json`, 'utf8'));
  for (const s of e.scenes) {
    s.say.forEach((x) => add('liam', x));
    if (s.k === 'examples') s.items.forEach(([en]) => add(s.v && s.v !== 'will' ? s.v : 'will', en.replace(/\*\*/g, '')));
    if (s.k === 'dialogue') s.turns.forEach(([w, en]) => add(s.cast[w].v, en));
  }
}
const missing = jobs.filter((j) => !j.file);
if (missing.length) { console.error(`${missing.length} lines have no audio, e.g. "${missing[0].text}"`); process.exit(1); }
console.log(JSON.stringify(jobs));
