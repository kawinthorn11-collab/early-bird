import { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { PET_LEVELS, feedPet, grownPoints, pantry, petLevel, petStatus, type Food, type PetMood } from './petCare';
import { avatarSrc, companionName } from './avatars';
import { AvatarPicker, Companion } from './Companion';
import { sfx } from './audio';
import { celebrate, go } from './ui';
import { Icon } from './Icon';

export function useCompanion() {
  const { p, s, update } = useStore();
  const food = pantry(p);
  const lv = petLevel(grownPoints(p));
  const [reaction, setReaction] = useState<{ dish:Food; total:number }>();
  useEffect(() => {
    if (!reaction) return;
    const id = window.setTimeout(() => setReaction(undefined), 2400);
    return () => window.clearTimeout(id);
  }, [reaction]);
  const feed = (dishes: Food[] = food.slice(0, 1)) => {
    if (!dishes.length || reaction) return;
    const total = dishes.reduce((n, dish) => n + dish.pts, 0);
    const after = petLevel(lv.points + total);
    setReaction({ dish: dishes[0], total });
    update(pp => feedPet(pp, dishes.map(d => d.id)));
    if (after.level > lv.level) {
      sfx('level');
      celebrate(true);
      return after.level;
    }
    sfx('ok');
  };
  return { food, lv, reaction, feed, status: petStatus(p), name: p.pet?.name?.trim() || companionName(s.avatar) };
}

export function PetStatusPill() {
  const { s } = useStore();
  const { food, lv, name } = useCompanion();
  return <button className="camp-pet-pill" onClick={() => go('/pet')}
    title="เปลี่ยนเพื่อนและให้อาหาร" aria-label={'ห้องของ' + name + ' เลเวล ' + lv.level + ' มีอาหาร ' + food.length + ' จาน'}>
    <img src={avatarSrc(s.avatar, "hello", true)} alt="" width="36" height="36" />
    <span>{name}</span>
    {food.length > 0 && <b>{food.length}</b>}
  </button>;
}

export function Growth({ level }: { level:ReturnType<typeof petLevel> }) {
  return <div className="camp-growth">
    <div><b>Lv. {level.level}</b>
      <span>{level.next ? level.points + ' / ' + level.next.need + ' แต้ม' : 'เลเวลสูงสุด'}</span>
    </div>
    <progress max={1} value={level.progress} aria-label="ความคืบหน้าสู่เลเวลถัดไป" />
  </div>;
}

export function PetCompanionCard() {
  const { food, lv, name, feed, reaction } = useCompanion();
  return <section className="camp-pet-card camp-paper" aria-label="เพื่อนร่วมเรียน">
    <div className="camp-row">
      <h2>เพื่อนร่วมเรียน</h2>
      <button className="camp-link" onClick={() => go('/pet')}>ดูแล <Icon name="next" size={16}/></button>
    </div>
    <AvatarPicker compact />
    <div className="camp-pet-meter"><b>{name}</b><Growth level={lv}/></div>
    {!food.length && !reaction ?
      <button className="camp-quiet" onClick={() => go('/ear')}><Icon name="game" size={19}/> เล่นเกมเก็บขนม</button> :
      <button className="camp-quiet" onClick={() => feed()} disabled={!!reaction} aria-live="polite">
        {reaction ? 'อร่อยมาก! +' + reaction.total + ' แต้ม' : food[0].emoji + ' ป้อน' + food[0].th}
      </button>}
  </section>;
}

/** Keep the helper quiet during listening. It expands only when asked or after a completed round. */
export function PetSidekick({ moodOverride, cheer, onQuickFeed }: {
  moodOverride?: PetMood; cheer?: string; onQuickFeed?: () => void;
}) {
  const { food, lv, name, feed, reaction } = useCompanion();
  const [open, setOpen] = useState(!!cheer);
  if (!open) return <button type="button" className="camp-corner" onClick={() => setOpen(true)}
    aria-label={'เปิดตัวช่วยของ' + name} aria-expanded={false}><Companion size={54} pose="listen"/></button>;
  return <aside className="camp-helper" aria-label={'เพื่อนร่วมเรียน ' + name}>
    <button type="button" className="camp-helper-close" onClick={() => setOpen(false)} aria-label="ย่อตัวช่วยข้างจอ"><Icon name="close" size={16}/></button>
    <Companion size={76} pose={reaction || moodOverride === 'happy' ? 'win' : 'listen'}/>
    <div><b>{name} · Lv. {lv.level}</b>
      <p role="status">{reaction ? 'อร่อยจัง! +' + reaction.total + ' แต้ม' : cheer || 'กดฟังซ้ำ แล้วลองพูดตามทีละช่วงนะ'}</p>
      {!!food.length && <button className="camp-link" disabled={!!reaction} onClick={() => { feed(); onQuickFeed?.(); }}>
        {food[0].emoji} ป้อนอาหาร (+{food[0].pts})
      </button>}
    </div>
  </aside>;
}

export function LevelUp({ level, close }: { level:number; close:()=>void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog className="camp-level-up" ref={dialog} aria-labelledby="lvup-h" onClose={close}>
    <Companion pose="win" size={168}/>
    <h2 id="lvup-h">เก่งมาก! เลเวล {level} แล้ว</h2>
    <p>{PET_LEVELS[level - 1].reward.th}</p>
    <form method="dialog"><button className="camp-action">รับรางวัล</button></form>
  </dialog>;
}

export function FoodEarned({ emoji, th }: { emoji: string; th: string }) {
  return <button className="food-earned" onClick={() => go('/pet')}>
    <span aria-hidden="true">{emoji}</span><span>ได้ <b>{th}</b> 1 จาน · ไปให้อาหาร →</span>
  </button>;
}
