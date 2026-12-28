export { useMemberKey as useCoachId } from './membership';
import { todayISO } from './dates';
import type { CoachEpisode, CoachMemoryState, CoachMistake, Progress } from './types';
import { tutorContext } from './tutorContext';
import { mergeCoachMemory, nextEdit, receiptFor } from './coachMerge';

export type { CoachMistake, CoachEpisode, CoachMemoryState };
export type ChatLine = { role: 'assistant' | 'user'; content: string; skipTopic?: boolean; topicSaved?: boolean };
export type TutorTask = 'fast' | 'meaning' | 'coach' | 'weekly';
export type Memory = {
  removed?: Record<string,number>;
  clearedAt?: number;
  corrections: boolean;
  nickname: string;
  goal: string;
  notes: string;
  adhdStyle: 'bite-sized' | 'encouraging' | 'challenge';
  english: boolean;
  recent: string;
  remember: boolean;
  mistakes: CoachMistake[];
  episodes: CoachEpisode[];
  updatedAt: number;
};

export const DEFAULT_IDENTITY_GOAL = 'Work & Travel at 49th State Brewing, Denali, Alaska (Pete & Punch, BU English)';

export const blankMemory = (): Memory => ({
  nickname: '',
  goal: '',
  notes: '',
  adhdStyle: 'bite-sized',
  english: false,
  recent: '',
  remember: true,
  corrections: true,
  mistakes: [],
  episodes: [],
  updatedAt: 0,
});

const prefix = (uid: string) => 'eb-coach-2/' + uid + '/';
const memFallback = new Map<string, string>();
const readRaw = (k: string): string | null => {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(k) : (memFallback.get(k) ?? null); }
  catch { return memFallback.get(k) ?? null; }
};
const writeRaw = (k: string, v: string | null) => {
  try {
    if (typeof localStorage !== 'undefined') {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
      return;
    }
  } catch { /* fallback below */ }
  if (v === null) memFallback.delete(k);
  else memFallback.set(k, v);
};

export function currentCoachId(): string {
  try {
    if (typeof localStorage === 'undefined') return 'guest';
    return localStorage.getItem('eb-signed-in') ? (localStorage.getItem('eb-sync-uid') ?? 'guest') : 'guest';
  } catch {
    return 'guest';
  }
}

export const COACH_MEMORY_EVENT = 'eb-coach-memory';
const notifyMemory = () => {
  if (typeof dispatchEvent === 'function' && typeof Event !== 'undefined') {
    dispatchEvent(new Event(COACH_MEMORY_EVENT));
  }
};

export function conversation(uid: string, temporary: boolean) {
  if (temporary) return { memory: { ...blankMemory(), english: true, remember: false, corrections: false }, messages: [] as ChatLine[] };
  return { memory: getMemory(uid), messages: getChat(uid) };
}

export const GUEST_PRACTICE = 'You are the customer. I am your server. Ask for one thing in simple English.';

// A trailing unanswered question can be retried, or replaced by a new one.
// Do not include it as another instruction when asking for something else.
export function nextQuestion(history: ChatLine[], text: string, retry = false): ChatLine[] {
  const tail = history.at(-1);
  if (tail?.role === 'user') {
    if (retry && tail.content === text) return history;
    history = history.slice(0, -1);
  }
  return [...history, { role: 'user', content: text }];
}

export function chatRequest(
  lines: ChatLine[],
  voice: boolean,
  personal?: { progress: Progress; memory: Memory; from: string },
  task?: TutorTask,
) {
  const mode = lines[0]?.content === GUEST_PRACTICE ? 'customer' : !personal || personal.memory.english ? 'english' : 'chat';
  return {
    messages: lines.slice(-12).map(m => ({ role: m.role, content: m.content.slice(0, 2000) })),
    voice,
    mode,
    ...(task ? { task } : {}),
    ...(personal ? { context: coachContext(personal.progress, personal.memory, personal.from, true) } : {}),
  };
}

export function getMemory(uid: string): Memory {
  try {
    const raw = JSON.parse(readRaw(prefix(uid) + 'profile') ?? '{}');
    const base = blankMemory();
    return {
      ...base,
      ...raw,
      corrections: raw.corrections ?? raw.remember ?? true,
      adhdStyle: raw.adhdStyle === 'encouraging' || raw.adhdStyle === 'challenge' ? raw.adhdStyle : 'bite-sized',
      mistakes: Array.isArray(raw.mistakes) ? raw.mistakes : [],
      episodes: Array.isArray(raw.episodes) ? raw.episodes : [],
      updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
    };
  } catch {
    return blankMemory();
  }
}

export function setMemory(uid: string, data: Memory) {
  const stamped: Memory = { ...data, updatedAt: nextEdit(data) };
  writeRaw(prefix(uid) + 'profile', JSON.stringify(stamped));
  notifyMemory();
  return stamped;
}

export function getChat(uid: string): ChatLine[] {
  try {
    const msgs = JSON.parse(readRaw(prefix(uid) + 'messages') ?? '[]');
    return Array.isArray(msgs) ? msgs.filter(m => m && ['assistant', 'user'].includes(m.role) && typeof m.content === 'string') : [];
  } catch {
    return [];
  }
}

export function setChat(uid: string, msgs: ChatLine[]) {
  if (!msgs.length) writeRaw(prefix(uid) + 'messages', null);
  else writeRaw(prefix(uid) + 'messages', JSON.stringify(msgs.slice(-40)));
}

export function previousTopic(msgs: ChatLine[]) {
  return msgs.filter(m => m.role === 'user').slice(-3).map(m => m.content.slice(0, 140)).join(' · ');
}

function mistakeId(fix: string, wrong: string): string {
  const attempt = (wrong || fix).toLowerCase().replace(/[^a-z0-9ก-๙]+/g,' ').trim();
  return receiptFor('mistake', attempt);
}

/** Shared contract: records or increments a recurring mistake pattern in Layer 2 Memory. */
export function recordCoachMistake(
  m: { pattern: string; wrong: string; fix: string; source?: string },
  uid = currentCoachId(),
): void {
  const mem = getMemory(uid);
  if (!mem.corrections) return;
  const pattern = m.pattern.trim().slice(0, 80);
  const wrong = m.wrong.trim().slice(0, 180);
  const fix = m.fix.trim().slice(0, 180);
  if (!pattern && !fix) return;
  const updatedAt = nextEdit(mem);
  const id = mistakeId(fix || pattern, wrong);
  const today = todayISO();
  const existing = mem.mistakes.find(x => x.id === id || (wrong && x.wrong.toLowerCase() === wrong.toLowerCase()));
  let next: CoachMistake[];
  if (existing) {
    next = mem.mistakes.map(x =>
      x.id === existing.id
        ? { ...x, pattern: pattern || x.pattern, wrong: wrong || x.wrong, fix: fix || x.fix, source: m.source ?? x.source, count: x.count + 1, lastSeen: today, updatedAt, resolved: false }
        : x
    );
  } else {
    next = [
      { id, pattern: pattern || 'Natural phrasing', wrong, fix, source: m.source, count: 1, lastSeen: today, updatedAt, resolved: false },
      ...mem.mistakes,
    ].slice(0, 40);
  }
  setMemory(uid, { ...mem, mistakes: next });
}

/** Shared contract: returns active + historical CoachMistake records for the current learner. */
export function getCoachMistakes(uid = currentCoachId()): CoachMistake[] {
  return getMemory(uid).mistakes;
}

export function resolveCoachMistake(id: string, resolved = true, uid = currentCoachId()): void {
  const mem = getMemory(uid);
  const mistakes = mem.mistakes.map(m => (m.id === id ? { ...m, resolved, updatedAt: nextEdit(mem), lastSeen: todayISO() } : m));
  setMemory(uid, { ...mem, mistakes });
}

export function removeCoachMistake(id: string, uid = currentCoachId()): void {
  const mem = getMemory(uid);
  const removed = { ...mem.removed, [receiptFor('mistake', id)]: nextEdit(mem) };
  setMemory(uid, { ...mem, removed, mistakes: mem.mistakes.filter(m => m.id !== id) });
}

/** Layer 3: records a compact episodic conversation summary. */
export function recordCoachEpisode(summary: string, topics: string[] = [], uid = currentCoachId()): void {
  const clean = summary.trim().slice(0, 260);
  if (!clean) return;
  const mem = getMemory(uid);
  const date = todayISO();
  const id = 'ep-' + date + '-' + receiptFor('topic', clean.toLowerCase());
  const filtered = mem.episodes.filter(e => e.id !== id);
  const episodes: CoachEpisode[] = [{ id, date, summary: clean, topics: topics.slice(0, 4), at: nextEdit(mem) }, ...filtered].slice(0, 20);
  setMemory(uid, { ...mem, episodes });
}

export function recordStudyTopics(summary:string, uid:string) {
  if (!getMemory(uid).remember) return;
  for (const topic of summary.split(' · ').reverse()) {
    if (topic) recordCoachEpisode(topic,['chat'],uid);
  }
}

export function getCoachEpisodes(uid = currentCoachId()): CoachEpisode[] {
  return getMemory(uid).episodes;
}

export function removeCoachEpisode(id: string, uid = currentCoachId()): void {
  const mem = getMemory(uid);
  const removed = { ...mem.removed, [receiptFor('topic', id)]: nextEdit(mem) };
  const item = mem.episodes.find(e=>e.id===id);
  const recent = item && mem.recent.startsWith(item.summary) ? '' : mem.recent;
  setMemory(uid, { ...mem, removed, recent, episodes: mem.episodes.filter(e => e.id !== id) });
}

/** Lightweight heuristic extractor that detects when Mr.Pete corrects an English phrase and logs it to Layer 2. */
export function extractMistakesFromReply(userText: string, assistantText: string, source = 'Mr.Pete chat', uid = currentCoachId()): boolean {
  const u = userText.trim();
  const a = assistantText.trim();
  if (!u || !a || !/[a-z]{3,}/i.test(u) || !getMemory(uid).corrections) return false;
  const quoted = u.match(/["“]([^"”]{4,120})["”]/)?.[1] ?? u.match(/^'(.{4,120})'$/)?.[1]
    ?? (u.length <= 120 && !/[ก-๙]/.test(u) ? u : '');
  // Requests for advice or examples are not the learner's own attempts.
  const sensitive = /@|https?:|(?:\d[\s.-]*){6}|\b(?:pass(?:word|code)|phone number|home address|credit card number|my name is)\b/i;
  const instruction = /(?:^|[.!?]\s+)(?:in (?:simple )?english[ ,]+)?(?:how (?:can|do|should|would) i |what (?:is|does|are) |please (?:explain|give|help|show|write|translate)|(?:tell|give|show|help|ask|teach) me |(?:can|could|would) you (?:give|help|show|explain|translate|teach)|you are the customer|act as |let['’]s (?:practice|practise)|translate |explain )/i;
  if (!quoted || !/[a-z]{2,}/i.test(quoted) || sensitive.test(quoted) || (u === quoted && instruction.test(u))) return false;
  const fixMatch =
    a.match(/(?:better|natural|try saying|say|more natural|use instead|แก้เป็น|พูดว่า|ลองพูดว่า|ใช้ว่า)\s*[:：\-—]\s*["“'*]*([A-Za-z][^.\n!?*]{3,130}[.!?]?)/i)
    ?? a.match(/→\s*["“'*]*([A-Za-z][^.\n!?*]{3,130}[.!?]?)/);
  if (!fixMatch) return false;
  const fix = fixMatch[1].replace(/[*"]+$/g, '').trim();
  const normalized = (s:string) => s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  if (!fix || sensitive.test(fix) || normalized(fix) === normalized(quoted)) return false;
  const pattern =
    /\b(a|an|the)\b/i.test(fix) && !/\b(a|an|the)\b/i.test(quoted) ? 'Articles (a/an/the)'
    : /\b(am|is|are)\s+agree\b/i.test(u) ? 'Verb "agree" (no be-verb)'
    : /\b(did|was|were|\w+ed)\b/i.test(fix) && !/\b(did|was|were|\w+ed)\b/i.test(quoted) ? 'Past tense verb form'
    : /\b(would like|could i|may i)\b/i.test(fix) ? 'Polite Denali service phrasing'
    : 'Natural English phrasing';
  recordCoachMistake({ pattern, wrong: quoted || u.slice(0, 120), fix, source }, uid);
  return true;
}

/** Converts local Memory into the compact synced Progress.coachMemory snapshot. */
export function toSyncedCoachMemory(mem: Memory): CoachMemoryState {
  const out: CoachMemoryState = {
    nickname: mem.nickname,
    goal: mem.goal,
    notes: mem.notes,
    adhdStyle: mem.adhdStyle,
    english: mem.english,
    remember: mem.remember,
    corrections: mem.corrections,
    ...(mem.removed && { removed: mem.removed }),
    ...(mem.clearedAt && { clearedAt: mem.clearedAt }),
    recent: mem.recent,
    updatedAt: mem.updatedAt || Date.now(),
  };
  if (mem.mistakes.length) out.mistakes = mem.mistakes.slice(0, 40);
  if (mem.episodes.length) out.episodes = mem.episodes.slice(0, 20);
  return out;
}

/** Merges synced Progress.coachMemory into local browser memory (used on load/sync across devices). */
export function hydrateCoachMemoryFromProgress(uid: string, remote?: CoachMemoryState): Memory {
  const local = getMemory(uid);
  if (!remote) return local;
  if ((remote.clearedAt ?? 0) > (local.clearedAt ?? 0)) setChat(uid, []);
  const selected = mergeCoachMemory(local, remote);
  const merged: Memory = { ...blankMemory(), ...selected,
    corrections: selected.corrections ?? selected.remember ?? true,
    mistakes: selected.mistakes ?? [], episodes: selected.episodes ?? [],
    updatedAt: selected.updatedAt ?? 0 };
  writeRaw(prefix(uid) + 'profile', JSON.stringify(merged));
  return merged;
}

export function learningMemory(uid:string, p:Progress) {
  const local = getMemory(uid);
  if (uid === 'guest' || currentCoachId() !== uid || !p.coachMemory) return local;
  const active = mergeCoachMemory(local, p.coachMemory);
  return { ...active, corrections:active.corrections ?? active.remember ?? true, mistakes:active.mistakes ?? [] };
}

export function clearCoachMemory(uid: string) {
  const before = getMemory(uid);
  const clearedAt = nextEdit(before);
  setChat(uid, []);
  return setMemory(uid, { ...blankMemory(), remember:before.remember, corrections:before.corrections, clearedAt, updatedAt:clearedAt });
}

export function coachContext(p: Progress, data: Memory, from = '', chat = false) {
  const activeMistakes = !data.corrections ? [] : (data.mistakes ?? []).filter(m => !m.resolved).slice(0, 5);
  const recentEpisodes = chat && data.remember ? (data.episodes ?? []).slice(0, 3) : [];
  const identity = [
    data.nickname && 'Preferred name: ' + data.nickname.slice(0, 32),
    'Learning goal: ' + (data.goal ? data.goal.slice(0, 180) : DEFAULT_IDENTITY_GOAL),
    'Coaching style (ADHD-friendly): ' + (
      data.adhdStyle === 'challenge' ? 'fast-paced mini-challenges, concise feedback'
      : data.adhdStyle === 'encouraging' ? 'extra warm, step-by-step micro-wins'
      : 'bite-sized (2-3 crisp lines max), active prompts, zero walls of text'
    ),
    data.notes && 'Learner notes: ' + data.notes.slice(0, 480),
  ].filter(Boolean).join('\n');
  const practice = [
    activeMistakes.length && 'Recurring mistakes to gently weave into practice: ' + activeMistakes.map(m => `${m.pattern} ("${m.wrong}" -> "${m.fix}", seen ${m.count}x)`).join('; '),
    recentEpisodes.length && 'Past session memory: ' + recentEpisodes.map(e => `[${e.date}] ${e.summary}`).join(' | '),
    chat && data.remember && data.recent && 'Previous questions (background only): ' + data.recent.slice(0, 430),
  ].filter(Boolean).join('\n');
  // Keep the source lesson or book in the request even with a full notebook.
  const [current,...progress] = tutorContext({ ...p, coachMemory: undefined }, from).split('\n');
  return [identity, current, practice, ...progress].filter(Boolean).join('\n').slice(0,3400);
}
