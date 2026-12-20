// Sign-in through Firebase Auth (Google or an emailed link), so this app never sees a password.
// The server keeps one small record per member: when they joined and how many days they studied. Nothing personal.
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { todayISO, type ISODate } from './dates';
import { bangkokDay, type MemberRow } from './adminStats';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};
export const accountReady = Object.values(config).every(Boolean);

/** Attendance metadata in members/{uid}, separate from progress and library loans. */
export type Member = { createdAt: unknown; activeDays: number; lastActive: ISODate };

const SIGNED_IN = 'eb-signed-in', LINK_EMAIL = 'eb-link-email', AUTH_EVENT = 'eb-auth';

let loaded: ReturnType<typeof load> | null = null;
async function load() {
  const [{ initializeApp }, auth, store] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
  const app = initializeApp(config as Required<typeof config>);
  // App Check: Firebase only honours requests that carry a token proving they come from this site, so a script with the
  // public config cannot spend the project's free quota. Rules still decide what each signed-in learner may touch.
  const site = env.VITE_RECAPTCHA_SITE_KEY as string | undefined;
  if (site) {
    const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import('firebase/app-check');
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(site), isTokenAutoRefreshEnabled: true });
  }
  return { auth, store, a: auth.getAuth(app), db: store.getFirestore(app) };
}
export const fb = () => (loaded ??= load());

export async function signInWithGoogle() {
  const { auth, a } = await fb();
  await auth.signInWithPopup(a, new auth.GoogleAuthProvider());
  localStorage.setItem(SIGNED_IN, '1'); dispatchEvent(new Event(AUTH_EVENT));
}

/** Emails a one-time sign-in link that opens this page again. */
export async function sendSignInLink(email: string, returnTo = '/account') {
  if (!/^\/account(?:\/books(?:\/[a-z0-9-]+)?)?$/.test(returnTo)) returnTo='/account';
  const { auth, a } = await fb();
  await auth.sendSignInLinkToEmail(a, email, { url: `${location.origin}${location.pathname}#${returnTo}`, handleCodeInApp: true });
  localStorage.setItem(LINK_EMAIL, email);
}

/** Finishes an emailed-link sign-in when the page was opened from that link. */
export async function finishSignInLink(askEmail: () => string | null) {
  if (!accountReady || !location.search.includes('oobCode')) return false;
  const { auth, a } = await fb();
  if (!auth.isSignInWithEmailLink(a, location.href)) return false;
  const email = localStorage.getItem(LINK_EMAIL) ?? askEmail();
  if (!email) return false;
  await auth.signInWithEmailLink(a, email, location.href);
  localStorage.removeItem(LINK_EMAIL); localStorage.setItem(SIGNED_IN, '1'); dispatchEvent(new Event(AUTH_EVENT));
  history.replaceState(null, '', location.pathname + (location.hash || '#/account'));
  return true;
}

export async function signOutNow() {
  const { auth, a } = await fb();
  await auth.signOut(a);
  localStorage.removeItem(SIGNED_IN); dispatchEvent(new Event(AUTH_EVENT));
}

/** The signed-in learner's Firebase ID token, for services that must know who is asking (Mr.Pete); null when signed out. */
export async function idToken(): Promise<string | null> {
  if (!accountReady || !localStorage.getItem(SIGNED_IN)) return null;
  const { auth, a } = await fb();
  const u = a.currentUser ?? await new Promise<User | null>((ok) => { const off = auth.onAuthStateChanged(a, (x) => { off(); ok(x); }); });
  return u ? u.getIdToken() : null;
}

export function watchUser(cb: (u: User | null) => void) {
  if (!accountReady) { cb(null); return () => {}; }
  let off = () => {};
  let active = true;
  fb().then(({ auth, a }) => { if (active) off = auth.onAuthStateChanged(a, cb); });
  return () => { active = false; off(); };
}

/** Counts today as an active day for this member, once per day; creates the record on the first visit. */
export async function touchMember(uid: string, today: ISODate = todayISO()) {
  const { store, db } = await fb();
  const ref = store.doc(db, 'members', uid);
  const snap = await store.getDoc(ref);
  if (!snap.exists()) await store.setDoc(ref, { createdAt: store.serverTimestamp(), activeDays: 1, lastActive: today });
  else if ((snap.data() as Member).lastActive < today) await store.updateDoc(ref, { activeDays: store.increment(1), lastActive: today });
}

/** On app start, signed-in members get today counted; nobody else loads Firebase at all. */
export function startMemberSync() {
  if (!accountReady || !localStorage.getItem(SIGNED_IN)) return;
  watchUser((u) => { if (u) touchMember(u.uid).catch(() => {}); });
}

/** Days 1-3 are open to everyone; from day 4 on, the path asks you to sign in. */
export const FREE_DAYS = 3;

/** true / false once known; null while a returning member's session is still being checked. */
export function useSignedIn(): boolean | null {
  const [state, setState] = useState<boolean | null>(() => (accountReady && localStorage.getItem(SIGNED_IN) ? null : false));
  useEffect(() => {
    let off = () => {};
    const sync = () => {
      off();
      if (!accountReady || !localStorage.getItem(SIGNED_IN)) { setState(false); return; }
      off = watchUser((u) => { if (!u) localStorage.removeItem(SIGNED_IN); setState(!!u); });
    };
    sync();
    addEventListener(AUTH_EVENT, sync);
    return () => { off(); removeEventListener(AUTH_EVENT, sync); };
  }, []);
  return state;
}

/** The signed-in email, so the learner can see which account a device syncs with. */
export function useMemberKey() {
  const signed = useSignedIn();
  const [uid, set] = useState<string | null>(null);
  useEffect(() => {
    if (!signed) { set(null); return; }
    return watchUser(user => set(user?.uid ?? null));
  }, [signed]);
  return signed === null || (signed && !uid) ? null : signed ? uid : 'guest';
}

export function useAccountEmail(): string | null {
  const signed = useSignedIn();
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => (signed ? watchUser((u) => setEmail(u?.email ?? null)) : (setEmail(null), undefined)), [signed]);
  return email;
}

/** Every member record, for the admin page. Firestore rules refuse this unless the signed-in email is on the admin list. */
export async function loadMembers(): Promise<MemberRow[] | 'signedout' | 'denied'> {
  if (!accountReady) return 'signedout';
  const { auth, store, a, db } = await fb();
  await (a as { authStateReady?: () => Promise<void> }).authStateReady?.();
  if (!auth.getAuth().currentUser && !a.currentUser) return 'signedout';
  try {
    const snap = await store.getDocs(store.collection(db, 'members'));
    return snap.docs.map((d) => {
      const m = d.data() as Member & { createdAt?: { toMillis?: () => number } };
      const joined = m.createdAt?.toMillis ? bangkokDay(m.createdAt.toMillis()) : m.lastActive;
      return { joined, lastActive: m.lastActive, activeDays: m.activeDays };
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'permission-denied') return 'denied';
    throw e;
  }
}

/**
 * Removes everything the server holds for the signed-in learner, then the sign-in account itself (PDPA: the right to erasure).
 * Each step deletes what exists and skips what does not, so pressing the button again after a failure finishes the job.
 * Friends' own lists may still name this learner, but with the profile gone they can no longer read anything.
 */
export async function deleteMyAccount(friendCode?: string): Promise<'done' | 'signedout'> {
  const { auth, store, a, db } = await fb();
  await (a as { authStateReady?: () => Promise<void> }).authStateReady?.();
  const u = a.currentUser;
  if (!u) return 'signedout';
  const { loanRequest } = await import('./loans');
  await loanRequest(u.uid, { action: 'clear' });
  const all = async (q: ReturnType<typeof store.query> | ReturnType<typeof store.collection>) => Promise.all((await store.getDocs(q)).docs.map((d) => store.deleteDoc(d.ref)));
  const reqs = store.collection(db, 'requests');
  await all(store.query(reqs, store.where('from', '==', u.uid)));
  await all(store.query(reqs, store.where('to', '==', u.uid)));
  await all(store.collection(db, 'friends', u.uid, 'list'));
  await store.deleteDoc(store.doc(db, 'profiles', u.uid));
  if (friendCode) await store.deleteDoc(store.doc(db, 'codes', friendCode)).catch(() => {});
  await store.deleteDoc(store.doc(db, 'sync', u.uid));
  await store.deleteDoc(store.doc(db, 'members', u.uid));
  try { await auth.deleteUser(u); }
  catch (e) {
    if ((e as { code?: string }).code !== 'auth/requires-recent-login') throw e;
    await auth.reauthenticateWithPopup(u, new auth.GoogleAuthProvider());
    await auth.deleteUser(u);
  }
  for (const k of [SIGNED_IN, 'eb-sync-uid', 'eb-synced-at', 'eb-settings-at']) localStorage.removeItem(k);
  dispatchEvent(new Event(AUTH_EVENT));
  return 'done';
}
