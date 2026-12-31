/** Only short, public recordings. Personal voice notes, answers and login data never enter this cache. */
export const DRILL_CACHE = 'early-bird-drills-v1';
export const APP_CACHE = 'early-bird-v4';
export const DRILL_CHANGED = 'eb-drill-changed';
export type DrillManifest = {entry:string; shell:string[]; audio:Record<string,string>};

export function practiceUrl(file:string) {
  return new URL(import.meta.env.BASE_URL+file,document.baseURI).href;
}

export function canStoreDrills() {
  try { return import.meta.env.PROD && !!globalThis.caches && !!navigator.serviceWorker && !!globalThis.isSecureContext; }
  catch { return false; }
}

/** Use a local Blob so the native player can seek and request byte ranges even offline. */
export function localDrillVoice(file:string) {
  if (!/^(?:pronounce|echo|denali\/(?:course|meanings|minute|sounds|guests|shift|transfer))\/[-\w]+\.webm$/.test(file) || !canStoreDrills()) return;
  return caches.match(practiceUrl(file),{cacheName:DRILL_CACHE})
    .then(hit=>hit?.ok ? hit.blob() : undefined)
    .catch(()=>undefined); // Disabled or evicted storage falls back to streaming.
}

/** Missing or mixed-release files must never be shown as a finished download. */
export async function saveRecordings(cache:Pick<Cache,'addAll'>, files:string[], hashes:DrillManifest['audio'], url=practiceUrl) {
  const requests=Array.from(new Set(files),file=>{
    const integrity=hashes[file];
    if (!integrity || !/^sha256-[A-Za-z0-9+/]{43}=$/.test(integrity)) throw Error('Missing practice file');
    return new Request(url(file),{integrity,credentials:'omit',cache:'reload'});
  });
  if (!requests.length) throw Error('Empty drill');
  // Cache.addAll is atomic. A single failed fetch leaves no partial lesson.
  await cache.addAll(requests);
}

export async function listDrillFiles() {
  if (!canStoreDrills() || !await caches.has(DRILL_CACHE)) return new Set<string>();
  const prefix=practiceUrl('');
  const files=await (await caches.open(DRILL_CACHE)).keys();
  return new Set(files.filter(r=>r.url.startsWith(prefix)).map(r=>r.url.slice(prefix.length)));
}

export function recordedIds(files:Set<string>) {
  return [...files].flatMap(file=>/^denali\/course\/([A-Z]\d\d)\.webm$/.exec(file)?.[1]??[]);
}

let prepared:Promise<DrillManifest>|undefined;
export function preparePractice(refresh=false) {
  if(refresh)prepared=undefined;
  return prepared??=prepareScreen().catch(error=>{ prepared=undefined; throw error; });
}

// A fetch of the bare home URL can be answered by the previous service worker's
// cache. Version this request so revisiting via a shared link warms the current build.
export function practicePageUrl(base:string, entry:string) {
  const url=new URL(base);
  url.searchParams.set('practice',entry);
  return url.href;
}

async function prepareScreen() {
  const service=await navigator.serviceWorker.getRegistration();
  if (!service?.active) {
    let timer:ReturnType<typeof setTimeout>|undefined;
    try {
      await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>{
        timer=setTimeout(()=>reject(Error('App not installed yet')),7000);
      })]);
    } finally { clearTimeout(timer); }
  }
  const cache=await caches.open(APP_CACHE);
  const entry=[...document.scripts].find(s=>s.type==='module' && s.src)?.src;
  const key=practiceUrl('practice-media.json');
  const marker=practiceUrl('offline/drills-ready');
  const previous=await cache.match(marker);
  const present=new Set((await cache.keys()).map(r=>r.url));
  if (previous) {
    const saved=await previous.json() as DrillManifest;
    if (practiceUrl(saved.entry)===entry && saved.shell.every(path=>present.has(practiceUrl(path)))) {
      const home=await cache.match(practiceUrl(''));
      if (home && (await home.text()).includes(saved.entry)) return saved;
    }
  }
  const response=await fetch(key,{cache:'no-cache'});
  if (!response.ok) throw Error('No practice manifest');
  const manifest=await response.json() as DrillManifest;
  if (practiceUrl(manifest.entry)!==entry) throw Error('Please reload the app');
  const version=practicePageUrl(practiceUrl(''),manifest.entry);
  const shell=await fetch(version,{cache:'no-cache'});
  if (!shell.ok || !(await shell.clone().text()).includes(manifest.entry)) throw Error('App version changed');
  const missing=manifest.shell.map(practiceUrl).filter(path=>!present.has(path));
  // Requests are limited to the hashed JS, styles and fonts used on the drill screens.
  if (missing.length) await cache.addAll(missing);
  await cache.put(practiceUrl(''),shell);
  // Mark a successful warm-up separately from the worker's network-first JSON response.
  await cache.put(marker,new Response(JSON.stringify(manifest)));
  return manifest;
}
