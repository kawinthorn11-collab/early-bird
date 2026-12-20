// The pet page: feed dishes earned from study, watch the pet grow, and see every level's reward.
import { useState } from 'react';
import { useStore } from './store';
import { PET_LEVELS, grownPoints, moodOf, pantry, petLevel, type Food } from './petCare';
import { AVATARS, avatarSrc } from './avatars';
import { sfx } from './audio';
import { todayISO } from './dates';
import { celebrate, go } from './ui';
import { Orbit } from './fx';

const MOOD_TH = { happy: 'อิ่มแล้ว มีความสุขมาก 💕', ok: 'สบายดี รออาหารมื้อหน้า', hungry: 'หิวแล้ว… เรียนสักบทแล้วกลับมาป้อนหน่อยนะ' };

export function PetView({ size = 220 }: { size?: number }) {
  const { p, s } = useStore();
  const lv = petLevel(grownPoints(p));
  const src = avatarSrc(s.avatar);
  const stage = PET_LEVELS.filter((l) => l.reward.kind === 'stage' && l.level <= lv.level).length;
  return (
    <div className={`pet-pic frame-${lv.frame} stage-${stage}`} style={{ width: size, height: size }}>
      {src ? <img src={src} alt="สัตว์เลี้ยงของฉัน" /> : <span className="pet-egg" aria-hidden="true">🥚</span>}
      {stage >= 4 && <span className="pet-hat" aria-hidden="true">{stage >= 6 ? '👑' : '🎓'}</span>}
      {lv.stickers.map((x, i) => <span key={x} className={`pet-sticker ps-${i}`} aria-hidden="true">{x}</span>)}
    </div>
  );
}

export function PetPage() {
  const { p, s, update } = useStore();
  const today = todayISO();
  const food = pantry(p);
  const points = grownPoints(p);
  const lv = petLevel(points);
  const mood = moodOf(p.pet, food.length, today);
  const [eating, setEating] = useState<Food | null>(null);
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const animal = AVATARS.find(([id]) => id === s.avatar)?.[1];
  const name = p.pet?.name || animal || 'สัตว์เลี้ยง';

  const feed = (list: Food[]) => {
    if (!list.length) return;
    const before = lv.level, after = petLevel(points + list.reduce((n, f) => n + f.pts, 0)).level;
    setEating(list[0]); setTimeout(() => setEating(null), 700);
    update((pp) => { const pet = (pp.pet ??= { ate: [] }); pet.ate.push(...list.map((f) => f.id)); pet.lastFed = today; });
    if (after > before) { setLevelUp(after); sfx('level'); celebrate(true); } else sfx('ok');
  };

  if (!s.avatar) return (
    <div className="pet">
      <h1 className="sb-page-h">สัตว์เลี้ยงของฉัน</h1>
      <p className="pet-empty">ยังไม่ได้เลือกสัตว์ประจำตัว เลือกก่อนแล้วจะได้เลี้ยงด้วยอาหารจากบทเรียน</p>
      <button className="primary" onClick={() => go('/account/pet')}>🐾 ไปเลือกสัตว์</button>
    </div>
  );

  return (
    <div className="pet">
      <h1 className="sb-page-h">สัตว์เลี้ยงของฉัน</h1>
      <p className="sb-page-sub">ให้อาหารจากการเรียนเพื่อช่วยให้น้องโตและรับรางวัล</p>

      <div className="pet-layout">
        <section className={`pet-home mood-${mood}`}>
          <div className="pet-stage">
            <Orbit items={food.slice(0, 8).map((f) => f.emoji)} radius={150}><PetView size={240} /></Orbit>
            {eating && <span className="pet-bite" aria-hidden="true">{eating.emoji}</span>}
          </div>
          <label className="pet-name">ชื่อ <input value={p.pet?.name ?? ''} placeholder={animal} maxLength={20} onChange={(e) => update((pp) => { (pp.pet ??= { ate: [] }).name = e.target.value; })} /></label>
          <p className="pet-lv"><b>{name}</b> · เลเวล {lv.level} · {lv.stage}{lv.title && <> · <i>“{lv.title}”</i></>}</p>
          <div className="pet-bar" role="progressbar" aria-valuenow={Math.round(lv.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="ความคืบหน้าสู่เลเวลถัดไป"><i style={{ width: `${Math.round(lv.progress * 100)}%` }} /></div>
          <p className="small muted">{lv.next ? `อีก ${lv.next.need - points} แต้มถึงเลเวล ${lv.next.level} · รางวัล: ${lv.next.reward.th}` : 'เลเวลสูงสุดแล้ว เก่งมาก!'}</p>
          <p className="pet-mood">{MOOD_TH[mood]}</p>
        </section>

        <section className="pet-pantry" aria-labelledby="pantry-h">
          <h2 id="pantry-h">ตู้อาหาร <span>{food.length} จาน</span></h2>
          {food.length ? (
            <>
              <ul className="pet-foods">
                {food.slice(0, 40).map((f) => (
                  <li key={f.id}><button onClick={() => feed([f])} title={`${f.th} · +${f.pts} แต้ม`} aria-label={`ป้อน ${f.th} ได้ ${f.pts} แต้ม`}><span aria-hidden="true">{f.emoji}</span><small>+{f.pts}</small></button></li>
                ))}
              </ul>
              {food.length > 40 && <p className="small muted">และอีก {food.length - 40} จาน</p>}
              <button className="pet-feed-all" onClick={() => feed(food)}>🍽️ ป้อนทั้งหมด (+{food.reduce((n, f) => n + f.pts, 0)} แต้ม)</button>
            </>
          ) : <p className="pet-empty">ตู้ว่าง ไปเรียนบทวันนี้หรือฝึกคลิปสักคลิปแล้วกลับมาป้อนนะ <button className="link" onClick={() => go('/')}>ไปเรียน →</button></p>}
          {!p.days[today]?.done.includes('mini-snack') && <button className="eb-tool pet-mini" onClick={()=>go('/mini')}>🧁 ฝึก 3 นาที รับมัฟฟิน</button>}
          <details className="pet-menu">
            <summary>อาหารได้มาจากไหน</summary>
            <ul>
              <li>🍎🍪🥕🍓🍩🍱🍣 บทเรียนตามเส้นทาง 1 จาน = 1 แต้ม (ได้ 80% ขึ้นไป 2 แต้ม)</li>
              <li>🎂 ข้อสอบจำลอง 4 แต้ม (80% ขึ้นไป 6 แต้ม)</li>
              <li>🥛 ฝึกคลิป YouTube ครบ 1 คลิป 1 แต้ม</li>
              <li>🧁 จบรอบฝึก 3 นาที ได้ 2 แต้ม วันละ 1 ชิ้น</li>
              <li>🍬 เล่นมินิเกม 1 แต้ม (วันละ 1 ชิ้นต่อเกม)</li>
              <li>🥧 ทำแบบทดสอบวัดระดับ 3 แต้ม</li>
              <li>🍱 สอบจำลอง TOEIC เต็มชุด 10 แต้ม (ครึ่งชุด 5 แต้ม)</li>
              <li>ทำบทเดิมซ้ำไม่ได้อาหารเพิ่ม แต่คะแนนดีที่สุดนับให้</li>
            </ul>
          </details>
        </section>
      </div>

      <section className="pet-rewards" aria-labelledby="rw-h">
        <h2 id="rw-h">รางวัลแต่ละเลเวล</h2>
        <ol>
          {PET_LEVELS.map((l) => (
            <li key={l.level} className={l.level <= lv.level ? 'got' : ''}>
              <span className="rw-lv">Lv.{l.level}</span>
              <span className="rw-th">{l.reward.th}</span>
              <small>{l.need} แต้ม</small>
              <span aria-label={l.level <= lv.level ? 'ได้แล้ว' : 'ยังล็อก'}>{l.level <= lv.level ? '✅' : '🔒'}</span>
            </li>
          ))}
        </ol>
      </section>

      {levelUp && (
        <div className="pet-pop" role="dialog" aria-modal="true" aria-labelledby="lvup-h">
          <div className="pet-pop-card">
            <p id="lvup-h" className="pet-pop-h">🎉 เลเวลอัป! Lv.{levelUp}</p>
            <PetView size={160} />
            <p>{PET_LEVELS[levelUp - 1].reward.th}</p>
            <button className="primary" onClick={() => setLevelUp(null)}>เย้!</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Small home-page card: the pet, its level and how much food is waiting. */
export function PetCard() {
  const { p, s } = useStore();
  const food = pantry(p).length, lv = petLevel(grownPoints(p)), mood = moodOf(p.pet, food, todayISO());
  if (!s.avatar) return null;
  return (
    <button className={`side-card pet-card mood-${mood}`} onClick={() => go('/pet')}>
      <PetView size={84} />
      <span><b>{p.pet?.name || AVATARS.find(([id]) => id === s.avatar)?.[1]} · Lv.{lv.level}</b><small>{food ? `🍽️ มีอาหาร ${food} จาน รอป้อน` : mood === 'happy' ? 'อิ่มแล้ว 💕' : 'เรียนให้จบสักบทเพื่อหาอาหาร'}</small></span>
    </button>
  );
}

/** A note on finish screens: what dish this earned. */
export function FoodEarned({ emoji, th }: { emoji: string; th: string }) {
  const { s } = useStore();
  return (
    <button className="food-earned" onClick={() => go('/pet')}>
      <span aria-hidden="true">{emoji}</span><span>ได้ <b>{th}</b> 1 จาน · {s.avatar ? 'ไปป้อนสัตว์เลี้ยง →' : 'เลือกสัตว์เลี้ยงแล้วไปป้อน →'}</span>
    </button>
  );
}
