// Renders Page 1 of every PDF in content/editions.json into public/books/covers/<id>.webp (400px wide, ~15-25KB).
// Uses macOS PDFKit via /usr/bin/swift (instant crisp vector/image rendering) + ffmpeg WebP encoder.
// Usage: node scripts/render-covers.mjs [--only id1,id2] [--force]
import { readFile, writeFile, mkdir, stat, unlink } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDITIONS = path.join(ROOT, 'content/editions.json');
const COVERS_DIR = path.join(ROOT, 'public/books/covers');
const PDF_CACHE = '/tmp/eb-pdfs';
const SWIFT_SRC = '/tmp/eb-render-cover.swift';
const SWIFT_BIN = '/tmp/eb-render-cover';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';

const args = process.argv.slice(2);
const force = args.includes('--force');
const onlyArg = args.find(a => a.startsWith('--only='))?.slice(7);
const only = onlyArg ? new Set(onlyArg.split(',').filter(Boolean)) : null;

await mkdir(COVERS_DIR, { recursive: true });
await mkdir(PDF_CACHE, { recursive: true });

// Compile tiny native PDFKit renderer once (renders page 1 to crisp PNG at 480px wide)
const swiftCode = `
import Foundation
import PDFKit
import AppKit

let args = CommandLine.arguments
guard args.count >= 3 else { exit(1) }
let pdfUrl = URL(fileURLWithPath: args[1])
let pngUrl = URL(fileURLWithPath: args[2])
guard let doc = PDFDocument(url: pdfUrl), let page = doc.page(at: 0) else { exit(2) }
let box = page.bounds(for: .mediaBox)
let targetW: CGFloat = 460
let scale = min(2.0, targetW / max(1, box.width))
let size = CGSize(width: round(box.width * scale), height: round(box.height * scale))
let img = NSImage(size: size)
img.lockFocus()
NSColor.white.setFill()
NSRect(origin: .zero, size: size).fill()
if let ctx = NSGraphicsContext.current?.cgContext {
  ctx.scaleBy(x: scale, y: scale)
  ctx.translateBy(x: -box.origin.x, y: -box.origin.y)
  page.draw(with: .mediaBox, to: ctx)
}
img.unlockFocus()
guard let tiff = img.tiffRepresentation,
      let rep = NSBitmapImageRep(data: tiff),
      let png = rep.representation(using: .png, properties: [:]) else { exit(3) }
try png.write(to: pngUrl)
`;
await writeFile(SWIFT_SRC, swiftCode);
await run('swiftc', ['-O', SWIFT_SRC, '-o', SWIFT_BIN]).catch(async () => {
  // fallback if swiftc not installed: use swift interpreter per file
  console.log('swiftc unavailable, will use swift interpreter');
});
const hasBin = await stat(SWIFT_BIN).then(() => true).catch(() => false);

async function existsNonEmpty(file, min = 1024) {
  try { return (await stat(file)).size >= min; } catch { return false; }
}

async function downloadPdf(book) {
  const dest = path.join(PDF_CACHE, `${book.id}.pdf`);
  if (await existsNonEmpty(dest, 10000)) return dest;
  const res = await fetch(book.pdf.url, { headers: { 'User-Agent': UA, Accept: 'application/pdf' }, signal: AbortSignal.timeout(35000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 10000 || buf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('not-pdf');
  await writeFile(dest, buf);
  return dest;
}

async function renderCover(book) {
  const outWebp = path.join(COVERS_DIR, `${book.id}.webp`);
  if (!force && await existsNonEmpty(outWebp, 1024)) return { id: book.id, ok: true, cached: true };
  const pdfPath = await downloadPdf(book);
  const tmpPng = path.join(PDF_CACHE, `${book.id}.png`);
  try {
    if (hasBin) await run(SWIFT_BIN, [pdfPath, tmpPng]);
    else await run('swift', [SWIFT_SRC, pdfPath, tmpPng]);
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmpPng, '-vf', "scale='min(400,iw)':-2", '-quality', '78', '-compression_level', '6', outWebp]);
    if (!await existsNonEmpty(outWebp, 1024)) throw new Error('empty-webp');
    return { id: book.id, ok: true, cached: false };
  } finally {
    await unlink(tmpPng).catch(() => {});
  }
}

const editions = JSON.parse(await readFile(EDITIONS, 'utf8'));
const targets = only ? editions.filter(b => only.has(b.id)) : editions;
let ok = 0, cached = 0, failed = [];
const CONCURRENCY = 6;
for (let i = 0; i < targets.length; i += CONCURRENCY) {
  const batch = targets.slice(i, i + CONCURRENCY);
  const results = await Promise.all(batch.map(async (b) => {
    try { return await renderCover(b); }
    catch (e) { return { id: b.id, ok: false, err: e.message }; }
  }));
  for (const r of results) {
    if (r.ok) { ok++; if (r.cached) cached++; }
    else { failed.push(r); console.log('FAIL', r.id, r.err); }
  }
  console.log(`Progress: ${Math.min(i + CONCURRENCY, targets.length)}/${targets.length} (ok=${ok}, cached=${cached}, fail=${failed.length})`);
}

// Stamp cover field into editions.json for every book that has a rendered cover
let stamped = 0;
for (const b of editions) {
  const outWebp = path.join(COVERS_DIR, `${b.id}.webp`);
  if (await existsNonEmpty(outWebp, 1024)) {
    b.cover = `covers/${b.id}.webp`;
    stamped++;
  }
}
await writeFile(EDITIONS, JSON.stringify(editions, null, 2) + '\n');
console.log(`Done. Rendered/verified ${ok}/${targets.length} covers, stamped ${stamped}/${editions.length} in editions.json.`);
if (failed.length) {
  console.log('Failed IDs:', failed.map(f => f.id).join(', '));
  process.exitCode = 1;
}
