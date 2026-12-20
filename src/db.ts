// Minimal IndexedDB key-value store: progress, settings and voice recordings (Blobs) stay on this device.
import { currentProgress, PROGRESS_KEY } from './freshStart';
import type { Progress } from './types';

const DB = 'bu-english';
const STORE = 'kv';
let dbp: Promise<IDBDatabase> | null = null;

function db() {
  return (dbp ??= new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => {
      // let a delete or upgrade from another tab proceed instead of hanging it on "loading"
      r.result.onversionchange = () => { r.result.close(); dbp = null; };
      resolve(r.result);
    };
    r.onerror = () => reject(r.error);
  }));
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then((d) => new Promise<T>((resolve, reject) => {
    const req = fn(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

export const idbGet = <T,>(k: string) => tx<T | undefined>('readonly', (s) => s.get(k));
export const idbSet = (k: string, v: unknown) => tx('readwrite', (s) => s.put(v, k));
export const idbKeys = () => tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).then((ks) => ks.map(String));

// A single read/write transaction prevents two opening tabs from racing
// the migration. Old app builds can still write 'progress' but we ignore it.
export async function loadProgress() {
  const database = await db();
  return new Promise<Progress>((resolve, reject) => {
    const transaction = database.transaction(STORE, 'readwrite');
    const store = transaction.objectStore(STORE);
    const latest = store.get(PROGRESS_KEY);
    let result: Progress;
    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(transaction.error);
    latest.onsuccess = () => {
      if (latest.result) { result = currentProgress(latest.result); return; }
      const old = store.get('progress');
      old.onsuccess = () => {
        result = currentProgress(old.result);
        store.put(result, PROGRESS_KEY);
        store.delete('progress');
      };
    };
  });
}

const retired = (key: string) => ['progress', 'recmeta', 'checklist'].includes(key) || key.startsWith('rec:');

const blobToDataUrl = (b: Blob) => new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(b); });

/** Backup everything (recordings become data URLs so one file holds it all). */
export async function exportAll(): Promise<string> {
  const out: Record<string, unknown> = {};
  for (const k of await idbKeys()) {
    if (retired(k)) continue;
    const v = await idbGet<unknown>(k);
    out[k] = v instanceof Blob ? { __blob: await blobToDataUrl(v) } : v;
  }
  return JSON.stringify({ app: 'bu-english', v: 1, at: new Date().toISOString(), data: out });
}

export async function importAll(json: string) {
  const parsed = JSON.parse(json);
  if (parsed?.app !== 'bu-english' || typeof parsed.data !== 'object') throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ Early Bird');
  for (const [k, v] of Object.entries(parsed.data as Record<string, unknown>)) {
    if (k === 'progress' || k === PROGRESS_KEY) {
      if (k === 'progress' && PROGRESS_KEY in parsed.data) continue;
      await idbSet(PROGRESS_KEY, currentProgress(v as Progress));
      continue;
    }
    if (retired(k)) continue;
    const blob = (v as { __blob?: string })?.__blob;
    await idbSet(k, blob ? await (await fetch(blob)).blob() : v);
  }
}
