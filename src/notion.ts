// Optional Notion learning log. The app talks to Notion only through our Worker (worker/index.js), because
// Notion's API cannot be called from a browser. The learner's Notion token stays in this browser.
import { useEffect, useState } from 'react';
import { useSignedIn, watchUser } from './membership';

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

export type LogEntry = { lesson: string; day: number; minutes: number; score: number; streak: number; level?: string; kind?: string };

/** One row per lesson actually finished; the Worker stamps today's date and ticks it done. Returns the row id. */
export async function logToNotion(entry: LogEntry): Promise<string | null> {
  if (!(await findNotionTable())) return null;
  const l = notionLink();
  if (!l?.db || l.paused) return null;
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
  const l = notionLink();
  if (!l?.db || l.paused) return false;
  const r = await fetch(`${PROXY}/log`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: l.t, db: l.db, entry: { lesson: a.title, kind: a.kind, date: a.date, detail: a.detail, path: a.path, score: a.score, level: a.level, day: a.day, streak } }) });
  if (r.status === 401) setLink(null);
  return r.ok;
}
