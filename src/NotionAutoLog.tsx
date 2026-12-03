// Keeps the learner's Notion log complete without them doing anything: a few seconds after progress changes, every
// finished activity Notion does not have yet is written, oldest first, and remembered (synced) so no device writes it twice.
import { useEffect, useRef } from 'react';
import { useStore } from './store';
import { logActivity, useNotion } from './notion';
import { unlogged } from './notionActivity';
import { AVATARS } from './avatars';
import { studyDays, streaks } from './Portfolio';
import { todayISO } from './dates';

const BATCH = 12, GAP_MS = 450;
export const NOTION_LOG_EVENT = 'eb-notion-log';

export function NotionAutoLog() {
  const { p, s, ready, update } = useStore();
  const link = useNotion();
  const latest = useRef(p); latest.current = p;
  const busy = useRef(false);
  useEffect(() => {
    if (!ready || !link?.t) return;
    const t = setTimeout(async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const animal = AVATARS.find(([id]) => id === s.avatar)?.[1];
        const todo = unlogged(latest.current, animal).slice(0, BATCH);
        const streak = streaks(studyDays(latest.current)).current;
        let n = 0;
        for (const a of todo) {
          // the streak today says nothing about a day in the past, so history rows leave it empty
          if (!(await logActivity(a, a.date === todayISO() ? streak : undefined).catch(() => false))) break;
          update((pp) => { const set = new Set(pp.notionLogged); set.add(a.key); pp.notionLogged = [...set].sort(); });
          n++;
          await new Promise((r) => setTimeout(r, GAP_MS));
        }
        if (n) dispatchEvent(new CustomEvent(NOTION_LOG_EVENT, { detail: n }));
      } finally { busy.current = false; }
    }, 6000);
    return () => clearTimeout(t);
  }, [ready, link?.t, link?.db, p]);
  return null;
}
