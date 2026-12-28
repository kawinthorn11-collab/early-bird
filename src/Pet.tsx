import { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { PET_LEVELS, feedPet, grownPoints, pantry, petLevel, petStatus, type Food, type PetMood } from './petCare';
import { avatarSrc, companionName, POSES, type PetPose } from './avatars';
import { AvatarPicker, Companion } from './Companion';
import { sfx, asset } from './audio';
import { todayISO } from './dates';
import { celebrate, go } from './ui';
import { Icon } from './Icon';

function useCompanion() {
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

function Growth({ level }: { level:ReturnType<typeof petLevel> }) {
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

function LevelUp({ level, close }: { level:number; close:()=>void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog className="camp-level-up" ref={dialog} aria-labelledby="lvup-h" onClose={close}>
    <Companion pose="win" size={168}/>
    <h2 id="lvup-h">เก่งมาก! เลเวล {level} แล้ว</h2>
    <p>{PET_LEVELS[level - 1].reward.th}</p>
    <form method="dialog"><button className="camp-action">รับรางวัล</button></form>
  </dialog>;
}

export function PetPage() {
  const { p, s, setSettings, update } = useStore();
  const { food, lv, name, feed, reaction, status } = useCompanion();
  const [levelUp, setLevelUp] = useState<number>();
  const preferred = s.petStyle ?? 'hello';
  const pose = reaction ? 'win' : !s.petStyle && food.length && status.needsCare ? 'hungry' : preferred;
  const atDiner = (['menu','server','chef'] as PetPose[]).includes(preferred);
  const give = (list: Food[]) => setLevelUp(feed(list));
  return <div className="camp-room camp-page">
    <div className="camp-heading">
      <div><span className="camp-cap">DENALI / COMPANIONS</span><h1>เพื่อนร่วมเรียน</h1></div>
      <button className="camp-link" onClick={() => go('/')}><Icon name="left" size={17}/> กลับหน้าหลัก</button>
    </div>
    <div className="camp-room-grid">
      <section className="camp-pet-home camp-paper">
        <div className="camp-pet-view" data-frame={lv.frame} data-rank={Math.floor((lv.level-1)/5)}>
          <img className="camp-vista" src={asset(atDiner ? 'camp/scenes/shift.webp' : 'camp/denali.webp')} alt=""/>
          <p className="camp-bubble" role="status">{reaction ? 'อร่อยมาก! +' + reaction.total + ' แต้ม' : status.headline}</p>
          <Companion size={248} pose={pose} interactive />
          {reaction && <i className="camp-bite" aria-hidden="true">{reaction.dish.emoji}</i>}
          {lv.level >= 15 && <i className="camp-award" aria-hidden="true">{lv.level >= 25 ? '👑' : '🎓'}</i>}
        </div>
        <div className="camp-room-info">
          <div className="camp-row"><h2>{name}</h2><span>{lv.title || lv.stage}</span></div>
          <Growth level={lv}/>
          {lv.next && <p>อีก {lv.next.need - lv.points} แต้มจะได้{lv.next.reward.th}</p>}
          {!!lv.stickers.length && <p aria-label="สติกเกอร์ที่สะสม">{lv.stickers.join(' ')}</p>}
          <label>ชื่อเล่น<input value={p.pet?.name ?? ''} placeholder={companionName(s.avatar)} maxLength={20}
            onChange={e => { const value = e.target.value; update(pp => { (pp.pet ??= { ate: [] }).name = value; }); }}/></label>
        </div>
      </section>
      <div className="camp-stack">
        <section className="camp-paper camp-custom" aria-labelledby="camp-custom-title">
          <h2 id="camp-custom-title">เลือกเพื่อน</h2>
          <p>เปลี่ยนเพื่อนได้ทุกเมื่อ ชื่อ เลเวล และอาหารยังอยู่ครบ</p>
          <AvatarPicker/>
          <h3>ท่าประจำตัว</h3>
          <div className="camp-poses" role="group" aria-label="ท่าประจำตัว">
            {(Object.keys(POSES) as PetPose[]).map(k => <button key={k} aria-pressed={k === preferred}
              onClick={() => setSettings({ petStyle:k })} title={POSES[k]}>
              <img src={avatarSrc(s.avatar, k, true)} alt="" width={62} height={62}/>
              <span>{POSES[k]}</span>
            </button>)}
          </div>
          <p>ท่านี้จะแสดงที่หน้าหลัก ระหว่างเรียนเพื่อนจะเปลี่ยนท่าตามกิจกรรม</p>
        </section>
        <section className="camp-paper camp-pantry" aria-labelledby="pantry-h">
          <div className="camp-row"><h2 id="pantry-h">ตู้อาหาร</h2><b>{food.length} จาน</b></div>
          {food.length > 0 ?
            <>
              <div className="camp-dishes">{food.slice(0, 24).map(f => <button key={f.id} disabled={!!reaction}
                onClick={() => give([f])} title={f.th} aria-label={'ป้อน' + f.th + ' ได้ ' + f.pts + ' แต้ม'}>
                <span aria-hidden="true">{f.emoji}</span><small>+{f.pts}</small>
              </button>)}</div>
              {food.length > 24 && <p>และอีก {food.length - 24} จาน</p>}
              <button className="camp-action" onClick={() => give(food)} disabled={!!reaction}>ป้อนทั้งหมด (+{food.reduce((sum, f) => sum + f.pts, 0)} แต้ม)</button>
            </> :
            <p>{reaction || p.pet?.lastFed === todayISO() ? 'อิ่มแล้ว ขอบคุณนะ' : 'จบบทเรียนหรือเล่นเกมเพื่อรับของว่าง'}</p>}
          <div className="camp-row">
            <button className="camp-link" onClick={() => go('/games/orders')}><Icon name="cutlery" size={18}/> ฟังแล้วเสิร์ฟ</button>
            <button className="camp-link" onClick={() => go('/ear')}><Icon name="headset" size={18}/> เกมฝึกฟัง</button>
            <button className="camp-link" onClick={() => go('/shift-loop')}><Icon name="clock" size={18}/> ฝึก 90 วินาที</button>
          </div>
          <details><summary>จะได้อาหารตอนไหน</summary>
            <ul>
              <li>จบบทเรียนได้ 1 แต้ม ถ้าคะแนนถึง 80% ได้ 2 แต้ม</li>
              <li>จบรอบฝึกสั้นได้มัฟฟิน 2 แต้มวันละครั้ง</li>
              <li>จบมินิเกมได้ขนม 1 แต้มต่อเกมต่อวัน</li>
              <li>ฝึกคลิปครบได้ 1 แต้มต่อคลิป วัดระดับได้ 3 แต้ม</li>
              <li>ข้อสอบจำลองได้ 4–6 แต้ม สอบ TOEIC ครึ่งชุดได้ 5 แต้ม เต็มชุดได้ 10 แต้ม</li>
            </ul>
          </details>
        </section>
      </div>
    </div>
    <details className="camp-paper camp-rewards"><summary>รางวัลทั้งหมด · {PET_LEVELS.length} เลเวล</summary>
      <ol>{PET_LEVELS.map(l => <li key={l.level} data-got={l.level <= lv.level}>
        <Icon name={l.level <= lv.level ? 'check' : 'lock'} size={15}/>
        <b>Lv. {l.level}</b><span>{l.reward.th}</span><small>{l.need} แต้ม</small>
      </li>)}</ol>
    </details>
    {levelUp && <LevelUp level={levelUp} close={() => setLevelUp(undefined)}/>}
  </div>;
}

export function FoodEarned({ emoji, th }: { emoji: string; th: string }) {
  return <button className="food-earned" onClick={() => go('/pet')}>
    <span aria-hidden="true">{emoji}</span><span>ได้ <b>{th}</b> 1 จาน · ไปให้อาหาร →</span>
  </button>;
}
