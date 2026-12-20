import { useEffect, useState } from 'react';
import { useSignedIn, watchUser } from './membership';
import type { Progress } from './types';
import { tutorContext } from './tutorContext';

export type ChatLine = { role: 'assistant' | 'user'; content: string };
export type Memory = { nickname: string; goal: string; notes: string; english: boolean; recent: string; remember: boolean };
export const blankMemory = (): Memory => ({ nickname: '', goal: '', notes: '', english: false, recent: '', remember: true });
const prefix = (uid: string) => 'eb-coach-2/' + uid + '/';

export function useCoachId() {
  const signed = useSignedIn();
  const [uid, set] = useState<string | null>(null);
  useEffect(() => {
    if (!signed) { set(null); return; }
    return watchUser(user => set(user?.uid ?? null));
  }, [signed]);
  // The old unscoped chat has no verifiable owner. Never move it into a member's memory.
  return signed === null || (signed && !uid) ? null : signed ? uid : 'guest';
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
