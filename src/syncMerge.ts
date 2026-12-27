// Merging progress from two devices of the same account. Pure and idempotent: merge(a, a) == a, and studying on
// either device is never lost, because each field keeps the union or the better value rather than the newer copy.
import { practiceCredit } from './dialoguePractice';
import { currentProgress } from './freshStart';
import type { CoachEpisode, CoachMemoryState, CoachMistake, Progress, Settings } from './types';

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
  a = currentProgress(a);
  b = currentProgress(b);
  const days = byKey(a.days, b.days, (x, y) => (!x ? y : !y ? x : {
    xp: Math.max(x.xp, y.xp), done: [...new Set([...x.done, ...y.done])].sort(),
    ...((x.fresh || y.fresh) ? { fresh: true } : {}),
    ...((x.min ?? y.min) !== undefined ? { min: Math.max(x.min ?? 0, y.min ?? 0) } : {}),
  }));
  // Every speaking or trail attempt has a stable exercise/day key and is worth
  // ten points once. Two devices may finish different exercises while offline.
  // Combine their sets, then use the previous maximum for non-itemised XP.
  const practice = byKey(a.practice, b.practice, (x, y) => maxBy(x, y, v => v.at));
  if (a.practice && b.practice) {
    const credits = new Map<string,{a:number;b:number;all:number}>();
    const left=new Set(Object.keys(a.practice).map(practiceCredit));
    const right=new Set(Object.keys(b.practice).map(practiceCredit));
    const counted=new Set<string>();
    for (const [key,entry] of Object.entries(practice)) {
      const id=practiceCredit(key);
      if (counted.has(id)) continue;
      counted.add(id);
      const tally=credits.get(entry.date) ?? {a:0,b:0,all:0};
      if (left.has(id)) tally.a+=10;
      if (right.has(id)) tally.b+=10;
      tally.all+=10;
      credits.set(entry.date,tally);
    }
    for (const [d,s] of credits) if (a.days[d] && b.days[d]) {
      days[d].xp=s.all+Math.max(0,a.days[d].xp-s.a,b.days[d].xp-s.b);
    }
  }
  const dayXp = Object.values(days).reduce((n, d) => n + d.xp, 0);
  const b2 = a.b2 || b.b2 ? {
    start: earlier(a.b2?.start, b.b2?.start)!,
    eps: byKey(a.b2?.eps, b.b2?.eps, (x, y) => (!x ? y : !y ? x : { done: earlier(x.done, y.done)!, best: Math.max(x.best, y.best) })),
  } : undefined;
  const placement = a.placement || b.placement
    ? uniq([...(a.placement ?? []), ...(b.placement ?? [])], (r) => `${r.date}|${r.score}|${r.n}|${r.minutes}`).sort((x, y) => x.date.localeCompare(y.date))
    : undefined;
  const previous = new Map<string, import('./petCare').Food>();
  for (const food of [...(a.pet?.keepsakes ?? []), ...(b.pet?.keepsakes ?? [])]) {
    if ((previous.get(food.id)?.pts ?? -1) < food.pts) previous.set(food.id, food);
  }
  const pet = a.pet || b.pet ? {
    ...(previous.size ? { keepsakes: [...previous.values()].sort((x, y) => x.id.localeCompare(y.id)) } : {}),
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
  if (a.courseRuns || b.courseRuns) out.courseRuns = byKey(a.courseRuns, b.courseRuns, (x, y) => {
    if (!x || !y || x.at !== y.at) return maxBy(x, y, v => v.at);
    if (!x.draft || !y.draft) return x.draft ? y : x;
    if (x.draft.picks.length !== y.draft.picks.length) return x.draft.picks.length > y.draft.picks.length ? x : y;
    return JSON.stringify(x) >= JSON.stringify(y) ? x : y;
  });
  if (a.bookWords || b.bookWords) out.bookWords = byKey(a.bookWords, b.bookWords, (x, y) => maxBy(x, y, v => v.at));
  if (a.recall || b.recall) out.recall = byKey(a.recall, b.recall, (x, y) => maxBy(x, y, v => v.at));
  if (a.practice || b.practice) out.practice = practice;
  const toeic = uniq([...(a.toeic ?? []), ...(b.toeic ?? [])], (r) => `${r.test}|${r.date}|${r.mode}|${r.total}|${r.listening}|${r.reading}|${r.minutes}`).sort((x, y) => x.date.localeCompare(y.date));
  if (toeic.length) out.toeic = toeic; else delete out.toeic;
  const logged = [...new Set([...(a.notionLogged ?? []), ...(b.notionLogged ?? [])])].sort();
  if (logged.length) out.notionLogged = logged; else delete out.notionLogged;
  const games = byKey(a.games as Record<string, { best: number; plays: number }>, b.games as Record<string, { best: number; plays: number }>, (x, y) => (!x ? y : !y ? x : { best: Math.max(x.best, y.best), plays: Math.max(x.plays, y.plays) }));
  if (Object.keys(games).length) out.games = games; else delete out.games;
  if (a.coachMemory || b.coachMemory) out.coachMemory = mergeCoachMemory(a.coachMemory, b.coachMemory);
  else delete out.coachMemory;
  return out;
}

function mergeCoachMemory(a?: CoachMemoryState, b?: CoachMemoryState): CoachMemoryState {
  if (!a) return b!;
  if (!b) return a;
  const pick = (b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? b : a;
  const other = pick === a ? b : a;
  const mistakeMap = new Map<string, CoachMistake>();
  for (const m of [...(a.mistakes ?? []), ...(b.mistakes ?? [])]) {
    const prev = mistakeMap.get(m.id);
    if (!prev) mistakeMap.set(m.id, m);
    else {
      const newer = m.lastSeen >= prev.lastSeen ? m : prev;
      mistakeMap.set(m.id, {
        ...newer,
        count: Math.max(prev.count, m.count),
        lastSeen: later(prev.lastSeen, m.lastSeen)!,
        resolved: prev.lastSeen === m.lastSeen ? !!(prev.resolved || m.resolved) : newer.resolved,
      });
    }
  }
  const mistakes = [...mistakeMap.values()]
    .sort((x, y) => y.lastSeen.localeCompare(x.lastSeen) || y.count - x.count || x.id.localeCompare(y.id))
    .slice(0, 40);
  const episodeMap = new Map<string, CoachEpisode>();
  for (const ep of [...(a.episodes ?? []), ...(b.episodes ?? [])]) {
    const prev = episodeMap.get(ep.id);
    if (!prev || ep.at >= prev.at) episodeMap.set(ep.id, ep);
  }
  const episodes = [...episodeMap.values()]
    .sort((x, y) => y.at - x.at || x.id.localeCompare(y.id))
    .slice(0, 20);
  const merged: CoachMemoryState = {
    ...other,
    ...pick,
    updatedAt: Math.max(a.updatedAt ?? 0, b.updatedAt ?? 0),
  };
  if (mistakes.length) merged.mistakes = mistakes; else delete merged.mistakes;
  if (episodes.length) merged.episodes = episodes; else delete merged.episodes;
  return merged;
}

/** Settings that follow the account. Device choices (theme, sound, speech engine) and the private details form stay on each device. */
export const SYNCED_SETTINGS = ['name', 'avatar', 'profile', 'welcomed', 'friendsOn', 'friendCode'] as const satisfies readonly (keyof Settings)[];
export type SyncedSettings = Partial<Pick<Settings, (typeof SYNCED_SETTINGS)[number]>>;
export const pickSynced = (s: Settings): SyncedSettings =>
  Object.fromEntries(SYNCED_SETTINGS.filter((k) => s[k] !== undefined).map((k) => [k, s[k]])) as SyncedSettings;

/** The newer edit wins for synced settings; ties keep this device's. */
export function mergeSettings(local: Settings, localAt: number, remote: SyncedSettings | undefined, remoteAt: number): Settings {
  if (!remote) return local;
  // An account's animal must survive sign-in on a device that has never picked one.
  if (remoteAt <= localAt) {
    return !local.avatar && remote.avatar ? { ...local, avatar:remote.avatar } : local;
  }
  return { ...local, ...remote };
}

/** Stable text for comparing two progress records without caring about key order. */
export const fingerprint = (x: unknown): string => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => p.localeCompare(q))) : v));
