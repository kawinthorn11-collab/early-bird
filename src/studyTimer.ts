import { useEffect } from 'react';
import { shiftIndex, shiftPath } from './firstShift';
import { activeDay, useStore } from './store';

/** Browsing a menu or leaving the home screen open never creates a study streak. */
export function isPracticeRoute(hash: string) {
  if (hash.startsWith('#'+shiftPath+'/')) return shiftIndex(hash.slice(shiftPath.length+2))>=0;
  if (/^#\/path\/roles\/[A-Z]\d\d-[1-3]$/.test(hash)) return true;
  if (hash==='#/path/review' || /^#\/ear(?:\/[A-Z]\d\d)?$/.test(hash)) return true;
  if (/^#\/path\/videos\/[A-Z]\d\d$/.test(hash)) return true;
  if (/^#\/tutor\/quick(?:\/|$)/.test(hash)) return false;
  return /^#\/(ep|mock|run|daily|lesson|mini|guide|check|shift|shift-loop|radio|read|speak|interview|survival|builder|video|tutor|placement|clip|words|learn|toeic\/[^/]+|games\/[^/]+|course\/[^/]+\/[^/]+)(?:\/|$)/.test(hash);
}

export function useStudyTimer() {
  const { update, ready } = useStore();
  useEffect(() => {
    if (!ready) return;
    let last = 0;
    let seconds = 0;
    const poke = () => { if (isPracticeRoute(location.hash)) last = Date.now(); };
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
    evs.forEach(e => addEventListener(e, poke, { passive: true }));
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible' || !isPracticeRoute(location.hash)) return;
      const clip = document.querySelector<HTMLVideoElement>('.course-video video');
      if (Date.now() - last > 120000 && (!clip || clip.paused || clip.ended || clip.readyState < 3)) return;
      if (document.querySelector('.shift-rest, .counter-hub, .cw-rest, .review-ready, .jump-dialog[open], .gate-card, .check-locked') || (location.hash.startsWith('#/read/') && !document.querySelector('.eb-reader:not([data-preview])'))) return;
      if (++seconds < 60) return;
      seconds = 0;
      update(pp => { const d = activeDay(pp); d.min = (d.min ?? 0) + 1; });
    }, 1000);
    return () => { clearInterval(t); evs.forEach(e => removeEventListener(e, poke)); };
  }, [ready]);
}
