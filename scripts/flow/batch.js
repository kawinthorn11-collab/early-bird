// Runs inside `ego-browser nodejs` (Google Flow, the user's signed-in ego lite). Generates up to BATCH images for the
// prompts in art-prompts.json that are not yet in art-done.json, saving each as raw JPEG to art-raw/<key>.jpg.
const ROOT = "/Users/punchmairakpete/Desktop/ย/bu-english";
const BATCH = 8;
const WORKER = 0, WORKERS = 3, PAGE = "p1"; // run.sh writes one copy per worker with its own values
const fs = await import("node:fs/promises");
const prompts = JSON.parse(await fs.readFile(`${ROOT}/scripts/flow/art-prompts.json`, "utf8"));
const doneFiles = (await fs.readdir(`${ROOT}/scripts/flow`)).filter((f) => /^art-done.*\.json$/.test(f));
const done = {};
for (const f of doneFiles) Object.assign(done, JSON.parse(await fs.readFile(`${ROOT}/scripts/flow/${f}`, "utf8").catch(() => "{}")));
const mine = JSON.parse(await fs.readFile(`${ROOT}/scripts/flow/art-done-${WORKER}.json`, "utf8").catch(() => "{}"));
await fs.mkdir(`${ROOT}/scripts/flow/art-raw`, { recursive: true });
const todo = Object.entries(prompts).filter(([k], i) => !done[k] && i % WORKERS === WORKER).slice(0, BATCH);
if (!todo.length) { console.log("ALL_DONE"); process.exit(0); }
const task = await taskSpace("Google Flow images"); // by name: numeric space ids do not survive an ego lite restart
const page = task.page(PAGE);
const limits = () => page.evaluate(() => (document.body.innerText.match(/ถึงขีดจำกัดแล้ว|reached your limit/gi) || []).length);
// Every Flow image in on-screen order (newest is top-left). Unloaded ones count too, so an old image that finishes
// loading after the grid shifts is never mistaken for the new one.
const shots = () => page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => i.src.includes('/asb/'))
  .map((i) => { const r = i.getBoundingClientRect(); return { src: i.src, ok: i.naturalWidth > 300, top: Math.round(r.top), left: Math.round(r.left) }; })
  .sort((x, y) => x.top - y.top || x.left - y.left));
const srcs = async () => (await shots()).map((x) => x.src);
for (const [key, prompt] of todo) {
  const before = new Set(await srcs()), lim0 = await limits();
  await page.click("loc=css:[aria-label='คุณต้องการสร้างอะไร'], [aria-label='What do you want to create?']", { label: "Focus the prompt box" });
  await page.keyboard.press("Meta+A"); await page.keyboard.press("Backspace");
  await page.keyboard.insertText(prompt);
  await page.click("loc=css:button[aria-label='เริ่มสร้าง'], button[aria-label='Start generation']", { label: "Generate image" });
  let fresh = null;
  for (let t = 0; t < 45 && !fresh; t++) { await page.waitForTimeout(3000); fresh = (await shots()).find((x) => x.ok && !before.has(x.src))?.src ?? null; if (!fresh && (await limits()) > lim0) { console.log("LIMIT", key); process.exit(0); } }
  if (!fresh) { console.log("TIMEOUT", key); continue; }
  await page.waitForTimeout(1500);
  const b64 = await page.evaluate(async (u) => { let r = await fetch(u.replace(/=[^/]*$/, '') + '=w2048'); if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image/')) r = await fetch(u); if (!(r.headers.get('content-type') || '').startsWith('image/')) return null; const buf = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192)); return btoa(s); }, fresh);
  const img = b64 && Buffer.from(b64, "base64");
  if (!img || !/^(\xff\xd8|\x89PNG|RIFF)/.test(img.subarray(0, 4).toString("latin1"))) { console.log("BADIMG", key); continue; }
  await fs.writeFile(`${ROOT}/scripts/flow/art-raw/${key}.jpg`, img);
  mine[key] = true;
  await fs.writeFile(`${ROOT}/scripts/flow/art-done-${WORKER}.json`, JSON.stringify(mine));
  console.log("OK", key);
}
