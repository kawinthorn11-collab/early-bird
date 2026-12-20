export { useMemberKey as useCoachId } from './membership';
import type { Progress } from './types';
import { tutorContext } from './tutorContext';

export type ChatLine = { role: 'assistant' | 'user'; content: string };
export type Memory = { nickname: string; goal: string; notes: string; english: boolean; recent: string; remember: boolean };
export const blankMemory = (): Memory => ({ nickname: '', goal: '', notes: '', english: false, recent: '', remember: true });
const prefix = (uid: string) => 'eb-coach-2/' + uid + '/';

export function conversation(uid: string, temporary: boolean) {
  if (temporary) return { memory: { ...blankMemory(), english: true, remember: false }, messages: [] as ChatLine[] };
  return { memory: getMemory(uid), messages: getChat(uid) };
}

export const GUEST_PRACTICE = 'You are the customer. I am your server. Ask for one thing in simple English.';

// A trailing unanswered question can be retried, or replaced by a new one.
// Do not include it as another instruction when asking for something else.
export function nextQuestion(history: ChatLine[], text: string, retry = false): ChatLine[] {
  const tail = history.at(-1);
  if (tail?.role === 'user') {
    if (retry && tail.content === text) return history;
    history = history.slice(0,-1);
  }
  return [...history, {role:'user', content:text}];
}

export function chatRequest(lines: ChatLine[], voice: boolean, personal?: { progress: Progress; memory: Memory; from: string }) {
  return {
    messages: lines.slice(-12).map(m => ({ role: m.role, content: m.content.slice(0, 2000) })),
    voice,
    mode: lines[0]?.content === GUEST_PRACTICE ? 'customer' : !personal || personal.memory.english ? 'english' : 'chat',
    ...(personal ? { context: coachContext(personal.progress, personal.memory, personal.from, true) } : {}),
  };
}

export function getMemory(uid: string): Memory {
  try { return { ...blankMemory(), ...JSON.parse(localStorage.getItem(prefix(uid) + 'profile') ?? '{}') }; }
  catch { return blankMemory(); }
}
export function setMemory(uid: string, data: Memory) {
  localStorage.setItem(prefix(uid) + 'profile', JSON.stringify(data));
}
export function getChat(uid: string): ChatLine[] {
  try {
    const msgs = JSON.parse(localStorage.getItem(prefix(uid) + 'messages') ?? '[]');
    return Array.isArray(msgs) ? msgs.filter(m => m && ['assistant', 'user'].includes(m.role) && typeof m.content === 'string') : [];
  } catch { return []; }
}
export function setChat(uid: string, msgs: ChatLine[]) {
  if (!msgs.length) localStorage.removeItem(prefix(uid) + 'messages');
  else localStorage.setItem(prefix(uid) + 'messages', JSON.stringify(msgs.slice(-40)));
}
export function previousTopic(msgs: ChatLine[]) {
  return msgs.filter(m => m.role === 'user').slice(-3).map(m => m.content.slice(0, 140)).join(' · ');
}

export function coachContext(p: Progress, data: Memory, from = '', chat = false) {
  const personal = [
    data.nickname && 'Preferred name: ' + data.nickname.slice(0, 32),
    data.goal && 'Learning goal: ' + data.goal.slice(0, 180),
    data.notes && 'Learner notes: ' + data.notes.slice(0, 480),
    chat && data.remember && data.recent && 'Previous questions (background only): ' + data.recent.slice(0, 430),
  ].filter(Boolean).join('\n');
  return [personal, tutorContext(p, from)].filter(Boolean).join('\n').slice(0, 2500);
}
