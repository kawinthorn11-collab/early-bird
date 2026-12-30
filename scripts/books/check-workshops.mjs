// The only complete workshop files on Pages are the licensed picture books.
// Verify the other publisher files privately, independently of the public build.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { readingBlocks,spacedPdfItems } from '../../src/pdfText.ts';
import { getDocument, OPS, Util } from 'pdfjs-dist/legacy/build/pdf.mjs';

// The compact reader displays the picture window from this template. Check
// publisher geometry, including the different top margin on the front cover.
async function checkWindow(folio,n) {
  const {fnArray,argsArray}=await folio.getOperatorList();
  const {width,height}=folio.getViewport({scale:1});
  const stack=[],images=[];
  let matrix=[1,0,0,1,0,0];
  fnArray.forEach((op,i)=>{
    if (op===OPS.save) stack.push(matrix);
    if (op===OPS.restore) matrix=stack.pop();
    if (op===OPS.transform) matrix=Util.transform(matrix,argsArray[i]);
    if ((op===OPS.paintImageXObject || op===OPS.paintInlineImageXObject) && matrix[0]>300) images.push(matrix);
  });
  const expected=[328,0,0,328,44.8,height-(n===1?64:44.8)-328];
  if (width!==792 || height!==612 || images.length!==1 ||
      images[0].some((x,i)=>Math.abs(x-expected[i])>.1)) throw Error('Check picture viewport on page '+n);
}

const pictures=process.argv[2]==='--pictures';
const dir=pictures?'public/books/pictures':process.argv[2];
if(!dir) throw Error('Usage: node scripts/books/check-workshops.mjs /path/to/private/editions');
const books=JSON.parse(readFileSync('content/editions.json','utf8')).filter(b=>b.series==='workshop' && (!pictures || b.pdf.document==='picture'));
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
    if (pdf.document==='picture') {
      const ed=JSON.parse(readFileSync('content/picture-readings/'+id+'.json','utf8'));
      if (ed.pages.length!==count-2) throw Error('Wrong number of narrated pages');
      for (let n=1;n<count;n++) {
        const folio=await doc.getPage(n);
        await checkWindow(folio,n);
        if (n===1) continue;
        const items=spacedPdfItems((await folio.getTextContent()).items.filter(item=>'str' in item));
        const text=items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('');
        const blocks=readingBlocks(text,id);
        if (blocks.length!==1 || blocks[0]!==ed.pages[n-2]) throw Error('Check narration against page '+n);
      }
    }
    pages+=doc.numPages;
  } catch(e) {
    errors.push(id+': '+e.message);
  } finally {
    await task?.destroy();
  }
}
if(errors.length) throw Error(errors.join('\n'));
console.log(books.length+' publisher files match the catalog, '+pages+' pages, all study words found.');
