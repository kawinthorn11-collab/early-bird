import { useEffect } from 'react';
import { useStore, dateKey } from './store';

/** Counts a minute when the page is visible and the student touched it in the last two minutes. */
export function useStudyTimer() {
  const { update, ready } = useStore();
  useEffect(() => {
    if (!ready) return;
    let last = Date.now();
    const poke = () => { last = Date.now(); };
    const evs = ['pointerdown', 'keydown', 'scroll'] as const;
    evs.forEach((e) => addEventListener(e, poke, { passive: true }));
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible' || Date.now() - last > 120000) return;
      update((pp) => { const d = (pp.days[dateKey()] ??= { xp: 0, done: [] }); d.min = (d.min ?? 0) + 1; });
    }, 60000);
    return () => { clearInterval(t); evs.forEach((e) => removeEventListener(e, poke)); };
  }, [ready]);
}

