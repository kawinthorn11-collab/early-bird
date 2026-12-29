// Keeps one account's progress the same on every device: sync/{uid} holds it, and each sync reads it, merges it with
// this device's copy (syncMerge.ts) and writes the result back in one transaction, so two devices saving at once lose nothing.
import { fb } from './membership';
import { fingerprint, mergeProgress, mergeSettings, pickSynced, type SyncedSettings } from './syncMerge';
import { currentProgress, emptyProgress, ROUND_PREFIX } from './freshStart';
import { defaultSettings } from './store';
import { packSync, unpackSync } from './syncFormat';
import type { Progress, Settings } from './types';

type Stored = { p: Progress; s?: SyncedSettings; sAt: number };
export type Local = { p: Progress; s: Settings; sAt: number };

/** Which account this device's data belongs to. When another account signs in here, the learner is asked whether to merge it or start from that account's own progress. */
const OWNER = 'eb-sync-uid', LAST = 'eb-synced-at';
export const lastSynced = () => Number(localStorage.getItem(LAST) ?? 0);

/** `adopt` is asked only when this device holds progress from a different account: true merges it into the signed-in one. */
export async function syncNow(local: Local, adopt: () => boolean = () => false): Promise<(Local & { switched: boolean }) | null> {
  const { store, db, a } = await fb();
  await (a as { authStateReady?: () => Promise<void> }).authStateReady?.();
  const uid = a.currentUser?.uid;
  if (!uid) return null;
  const owner = localStorage.getItem(OWNER);
  const hasHistory = !!(Object.keys(local.p.days).length || local.p.courseRuns || local.p.campusRuns || local.p.bookWords || local.p.books || local.p.practice || local.p.xp);
  const foreign = !!owner && owner !== uid && (!hasHistory || !adopt());
  const ref = store.doc(db, 'sync', uid);
  const next = await store.runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const raw: string = snap.data()?.data ?? '';
    const upgraded = raw.startsWith(ROUND_PREFIX);
    const remote = snap.exists() ? await unpackSync<Stored>(upgraded ? raw.slice(ROUND_PREFIX.length) : raw) : null;
    const mine = foreign ? { p: emptyProgress(), s: defaultSettings(), sAt: 0 } : local;
    const p = remote ? mergeProgress(mine.p, remote.p) : currentProgress(mine.p);
    const s = mergeSettings(mine.s, mine.sAt, remote?.s, remote?.sAt ?? 0);
    const sAt = Math.max(mine.sAt, remote?.sAt ?? 0);
    const stored: Stored = { p, s: pickSynced(s), sAt };
    if (!upgraded || !remote || fingerprint(stored) !== fingerprint(remote)) {
      // Previous app builds cannot parse this envelope, so an old open tab
      // cannot union its pre-reset scores back into this round.
      const data = ROUND_PREFIX + await packSync(stored);
      if (new Blob([data]).size >= 1_000_000) throw new Error('sync-size');
      tx.set(ref, { data, updatedAt: store.serverTimestamp() });
    }
    return { p, s, sAt };
  });
  if (a.currentUser?.uid !== uid) return null;
  localStorage.setItem(OWNER, uid);
  if (owner !== uid) dispatchEvent(new Event('eb-notion'));
  localStorage.setItem(LAST, String(Date.now()));
  return { ...next, switched: foreign };
}
