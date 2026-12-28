import type { CoachEpisode, CoachMemoryState, CoachMistake } from './types';

// A deletion receipt stores no sentence, note or chat excerpt. Older episode IDs
// contained words from the chat, so never save the original ID in the receipt.
export function receiptFor(kind: 'mistake' | 'topic', id: string) {
  let key = 5381;
  for (const char of id) key = (Math.imul(key, 33) + char.charCodeAt(0)) >>> 0;
  return kind + '-' + key.toString(36);
}

// Device clocks may report the same millisecond for a correction and a tap.
export const nextEdit = (m: CoachMemoryState) => Math.max(Date.now(), (m.updatedAt ?? 0) + 1);

export function mergeCoachMemory(a?: CoachMemoryState, b?: CoachMemoryState): CoachMemoryState {
  if (!a || !b) return a ?? b ?? {};
  const clear = Math.max(a.clearedAt ?? 0, b.clearedAt ?? 0);
  const newer = (a.updatedAt ?? 0) >= (b.updatedAt ?? 0) ? a : b;
  const deleted: Record<string, number> = {};
  const mistakes = new Map<string, CoachMistake>();
  const episodes = new Map<string, CoachEpisode>();
  for (const state of [a,b]) {
    for (const [key, at] of Object.entries(state.removed ?? {})) {
      if (at > clear && at > (deleted[key] ?? 0)) deleted[key] = at;
    }
  }
  function removed(key: string, at: number) {
    const cutoff = Math.max(clear, deleted[key] ?? 0);
    return cutoff > 0 && at <= cutoff;
  }
  for (const state of [a,b]) {
    for (const item of state.mistakes ?? []) {
      if (removed(receiptFor('mistake', item.id), item.updatedAt ?? 0)) continue;
      const old = mistakes.get(item.id);
      if (!old) { mistakes.set(item.id, item); continue; }
      const diff = (item.updatedAt ?? 0) - (old.updatedAt ?? 0) || item.lastSeen.localeCompare(old.lastSeen);
      const latest = diff ? (diff > 0 ? item : old) : (item.count > old.count || item.resolved ? item : old);
      mistakes.set(item.id, { ...latest, count: Math.max(item.count, old.count) });
    }
    for (const item of state.episodes ?? []) {
      if (removed(receiptFor('topic', item.id), item.at)) continue;
      const old = episodes.get(item.id);
      if (!old || old.at < item.at) episodes.set(item.id, item);
    }
  }
  const out: CoachMemoryState = { ...newer };
  if (clear) out.clearedAt = clear;
  if (Object.keys(deleted).length) out.removed = deleted;
  else delete out.removed;
  if (mistakes.size) out.mistakes = [...mistakes.values()].sort((x,y) =>
    y.lastSeen.localeCompare(x.lastSeen) || y.count - x.count || x.id.localeCompare(y.id)).slice(0,40);
  else delete out.mistakes;
  if (episodes.size) out.episodes = [...episodes.values()].sort((x,y) => y.at - x.at || x.id.localeCompare(y.id)).slice(0,20);
  else delete out.episodes;
  return out;
}
