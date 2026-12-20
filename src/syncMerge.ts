// Merging progress from two devices of the same account. Pure and idempotent: merge(a, a) == a, and studying on
// either device is never lost, because each field keeps the union or the better value rather than the newer copy.
import type { Progress, Settings } from './types';

const maxBy = <T,>(a: T | undefined, b: T | undefined, score: (x: T) => number) => (a === undefined ? b : b === undefined ? a : score(b) > score(a) ? b : a);
const earlier = (a?: string, b?: string) => (!a ? b : !b ? a : a < b ? a : b);
const later = (a?: string, b?: string) => (!a ? b : !b ? a : a > b ? a : b);
function byKey<V>(a: Record<string, V> = {}, b: Record<string, V> = {}, pick: (x: V | undefined, y: V | undefined) => V | undefined) {
  const out: Record<string, V> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const v = pick(a[k], b[k]); if (v !== undefined) out[k] = v; }
  return out;
}
const uniq = <T,>(list: T[], key: (x: T) => string) => [...new Map(list.map((x) => [key(x), x])).values()];

/** Attempts are kept to the newest few thousand so one synced record stays well under Firestore's 1 MB. */
export const MAX_ATTEMPTS = 4000;

export function mergeProgress(a: Progress, b: Progress): Progress {
  const days = byKey(a.days, b.days, (x, y) => (!x ? y : !y ? x : {
    xp: Math.max(x.xp, y.xp), done: [...new Set([...x.done, ...y.done])].sort(),
    ...((x.fresh || y.fresh) ? { fresh: true } : {}),
    ...((x.min ?? y.min) !== undefined ? { min: Math.max(x.min ?? 0, y.min ?? 0) } : {}),
  }));
  const dayXp = Object.values(days).reduce((n, d) => n + d.xp, 0);
  const b2 = a.b2 || b.b2 ? {
    start: earlier(a.b2?.start, b.b2?.start)!,
    eps: byKey(a.b2?.eps, b.b2?.eps, (x, y) => (!x ? y : !y ? x : { done: earlier(x.done, y.done)!, best: Math.max(x.best, y.best) })),
  } : undefined;
  const placement = a.placement || b.placement
    ? uniq([...(a.placement ?? []), ...(b.placement ?? [])], (r) => `${r.date}|${r.score}|${r.n}|${r.minutes}`).sort((x, y) => x.date.localeCompare(y.date))
    : undefined;
  const pet = a.pet || b.pet ? {
    ate: [...new Set([...(a.pet?.ate ?? []), ...(b.pet?.ate ?? [])])].sort(),
    ...(later(a.pet?.lastFed, b.pet?.lastFed) ? { lastFed: later(a.pet?.lastFed, b.pet?.lastFed) } : {}),
    ...((a.pet?.name || b.pet?.name) ? { name: a.pet?.name || b.pet?.name } : {}),
  } : undefined;
  const out: Progress = {
    ...b, ...a,
    createdAt: Math.min(a.createdAt, b.createdAt),
    xp: Math.max(a.xp, b.xp, dayXp),
    days,
    attempts: uniq([...a.attempts, ...b.attempts], (x) => `${x.t}|${x.q}`).sort((x, y) => x.t - y.t).slice(-MAX_ATTEMPTS),
    lastSeen: byKey(a.lastSeen, b.lastSeen, (x, y) => maxBy(x, y, (v) => v)),
    srs: byKey(a.srs, b.srs, (x, y) => maxBy(x, y, (v) => v.stage * 1e13 + v.due)),
    lessons: byKey(a.lessons, b.lessons, (x, y) => (!x ? y : !y ? x : {
      step: Math.max(x.step, y.step), done: x.done || y.done,
      ...((x.best ?? y.best) !== undefined ? { best: Math.max(x.best ?? 0, y.best ?? 0) } : {}),
    })),
    units: byKey(a.units, b.units, (x, y) => (!x ? y : !y ? x : {
      done: earlier(x.done, y.done)!, ...((x.best ?? y.best) !== undefined ? { best: Math.max(x.best ?? 0, y.best ?? 0) } : {}),
    })),
    vocab: uniq([...a.vocab, ...b.vocab].sort((x, y) => x.t - y.t), (v) => v.word.toLowerCase()).sort((x, y) => x.t - y.t),
    speak: { sessions: a.speak.sessions.map((n, i) => Math.max(n, b.speak.sessions[i] ?? 0)), interviews: Math.max(a.speak.interviews, b.speak.interviews) },
    myAnswers: { ...b.myAnswers, ...a.myAnswers },
  };
  const runs = uniq([...(a.runs ?? []), ...(b.runs ?? [])], (r) => String(r.t)).sort((x, y) => x.t - y.t);
  if (runs.length) out.runs = runs; else delete out.runs;
  if (b2) out.b2 = b2; else delete out.b2;
  if (placement) out.placement = placement; else delete out.placement;
  if (pet) out.pet = pet; else delete out.pet;
  if (a.books || b.books) {
    out.books = byKey(a.books, b.books, (x, y) => {
      if (!x || !y) return x ?? y;
      const latest = x.at >= y.at ? x : y;
      const favorite = (x.favoriteAt ?? 0) >= (y.favoriteAt ?? 0) ? x : y;
      const finished = earlier(x.finished, y.finished);
      return {
        page: latest.page, at: latest.at,
        read: [...new Set([...x.read, ...y.read])].sort((m, n) => m - n),
        ...(finished ? { finished } : {}),
        ...(favorite.favoriteAt ? { favorite: favorite.favorite, favoriteAt: favorite.favoriteAt } : {}),
      };
    });
  }
  if (a.bookWords || b.bookWords) out.bookWords = byKey(a.bookWords, b.bookWords, (x, y) => maxBy(x, y, v => v.at));
  if (a.practice || b.practice) out.practice = byKey(a.practice, b.practice, (x, y) => maxBy(x, y, v => v.at));
  const toeic = uniq([...(a.toeic ?? []), ...(b.toeic ?? [])], (r) => `${r.test}|${r.date}|${r.mode}|${r.total}|${r.listening}|${r.reading}|${r.minutes}`).sort((x, y) => x.date.localeCompare(y.date));
  if (toeic.length) out.toeic = toeic; else delete out.toeic;
  const logged = [...new Set([...(a.notionLogged ?? []), ...(b.notionLogged ?? [])])].sort();
  if (logged.length) out.notionLogged = logged; else delete out.notionLogged;
  const games = byKey(a.games as Record<string, { best: number; plays: number }>, b.games as Record<string, { best: number; plays: number }>, (x, y) => (!x ? y : !y ? x : { best: Math.max(x.best, y.best), plays: Math.max(x.plays, y.plays) }));
  if (Object.keys(games).length) out.games = games; else delete out.games;
  return out;
}

/** Settings that follow the account. Device choices (theme, sound, speech engine) and the private details form stay on each device. */
export const SYNCED_SETTINGS = ['name', 'avatar', 'profile', 'welcomed', 'friendsOn', 'friendCode'] as const satisfies readonly (keyof Settings)[];
export type SyncedSettings = Partial<Pick<Settings, (typeof SYNCED_SETTINGS)[number]>>;
export const pickSynced = (s: Settings): SyncedSettings =>
  Object.fromEntries(SYNCED_SETTINGS.filter((k) => s[k] !== undefined).map((k) => [k, s[k]])) as SyncedSettings;

/** The newer edit wins for synced settings; ties keep this device's. */
export function mergeSettings(local: Settings, localAt: number, remote: SyncedSettings | undefined, remoteAt: number): Settings {
  if (!remote || remoteAt <= localAt) return local;
  return { ...local, ...remote };
}

/** Stable text for comparing two progress records without caring about key order. */
export const fingerprint = (x: unknown): string => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => p.localeCompare(q))) : v));
