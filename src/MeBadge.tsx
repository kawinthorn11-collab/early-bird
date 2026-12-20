// The learner's avatar and latest placement level, shown in the header.
import { useStore } from './store';
import { avatarSrc } from './avatars';
import { Icon } from './Icon';
import { go } from './ui';

export function MeBadge() {
  const { s, p } = useStore();
  const src = avatarSrc(s.avatar), lv = p.placement?.at(-1)?.level;
  if (!src && !lv) return <button className="me-badge account-link" title="บัญชีและการเข้าสู่ระบบ" onClick={() => go('/account')} aria-label="บัญชีและการเข้าสู่ระบบ"><Icon name="user" size={19}/></button>;
  return (
    <button className="me-badge" onClick={() => go('/account')} aria-label={`สัตว์เลี้ยงและบัญชีของฉัน${lv ? ` ระดับ ${lv}` : ''}`}>
      {src && <img src={src} alt="" width={34} height={34} />}
      {lv && <span className={`lv-${lv}`}>{lv}</span>}
    </button>
  );
}
