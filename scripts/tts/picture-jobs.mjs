// Built only for the reviewed, openly licensed picture editions listed in CREDITS.md.
// node scripts/tts/picture-jobs.mjs | python scripts/tts/kokoro_tts.py
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const narrators = {
  'pdf-supper': 'liam', 'pdf-cat-search': 'will', 'pdf-soccer-star': 'will',
  'pdf-leaving-home': 'liam', 'pdf-weather-book': 'liam', 'pdf-feelings': 'will',
  'pdf-school-clothes': 'liam', 'pdf-animal-sounds': 'will', 'pdf-my-body': 'will',
  'pdf-hair-styles': 'george', 'pdf-little-brother': 'liam', 'pdf-two': 'george',
  'pdf-fire-light': 'liam', 'pdf-making-amends': 'will', 'pdf-tingi': 'liam',
};

export function pictureJobs(books) {
  const jobs=[];
  for (const {id,pdf,pages,level} of books) {
    if (pdf.document!=='picture') continue;
    const voice=narrators[id];
    const folder='public/books/pictures/'+id;
    const reading=JSON.parse(readFileSync('content/picture-readings/'+id+'.json','utf8'));
    if (!voice || reading.pages.length!==pages-2 || reading.source!==pdf.url || !pdf.license || reading.license!==pdf.license) {
      throw Error('Check edition and source credits for '+id);
    }
    // Printed folios and the publisher credit page aren't spoken. Keep the PDF page number.
    for(const [index,page] of reading.pages.entries()) {
      // Disambiguate a name or sound for Kokoro without changing any visible words.
      const spoken=page.replace('Meh, meh.', '[Meh](/mˈɛ/), [meh](/mˈɛ/).')
        .replace('Is it next to', 'Is it, next to');
      const text=spoken.replace(/…/g,', ').replace(/\s+,|,\s*,/g,',').replace(/^,\s*|,\s*$/g,'').trim();
      jobs.push({out:folder+'/'+(index+2)+'.webm',text,voice,bitrate:24,speed:level==='A1'?0.87:0.92});
    }
  }
  return jobs;
}

if (import.meta.url===pathToFileURL(process.argv[1]??'').href) {
  const books=JSON.parse(readFileSync('content/editions.json','utf8'));
  const jobs=pictureJobs(books);
  console.log(JSON.stringify(process.argv.includes('--all')?jobs:jobs.filter(j=>!existsSync(j.out))));
}
