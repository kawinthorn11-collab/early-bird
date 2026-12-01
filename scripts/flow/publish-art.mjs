// node scripts/flow/publish-art.mjs — re-encodes Flow images from scripts/flow/art-raw into public/art (1000 px JPEG)
// and writes content/b2/art.json: { "<episode id>": ["art/<id>-0.jpg", ...] } so the app knows which scene art exists.
import { readdir, writeFile, access } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { ROOT } from '../lib.mjs';
const run = promisify(execFile);
const RAW = path.join(ROOT, 'scripts/flow/art-raw'), OUT = path.join(ROOT, 'public/art');
const art = {};
for (const f of (await readdir(RAW)).filter((x) => /^[A-Z]\d\d-\d+\.jpg$/.test(x)).sort()) {
  const dest = path.join(OUT, f);
  const ok = await access(dest).then(() => true, () => run('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '70', '-Z', '1000', path.join(RAW, f), '--out', dest]).then(() => true, () => false));
  if (!ok) { console.log('skip (not an image)', f); continue; }
  const id = f.slice(0, 3);
  (art[id] ??= []).push(`art/${f}`);
}
await writeFile(path.join(ROOT, 'content/b2/art.json'), `${JSON.stringify(art, null, 1)}\n`);
console.log(`${Object.values(art).flat().length} images for ${Object.keys(art).length} episodes`);
