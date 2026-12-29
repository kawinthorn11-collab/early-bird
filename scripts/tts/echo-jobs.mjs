// Isolated practice takes keep connected speech in the original full-length line.
// node scripts/tts/echo-jobs.mjs [C01 I39 ...] | python scripts/tts/kokoro_tts.py
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { audioKey } from '../lib.mjs';

const readings = {
  'I read': 'I [read](/ɹˈɛd/).',
  'and read a report.': 'and [read](/ɹˈid/) a report.',
  'bailed on us': '[bailed](/bˈAld/) on us.',
  'liked the app.': '[liked](/lˈIkt/) the app.',
  'show Gate A.': 'show Gate [A](/ˈA/).',
  'at Gate C.': 'at Gate [C](/sˈi/).',
  'I used to': 'I [used](/jˈust/) to.',
  'I had my glasses fixed': 'I [had](/hˈæd/) my glasses fixed.',
};

export function echoJobs(ids = []) {
  const lessons = JSON.parse(readFileSync('content/b2/minute.json','utf8'));
  const jobs = new Map();
  for (const id of ids.length ? ids : Object.keys(lessons)) {
    if (!lessons[id]?.chunks?.length) throw Error('No phrases in ' + id);
    for (const phrase of lessons[id].chunks) {
      const key = audioKey('echo', phrase);
      if (jobs.has(key) && jobs.get(key).phrase !== phrase) throw Error('Key collision for ' + phrase);
      const text = readings[phrase] ?? (/[!?.]$/.test(phrase) ? phrase : phrase.replace(/,$/, '') + '.');
      jobs.set(key, {
        phrase, text, voice: 'will', speed: 0.91, pronunciation: true, bitrate: 24,
        out: 'public/echo/' + key + '.webm',
      });
    }
  }
  return jobs;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const ids = process.argv.slice(2);
  const jobs = [...echoJobs(ids).values()];
  mkdirSync('public/echo', {recursive:true});
  console.log(JSON.stringify(ids.length ? jobs : jobs.filter(job => !existsSync(job.out))));
}
