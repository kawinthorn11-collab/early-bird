import { useEffect, useId, useRef, useState } from 'react';
import { FOCUS_EVENT, TRACKS, CAMP_MUSIC, type TrackId } from './music';
import { useStore } from './store';
import { Icon } from './Icon';
import { avatarSrc } from './avatars';

const CHOICES = [...CAMP_MUSIC, 'focus'] as const;
const INFO = {
  trail: 'มาริมบาจังหวะสนุก · เล่นเกม',
  cafe: 'กีตาร์บอสซาโนวา · ซ้อมพูด',
  sky: 'เปียโนช้า ๆ · อ่านหนังสือ',
  focus: 'เสียงพื้นหลังเบามาก · ไม่มีทำนอง',
};
const trackName = (id: TrackId) => id === 'focus' ? 'เสียงโฟกัส' : TRACKS[id]?.name_th ?? 'เพลง';

export function FocusAudioPill() {
  const { s, setSettings } = useStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const active = s.music && s.musicVol > 0;
  const name = trackName(s.musicTrack);
  const pick = (track: TrackId) => {
    if (active && s.musicTrack === track) setSettings({ music: false });
    else setSettings({ music: true, musicTrack:track, musicVol:s.musicVol || 0.35 });
  };
  return <>
    <button type="button" className="camp-sound" data-on={active} aria-haspopup="dialog"
      aria-label={'เพลงประกอบ · ' + (active ? name : 'ปิด')} title="เพลงประกอบและระดับเสียง"
      onClick={() => dialog.current?.showModal()}>
      <span className="camp-bars" aria-hidden="true"><i/><i/><i/><i/><i/></span>
      <span>{active ? name : 'เพลงประกอบ'}</span>
    </button>
    <dialog ref={dialog} className="camp-songs" aria-labelledby={title}
      onClick={e => { if (e.target === dialog.current) dialog.current?.close(); }}>
      <div className="camp-page">
        <div className="camp-row">
          <h2 id={title}>เพลงประกอบ</h2>
          <button type="button" className="camp-link" aria-label="ปิดหน้าต่างเพลง" onClick={() => dialog.current?.close()}><Icon name="close" size={21}/></button>
        </div>
        <div className="camp-record">
          <img loading="lazy" src={avatarSrc(s.avatar,'listen', true)} alt="" width={82} height={82}/>
          <div><strong>{active ? name : 'เลือกเพลงที่อยากฟัง'}</strong>
            <p>เพลงจะเบาลงตอนฟังเสียงอ่าน และเงียบตอนใช้ไมค์</p>
          </div>
        </div>
        <div className="camp-tracks">
          {CHOICES.map(id => {
            const playing = active && id === s.musicTrack;
            return <button type="button" key={id} aria-pressed={playing} onClick={() => pick(id)}>
              <i><Icon name={playing ? 'wave' : 'play'} size={18} filled={!playing}/></i>
              <span><b>{trackName(id)}</b><small>{INFO[id]}</small></span>
              {playing && <Icon name="check" size={19}/>}
            </button>;
          })}
        </div>
        <label className="camp-volume">
          <span>ความดัง</span>
          <input type="range" min={5} max={100} step={5} value={Math.round(s.musicVol*100)}
            onChange={e => setSettings({musicVol:Number(e.target.value)/100})}/>
          <output>{Math.round(s.musicVol*100)}%</output>
        </label>
        <div className="camp-row">
          <button type="button" className="camp-quiet" onClick={() => setSettings({music:false})}
            disabled={!active}>{active ? 'ปิดเพลง' : 'ปิดเสียงอยู่'}</button>
          <button type="button" className="camp-action" onClick={() => dialog.current?.close()}>กลับไปเรียน</button>
        </div>
      </div>
    </dialog>
  </>;
}

export const FocusSound = FocusAudioPill;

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
    if (!practice || s.music || s.focusAuto !== true) return;
    const start = (e: Event) => {
      if (!e.isTrusted || !(e.target as HTMLElement).closest('[data-start-audio]')) return;
      setSettings({ music: true });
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
