// Keeps one account's progress the same on every device: sync/{uid} holds it, and each sync reads it, merges it with
// this device's copy (syncMerge.ts) and writes the result back in one transaction, so two devices saving at once lose nothing.
import { fb } from './membership';
import { fingerprint, mergeProgress, mergeSettings, pickSynced, type SyncedSettings } from './syncMerge';
import { emptyProgress } from './store';
import type { Progress, Settings } from './types';

type Stored = { p: Progress; s?: SyncedSettings; sAt: number };
export type Local = { p: Progress; s: Settings; sAt: number };

/** Which account this device's data belongs to. When another account signs in here, the learner is asked whether to merge it or start from that account's own progress. */
const OWNER = 'eb-sync-uid', LAST = 'eb-synced-at';
export const lastSynced = () => Number(localStorage.getItem(LAST) ?? 0);

/** `adopt` is asked only when this device holds progress from a different account: true merges it into the signed-in one. */
export async function syncNow(local: Local, adopt: () => boolean = () => false): Promise<Local | null> {
  const { store, db, a } = await fb();
  await (a as { authStateReady?: () => Promise<void> }).authStateReady?.();
  const uid = a.currentUser?.uid;
  if (!uid) return null;
  const owner = localStorage.getItem(OWNER);
  const foreign = !!owner && owner !== uid && Object.keys(local.p.days).length > 0 && !adopt();
  const ref = store.doc(db, 'sync', uid);
  const next = await store.runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const remote = snap.exists() ? (JSON.parse((snap.data() as { data: string }).data) as Stored) : null;
    const mine = foreign ? { p: emptyProgress(), s: local.s, sAt: 0 } : local;
    const p = remote ? mergeProgress(mine.p, remote.p) : mine.p;
    const s = mergeSettings(mine.s, mine.sAt, remote?.s, remote?.sAt ?? 0);
    const sAt = Math.max(mine.sAt, remote?.sAt ?? 0);
    const stored: Stored = { p, s: pickSynced(s), sAt };
    if (!remote || fingerprint(stored) !== fingerprint(remote)) tx.set(ref, { data: JSON.stringify(stored), updatedAt: store.serverTimestamp() });
    return { p, s, sAt };
  });
  localStorage.setItem(OWNER, uid);
  localStorage.setItem(LAST, String(Date.now()));
  return next;
}
