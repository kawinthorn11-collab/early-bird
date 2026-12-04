// Optional Notion learning log. The app talks to Notion only through our Worker (worker/index.js), because
// Notion's API cannot be called from a browser. The learner's Notion token stays in this browser.
import { useEffect, useState } from 'react';

const PROXY = (import.meta.env.VITE_NOTION_PROXY as string | undefined)?.replace(/\/$/, '');
export const notionReady = !!PROXY;

export type NotionLink = { t: string; db: string | null; ws: string };
const KEY = 'eb-notion', EVENT = 'eb-notion';

export const notionLink = (): NotionLink | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
const setLink = (l: NotionLink | null) => { if (l) localStorage.setItem(KEY, JSON.stringify(l)); else localStorage.removeItem(KEY); dispatchEvent(new Event(EVENT)); };

export function useNotion() {
  const [link, set] = useState(notionLink);
  useEffect(() => { const f = () => set(notionLink()); addEventListener(EVENT, f); return () => removeEventListener(EVENT, f); }, []);
  useEffect(() => { if (link && !link.db) findNotionTable().catch(() => {}); }, [link?.t]);
  return link;
}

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
    setLink(l);
    return l.db ? 'ok' : 'nodb';
  } catch { return 'error'; }
}

/** Looks for the log table again when Notion finished copying the template after the learner came back. */
export async function findNotionTable(): Promise<boolean> {
  const l = notionLink();
  if (!PROXY || !l) return false;
  if (l.db) return true;
  const r = await fetch(`${PROXY}/find`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: l.t }) });
  if (r.status === 401) { setLink(null); return false; }
  const db = r.ok ? ((await r.json()).db as string | null) : null;
  if (db) setLink({ ...l, db });
  return !!db;
}

export type LogEntry = { lesson: string; day: number; minutes: number; score: number; streak: number; level?: string; kind?: string };

/** One row per lesson actually finished; the Worker stamps today's date and ticks it done. Returns the row id. */
export async function logToNotion(entry: LogEntry): Promise<string | null> {
  if (!(await findNotionTable())) return null;
  const l = notionLink()!;
  const r = await fetch(`${PROXY}/log`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: l.t, db: l.db, entry }) });
  if (r.status === 401) setLink(null);
  if (!r.ok) throw new Error('notion');
  return (await r.json()).page as string;
}

export const FEELINGS = ['😀 สนุก', '🙂 ดี', '😐 เฉย ๆ', '😣 ยาก'] as const;

export async function noteToNotion(page: string, feeling: string, note: string) {
  const l = notionLink();
  if (!PROXY || !l) return;
  const r = await fetch(`${PROXY}/note`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: l.t, page, feeling, note }) });
  if (!r.ok) throw new Error('notion');
}

/** Writes one finished activity (notionActivity.ts) as a row; the Worker keeps its day only if it is not in the future. */
export async function logActivity(a: import('./notionActivity').Activity, streak?: number): Promise<boolean> {
  if (!(await findNotionTable())) return false;
  const l = notionLink()!;
  const r = await fetch(`${PROXY}/log`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: l.t, db: l.db, entry: { lesson: a.title, kind: a.kind, date: a.date, detail: a.detail, score: a.score, level: a.level, day: a.day, streak } }) });
  if (r.status === 401) setLink(null);
  return r.ok;
}
