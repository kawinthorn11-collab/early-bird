// The pet page, home companion bento card, header status pill, and live Focus Studio sidekick.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useStore } from './store';
import { PET_LEVELS, grownPoints, pantry, petLevel, petStatus, type Food, type PetMood } from './petCare';
import { AVATARS, avatarSrc } from './avatars';
import { sfx } from './audio';
import { todayISO } from './dates';
import { celebrate, go } from './ui';
import { Orbit } from './fx';
import { Icon } from './Icon';

const MOOD_BADGE: Record<PetMood, string> = {
  happy: '✨ อิ่มดี',
  hungry: '🥣 เริ่มหิว',
  crying: '😢 หิวมาก',
};

const NUDGES = [
  'ยังอยู่มั้ย? กดฟังอีกทีก็ได้นะ 🎧',
  'ตอบสั้นๆ ก่อนเลย ไม่ต้องเป๊ะก็ได้นะ ✨',
  'ฮึบ! อีกนิดเดียวเดี๋ยวได้ขนมแล้ว 🍪',
];

function Tears() {
  return (
    <svg className="pet-tears" viewBox="0 0 120 120" aria-hidden="true">
      <path className="pet-tear tear-l1" d="M36 52c-3 6-6 9-6 13a6 6 0 0 0 12 0c0-4-3-7-6-13Z" />
      <path className="pet-tear tear-l2" d="M30 68c-2 4-4 6-4 9a4 4 0 0 0 8 0c0-3-2-5-4-9Z" />
      <path className="pet-tear tear-r1" d="M84 52c-3 6-6 9-6 13a6 6 0 0 0 12 0c0-4-3-7-6-13Z" />
      <path className="pet-tear tear-r2" d="M90 68c-2 4-4 6-4 9a4 4 0 0 0 8 0c0-3-2-5-4-9Z" />
    </svg>
  );
}

export function PetView({ size = 220, mood }: { size?: number; mood?: PetMood }) {
  const { p, s } = useStore();
  const lv = petLevel(grownPoints(p));
  const src = avatarSrc(s.avatar);
  const resolvedMood = mood ?? petStatus(p).mood;
  const stage = PET_LEVELS.filter((l) => l.reward.kind === 'stage' && l.level <= lv.level).length;
  return (
    <div
      className={`pet-pic frame-${lv.frame} stage-${stage} pet-mood-${resolvedMood}`}
      style={{ width: size, height: size, '--pet-size': `${size}px` } as CSSProperties}
    >
      {src ? <img src={src} alt="สัตว์เลี้ยงของฉัน" /> : <span className="pet-egg" aria-hidden="true">🥚</span>}
      {resolvedMood === 'crying' && <Tears />}
      {stage >= 4 && <span className="pet-hat" aria-hidden="true">{stage >= 6 ? '👑' : '🎓'}</span>}
      {lv.stickers.map((x, i) => <span key={x} className={`pet-sticker ps-${i}`} aria-hidden="true">{x}</span>)}
      {size >= 80 && <span className={`pet-status-badge mood-${resolvedMood}`} aria-hidden="true">{MOOD_BADGE[resolvedMood]}</span>}
    </div>
  );
}

/** Header status pill replacing the old fire streak: shows live hunger/crying mood and jumps to /pet. */
export function PetStatusPill() {
  const { p, s } = useStore();
  const st = petStatus(p);
  const dishes = pantry(p).length;
  const src = avatarSrc(s.avatar);
  return (
    <button
      className={`pet-pill mood-${st.mood}`}
      onClick={() => go('/pet')}
      title={`${st.headline} · ${st.detail}`}
      aria-label={`สถานะสัตว์เลี้ยง: ${st.shortLabel}${dishes ? ` มีอาหาร ${dishes} จาน` : ''}`}
    >
      <span className="pet-pill-ico" aria-hidden="true">
        {src ? <img src={src} alt="" width={22} height={22} /> : <Icon name="paw" size={16} />}
        {st.mood === 'crying' && <span className="pet-pill-drop" />}
      </span>
      <span className="pet-pill-txt">{st.shortLabel}</span>
      {dishes > 0 && <b className="pet-pill-count">{dishes}</b>}
    </button>
  );
}

/** Live corner companion inside Focus Studio & ShiftBeatEngine: cheers in Mali font, gently nudges after 25s idle, and offers 1-tap feed. */
export function PetSidekick({
  moodOverride,
  cheer,
  onQuickFeed,
}: {
  moodOverride?: PetMood;
  cheer?: string;
  onQuickFeed?: () => void;
}) {
  const { p, s, update } = useStore();
  const today = todayISO();
  const food = pantry(p);
  const points = grownPoints(p);
  const lv = petLevel(points);
  const st = petStatus(p, today);
  const [minimized, setMinimized] = useState(false);
  const [nudge, setNudge] = useState<string | null>(null);
  const [fedNote, setFedNote] = useState<string | null>(null);
  const [eating, setEating] = useState<string | null>(null);
  const nudgeIdx = useRef(0);

  useEffect(() => {
    setNudge(null);
    let timer = window.setTimeout(() => {
      setNudge(NUDGES[nudgeIdx.current % NUDGES.length]);
      nudgeIdx.current += 1;
    }, 25000);
    const reset = () => {
      setNudge(null);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setNudge(NUDGES[nudgeIdx.current % NUDGES.length]);
        nudgeIdx.current += 1;
      }, 25000);
    };
    window.addEventListener('pointerdown', reset, { passive: true });
    window.addEventListener('keydown', reset, { passive: true });
    window.addEventListener('input', reset, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
      window.removeEventListener('input', reset);
    };
  }, [cheer]);

  const activeMood: PetMood = eating || fedNote ? 'happy' : (moodOverride ?? st.mood);
  const animal = AVATARS.find(([id]) => id === s.avatar)?.[1];
  const name = p.pet?.name || animal || 'น้อง';
  const bubble = fedNote
    || cheer
    || nudge
    || (activeMood === 'crying'
      ? 'หิวจัง… ช่วยลุยสักนิดนะ 😢'
      : activeMood === 'hungry'
        ? 'นั่งเฝ้าอยู่ข้างๆ นะ สู้ๆ! 🐾'
        : 'กำลังโฟกัสเยี่ยมเลย! ✨');

  const quickFeed = () => {
    if (!food.length) return;
    const dish = food[0];
    const before = lv.level;
    const after = petLevel(points + dish.pts).level;
    setEating(dish.emoji);
    setFedNote(`งั่มๆ ${dish.th} อร่อยมาก! +${dish.pts}`);
    update((pp) => {
      const pet = (pp.pet ??= { ate: [] });
      pet.ate.push(dish.id);
      pet.lastFed = today;
    });
    if (after > before) {
      sfx('level');
      celebrate(true);
    } else {
      sfx('ok');
    }
    onQuickFeed?.();
    window.setTimeout(() => setEating(null), 850);
    window.setTimeout(() => setFedNote(null), 3200);
  };

  if (minimized) {
    return (
      <button
        type="button"
        className={`pet-sidekick-mini mood-${activeMood}`}
        onClick={() => setMinimized(false)}
        aria-label={`เปิด${name}ข้างจอ`}
        title={`เปิด${name}ข้างจอ`}
      >
        <PetView size={40} mood={activeMood} />
        {food.length > 0 && <b className="pet-pill-count">{food.length}</b>}
      </button>
    );
  }

  return (
    <aside className={`pet-sidekick mood-${activeMood} ${cheer || fedNote ? 'is-cheering' : ''}`} aria-label={`เพื่อนร่วมเรียน ${name}`}>
      <button type="button" className="pet-sidekick-avatar" onClick={() => go('/pet')} title={`ดู${name} (Lv.${lv.level})`}>
        <PetView size={56} mood={activeMood} />
        {eating && <span className="pet-sidekick-bite" aria-hidden="true">{eating}</span>}
      </button>
      <div className="pet-sidekick-body">
        <div className="pet-sidekick-head">
          <b>{name}</b>
          <span className="pet-lv-tag">Lv.{lv.level}</span>
          <button
            type="button"
            className="pet-sidekick-hide"
            onClick={() => setMinimized(true)}
            aria-label="ย่อตัวช่วยข้างจอ"
            title="ย่อไว้ก่อน"
          >
            –
          </button>
        </div>
        <p className="pet-sidekick-bubble" role="status" aria-live="polite">{bubble}</p>
        {food.length > 0 && (
          <button type="button" className="pet-sidekick-feed" onClick={quickFeed}>
            <span aria-hidden="true">{food[0].emoji}</span>
            <span>ป้อนเลย (+{food[0].pts})</span>
            {food.length > 1 && <small>· เหลือ {food.length}</small>}
          </button>
        )}
      </div>
    </aside>
  );
}

/** Cozy Bento Companion Card on Home: pet mood + Mali speech + Today's 3-Bag Piece-Rate Lego Progress + 1-tap feed/play CTA. */
export function PetCompanionCard({ nextPath }: { nextPath: string }) {
  const { p, s, update } = useStore();
  const today = todayISO();
  const st = petStatus(p, today);
  const food = pantry(p);
  const points = grownPoints(p);
  const lv = petLevel(points);
  const [fedFlash, setFedFlash] = useState<string | null>(null);
  const animal = AVATARS.find(([id]) => id === s.avatar)?.[1];
  const name = p.pet?.name || animal || 'น้องสัตว์เลี้ยง';

  const doneToday = p.days[today]?.done ?? [];
  const bagsDone = Math.min(3, doneToday.length);
  const bagLabels = ['กะที่ 1', 'กะที่ 2', 'กะที่ 3'];

  const handlePrimary = () => {
    if (food.length > 0) {
      const dish = food[0];
      const before = lv.level;
      const after = petLevel(points + dish.pts).level;
      update((pp) => {
        const pet = (pp.pet ??= { ate: [] });
        pet.ate.push(dish.id);
        pet.lastFed = today;
      });
      setFedFlash(`งั่มๆ ${dish.emoji} ${dish.th} อร่อยมาก!`);
      if (after > before) {
        sfx('level');
        celebrate(true);
      } else {
        sfx('ok');
      }
      window.setTimeout(() => setFedFlash(null), 2600);
      return;
    }
    go(st.needsCare ? nextPath : '/pet');
  };

  const actionLabel = food.length > 0
    ? `🍽️ ป้อน ${food[0].emoji} ให้น้อง (${food.length} จาน)`
    : st.needsCare
      ? '▶ ลุย 90 วิ ป้อนข้าวน้อง'
      : 'ดูตู้อาหารน้อง →';

  return (
    <section className={`pet-companion bento-pet mood-${fedFlash ? 'happy' : st.mood}`} aria-label={`สถานะ${name}`}>
      <div className="pet-companion-top">
        <button type="button" className="pet-companion-art" onClick={() => go('/pet')} aria-label={`เปิดหน้า${name}`}>
          <PetView size={88} mood={fedFlash ? 'happy' : st.mood} />
        </button>
        <div className="pet-companion-body">
          <div className="pet-companion-meta">
            <b>{name}</b>
            <span className="pet-lv-tag">Lv.{lv.level}</span>
            {st.daysMissed >= 2 && <span className="pet-missed-tag">ไม่ได้เล่น {st.daysMissed} วัน</span>}
          </div>
          <p className="pet-speech-mali">{fedFlash || `“${st.headline}”`}</p>
          <p className="pet-companion-p">{st.detail}</p>
        </div>
      </div>

      <div className="piece-rate-bags" aria-label={`เป้าหมายชิ้นงานวันนี้ ${bagsDone} จาก 3 กะ`}>
        <div className="piece-rate-head">
          <span>เป้าหมายวันนี้ (Piece-Rate)</span>
          <b>{bagsDone}/3 กะ {bagsDone >= 3 ? '🎉 ครบแล้ว!' : ''}</b>
        </div>
        <ol className="bag-slots">
          {bagLabels.map((label, idx) => {
            const filled = idx < bagsDone;
            const current = idx === bagsDone;
            return (
              <li key={label} className={filled ? 'filled' : current ? 'next' : ''}>
                <i aria-hidden="true">{filled ? <Icon name="check" size={14} /> : idx + 1}</i>
                <span>{label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="pet-companion-actions">
        <button
          type="button"
          className={`pet-companion-cta mood-${fedFlash ? 'happy' : st.mood}`}
          onClick={handlePrimary}
        >
          {actionLabel}
        </button>
        <button type="button" className="eb-link pet-open-room" onClick={() => go('/pet')}>
          ห้องสัตว์เลี้ยง <Icon name="next" size={15} />
        </button>
      </div>
    </section>
  );
}

export function PetPage() {
  const { p, s, update } = useStore();
  const today = todayISO();
  const food = pantry(p);
  const points = grownPoints(p);
  const lv = petLevel(points);
  const st = petStatus(p, today);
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
      <section className={`pet-home mood-${st.mood}`}>
        <div className="pet-stage"><PetView size={180} mood={st.mood} /></div>
        <p className="pet-mood">{st.headline} — {st.detail}</p>
        <button className="primary" onClick={() => go('/account/pet')}>🐾 ไปเลือกสัตว์</button>
      </section>
    </div>
  );

  return (
    <div className="pet">
      <h1 className="sb-page-h">สัตว์เลี้ยงของฉัน</h1>
      <p className="sb-page-sub">เล่นและเรียนทุกวันเพื่อให้น้องอิ่ม ไม่หิวจนร้องไห้ และโตขึ้นรับรางวัล</p>

      <div className="pet-layout">
        <section className={`pet-home mood-${st.mood}`}>
          <div className="pet-stage">
            <Orbit items={food.slice(0, 8).map((f) => f.emoji)} radius={150}><PetView size={240} mood={st.mood} /></Orbit>
            {eating && <span className="pet-bite" aria-hidden="true">{eating.emoji}</span>}
          </div>
          <label className="pet-name">ชื่อ <input value={p.pet?.name ?? ''} placeholder={animal} maxLength={20} onChange={(e) => update((pp) => { (pp.pet ??= { ate: [] }).name = e.target.value; })} /></label>
          <p className="pet-lv"><b>{name}</b> · เลเวล {lv.level} · {lv.stage}{lv.title && <> · <i>“{lv.title}”</i></>}</p>
          <div className="pet-bar" role="progressbar" aria-valuenow={Math.round(lv.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="ความคืบหน้าสู่เลเวลถัดไป"><i style={{ width: `${Math.round(lv.progress * 100)}%` }} /></div>
          <p className="small muted">{lv.next ? `อีก ${lv.next.need - points} แต้มถึงเลเวล ${lv.next.level} · รางวัล: ${lv.next.reward.th}` : 'เลเวลสูงสุดแล้ว เก่งมาก!'}</p>
          <p className={`pet-mood mood-${st.mood}`}><b>{st.headline}</b><br /><span>{st.detail}</span></p>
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
          ) : <p className="pet-empty">ตู้ว่าง ไปลุยเข้ากะ 90 วิหรืออ่านสักหน้าแล้วกลับมาป้อนนะ <button className="link" onClick={() => go('/shift-loop')}>ไปลุยเลย →</button></p>}
          {!p.days[today]?.done.includes('mini-snack') && <button className="eb-tool pet-mini" onClick={()=>go('/shift-loop')}>🧁 ลุย 90 วิ รับมัฟฟิน</button>}
          <details className="pet-menu">
            <summary>อาหารได้มาจากไหน</summary>
            <ul>
              <li>🍎🍪🥕🍓🍩🍱🍣 บทเรียนตามเส้นทาง 1 จาน = 1 แต้ม (ได้ 80% ขึ้นไป 2 แต้ม)</li>
              <li>🎂 ข้อสอบจำลอง 4 แต้ม (80% ขึ้นไป 6 แต้ม)</li>
              <li>🥛 ฝึกคลิป YouTube ครบ 1 คลิป 1 แต้ม</li>
              <li>🧁 จบรอบฝึก 90 วิ / 3 นาที ได้ 2 แต้ม วันละ 1 ชิ้น</li>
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
  const food = pantry(p).length, lv = petLevel(grownPoints(p)), st = petStatus(p, todayISO());
  if (!s.avatar) return null;
  return (
    <button className={`side-card pet-card mood-${st.mood}`} onClick={() => go('/pet')}>
      <PetView size={84} mood={st.mood} />
      <span><b>{p.pet?.name || AVATARS.find(([id]) => id === s.avatar)?.[1]} · Lv.{lv.level}</b><small>{food ? `🍽️ มีอาหาร ${food} จาน รอป้อน` : st.shortLabel}</small></span>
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
