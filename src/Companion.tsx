import { useEffect, useId, useState } from 'react';
import { useStore } from './store';
import { AVATARS, POSES, avatarSrc, companionId, companionName, type PetPose } from './avatars';
import { Icon } from './Icon';

export function AvatarPicker({ compact = false }: { compact?: boolean }) {
  const { s, setSettings } = useStore();
  const group = useId();
  const selected = companionId(s.avatar);
  return <div className={'camp-picker' + (compact ? ' compact' : '')} role="radiogroup" aria-label="เลือกเพื่อนร่วมเรียน">
    {AVATARS.map(([id, label]) => <label key={id} title={label} data-animal={id}>
      <input type="radio" name={group} value={id} aria-label={label} checked={selected === id}
        onChange={() => setSettings({ avatar: id })} />
      <span className="camp-candidate">
        <img src={avatarSrc(id, "hello", true)} width="88" height="88" alt="" />
        {!compact && <b>{label}</b>}
        {selected === id && <i><Icon name="check" size={13}/></i>}
      </span>
    </label>)}
  </div>;
}

/** A complete illustration for each reaction. A short reaction returns to the saved style, even with animations disabled. */
export function Companion({ pose, size = 144, label, interactive = false }: {
  pose?: PetPose; size?: number; label?: string; interactive?: boolean;
}) {
  const { s, p } = useStore();
  const [pat, setPat] = useState(0);
  const [happy, setHappy] = useState(false);
  useEffect(() => {
    if (!happy) return;
    const id = window.setTimeout(() => setHappy(false), 1580);
    return () => window.clearTimeout(id);
  }, [pat, happy]);
  const current = happy ? 'win' : pose ?? s.petStyle ?? 'hello';
  const name = p.pet?.name || companionName(s.avatar);
  const art = <span className="camp-buddy" data-pose={current} style={{ width: size }} aria-hidden={!label}>
    <img key={companionId(s.avatar) + current + pat} src={avatarSrc(s.avatar, current, size <= 96)}
      width={size} height={size} alt={label ?? ''} draggable="false" />
    {happy && <span key={pat} className="camp-hearts" aria-hidden="true"><i>♥</i><i>♥</i><i>♥</i></span>}
  </span>;
  return interactive ?
    <button type="button" className="camp-pat" title={'เล่นกับ' + name} aria-label={'เล่นกับ' + name}
      onClick={() => { setPat(n => n + 1); setHappy(true); }}
      onBlur={() => setHappy(false)}>
      {art}<span className="sr-only" role="status">{happy ? name + POSES.win : ''}</span>
    </button> : art;
}
