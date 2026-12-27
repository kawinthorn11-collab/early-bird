import { useEffect, useRef, useState } from 'react';
import { FOCUS_EVENT, FOCUS_PRESETS, focusPresetFor, focusPresetSettings, type FocusPreset } from './music';
import { useStore } from './store';

const ORDER: FocusPreset[] = ['off', 'whisper', 'soft', 'cozy'];

/** Compact 1-tap preset pill (`ปิด / เบามาก / เบา / สบายๆ`) for Focus Flow Bar, Reader & Library. */
export function FocusAudioPill() {
  const { s, setSettings } = useStore();
  const preset = focusPresetFor(s.music, s.musicTrack, s.musicVol);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('pointerdown', onDown);
    addEventListener('keydown', onKey);
    return () => { removeEventListener('pointerdown', onDown); removeEventListener('keydown', onKey); };
  }, [open]);

  const pick = (next: FocusPreset) => {
    setSettings(focusPresetSettings(next));
    setOpen(false);
  };

  const active = preset !== 'off';
  return (
    <div className="eb-audio-pill-wrap" ref={box}>
      <button
        type="button"
        className={'eb-audio-pill' + (active ? ' is-on' : '')}
        aria-expanded={open}
        aria-haspopup="menu"
        title="เสียงความถี่โฟกัสเบามาก (แตะเพื่อเลือกระดับ)"
        onClick={() => setOpen(v => !v)}
      >
        <span className={'eb-audio-bars' + (active ? ' is-live' : '')} aria-hidden="true">
          <i /><i /><i />
        </span>
        <span className="eb-audio-pill-text">
          <span className="eb-audio-prefix">เสียงโฟกัส · </span>
          <span>{FOCUS_PRESETS[preset].label}</span>
        </span>
      </button>
      {open && (
        <div className="eb-audio-menu" role="menu" aria-label="ระดับเสียงโฟกัส">
          <div className="eb-audio-menu-head">
            <span>🎧 เสียงความถี่โฟกัส</span>
            <small>ลดเสียงเองเมื่อฟังคำอ่าน</small>
          </div>
          <div className="eb-audio-presets">
            {ORDER.map(key => (
              <button
                key={key}
                type="button"
                role="menuitemradio"
                aria-checked={preset === key}
                className={preset === key ? 'is-active' : ''}
                onClick={() => pick(key)}
              >
                {FOCUS_PRESETS[key].label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function FocusSound() {
  const { s, setSettings } = useStore();
  const preset = focusPresetFor(s.music, s.musicTrack, s.musicVol);
  const on = preset !== 'off';
  return (
    <button
      type="button"
      className="eb-tool eb-focus-sound"
      aria-pressed={on}
      title="เปิด/ปิดเสียงความถี่โฟกัสเบามาก"
      onClick={() => setSettings(focusPresetSettings(on ? 'off' : 'whisper'))}
    >
      <span aria-hidden="true">♫</span> {on ? `เสียงโฟกัส (${FOCUS_PRESETS[preset].label})` : 'เสียงโฟกัส'}
    </button>
  );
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
      setSettings({ musicTrack: 'focus', music: true, musicVol: s.musicVol > 0 ? Math.min(s.musicVol, 0.4) : 0.25 });
    };
    addEventListener('click', start, { capture: true });
    return () => removeEventListener('click', start, { capture: true });
  }, [practice, s.music, s.focusAuto, s.musicVol]);
  if (!failed) return null;
  return (
    <div role="status" className="eb-sound-error">
      ยังเปิดเสียงพื้นหลังไม่ได้ ฝึกต่อได้ตามปกติ
      <button className="eb-link" onClick={() => set(false)}>ปิด</button>
    </div>
  );
}
