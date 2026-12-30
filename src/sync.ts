// Keeps one account's progress the same on every device: sync/{uid} holds it, and each sync reads it, merges it with
// this device's copy (syncMerge.ts) and writes the result back in one transaction, so two devices saving at once lose nothing.
import { fb } from './membership';
import { emptyProgress } from './freshStart';
import { defaultSettings } from './store';
import { reconcileRecord, type Local } from './syncRecord';
export type { Local } from './syncRecord';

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
  const hasHistory = !!(Object.keys(local.p.days).length || local.p.life || local.p.shelf || local.p.cinema || local.p.nest || local.p.journey || local.p.courseRuns || local.p.campusRuns || local.p.bookWords || local.p.books || local.p.practice || local.p.pet || local.p.xp);
  const foreign = !!owner && owner !== uid && (!hasHistory || !adopt());
  const ref = store.doc(db, 'sync', uid);
  const next = await store.runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const raw = snap.exists() ? snap.data().data ?? undefined : null;
    const mine = foreign ? { p: emptyProgress(), s: defaultSettings(), sAt: 0 } : local;
    const {p, s, sAt, write} = await reconcileRecord(mine, raw);
    if (write !== undefined) tx.set(ref, { data: write, updatedAt: store.serverTimestamp() });
    return { p, s, sAt };
  });
  if (a.currentUser?.uid !== uid) return null;
  localStorage.setItem(OWNER, uid);
  if (owner !== uid) dispatchEvent(new Event('eb-notion'));
  localStorage.setItem(LAST, String(Date.now()));
  return { ...next, switched: foreign };
}
