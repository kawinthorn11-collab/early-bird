// Offline support: the page shell is network-first and skips the HTTP cache, so a new deploy shows up on the very next visit;
// built assets, voice files and fonts are cache-first because their names never change.
const CACHE = 'early-bird-v4';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './manifest.webmanifest'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^early-bird-v\d+$/.test(k) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('Range')) return;
  if (!url.href.startsWith(self.registration.scope)) return;
  // Cache.addAll with integrity must check the publisher version, never a stale response.
  if (req.integrity && req.cache === 'reload') return;
  if (/\/(?:books\/covers\/pdf-[\w-]+\.webp|books\/\d{4}\/(?:pages\.json|\d+\.jpg|\d{4}\.pdf)|books\/pictures\/pdf-[\w-]+\.pdf|thumbs\/\d{4}\.webp)$/.test(url.pathname)) {
    e.respondWith(bookFile(req,url.pathname));
    return;
  }
  if (url.pathname.endsWith('.pdf') || url.pathname.endsWith('.webm')) return;
  const shell = req.mode === 'navigate' || req.url.endsWith('/audio/manifest.json') || url.pathname.endsWith('.json') || url.pathname.endsWith('.csv') || url.pathname.endsWith('.webmanifest');
  e.respondWith(shell ? networkFirst(req) : cacheFirst(req));
});
async function networkFirst(req) {
  const c = await caches.open(CACHE);
  // GitHub Pages lets browsers keep the page for 10 minutes; no-cache asks the server every time so old code never lingers
  try { const r = await fetch(req, { cache: 'no-cache' }); if (r.ok) c.put(req, r.clone()); return r; }
  catch { return (await c.match(req)) || (req.mode === 'navigate' && await c.match('./')) || Response.error(); }
}
async function cacheFirst(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok && r.status === 200) c.put(req, r.clone());
  return r;
}

async function bookFile(req,path) {
  // A pack is never a loan. Its public pages remain readable until the device owner removes it.
  if (path.endsWith('.pdf')) return (await caches.match(req)) || fetch(req);
  if (path.endsWith('.json')) {
    const response=await networkFirst(req);
    return response.ok ? response : (await caches.match(req)) || response;
  }
  return (await caches.match(req)) || cacheFirst(req);
}
