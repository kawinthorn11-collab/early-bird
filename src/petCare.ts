// The learner's pet (their avatar animal) grows on food earned by finishing real study.
// Food is derived from progress every time, so it cannot be earned twice or lost; older rounds keep a snapshot of their food.
import { episodeById, mockById, type Track } from './studyOutline';
import { daysBetween, todayISO, type ISODate } from './dates';
import type { Progress } from './types';

export type Food = { id: string; emoji: string; th: string; pts: number; date: ISODate };
export type PetState = { ate: string[]; keepsakes?: Food[]; lastFed?: ISODate; name?: string };

export const DISH: Record<Track, [string, string]> = {
  grammar: ['🍎', 'แอปเปิลไวยากรณ์'], talk: ['🍪', 'คุกกี้คุยเก่ง'], toeic: ['🍱', 'ข้าวกล่อง TOEIC'], ielts: ['🍣', 'ซูชิ IELTS'],
  vocab: ['🥕', 'แครอทคำศัพท์'], sound: ['🍓', 'สตรอว์เบอร์รีออกเสียง'], slang: ['🍩', 'โดนัทสแลง'],
};

/** Everything the learner has earned: one dish per lesson (an extra point at 80% or more), a cake per mock test, milk per clip, pie per placement test. */
export function earnedFood(p: Pick<Progress, 'b2' | 'days' | 'placement' | 'toeic' | 'pet'>): Food[] {
  const out: Food[] = [...(p.pet?.keepsakes ?? [])];
  for (const [id, r] of Object.entries(p.b2?.eps ?? {})) {
    const ep = episodeById(id);
    if (ep) { const [emoji, th] = DISH[ep.track]; out.push({ id: `ep:${id}`, emoji, th, pts: r.best >= 80 ? 2 : 1, date: r.done }); }
    else if (mockById(id)) out.push({ id: `mock:${id}`, emoji: '🎂', th: 'เค้กข้อสอบจำลอง', pts: r.best >= 80 ? 6 : 4, date: r.done });
  }
  for (const [date, d] of Object.entries(p.days)) for (const k of d.done) {
    if (k === 'mini-snack') out.push({ id: `mini:${date}`, emoji:'🧁', th:'มัฟฟินเดนาลี', pts:2, date });
    else if (k.startsWith('clip-')) out.push({ id: `clip:${k.slice(5)}`, emoji: '🥛', th: 'นมคลิปฝึก', pts: 1, date });
    // one sweet per game per day, so playing all day does not outgrow real lessons
    else if (k.startsWith('game-')) out.push({ id: `${k}:${date}`, emoji: '🍬', th: 'ขนมมินิเกม', pts: 1, date });
  }
  (p.placement ?? []).forEach((r, i) => out.push({ id: `test:${i}`, emoji: '🥧', th: 'พายวัดระดับ', pts: 3, date: r.date }));
  (p.toeic ?? []).forEach((r, i) => out.push({ id: `toeic:${r.test}:${r.date}:${i}`, emoji: '🍱', th: 'ชุดใหญ่ข้อสอบ TOEIC', pts: r.mode === 'full' ? 10 : 5, date: r.date }));
  return [...new Map(out.map((f) => [f.id, f])).values()].sort((a, b) => a.date.localeCompare(b.date));
}

export const pantry = (p: Pick<Progress, 'b2' | 'days' | 'placement' | 'toeic' | 'pet'>) => { const ate = new Set(p.pet?.ate); return earnedFood(p).filter((f) => !ate.has(f.id)); };
export const grownPoints = (p: Pick<Progress, 'b2' | 'days' | 'placement' | 'toeic' | 'pet'>) => { const ate = new Set(p.pet?.ate); return earnedFood(p).filter((f) => ate.has(f.id)).reduce((n, f) => n + f.pts, 0); };

export type RewardKind = 'title' | 'frame' | 'sticker' | 'stage';
export type PetLevel = { level: number; need: number; stage: string; reward: { kind: RewardKind; value: string; th: string } };

const STAGES = ['🥚 เบบี๋', '🐾 ตัวน้อย', '🌱 วัยซน', '🎓 วัยเรียน', '⭐ โตเต็มวัย', '👑 ตำนาน'];
/** 25 levels. Points needed grow so a level comes every few lessons at first and about every two weeks of daily study near the top. */
export const PET_LEVELS: PetLevel[] = ([
  ['stage', '🥚 เบบี๋', 'เริ่มเลี้ยง ฟักออกจากไข่'],
  ['sticker', '⭐', 'สติกเกอร์ดาวดวงแรก'],
  ['title', 'นักเรียนหน้าใหม่', 'ฉายา “นักเรียนหน้าใหม่”'],
  ['frame', 'kraft', 'กรอบกระดาษคราฟต์'],
  ['stage', '🐾 ตัวน้อย', 'โตเป็นตัวน้อย ตัวใหญ่ขึ้น'],
  ['sticker', '🎄', 'สติกเกอร์ต้นคริสต์มาส'],
  ['title', 'ขยันไม่หยุด', 'ฉายา “ขยันไม่หยุด”'],
  ['frame', 'sky', 'กรอบสีฟ้าท้องฟ้า'],
  ['sticker', '🎧', 'สติกเกอร์หูฟัง'],
  ['stage', '🌱 วัยซน', 'โตเป็นวัยซน มีประกายรอบตัว'],
  ['title', 'นักฟังตัวยง', 'ฉายา “นักฟังตัวยง”'],
  ['frame', 'sage', 'กรอบสีเขียวใบไม้'],
  ['sticker', '📚', 'สติกเกอร์กองหนังสือ'],
  ['title', 'นักพูดมือใหม่', 'ฉายา “นักพูดมือใหม่”'],
  ['stage', '🎓 วัยเรียน', 'โตเป็นวัยเรียน ได้หมวกบัณฑิต'],
  ['frame', 'gold', 'กรอบสีทอง'],
  ['sticker', '🏅', 'สติกเกอร์เหรียญรางวัล'],
  ['title', 'สายแกรมมาร์', 'ฉายา “สายแกรมมาร์”'],
  ['frame', 'rainbow', 'กรอบสีรุ้ง'],
  ['stage', '⭐ โตเต็มวัย', 'โตเต็มวัย มีออร่าเรืองแสง'],
  ['sticker', '🌍', 'สติกเกอร์ลูกโลก'],
  ['title', 'พร้อมสอบ B2', 'ฉายา “พร้อมสอบ B2”'],
  ['frame', 'snow', 'กรอบเกล็ดหิมะ'],
  ['sticker', '🏆', 'สติกเกอร์ถ้วยรางวัล'],
  ['stage', '👑 ตำนาน', 'ร่างตำนาน มีมงกุฎ และฉายา “ตำนาน C1”'],
] as [RewardKind, string, string][]).map(([kind, value, th], i) => {
  const level = i + 1;
  return { level, need: level === 1 ? 0 : Math.round(3 * (level - 1) ** 1.55), stage: STAGES[Math.min(5, Math.floor(i / 5))], reward: { kind, value, th } };
});

export function petLevel(points: number) {
  let k = 0;
  while (k + 1 < PET_LEVELS.length && points >= PET_LEVELS[k + 1].need) k++;
  const now = PET_LEVELS[k], next = PET_LEVELS[k + 1];
  const unlocked = PET_LEVELS.slice(0, k + 1);
  const last = <K extends RewardKind>(kind: K) => unlocked.filter((l) => l.reward.kind === kind).at(-1)?.reward.value;
  return {
    level: now.level, stage: now.stage, next, points,
    progress: next ? (points - now.need) / (next.need - now.need) : 1,
    title: last('title'), frame: last('frame') ?? 'plain', stickers: unlocked.filter((l) => l.reward.kind === 'sticker').map((l) => l.reward.value),
  };
}

export type Mood = 'happy' | 'ok' | 'hungry';
/** Happy when fed today, fine within two days, hungry after that if there is food waiting. Never sick or lost: missing days only makes it ask for food. */
export function moodOf(pet: PetState | undefined, food: number, today: ISODate): Mood {
  if (pet?.lastFed === today) return 'happy';
  if (pet?.lastFed && daysBetween(pet.lastFed, today) <= 2) return 'ok';
  return food > 0 || pet?.lastFed ? 'hungry' : 'ok';
}

export type PetMood = 'happy' | 'hungry' | 'crying';
export type PetStatus = {
  mood: PetMood;
  daysMissed: number;
  shortLabel: string;
  headline: string;
  detail: string;
  needsCare: boolean;
};

/** Live companion mood driven by daily play/study activity (replaces the old fire streak). */
export function petStatus(
  p: Pick<Progress, 'b2' | 'days' | 'placement' | 'toeic' | 'pet'>,
  today: ISODate = todayISO(),
): PetStatus {
  const day = p.days[today];
  const playedToday = (day?.done?.length ?? 0) > 0 || (day?.min ?? 0) > 0;
  const fedToday = p.pet?.lastFed === today;
  if (playedToday || fedToday) {
    return {
      mood: 'happy',
      daysMissed: 0,
      shortLabel: 'น้องอิ่มดี',
      headline: 'น้องอิ่มและมีความสุขมาก!',
      detail: 'วันนี้เล่นแล้ว น้องแฮปปี้สุดๆ',
      needsCare: false,
    };
  }

  let lastActive: ISODate | undefined = p.pet?.lastFed && p.pet.lastFed <= today ? p.pet.lastFed : undefined;
  for (const [date, entry] of Object.entries(p.days)) {
    if (date > today) continue;
    if ((entry?.done?.length ?? 0) > 0 || (entry?.min ?? 0) > 0) {
      if (!lastActive || date > lastActive) lastActive = date;
    }
  }

  if (lastActive && daysBetween(lastActive, today) <= 1) {
    return {
      mood: 'hungry',
      daysMissed: 1,
      shortLabel: 'น้องเริ่มหิว',
      headline: 'ท้องน้องร้องแล้วนะ…',
      detail: 'วันนี้ยังไม่ได้เล่นเลย ลุยแค่ 90 วิเพื่อป้อนข้าวน้อง',
      needsCare: true,
    };
  }

  if (!lastActive && pantry(p).length === 0) {
    return {
      mood: 'hungry',
      daysMissed: 0,
      shortLabel: 'รอข้าวมื้อแรก',
      headline: 'พร้อมลุยวันแรกกับน้องแล้ว!',
      detail: 'เริ่มโฟกัสแค่ 90 วิ เพื่อเก็บขนมมื้อแรกให้น้องกัน 🍪',
      needsCare: true,
    };
  }

  const daysMissed = lastActive ? daysBetween(lastActive, today) : 0;
  return {
    mood: 'crying',
    daysMissed,
    shortLabel: 'น้องหิว ร้องไห้!',
    headline: 'ฮือ… น้องหิวจนร้องไห้แล้ว!',
    detail: lastActive
      ? 'ไม่ได้เล่นหลายวันแล้ว ลุยแค่ 30 วิหรือป้อนข้าวให้น้องหยุดร้องหน่อยนะ'
      : 'มีอาหารรอในตู้ตั้งหลายจาน แวะมาป้อนให้น้องหยุดร้องหน่อยนะ',
    needsCare: true,
  };
}
