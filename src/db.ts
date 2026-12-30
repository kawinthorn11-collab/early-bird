import {validNest} from './nestProgress';
import {validCinema} from './cinemaProgress';
import {validShelf} from './shelfProgress';
import {validLife} from './lifeProgress';
// Minimal IndexedDB key-value store: progress, settings and voice recordings (Blobs) stay on this device.
import {validJourney} from './journey';
import { deviceKey, rotateCheckpoints, type Checkpoint } from './checkpoints';
import { validCampusRuns } from './campusProgress';
import { currentProgress, PROGRESS_KEY, PROGRESS_KEYS, STUDY_ROUND } from './freshStart';
import { todayISO } from './dates';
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
    const transaction=d.transaction(STORE,mode);
    const req=fn(transaction.objectStore(STORE));
    // A successful put request can still be rolled back on quota exhaustion.
    transaction.oncomplete=()=>resolve(req.result);
    transaction.onabort=()=>reject(transaction.error??new Error('บันทึกข้อมูลในเครื่องไม่สำเร็จ'));
    req.onerror=()=>reject(req.error);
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
    let result: Progress;
    let problem:unknown;
    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(problem ?? transaction.error);
    const read = (index:number) => {
      const request = store.get(PROGRESS_KEYS[index]);
      request.onsuccess = () => {
        if (request.result===undefined && index+1<PROGRESS_KEYS.length) {
          read(index+1);
          return;
        }
        try {
          result = currentProgress(request.result);
          if (index>0) store.put(result, PROGRESS_KEY);
        } catch (error) {
          problem=error;
          transaction.abort();
        }
      };
    };
    read(0);
  });
}

const retired = (key: string) => key.startsWith('userclip:') || key.startsWith('restore:') || ['progress','recmeta','checklist'].includes(key) || key.startsWith('rec:') ||
  (key.startsWith('progress:') && key!==PROGRESS_KEY);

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

export async function downloadBackup() {
  downloadJson(await exportAll(),`early-bird-backup-${todayISO()}.json`);
}

export function downloadJson(data:string,name:string) {
  const blob = new Blob([data], { type:'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
  } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
}

// A bad file or a storage quota error must never leave a half-restored profile.
export async function putTogether(entries:[string, unknown][]) {
  const database = await db();
  return new Promise<void>((resolve,reject)=>{
    const transaction = database.transaction(STORE,'readwrite');
    transaction.oncomplete = ()=>resolve();
    transaction.onabort = ()=>reject(transaction.error ?? new Error('บันทึกไม่สำเร็จ'));
    const store = transaction.objectStore(STORE);
    try { for (const [k,v] of entries) store.put(v,k); }
    catch (error) { transaction.abort(); reject(error); }
  });
}

const record = (value:unknown):value is Record<string,unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export async function backupEntries(json:string) {
  const invalid = new Error('ไฟล์สำรอง Early Bird ไม่สมบูรณ์ ข้อมูลในเครื่องยังเหมือนเดิม');
  let parsed:unknown;
  try { parsed = JSON.parse(json); } catch { throw invalid; }
  if (!record(parsed) || parsed.app !== 'bu-english' || !record(parsed.data)) throw invalid;
  const data = parsed.data;
  const entries:[string,unknown][] = [];
  if (Object.keys(data).some(k=>/^progress:\d+$/.test(k) && +k.slice(9)>STUDY_ROUND)) throw invalid;
  const key=PROGRESS_KEYS.find(k=>Object.hasOwn(data,k));
  const progress = key ? data[key] : undefined;
  if (!record(progress) || !Number.isFinite(progress.xp) || !record(progress.days) ||
      !Array.isArray(progress.attempts)) throw invalid;
  if (key && key!=='progress' && key!=='progress:'+progress.round) throw invalid;
  if (progress.round===STUDY_ROUND && (!record(progress.lessons) || !record(progress.units) ||
      !record(progress.srs) || !record(progress.speak) || !Array.isArray(progress.vocab))) throw invalid;
  if(progress.life!==undefined&&!validLife(progress.life))throw invalid;
  if(progress.shelf!==undefined&&!validShelf(progress.shelf))throw invalid;
  if(progress.cinema!==undefined&&!validCinema(progress.cinema))throw invalid;
  if(progress.nest!==undefined&&!validNest(progress.nest))throw invalid;
  if(progress.journey!==undefined&&!validJourney(progress.journey))throw invalid;
  if (progress.campusRuns!==undefined && !validCampusRuns(progress.campusRuns)) throw invalid;
  entries.push([PROGRESS_KEY,currentProgress(progress as Progress)]);
  for (const [k,v] of Object.entries(data)) {
    if (retired(k) || k===PROGRESS_KEY) continue;
    if (k==='settings') {
      if (!record(v) || (v.profile!=null && !record(v.profile))) throw invalid;
    } else if (k==='recmeta:2') {
      if (!Array.isArray(v) || !v.every(record)) throw invalid;
    } else if (k==='checklist:2') {
      if (!record(v)) throw invalid;
    } else if (k.startsWith('rec2:')) {
      if (!record(v) || typeof v.__blob!=='string' ||
        !/^data:(?:audio\/[\w.+-]+|video\/webm|application\/octet-stream)?(?:;codecs=[\w.,-]+)?;base64,/i.test(v.__blob)) throw invalid;
      try { entries.push([k,await (await fetch(v.__blob)).blob()]); }
      catch { throw invalid; }
      continue;
    } else continue;
    entries.push([k,v]);
  }
  return entries;
}

export async function saveCheckpoint(member:string|null,p:Progress,beforeImport=false) {
  const key=deviceKey(member);
  if(!key) return false;
  const database=await db();
  return new Promise<boolean>((resolve,reject)=>{
    const transaction=database.transaction(STORE,'readwrite');
    const store=transaction.objectStore(STORE);
    const read=store.get(key);
    let saved=false;
    read.onsuccess=()=>{
      if(deviceKey(member)!==key)return;
      store.put(rotateCheckpoints(read.result??[],p,beforeImport),key);
      saved=true;
    };
    transaction.oncomplete=()=>resolve(saved);
    transaction.onabort=()=>reject(transaction.error);
  });
}
export async function importAll(json:string,context?:{member:string|null;p:Progress}) {
  const entries=await backupEntries(json);
  if(context && !await saveCheckpoint(context.member,context.p,true))
    throw Error('รอให้บัญชีซิงก์ก่อนนำเข้า เพื่อเก็บสำเนาที่ถูกบัญชี');
  await putTogether(entries);
}

/** Read-modify-write within one transaction so two tabs cannot discard each other's voice takes. */
export async function editEntry<T>(key:string,change:(data:T|undefined)=>T) {
  const database=await db();
  return new Promise<T>((resolve,reject)=>{
    const transaction=database.transaction(STORE,'readwrite');
    const store=transaction.objectStore(STORE);
    let next:T;
    const read=store.get(key);
    read.onsuccess=()=>{
      try{next=change(read.result);store.put(next,key)}
      catch(e){transaction.abort();reject(e)}
    };
    transaction.oncomplete=()=>resolve(next);
    transaction.onabort=()=>reject(transaction.error);
  });
}
