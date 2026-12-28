import assert from 'node:assert/strict';
import { checkLocalEdition, readPublisherPdf, MAX_PDF_BYTES } from '../src/pdfStream';
import { readingBlocks, spacedPdfItems, speechSegments } from '../src/pdfText';
import { initialPage, bookMark } from '../src/reading';
import { findBook } from '../src/bookCatalog';
import { emptyProgress } from '../src/store';

assert.deepEqual(readingBlocks('An introduction\nHernameisNiki.\nAn introduction | 3','pdf-home-school'), ['An introduction. Her name is Niki.']);
assert.deepEqual(readingBlocks('A SMALL CITY A SMALL CITY\nA city is large.\n3','example'),['A SMALL CITY. A city is large.']);
assert.deepEqual(readingBlocks('A pen costs $1.25, e.g. the blue one.','prices'), ['A pen costs $1.25, e.g. the blue one.']);
assert.deepEqual(readingBlocks('----'.repeat(8),'empty'), []);
assert.ok(readingBlocks('long entries '.repeat(100),'table').every(t=>t.length<=430));
assert.deepEqual(readingBlocks('We walked to\nDenali.','story'), ['We walked to Denali.']);
const layer = [{str:'Iwanttea.'},{str:'Shewantscoffee.'}];
const fingerprint = [...'IwantteaShewantscoffee'].reduce((h,c)=>(h*33+c.charCodeAt(0))>>>0,5381);
assert.deepEqual(spacedPdfItems(layer,[fingerprint,[1,5,11,16]]),[{str:'I want tea.'},{str:'She wants coffee.'}]);
assert.equal(spacedPdfItems(layer,[fingerprint+1,[1,5]]),layer);
assert.equal(spacedPdfItems(layer),layer);
assert.equal(speechSegments('The bill is $3.25. Please pay here.').join(' '),'The bill is $3.25. Please pay here.');
assert.ok(speechSegments('X'.repeat(400)).every(line=>line.length<=170));
const book = findBook('pdf-home-school')!;
assert.equal(initialPage(book), 9);
const p = emptyProgress();
const mark = bookMark(p, book.id);
mark.favorite = true;
assert.equal(initialPage(book, mark), 9, 'favoriting a book is not reading its cover');
mark.at = 8;
mark.page = 17;
assert.equal(initialPage(book, mark), 17);
assert.equal(initialPage(book, mark, 1), 1);
assert.equal(initialPage(book, mark, book.pages + 1), 17);
assert.equal(initialPage(findBook('pdf-denali')!), 1);

const stream = (chunks:string[], headers?:Record<string,string>) => new Response(new ReadableStream({
  start(controller) {
    for (const str of chunks) controller.enqueue(new TextEncoder().encode(str));
    controller.close();
  },
}), { headers });
const local = new Blob(['%PDF-camp']);
const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await local.arrayBuffer()));
const edition = { bytes: local.size, sha256: Buffer.from(digest).toString('hex') };
assert.equal(await checkLocalEdition(local, edition), true);
assert.equal(await checkLocalEdition(new Blob(['%PDF-same']), edition), false, 'wrong title of the same size');
assert.equal(await checkLocalEdition(new Blob(['<invalid>']), edition), false);
assert.equal(await checkLocalEdition(new Blob(['%PDF-']), edition), false);
const sizes: number[] = [];
const bytes = await readPublisherPdf(stream(['%P', 'D', 'F-abc']), 7, n => sizes.push(n));
assert.equal(new TextDecoder().decode(bytes), '%PDF-abc');
assert.deepEqual(sizes, [2,3,8]);
assert.equal((await readPublisherPdf(stream(['%PDF-test']), 1000, ()=>{})).byteLength, 9);
await assert.rejects(readPublisherPdf(stream(['%P']), 5, ()=>{}), /format/);
await assert.rejects(readPublisherPdf(stream(['<html>']), 15, ()=>{}), /format/);
await assert.rejects(readPublisherPdf(stream(['%PDF-'], {'Content-Length':String(MAX_PDF_BYTES+1)}), 5, ()=>{}), /size/);
console.log('publisher stream safety, progress and suggested reading pages passed');
