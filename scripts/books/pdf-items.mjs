// Feed the local spacing tool the same invisible OCR layer read by the web app.
// Only run on the publisher edition already in the operator's local cache.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readFileSync } from 'node:fs';

for (const file of process.argv.slice(2)) {
  const task = getDocument({data:new Uint8Array(readFileSync(file)), verbosity:0, useWasm:false});
  try {
    const doc = await task.promise;
    for (let n=1; n<=doc.numPages; n++) {
      const page = await doc.getPage(n);
      const text = await page.getTextContent();
      const items = text.items.filter(x=>'str' in x).map(x=>x.str);
      console.log(JSON.stringify([file,n,items]));
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
}
