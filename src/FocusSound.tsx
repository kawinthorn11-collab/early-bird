import { useEffect, useState } from 'react';
import { FOCUS_EVENT } from './music';
import { useStore } from './store';

export function FocusSound() {
  const { s, setSettings } = useStore();
  const on = s.music && s.musicTrack === 'focus';
  return <button type="button" className="eb-tool eb-focus-sound" aria-pressed={on}
    title="สตรีมเสียงพื้นหลังเบามาก ปรับได้ที่การตั้งค่า"
    onClick={() => setSettings({ musicTrack: 'focus', music: !on })}>
    <span aria-hidden="true">♫</span> {on ? 'ปิดเสียงเบา' : 'เสียงเบา'}
  </button>;
}

/** Only a learner's own tap can start background sound. Respect an explicit mute. */
export function SoundStatus({ practice }: { practice: boolean }) {
  const { s, setSettings } = useStore();
  const [failed, set] = useState(false);
  useEffect(() => {
    const fail = () => { set(true); setSettings({ music: false }); };
    addEventListener(FOCUS_EVENT, fail);
    return () => removeEventListener(FOCUS_EVENT, fail);
  }, []);
  useEffect(() => {
    if (s.music) set(false);
    if (!practice || s.music || s.focusAuto === false) return;
    const start = (e: Event) => {
      if (!e.isTrusted || !(e.target as HTMLElement).closest('[data-start-audio]')) return;
      setSettings({ musicTrack: 'focus', music: true });
    };
    addEventListener('click', start, { capture: true });
    return () => removeEventListener('click', start, { capture: true });
  }, [practice, s.music, s.focusAuto]);
  if (!failed) return null;
  return <div role="status" className="eb-sound-error">ยังเปิดเสียงพื้นหลังไม่ได้ ฝึกต่อได้ตามปกติ
    <button className="eb-link" onClick={() => set(false)}>ปิด</button>
  </div>;
}
