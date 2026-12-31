import { useEffect, useRef, useState } from 'react';
import { speak, stopAll, type AudioRange, type Voice } from './audio';

export function Listen({ line, src, range, recordingOnly, voice = 'will', slow = false, title, onListen, onProgress, onEnded, onUnavailable, playOnOpen }: {
  playOnOpen?:boolean; recordingOnly?:boolean;
  line: string; src?: string; range?: AudioRange; voice?: Voice; slow?: boolean; title?: string; onListen?: () => void; onEnded?: () => void; onUnavailable?: () => void; onProgress?: (seconds:number|null)=>void;
}) {
  const [playing, set] = useState(false);
  const [error, warn] = useState(false);
  const run = useRef(0);
  useEffect(() => {
    warn(false);
    const reset = () => { run.current++; set(false); warn(false); };
    addEventListener('eb-listen', reset);
    return () => { removeEventListener('eb-listen', reset); run.current++; };
  }, [line, src, range?.[0], range?.[1]]);
  const play = async () => {
    dispatchEvent(new Event('eb-listen'));
    stopAll();
    if (playing) return;
    const id = ++run.current;
    set(true);
    try {
      await speak(line, voice, {
        slow, src, range, recordingOnly, onProgress, onStart: () => { if (run.current === id) onListen?.(); },
        onEnded: () => { if (run.current === id) onEnded?.(); },
        onUnavailable: () => { if (run.current === id) { warn(true); onUnavailable?.(); } },
      });
    }
    finally { if (run.current === id) set(false); }
  };
  // Used only after the learner opens an audio preview with a deliberate tap.
  useEffect(()=>{ if (playOnOpen) void play(); },[]);
  return <><button type="button" className="eb-tool eb-play" data-start-audio aria-pressed={playing} onClick={play}>
    <span aria-hidden="true">{playing ? '■' : '▶'}</span>{playing ? 'หยุด' : title ?? (slow ? 'ฟังช้า ๆ' : 'ฟัง')}</button>
    {error && <span className="eb-audio-error" role="alert">เล่นเสียงไม่ได้ แตะฟังอีกครั้ง</span>}
  </>;
}
