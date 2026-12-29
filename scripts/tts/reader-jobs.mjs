// These are the app's own practice prompts and definitions. No publisher text is copied.
// node scripts/tts/reader-jobs.mjs | python scripts/tts/kokoro_tts.py
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { audioKey } from '../lib.mjs';

export function readerJobs(books) {
  const jobs = new Map();
  for (const { pdf, hook, question, answer } of books) {
    for (const [voice, line] of [
      ['liam', pdf.term + '. ' + pdf.meaning], ['liam', hook], ['will', question], ['liam', answer],
    ]) {
      const out = 'public/books/voice/' + audioKey(voice, line) + '.webm';
      // Keep original text in the shared cache key, but disambiguate homographs for the narrator.
      const text = line.replace(/café/gi,'cafe').replace(/\bISS\b/g, 'I S S').replace(/\bESL\b/g, 'E S L')
        .replace(/\bresume\b/g,'[résumé](/ɹˈɛzəmˌA/)')
        .replace(/^record\. to write/,'[record](/ɹɪkˈɔɹd/). to write')
        .replace(/\breuse\b/g,'[reuse](/ɹijˈuz/)');
      const existing = jobs.get(out);
      if (existing && existing.text !== text) throw Error('Audio path collision: ' + out);
      jobs.set(out, { voice, text, out, bitrate:24 });
    }
  }
  return [...jobs.values()];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync('public/books/voice', {recursive:true});
  const jobs = readerJobs(JSON.parse(readFileSync('content/editions.json','utf8')));
  const missing = jobs.filter(({out}) => !(statSync(out, {throwIfNoEntry:false})?.size > 1500));
  console.log(JSON.stringify(process.argv.includes('--all') ? jobs : missing));
}
