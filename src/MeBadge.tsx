// The learner's avatar and latest placement level, shown in the header.
import { useStore } from './store';
import { avatarSrc } from './avatars';
import { go } from './ui';

export function MeBadge() {
  const { s, p } = useStore();
  const src = avatarSrc(s.avatar), lv = p.placement?.at(-1)?.level;
  if (!src && !lv) return null;
  return (
    <button className="me-badge" onClick={() => go(s.avatar ? '/pet' : '/account')} aria-label={`สัตว์เลี้ยงและบัญชีของฉัน${lv ? ` ระดับ ${lv}` : ''}`}>
      {src && <img src={src} alt="" width={34} height={34} />}
      {lv && <span className={`lv-${lv}`}>{lv}</span>}
    </button>
  );
}
