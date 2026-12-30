import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { emptyProgress, PROGRESS_KEY } from './freshStart';
import { idbGet, idbSet, loadProgress, saveCheckpoint } from './db';
import type { MCQ, Progress, Settings } from './types';
import { defaultProfile } from './profileDefaults';
import { todayISO } from './dates';
import { FRESH_START } from './streak';
import { useSignedIn, useMemberKey } from './membership';
import { SYNCED_SETTINGS, fingerprint } from './syncMerge';

export const DAY = 86400000;
export const SRS_DAYS = [1, 3, 7, 16];

export const dateKey = todayISO;

export const defaultSettings = (): Settings => ({
  profile: defaultProfile(), name: '', theme: 'auto', music: false, musicTrack: 'trail', musicVol: 0.35, focusAuto: false, sfx: true, season: 'auto',
  stt: 'auto', aiModel: 'nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b',
});

export { emptyProgress };

export const syncMessage = {
  retry: 'ยังซิงก์ไม่สำเร็จ ระบบจะลองอีกครั้งเมื่อเชื่อมต่อ',
  size: 'ข้อมูลเกินพื้นที่ซิงก์ ควรสำรองเป็นไฟล์ไว้ในเครื่อง',
  newer: 'ข้อมูลมาจากเว็บรุ่นใหม่กว่า โปรดโหลดเว็บใหม่ก่อนซิงก์',
  invalid: 'อ่านข้อมูลบนคลาวด์ไม่ได้ ระบบหยุดซิงก์เพื่อไม่ให้เขียนทับ ควรสำรองข้อมูลในเครื่องก่อน',
  storage: 'เปิดข้อมูลในเครื่องไม่ได้ การเปลี่ยนแปลงครั้งนี้จะไม่ถูกบันทึก ลองเปิดเว็บใหม่',
};
export type SyncError = keyof typeof syncMessage | null;

type Store = {
  p: Progress; s: Settings; ready: boolean; syncError: SyncError; syncing: boolean; retrySync: () => void;
  update: (fn: (p: Progress) => void) => void;
  setSettings: (s: Partial<Settings>) => void;
};
const Ctx = createContext<Store>(null as unknown as Store);
export const useStore = () => useContext(Ctx);

function readSyncError(): SyncError {
  try {
    const v = localStorage.getItem('eb-sync-problem');
    return v === 'size' || v === 'retry' || v === 'newer' || v === 'invalid' ? v : null;
  } catch {
    return null;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [p, setP] = useState<Progress>(emptyProgress);
  const [s, setS] = useState<Settings>(defaultSettings);
  const [ready, setReady] = useState(false);
  const [readable, setReadable] = useState(true);
  const [syncError, setSyncError] = useState<SyncError>(readSyncError);


  useEffect(() => {
    Promise.all([loadProgress(), idbGet<Settings>('settings')])
      .then(([pp, ss]) => {
        setP(pp);
        // Require a gesture before starting audio on every visit.
        if (ss) setS({ ...defaultSettings(), ...ss, music: false, profile: { ...defaultProfile(), ...ss.profile } });
      })
      .catch((err) => {
        setReadable(false);
        console.error('[store] IndexedDB unavailable, falling back to in-memory session', err);
      })
      .finally(() => {
        setReady(true);
      });
  }, []);

  // Persist the actual React state. A delayed local write must not overwrite a newer sync.
  const member=useMemberKey();
  const [writeFailed,failWrite]=useState(false);
  useEffect(() => {
    if(ready && readable)void idbSet(PROGRESS_KEY,p).then(()=>failWrite(false),()=>failWrite(true));
  }, [ready,readable,p]);

  const update = (fn: (p: Progress) => void) =>
    setP((old) => {
      const next: Progress = structuredClone(old);
      fn(next);
      return next;
    });

  const setSettings = (patch: Partial<Settings>) => {
    if (SYNCED_SETTINGS.some((k) => k in patch)) {
      try { localStorage.setItem(S_AT, String(Date.now())); } catch {}
    }
    setS((old) => { const next = { ...old, ...patch };
      if ('music' in patch) next.focusAuto = !!patch.music;
      if (readable) void idbSet('settings', next).catch(() => {}); return next; });
  };

  const status = useAccountSync(ready && readable, p, s, setP, setS, setSyncError);

  useEffect(()=>{
    if(!ready || !readable || !member || status.syncing || writeFailed)return;
    if(!p.life && !p.shelf && !p.cinema && !p.nest && !p.journey && !p.xp && !p.pet && !p.books && !p.bookWords && !p.practice && !Object.keys(p.days).length)return;
    const timer=window.setTimeout(()=>{void saveCheckpoint(member,p).catch(()=>{});},900);
    return ()=>clearTimeout(timer);
  },[ready,readable,p,member,status.syncing,writeFailed]);
  return <Ctx.Provider value={{ p, s, ready, ...status, syncError: readable && !writeFailed ? syncError : 'storage', update, setSettings }}>{children}</Ctx.Provider>;
}

const S_AT = 'eb-settings-at';

/** Signed-in learners get the same progress on every device: sync on open, a few seconds after each change, and when the tab is hidden or shown. */
function useAccountSync(ready: boolean, p: Progress, s: Settings, setP: (p: Progress) => void, setS: (s: Settings) => void, setSyncError: (err: SyncError) => void) {
  const signed = useSignedIn();
  const [syncing, busy] = useState(false);
  const latest = useRef({ p, s });
  latest.current = { p, s };
  const running = useRef<Promise<void> | null>(null);
  const timer = useRef<number>();

  useEffect(() => {
    if (signed === false) {
      try { localStorage.removeItem('eb-sync-problem'); } catch {}
      setSyncError(null);
    }
  }, [signed, setSyncError]);

  const run = () => {
    if (!ready || signed !== true || running.current) return;
    const { p: lp, s: ls } = latest.current;
    busy(true);
    const editTime = localStorage.getItem(S_AT);
    let merged: { p: Progress; s: Settings } | null = null;
    running.current = import('./sync')
      .then(({ syncNow }) => syncNow({ p: lp, s: ls, sAt: Number(editTime ?? 0) },
        () => confirm('เครื่องนี้มีความคืบหน้าของอีกบัญชีที่เคยล็อกอินไว้\n\nถ้าเป็นบัญชีของคนอื่น (เช่น เพื่อนหรือแฟนยืมเครื่อง) กด “ยกเลิก” ข้อมูลของเขาปลอดภัยอยู่ในบัญชีเขาแล้ว\n\nถ้าเป็นคุณเองที่เคยใช้อีกบัญชี และอยากย้ายมารวมที่บัญชีนี้ กด “ตกลง”')))
      .then((r) => {
        if (!r) return;
        merged = r;
        // A reply, page turn or edit made during a network request gets another pass.
        if ((r.switched || latest.current.p === lp) && fingerprint(r.p) !== fingerprint(latest.current.p)) setP(r.p);
        if (r.switched || (latest.current.s === ls && localStorage.getItem(S_AT) === editTime)) {
          localStorage.setItem(S_AT, String(r.sAt));
          if (fingerprint(r.s) !== fingerprint(latest.current.s)) { setS(r.s); void idbSet('settings', r.s).catch(() => {}); }
        }
        try { localStorage.removeItem('eb-sync-problem'); } catch {}
        setSyncError(null);
      })
      .catch(e => {
        const kind: SyncError = e?.message === 'sync-size' ? 'size'
          : e?.message === 'newer-study-round' ? 'newer'
          : e?.message === 'sync-invalid' ? 'invalid' : 'retry';
        try { localStorage.setItem('eb-sync-problem', kind); } catch {}
        setSyncError(kind);
      })
      .finally(() => {
        running.current = null;
        busy(false);
        const now = latest.current;
        if (merged && (now.p !== lp || now.s !== ls)) {
          clearTimeout(timer.current);
          timer.current = window.setTimeout(run, 1000);
        }
      });
  };

  useEffect(run, [ready, signed]);
  useEffect(() => {
    if (!ready || signed !== true) return;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(run, 4000);
    return () => clearTimeout(timer.current);
  }, [p, s]);
  useEffect(() => {
    const onVis = () => run();
    document.addEventListener('visibilitychange', onVis);
    addEventListener('online', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); removeEventListener('online', onVis); };
  }, [ready, signed]);
  return {syncing, retrySync:run};
}

/* ---------- pure helpers that mutate a draft Progress ---------- */

export function addXp(p: Progress, n: number) {
  p.xp += n;
  const d = (p.days[dateKey()] ??= { xp: 0, done: [] });
  d.xp += n;
}

export function activeDay(p: Progress, date = dateKey()) {
  const day = (p.days[date] ??= { xp: 0, done: [] });
  if (date === FRESH_START) day.fresh = true;
  return day;
}

export function markDone(p: Progress, blockId: string) {
  const d = activeDay(p);
  if (!d.done.includes(blockId)) { d.done.push(blockId); d.done.sort(); }
}

/** Record one answer: stats, 7-day no-repeat, spaced repetition (1, 3, 7, 16 days). */
export function recordAnswer(p: Progress, q: Pick<MCQ, 'id' | 'skill'>, ok: boolean, srsKey?: string) {
  const now = Date.now();
  p.attempts.push({ q: q.id, s: q.skill, ok, t: now });
  if (p.attempts.length > 20000) p.attempts.splice(0, p.attempts.length - 20000);
  p.lastSeen[q.id] = now;
  const key = srsKey ?? q.id;
  const item = p.srs[key];
  if (!ok) {
    p.srs[key] = { skill: q.skill, qid: item?.qid ?? q.id, stage: 0, due: now + SRS_DAYS[0] * DAY };
  } else if (item) {
    item.stage += 1;
    if (item.stage >= SRS_DAYS.length) delete p.srs[key];
    else item.due = now + SRS_DAYS[item.stage] * DAY;
  }
  addXp(p, ok ? 10 : 2);
}

export function skillStats(p: Progress) {
  const st: Record<string, { ok: number; n: number }> = {};
  // recent attempts weigh most: last 40 per skill
  const per: Record<string, boolean[]> = {};
  for (const a of p.attempts) (per[a.s] ??= []).push(a.ok);
  for (const [k, arr] of Object.entries(per)) {
    const recent = arr.slice(-40);
    st[k] = { ok: recent.filter(Boolean).length, n: recent.length };
  }
  return st;
}

/** Finishing a unit is recorded once, on the first day it was finished, so the schedule's pace stays honest. */
export function finishUnit(p: Progress, unitId: string, best: number) {
  const had = p.units[unitId];
  p.units[unitId] = { done: had?.done ?? dateKey(), best: Math.max(had?.best ?? 0, best) };
  if (!had) addXp(p, 60);
  markDone(p, `unit-${unitId}`);
}

export const level = (xp: number) => Math.floor(Math.sqrt(Math.max(0, xp) / 60)) + 1;
