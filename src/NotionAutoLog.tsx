// Queue completed activities only. Keep a failed item pending for the next retry.
import { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { logActivity, notionLink, useNotion } from './notion';
import { unlogged } from './notionActivity';
import { AVATARS } from './avatars';
import { studyStreak } from './streak';
import { todayISO } from './dates';

const BATCH = 12, GAP_MS = 500;
export const NOTION_LOG_EVENT = 'eb-notion-log';
export const NOTION_NOW = 'eb-notion-now';
export type LogStatus = 'syncing' | 'failed' | 'ready';
const report = (state: LogStatus) => dispatchEvent(new CustomEvent(NOTION_LOG_EVENT, { detail: state }));

export function NotionAutoLog() {
  const { p, s, ready, update } = useStore();
  const link = useNotion();
  const latest = useRef(p); latest.current = p;
  const busy = useRef(false);
  const [retry, setRetry] = useState(0);
  const expedite = useRef(false);
  useEffect(() => {
    const now = () => { expedite.current = true; setRetry(n => n + 1); };
    addEventListener(NOTION_NOW, now); addEventListener('online', now);
    return () => { removeEventListener(NOTION_NOW, now); removeEventListener('online', now); };
  }, []);
  useEffect(() => {
    if (!ready || !link?.t || !link.db || link.paused) return;
    const t = setTimeout(async () => {
      if (busy.current) return;
      expedite.current = false;
      const animal = AVATARS.find(([id]) => id === s.avatar)?.[1];
      const todo = unlogged(latest.current, animal).slice(0, BATCH);
      if (!todo.length) return;
      busy.current = true;
      report('syncing');
      let failed = false;
      try {
        for (const a of todo) {
          const active = notionLink();
          if (active?.t !== link.t || active?.db !== link.db || active.paused) break;
          if (latest.current.notionLogged?.includes(a.key)) continue;
          const streak = a.date === todayISO() ? studyStreak(latest.current).current : undefined;
          if (!(await logActivity(a, streak).catch(() => false))) { failed = true; break; }
          if (notionLink()?.t !== link.t) break;
          update(pp => { pp.notionLogged = [...new Set([...(pp.notionLogged ?? []), a.key])].sort(); });
          await new Promise(resolve => setTimeout(resolve, GAP_MS));
        }
      } finally {
        busy.current = false;
        report(failed ? 'failed' : 'ready');
        if (!failed && unlogged(latest.current).length) setRetry(n => n + 1);
      }
    }, expedite.current ? 30 : 6000);
    return () => clearTimeout(t);
  }, [ready, link?.t, link?.db, link?.paused, p, retry]);
  return null;
}
