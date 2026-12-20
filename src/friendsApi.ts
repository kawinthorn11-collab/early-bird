// Friends, through Firestore (rules in firestore.rules). Opt-in: nothing is shared until the learner turns it on.
// Friendship is two one-sided grants: each person adds the other to their own list, which is what lets the other read their profile.
import type { User } from 'firebase/auth';
import { fb } from './membership';
import { displayedStreak } from './streak';

export type Profile = { name: string; avatar: string; cefr: string; petLevel: number; petName: string; streak: number; week: number; xp: number; code: string };
// A member who has not yet reopened the site still has a summary from
// the previous round. Their pet and friend code remain visible to friends.
export const ROUND_LAUNCH = Date.parse('2026-12-20T19:48:04Z');
export function visibleProfile(profile: Profile, updatedAt: number): Profile {
  if (!(updatedAt >= ROUND_LAUNCH)) return { ...profile, streak: 0, week: 0, xp: 0, cefr: '' };
  return { ...profile, streak: displayedStreak(profile.streak, updatedAt) };
}
export type Request = { id: string; from: string; to: string; name: string; avatar: string; accepted: boolean };
export type Friend = { uid: string; profile: Profile | null };

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = (rand = Math.random) => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(rand() * CODE_CHARS.length)]).join('');
export const isCode = (s: string) => /^[A-Z2-9]{6}$/.test(s);

async function me(): Promise<{ user: User; f: Awaited<ReturnType<typeof fb>> }> {
  const f = await fb();
  await (f.a as { authStateReady?: () => Promise<void> }).authStateReady?.();
  if (!f.a.currentUser) throw new Error('signedout');
  return { user: f.a.currentUser, f };
}

/** Creates or refreshes this learner's profile; picks a friend code the first time. Returns the code. */
export async function saveProfile(p: Omit<Profile, 'code'>, code?: string): Promise<string> {
  const { user, f: { store, db } } = await me();
  let c = code;
  if (!c) {
    for (let tries = 0; !c && tries < 5; tries++) {
      const t = newCode();
      try { await store.setDoc(store.doc(db, 'codes', t), { uid: user.uid }); c = t; } catch { /* taken: rules refuse to overwrite */ }
    }
    if (!c) throw new Error('code');
  }
  await store.setDoc(store.doc(db, 'profiles', user.uid), { ...p, code: c, updatedAt: store.serverTimestamp() });
  return c;
}

/** Turns friends off: removes the profile and the code, so no one can find or read it. */
export async function deleteProfile(code?: string) {
  const { user, f: { store, db } } = await me();
  await store.deleteDoc(store.doc(db, 'profiles', user.uid));
  if (code) await store.deleteDoc(store.doc(db, 'codes', code)).catch(() => {});
}

export async function sendRequest(code: string, from: { name: string; avatar: string }): Promise<'sent' | 'nocode' | 'self'> {
  const { user, f: { store, db } } = await me();
  const hit = await store.getDoc(store.doc(db, 'codes', code));
  if (!hit.exists()) return 'nocode';
  const to = (hit.data() as { uid: string }).uid;
  if (to === user.uid) return 'self';
  await store.setDoc(store.doc(db, 'requests', `${user.uid}_${to}`), { from: user.uid, to, name: from.name, avatar: from.avatar, accepted: false, createdAt: store.serverTimestamp() });
  return 'sent';
}

/** Accepting grants the sender read access to my profile; the sender's app grants me theirs when it sees the acceptance. */
export async function answerRequest(r: Request, accept: boolean) {
  const { user, f: { store, db } } = await me();
  const ref = store.doc(db, 'requests', r.id);
  if (!accept) return store.deleteDoc(ref);
  await store.setDoc(store.doc(db, 'friends', user.uid, 'list', r.from), { since: store.serverTimestamp() });
  await store.updateDoc(ref, { accepted: true });
}

export async function removeFriend(uid: string) {
  const { user, f: { store, db } } = await me();
  await store.deleteDoc(store.doc(db, 'friends', user.uid, 'list', uid));
}

/** Everything the friends page needs. Also finishes my side of any request a friend accepted. */
export async function loadFriends(): Promise<{ incoming: Request[]; outgoing: Request[]; friends: Friend[] }> {
  const { user, f: { store, db } } = await me();
  const reqs = (q: ReturnType<typeof store.query>) => store.getDocs(q).then((s) => s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Request, 'id'>) })));
  const col = store.collection(db, 'requests');
  const [incoming, outgoing] = await Promise.all([reqs(store.query(col, store.where('to', '==', user.uid))), reqs(store.query(col, store.where('from', '==', user.uid)))]);
  for (const r of outgoing.filter((x) => x.accepted)) {
    await store.setDoc(store.doc(db, 'friends', user.uid, 'list', r.to), { since: store.serverTimestamp() });
    await store.deleteDoc(store.doc(db, 'requests', r.id));
  }
  const list = await store.getDocs(store.collection(db, 'friends', user.uid, 'list'));
  const friends = await Promise.all(list.docs.map(async (d) => {
    const snap = await store.getDoc(store.doc(db, 'profiles', d.id)).catch(() => null);
    if (!snap?.exists()) return { uid: d.id, profile: null };
    const profile = snap.data() as Profile & { updatedAt?: { toMillis(): number } };
    return { uid: d.id, profile: visibleProfile(profile, profile.updatedAt?.toMillis() ?? 0) };
  }));
  return { incoming: incoming.filter((r) => !r.accepted), outgoing: outgoing.filter((r) => !r.accepted), friends };
}

/** Friends ranked by days studied this week, then streak, then XP. */
export const ranked = <T extends { profile: Pick<Profile, 'week' | 'streak' | 'xp'> | null }>(list: T[]) =>
  [...list].sort((a, b) => (b.profile?.week ?? -1) - (a.profile?.week ?? -1) || (b.profile?.streak ?? 0) - (a.profile?.streak ?? 0) || (b.profile?.xp ?? 0) - (a.profile?.xp ?? 0));
