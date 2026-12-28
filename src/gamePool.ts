// Mini-game material: the example phrases from the course's lessons (English, Thai, and the voice that recorded them),
// lessons the learner has finished first. Plus the pure helpers the games use for shuffling and checking typed answers.
import { courseVoice, fieldNotes } from './lessonMedia';
import { PATH } from './path';
import type { Progress } from './types';
import type { Episode, Scene } from './lessonScript';

type Examples = Pick<Episode, 'id' | 'week'> & { scenes: Pick<Extract<Scene, { k: 'examples' }>, 'items' | 'v'>[] };
const episodes = Object.values(import.meta.glob<Examples>('../content/b2/episodes/*.json',
  { eager: true, query: '?examples', import: 'default' })).sort((a, b) => a.week - b.week || a.id.localeCompare(b.id));

export type Pair = { en: string; th: string; voice: string; ep: string };

const clean = (s: string) => s.replace(/\*\*/g, '').trim();
// Some lessons put a symbol or a grammar note where the meaning goes (an intonation arrow, "buy→bought", "luggage นับไม่ได้"); only plain Thai meanings make a fair question.
const THAI = /[\u0E00-\u0E7F]/;
export const ALL_PAIRS: Pair[] = [...new Map(episodes.flatMap((e) => e.scenes.flatMap((s) =>
  s.items.map(([en, th]) => ({ en: clean(en), th: clean(th), voice: s.v && s.v !== 'will' ? s.v : 'will', ep: e.id }))
)).filter((x) => THAI.test(x.th) && !/[a-z]/i.test(x.th) && /[a-z]/i.test(x.en)).map((x) => [x.en.toLowerCase(), x])).values()];

/** Phrases from finished lessons; topped up from the start of the path so a new learner still has enough to play. */
export function poolFor(p: Pick<Progress, 'b2'>, min = 40): Pair[] {
  const done = new Set(Object.keys(p.b2?.eps ?? {}));
  const mine = ALL_PAIRS.filter((x) => done.has(x.ep));
  if (mine.length >= min) return mine;
  const order = PATH.map((s) => s.id);
  const rest = ALL_PAIRS.filter((x) => !done.has(x.ep)).sort((a, b) => order.indexOf(a.ep) - order.indexOf(b.ep));
  return [...mine, ...rest.slice(0, min - mine.length)];
}

export function shuffle<T>(xs: T[], rand = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const pick = <T,>(xs: T[], n: number, rand = Math.random) => shuffle(xs, rand).slice(0, n);

/** Words for the sentence builder, keeping punctuation on the word it belongs to. */
export const tiles = (en: string) => en.split(/\s+/).filter(Boolean);
export const buildable = (x: Pick<Pair,'en'>) => { const n = tiles(x.en).length; return n >= 3 && n <= 10; };

const words = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
/** How much of the sentence was typed right: matching words in order (longest common subsequence) over the longer length. */
export function typedScore(answer: string, typed: string) {
  const a = words(answer), b = words(typed);
  if (!a.length) return 0;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return dp[a.length][b.length] / Math.max(a.length, b.length);
}
/** Which answer words were missed or wrong, for the feedback line. */
export function missedWords(answer: string, typed: string) {
  const available = words(typed);
  return words(answer).filter(word => {
    const i = available.indexOf(word);
    if (i < 0) return true;
    available.splice(i, 1);
    return false;
  });
}

export const GAMES = {
  match: { icon: '🧩', th: 'จับคู่', note: 'จับคู่วลีกับความหมายให้ครบ 6 คู่' },
  build: { icon: '🧱', th: 'เรียงประโยค', note: 'ฟังประโยค แล้วเรียงคำให้ถูกลำดับ' },
  dictation: { icon: '🎧', th: 'ฟังแล้วพิมพ์', note: 'ฟังประโยคจากบทเรียน แล้วพิมพ์ตามที่ได้ยิน' },
  rush: { icon: '⚡', th: 'แข่งเวลา 60 วินาที', note: 'อ่านความหมายแล้วเลือกวลีให้ถูกต่อเนื่อง' },
} as const;
export type GameId = keyof typeof GAMES;
export const gameKey = (g: GameId) => `game-${g}`;

/** The main course supplies English definitions and recordings of the complete line. */
export type PlayCard = {
  en: string; meaning: string; ep: string; voice: string;
  line: string; src?: string; focus?: string; lang: 'en' | 'th';
};
export function cardsFor(p: Pick<Progress, 'b2'>, mode: 'en' | 'th', game: GameId) {
  if (mode === 'th') {
    const all = poolFor(p, 50);
    return distinct(all.map<PlayCard>(item => ({ ...item, line:item.en, meaning:item.th, lang:'th' })));
  }
  const completed = p.b2?.eps ?? {};
  const items = PATH.flatMap<PlayCard>(({ id }) => {
    const note = fieldNotes[id];
    if (!note) return [];
    const fullLine = game === 'dictation' || game === 'build';
    const en = fullLine ? note.line : note.focus;
    if (fullLine && (tiles(en).length < 3 || tiles(en).length > (game === 'build' ? 10 : 12))) return [];
    if (!fullLine && (en.length > 52 || note.meaning.length > 105)) return [];
    return [{ en, ep:id, voice:'will', focus:note.focus, meaning:note.meaning, line:note.line, src:courseVoice(id), lang:'en' }];
  }).sort((a,b)=>Number(!!completed[b.ep]) - Number(!!completed[a.ep]));
  const subset = distinct(items);
  const finishedCount = subset.filter(item => completed[item.ep]).length;
  return subset.slice(0,Math.max(40,finishedCount));
}

function distinct(items:PlayCard[]) {
  const english = new Set<string>(), meanings = new Set<string>();
  return items.filter(({ en, meaning }) => {
    const left = en.toLowerCase(), right = meaning.toLowerCase();
    if (english.has(left) || meanings.has(right)) return false;
    english.add(left); meanings.add(right);
    return true;
  });
}
