import { useEffect, useRef, useState } from 'react';
import { speak, stopAll } from './audio';

export function Listen({ line, src, slow = false, title, onListen, onProgress }: {
  line: string; src?: string; slow?: boolean; title?: string; onListen?: () => void; onProgress?: (seconds:number|null)=>void;
}) {
  const [playing, set] = useState(false);
  const run = useRef(0);
  useEffect(() => {
    const reset = () => { run.current++; set(false); };
    addEventListener('eb-listen', reset);
    return () => { removeEventListener('eb-listen', reset); run.current++; };
  }, [line]);
  return <button type="button" className="eb-tool eb-play" aria-pressed={playing} onClick={async () => {
    dispatchEvent(new Event('eb-listen'));
    stopAll();
    if (playing) return;
    onListen?.();
    const id = ++run.current;
    set(true);
    try { await speak(line, 'will', { slow, src, onProgress }); }
    finally { if (run.current === id) set(false); }
  }}><span aria-hidden="true">{playing ? '■' : '▶'}</span>{playing ? 'หยุด' : title ?? (slow ? 'ฟังช้า ๆ' : 'ฟัง')}</button>;
}
