// Optional Notion learning log. The app talks to Notion only through our Worker (worker/index.js), because
// Notion's API cannot be called from a browser. The learner's Notion token stays in this browser.
import { useEffect, useState } from 'react';
import { STUDY_ROUND } from './freshStart';
import type { Activity } from './notionActivity';
import { useSignedIn, watchUser } from './membership';
import { earned, rounds, units } from './microPractice';
import { studyStreak } from './streak';
import { addDays, todayISO } from './dates';
import type { Progress } from './types';
import { getCoachMistakes } from './coachMemory';

const PROXY = (import.meta.env.VITE_NOTION_PROXY as string | undefined)?.replace(/\/$/, '');
export const notionReady = !!PROXY;

type Choice = { id: string; date?: string };
export type NotionLink = { t: string; db: string | null; ws: string; choices?: Choice[]; templateId?: string; owner?: string; paused?: boolean };
const KEY = 'eb-notion', EVENT = 'eb-notion';
const owner = () => localStorage.getItem('eb-signed-in') ? localStorage.getItem('eb-sync-uid') ?? 'pending' : 'guest';
const read = (): NotionLink | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };

export const notionLink = () => {
  const l = read();
  return l && (l.owner ?? localStorage.getItem('eb-sync-uid') ?? 'guest') === owner() ? l : null;
};
const setLink = (l: NotionLink | null) => {
  if (l) localStorage.setItem(KEY, JSON.stringify({ ...l, owner: l.owner ?? owner() }));
  else localStorage.removeItem(KEY);
  dispatchEvent(new Event(EVENT));
};

export function useNotion() {
  const [link, set] = useState(notionLink);
  const [actual, setUser] = useState<string | null>(null);
  const signed = useSignedIn();
  useEffect(() => {
    if (signed !== true) { setUser(null); return; }
    return watchUser(u => setUser(u?.uid ?? null));
  }, [signed]);
  useEffect(() => {
    const old = read();
    if (old && !old.owner) setLink({ ...old, owner: localStorage.getItem('eb-sync-uid') ?? 'guest' });
    const f = () => set(notionLink());
    f();
    addEventListener(EVENT, f); addEventListener('storage', f); addEventListener('eb-auth', f);
    return () => { removeEventListener(EVENT, f); removeEventListener('storage', f); removeEventListener('eb-auth', f); };
  }, []);
  const here = signed === false ? 'guest' : signed ? actual : null;
  const mine = here && link?.owner === here ? link : null;
  useEffect(() => { if (mine && !mine.db && !mine.choices?.length) findNotionTable().catch(() => {}); }, [mine?.t]);
  return mine;
}

export const pauseNotion = (paused: boolean) => {
  const l = notionLink();
  if (l) setLink({ ...l, paused });
};
export const chooseTable = (db: string) => {
  const l = notionLink();
  if (l?.choices?.some(choice => choice.id === db)) setLink({ ...l, db, choices: [] });
};
export const tableLink = (id: string) => 'https://www.notion.so/' + encodeURIComponent(id.replaceAll('-', ''));

/** Opens Notion's consent page; Notion copies the Learning Log template into the learner's workspace and comes back. */
/** One-time value for this tab's connect attempt: a Notion link someone else started (a forged return link) will not carry it. */
const NONCE_KEY = 'eb-notion-nonce';
export function connectNotion() {
  if (!PROXY) return;
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[b % 64]).join('');
  sessionStorage.setItem(NONCE_KEY, nonce);
  location.href = `${PROXY}/start?return=${encodeURIComponent(location.origin + location.pathname)}&nonce=${nonce}`;
}
export const disconnectNotion = () => setLink(null);

/** Reads the result the Worker put in the address after Notion's consent page; returns what happened. */
export function finishNotion(payload: string): 'ok' | 'cancel' | 'error' | 'nodb' {
  history.replaceState(null, '', `${location.pathname}#/`);
  if (payload === 'cancel' || payload === 'error') return payload;
  const expected = sessionStorage.getItem(NONCE_KEY);
  sessionStorage.removeItem(NONCE_KEY);
  const [nonce, data] = payload.includes('~') ? payload.split('~', 2) : ['', payload];
  if (!expected || nonce !== expected) return 'error';
  try {
    const b64 = data.replace(/-/g, '+').replace(/_/g, '/');
    const l = JSON.parse(decodeURIComponent(escape(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))))) as NotionLink;
    if (!l.t) return 'error';
    setLink({ ...l, owner: owner() });
    return l.db ? 'ok' : 'nodb';
  } catch { return 'error'; }
}

/** Looks for the log table again when Notion finished copying the template after the learner came back. */
export async function findNotionTable(): Promise<boolean> {
  const l = notionLink();
  if (!PROXY || !l) return false;
  if (l.db) return true;
  if (l.choices?.length) return false;
  const r = await fetch(`${PROXY}/find`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: l.t, templateId: l.templateId }) });
  if (notionLink()?.t !== l.t) return false;
  if (r.status === 401) { setLink(null); return false; }
  const { db, choices } = r.ok ? (await r.json()) as Pick<NotionLink, 'db' | 'choices'> : { db: null, choices: [] };
  if (db || choices?.length) setLink({ ...l, db, choices });
  return !!db;
}

export type LogEntry = { lesson:string; day?:number; minutes?:number; score?:number; streak?:number; level?:string; kind?:string;
  key?:string; date?:string; detail?:string; path?:string; due?:string; next?:string };
export class NotionFailure extends Error {
  constructor(public retryAfter:number, public status:number) { super('notion'); }
}

export function asLog(a:Activity, streak?:number):LogEntry {
  // Keep this a whitelist. Learner replies, definitions, recordings and chat stay out of the log.
  return {lesson:a.title, key:a.key, date:a.date, kind:a.kind, level:a.level, detail:a.detail,
    path:a.path, next:a.next, due:a.due, minutes:a.minutes, day:a.day, score:a.score, streak};
}

export function sameLink(a:NotionLink, b=notionLink()) {
  return !!b && a.t===b.t && a.owner===b.owner && a.db===b.db;
}

export async function checkLog(link: NotionLink):Promise<string> {
  if (!PROXY || !link.db || !sameLink(link)) return '';
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),15000);
  try {
    const r=await fetch(PROXY+'/log-status',{
      method:'POST', headers:{'Content-Type':'application/json'}, cache:'no-store', signal:ctrl.signal,
      body:JSON.stringify({token:link.t,db:link.db}),
    });
    if (r.status===401) return 'สิทธิ์หมดอายุแล้ว กรุณาเชื่อม Notion อีกครั้ง';
    if (r.status===403 || r.status===404) return 'เปิดตารางไม่ได้ ตรวจสิทธิ์ของ Early Bird ใน Notion หรือเชื่อมอีกครั้ง';
    if (r.status===429) return 'Notion รับคำขอหลายรายการ ลองตรวจอีกครั้งในอีกสักครู่';
    if (!r.ok) throw new Error('status');
    const {state}=await r.json();
    if(state==='ready') return 'เปิดตารางและค้นหารหัสกิจกรรมได้ มีช่องนัดทวนครบ';
    if(state==='legacy') return 'พบตารางเดิม ระบบจะลองเพิ่มช่องที่ขาดเมื่อส่งกิจกรรมครั้งถัดไป';
    if(state==='template') return 'รูปแบบตารางไม่ตรงกับสมุด Early Bird ตรวจชื่อและชนิดของคอลัมน์ใน Notion';
    throw new Error('unknown status');
  } finally { clearTimeout(timer); }
}

// The completion panel and the background queue can finish the same lesson together.
// Share one request, serialize tabs when available, and let the server find lost receipts.
const sending = new Map<string,Promise<string|null>>();
export async function logToNotion(entry: LogEntry): Promise<string | null> {
  const start=notionLink();
  if (!PROXY || !start || start.paused) return null;
  if (!start.db && !(await findNotionTable())) return null;
  const link=notionLink();
  if (!link?.db || link.paused || link.t!==start.t || link.owner!==start.owner) return null;
  const target=link.db;
  const key=entry.key ? JSON.stringify([link.owner,link.t,target,entry.key]) : '';
  const waiting=key && sending.get(key);
  if (waiting) return waiting;
  const post=async () => {
    if (!sameLink(link) || notionLink()?.paused) return null;
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),30000);
    try {
      const r = await fetch(PROXY+'/log', {
        method:'POST', headers:{'Content-Type':'application/json'}, signal:ctrl.signal,
        body:JSON.stringify({token:link.t,db:target,entry:{...entry,round:entry.key?STUDY_ROUND:undefined}}),
      });
      if (!sameLink(link)) return null;
      if (r.status===401) setLink(null);
      if (!r.ok) throw new NotionFailure(Math.max(0,Number(r.headers.get('Retry-After'))||0),r.status);
      const {page}=await r.json();
      if (!page || typeof page!=='string') throw new NotionFailure(30,502);
      return page;
    } finally { clearTimeout(timer); }
  };
  const req=navigator.locks?.request ? navigator.locks.request('early-bird-learning-log',post) : post();
  if (key) sending.set(key,req);
  try { return await req; }
  finally { if (key) sending.delete(key); }
}

export const FEELINGS = ['😀 สนุก', '🙂 ดี', '😐 เฉย ๆ', '😣 ยาก'] as const;

export async function noteToNotion(page: string, feeling: string, note: string) {
  const l = notionLink();
  if (!PROXY || !l) return;
  const r = await fetch(`${PROXY}/note`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: l.t, page, feeling, note }) });
  if (!r.ok) throw new Error('notion');
}

export async function logActivity(a:Activity,streak?:number) {
  return !!(await logToNotion(asLog(a,streak)));
}

export type DenaliStation = { id: string; label: string; pct: number };
export type DenaliReadiness = {
  overall: number;
  chapter: 1 | 2 | 3;
  chapterTitle: string;
  stations: DenaliStation[];
};

export function computeDenaliReadiness(p: Progress): DenaliReadiness {
  const shiftDone = rounds.filter(r => p.recall?.[r.id]).length;
  const medals = units.filter(u => earned(p, u)).length;
  const shiftPct = Math.min(100, Math.round((shiftDone / Math.max(1, rounds.length)) * 100));
  const speakCount = Object.values(p.practice ?? {}).filter(x => x.spoken || x.response).length;
  const speakPct = Math.min(100, Math.round((speakCount / 25) * 100));
  const booksRead = Object.values(p.books ?? {}).reduce((sum, b) => sum + (b.read?.length ?? 0), 0);
  const readPct = Math.min(100, Math.round((booksRead / 40) * 100));
  const words = Object.values(p.bookWords ?? {}).filter(w => 'word' in w);
  const vocabPct = Math.min(100, Math.round((words.length / 40) * 100));
  const lessonsDone = Object.keys(p.b2?.eps ?? {}).length;
  const listenPct = Math.min(100, Math.round(((lessonsDone + medals * 2) / 30) * 100));

  const stations: DenaliStation[] = [
    { id: 'shifts', label: 'เข้ากะ 49th State Brewing (Shifts)', pct: shiftPct },
    { id: 'speaking', label: 'พูด/ตอบลูกค้าคล่องปาก (Speaking)', pct: speakPct },
    { id: 'listening', label: 'ฟังสำเนียง & บทเรียน (Listening)', pct: listenPct },
    { id: 'reading', label: 'อ่านหนังสืออังกฤษ (Reading)', pct: readPct },
    { id: 'vocab', label: 'คลังศัพท์ Eng→Eng (Vocab)', pct: vocabPct },
  ];
  const overall = Math.round(stations.reduce((s, x) => s + x.pct, 0) / stations.length);
  const chapter: 1 | 2 | 3 = overall >= 75 || medals >= 8 ? 3 : overall >= 30 || medals >= 3 || shiftDone >= 10 ? 2 : 1;
  const chapterTitle = chapter === 3
    ? 'บทที่ 3 · ชนแก้วใต้แสงเหนือ อะแลสกา'
    : chapter === 2
      ? 'บทที่ 2 · กะแรกในร้าน 49th State Brewing'
      : 'บทที่ 1 · เตรียมตัวจากกรุงเทพฯ สู่เดนาลี';
  return { overall, chapter, chapterTitle, stations };
}

export type WeeklyReviewPayload = {
  readiness: number;
  chapter: string;
  streak: number;
  minutes: number;
  stations: { label: string; pct: number }[];
  mistakes: { pattern: string; fix: string; count: number }[];
  words: { word: string; meaning: string }[];
  plan: string[];
};

export function buildWeeklyReview(p: Progress): WeeklyReviewPayload {
  const today = todayISO();
  const weekStart = addDays(today, -6);
  const minutes = Object.entries(p.days)
    .filter(([d]) => d >= weekStart && d <= today)
    .reduce((sum, [, day]) => sum + (day.min ?? 0), 0);
  const { current: streak } = studyStreak(p, today);
  const readiness = computeDenaliReadiness(p);
  const activeMistakes = (p.coachMemory?.mistakes ?? getCoachMistakes())
    .filter(m => !m.resolved)
    .slice(0, 5)
    .map(m => ({ pattern: m.pattern, fix: m.fix, count: m.count }));
  const savedWords = Object.values(p.bookWords ?? {})
    .filter(w => 'word' in w)
    .sort((a, b) => b.saved - a.saved)
    .slice(0, 6)
    .map(w => ({ word: w.word, meaning: w.meaning }));
  const weakest = [...readiness.stations].sort((a, b) => a.pct - b.pct)[0];
  const plan = [
    `วันละ 3 นาที: เข้ากะจำลอง 49th State Brewing 1 ฉากแล้วพูดออกเสียง`,
    `เน้นจุดอ่อนสัปดาห์นี้: ${weakest.label} (ตอนนี้ ${weakest.pct}%)`,
    activeMistakes[0]
      ? `แก้จุดพลาดประจำ: ${activeMistakes[0].pattern} — ลองแต่ง 1 ประโยคด้วย "${activeMistakes[0].fix}"`
      : `อ่านหนังสือภาพ 2 หน้าแล้วเก็บศัพท์ Eng→Eng อย่างน้อย 2 คำ`,
    `คุยกับ Mr.Pete ด้วยเสียง 2 นาทีแบบไม่ต้องกลัวผิด`,
  ];
  return {
    readiness: readiness.overall,
    chapter: readiness.chapterTitle,
    streak,
    minutes,
    stations: readiness.stations.map(s => ({ label: s.label, pct: s.pct })),
    mistakes: activeMistakes,
    words: savedWords,
    plan,
  };
}

export async function pushWeeklyReviewToNotion(p: Progress): Promise<{ page: string; url: string | null } | null> {
  const link = notionLink();
  if (!PROXY || !link?.db) return null;
  const r = await fetch(`${PROXY}/notion/weekly`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: link.t, db: link.db, report: buildWeeklyReview(p) }),
  });
  if (r.status === 401) { setLink(null); throw new Error('สิทธิ์ Notion หมดอายุ กรุณาเชื่อมใหม่'); }
  if (!r.ok) throw new Error('ส่งสรุปรายสัปดาห์เข้า Notion ไม่สำเร็จ');
  return (await r.json()) as { page: string; url: string | null };
}

export type PulledNotionItem = {
  id: string;
  key: string;
  title: string;
  reviewed: boolean;
  note: string;
  feeling: string;
  editedAt: string;
};

const PULL_KEY = 'eb-notion-pulled';
export function getPulledNotionNotes(): PulledNotionItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PULL_KEY) ?? '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}

export async function pullFromNotion(since?: string): Promise<PulledNotionItem[]> {
  const link = notionLink();
  if (!PROXY || !link?.db) return [];
  const r = await fetch(`${PROXY}/notion/pull`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: link.t, db: link.db, since }),
  });
  if (r.status === 401) { setLink(null); throw new Error('สิทธิ์ Notion หมดอายุ กรุณาเชื่อมใหม่'); }
  if (!r.ok) throw new Error('ดึงข้อมูลจาก Notion ไม่สำเร็จ');
  const { items } = (await r.json()) as { items?: PulledNotionItem[] };
  const clean = Array.isArray(items) ? items : [];
  try { localStorage.setItem(PULL_KEY, JSON.stringify(clean.slice(0, 30))); } catch {}
  return clean;
}
