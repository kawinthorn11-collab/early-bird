// Offline verification for manually obtained publisher copies. Keep these copies
// outside the project. The Pages build ships links and our own prompts only.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const dir=process.argv[2];
if(!dir) throw Error('Usage: node scripts/books/check-workshops.mjs /path/to/private/editions');
const books=JSON.parse(readFileSync('content/editions.json','utf8')).filter(b=>b.series==='workshop');
let pages=0;
const errors=[];
for(const {id,pdf,pages:count} of books) {
  let task;
  try {
    const data=readFileSync(join(dir,id+'.pdf'));
    if(data.length!==pdf.bytes || createHash('sha256').update(data).digest('hex')!==pdf.sha256) {
      throw Error('File differs from the catalog edition');
    }
    task=getDocument({data:new Uint8Array(data),isEvalSupported:false,useWasm:false,verbosity:0});
    const doc=await task.promise;
    if(doc.numPages!==count) throw Error('Page count differs from catalog');
    const page=await doc.getPage(pdf.start);
    const text=(await page.getTextContent()).items.map(i=>i.str??'').join(' ');
    const words=text.toLowerCase().match(/[a-zé]+(?:['’][a-zé]+)*/g)??[];
    if(!words.includes(pdf.term)) throw Error('Study word missing on page '+pdf.start);
    pages+=doc.numPages;
  } catch(e) {
    errors.push(id+': '+e.message);
  } finally {
    await task?.destroy();
  }
}
if(errors.length) throw Error(errors.join('\n'));
console.log(books.length+' publisher files match the catalog, '+pages+' pages, all study words found.');
