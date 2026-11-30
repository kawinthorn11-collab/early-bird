// node scripts/fetch-pics.mjs [G01 ...] — finds a free-licensed photo for every search term in content/b2/pics-queries.json
// through Openverse (Creative Commons search), re-encodes it with macOS `sips` to public/pics/<id>-<n>.jpg (960 px, JPEG),
// and records title, creator, license and source page in content/b2/pics.json so the app can show credits.
// No-derivatives (ND) licenses are skipped. Re-runs keep photos already chosen.
import { readFile, writeFile, mkdir, rm, mkdtemp } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './lib.mjs';

const run = promisify(execFile);
const only = process.argv.slice(2);
const queries = JSON.parse(await readFile(path.join(ROOT, 'content/b2/pics-queries.json'), 'utf8'));
const outFile = path.join(ROOT, 'content/b2/pics.json');
const pics = JSON.parse(await readFile(outFile, 'utf8').catch(() => '{}'));
const OUT = path.join(ROOT, 'public/pics');
await mkdir(OUT, { recursive: true });
const tmp = await mkdtemp(path.join(os.tmpdir(), 'eb-pics-'));
const used = new Set(Object.values(pics).flat().map((p) => p?.oid));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { 'user-agent': 'EarlyBirdCourse/1.0 (personal study app)' };

async function search(q, wide) {
  const u = new URL('https://api.openverse.org/v1/images/');
  u.search = new URLSearchParams({ q, page_size: '20', mature: 'false', license: 'by,by-sa,cc0,pdm,by-nc,by-nc-sa', ...(wide ? { aspect_ratio: 'wide' } : {}) });
  for (let i = 0; i < 4; i++) {
    const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (r?.ok) return (await r.json()).results ?? [];
    await wait(r?.status === 429 ? 30000 : 3000);
  }
  return [];
}

/** Download, check it really is a JPEG/PNG/WebP, then re-encode (strips anything that is not pixels). */
async function save(img, dest) {
  const r = await fetch(img.url, { headers: UA, signal: AbortSignal.timeout(30000) }).catch(() => null);
  if (!r?.ok) return false;
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 15000 || buf.length > 25e6) return false;
  const magic = buf.subarray(0, 4).toString('hex');
  if (!(magic.startsWith('ffd8') || magic === '89504e47' || buf.subarray(8, 12).toString() === 'WEBP')) return false;
  const raw = path.join(tmp, 'raw');
  await writeFile(raw, buf);
  try { await run('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '72', '-Z', '960', raw, '--out', dest]); return true; } catch { return false; }
}

let added = 0;
for (const [id, list] of Object.entries(queries)) {
  if (id === 'about' || (only.length && !only.includes(id))) continue;
  pics[id] ??= [];
  for (let n = 0; n < list.length; n++) {
    if (pics[id][n]) continue;
    let done = false;
    for (const wide of [true, false]) {
      const results = (await search(list[n], wide)).filter((x) => !used.has(x.id) && (x.width ?? 0) >= 640);
      for (const img of results.slice(0, 6)) {
        const file = `${id}-${n}.jpg`;
        if (!(await save(img, path.join(OUT, file)))) continue;
        pics[id][n] = { file, q: list[n], oid: img.id, title: (img.title || 'Untitled').slice(0, 90), creator: (img.creator || 'unknown').slice(0, 60), license: `CC ${img.license.toUpperCase()} ${img.license_version ?? ''}`.trim().replace('CC PDM', 'Public Domain').replace('CC CC0', 'CC0'), page: img.foreign_landing_url, source: img.source };
        used.add(img.id); added++; done = true;
        break;
      }
      await wait(800);
      if (done) break;
    }
    if (!done) console.log(`no photo for ${id} #${n} "${list[n]}"`);
  }
  await writeFile(outFile, `${JSON.stringify(pics, null, 1)}\n`);
  process.stdout.write(`${id} `);
}
await rm(tmp, { recursive: true, force: true });
console.log(`\n${added} photos added`);
