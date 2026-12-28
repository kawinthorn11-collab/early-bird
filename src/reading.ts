import { practiceCredit } from './dialoguePractice';
import { addDays, todayISO } from './dates';
import { addXp, markDone, SRS_DAYS } from './store';
import type { BookMark, BookWord, Progress, WordExample } from './types';

export const GENRES = {
  english: 'เรียนภาษาอังกฤษ', psychology: 'จิตวิทยา', career: 'ภาษาอังกฤษในที่ทำงาน', writing: 'การเขียน', learning: 'ทักษะการเรียน',
  service: 'งานบริการและโรงแรม', alaska: 'อะแลสกา', kitchen: 'อาหารและครัว', culture: 'วัฒนธรรมและประวัติศาสตร์',
  flight: 'การบิน', money: 'เงินและการออม', space: 'อวกาศ', earth: 'โลกและภูมิประเทศ', weather: 'อากาศและฤดูกาล', ocean: 'น้ำและมหาสมุทร',
  food: 'อาหารและตลาด', travel: 'การเดินทาง', people: 'ชีวิตและอาชีพ', home: 'ชีวิตประจำวัน',
  nature: 'ธรรมชาติ', play: 'โรงเรียนและกีฬา', animals: 'เรื่องเล่าสัตว์', folklore: 'นิทานพื้นบ้าน',
};
export const STYLES = {
  dialogue: 'บทสนทนา', narrative: 'เรื่องเล่า', pattern: 'ประโยคซ้ำ', first: 'เล่าจากมุมฉัน',
  textbook: 'ตำราเรียน', guide: 'คู่มือ', recipe: 'ตำราอาหาร', magazine: 'นิตยสารภาพ', workbook: 'หนังสือกิจกรรม', report: 'รายงาน',
  facts: 'สารคดีสั้น', life: 'ชีวประวัติ', verse: 'บทกวี',
};
export type Book = {
  id: string; title: string; pages: number; words: number; level: string;
  category: keyof typeof GENRES; style: keyof typeof STYLES; sentence: number;
  hook: string; question: string; answer: string;
  cover?: string;
  original?: boolean;
  series?: 'field';
  alternateOf?: string;
  pdf?: { publisher: string; year?: number; prefersRelay?: boolean; directOnly?: boolean; rights?: string; term: string; meaning: string; url: string; bytes: number; sha256: string; start?: number; lesson?: string };
};
export type Edition = {
  id: string; pages: string[]; senses?: Record<number, Record<string, string>>; author: string; illustrator: string; other: string;
  rights: string; file: string; asp?: number;
  phrase?: string; meaning?: string; practice?: string;
};

export function initialPage(book: Book, mark?: BookMark, requested?: number) {
  if (requested && Number.isInteger(requested) && requested > 0 && requested <= book.pages) return requested;
  return mark?.at ? Math.max(1, Math.min(book.pages, mark.page)) : book.pdf?.start ?? 1;
}

export function bookMark(p: Progress, id: string): BookMark {
  const shelf = p.books ??= {};
  return shelf[id] ??= { page: 1, read: [], at: 0 };
}

export function openPage(p: Progress, id: string, page: number) {
  const mark = bookMark(p, id);
  mark.page = page;
  mark.at = Date.now();
}

/** Only a page the reader completed counts. Jumping to the end never finishes a book. */
export function readPage(p: Progress, b: Book, page: number) {
  const mark = bookMark(p, b.id);
  markDone(p, 'reading');
  if (!mark.read.includes(page)) {
    mark.read.push(page);
    mark.read.sort((x, y) => x - y);
    addXp(p, 2);
  }
  if (mark.read.length === b.pages && !mark.finished) {
    mark.finished = todayISO();
    markDone(p, 'book-' + b.id);
    addXp(p, 15);
  }
}

export function savedWords(p: Progress) {
  return Object.values(p.bookWords ?? {}).filter((w): w is BookWord => 'word' in w)
    .sort((a, b) => b.saved - a.saved);
}
export const wordKey = (word: string) => word.toLowerCase().replaceAll('’', "'");
export function clozeSentence(sentence: string, word: string) {
  const needle = wordKey(word.trim());
  if (!needle || !sentence) return null;
  const src = wordKey(sentence);
  let at = src.indexOf(needle);
  while (at >= 0) {
    const end = at + needle.length;
    if (!/[a-z0-9'À-ÿ]/i.test(src[at - 1] || '') && !/[a-z0-9'À-ÿ]/i.test(src[end] || '')) {
      return { before:sentence.slice(0,at), match:sentence.slice(at,end), after:sentence.slice(end) };
    }
    at = src.indexOf(needle,at+1);
  }
  return null;
}

// A prefix also distinguishes vocabulary such as "constructor" from Object properties.
// The same word can have a different meaning in a story and in a lesson.
export const cardKey = (word: string, lesson?: string, scene?: string, role?:string) =>
  role ? 'en-role-' + role : scene ? 'en-shift-' + scene : lesson ? 'en-stage-' + lesson : 'en-' + wordKey(word);
export const exampleKey = (card:WordExample) => cardKey(card.word,card.lesson,card.scene,card.role);

export function saveWord(p: Progress, entry: WordExample) {
  const cards = p.bookWords ??= {};
  const key = exampleKey(entry);
  const prior = cards[key];
  if (prior && 'word' in prior) return;
  const at = Date.now();
  cards[key] = { ...entry, word: entry.lesson || entry.scene || entry.role ? entry.word : wordKey(entry.word), at, saved: at, stage: 0, due: todayISO() };
  markDone(p, 'book-word');
}

export function reviewWord(p: Progress, word: string, remembered: boolean, lesson?: string, scene?: string, role?:string) {
  const card = p.bookWords?.[cardKey(word, lesson, scene, role)];
  const today = todayISO();
  if (!card || !('word' in card) || card.due > today) return;
  card.at = Date.now();
  card.stage = remembered ? Math.min(card.stage + 1, SRS_DAYS.length + 1) : 0;
  card.difficult = !remembered;
  card.due = addDays(today, card.stage ? SRS_DAYS[card.stage - 1] ?? 30 : 1);
  markDone(p, 'word-review');
  markDone(p, 'rated:' + exampleKey(card) + ':' + card.due);
  addXp(p, remembered ? 5 : 1);
}

/** 3-tier sprint rating: 'again' resets, 'good' advances 1 stage, 'easy' jumps 2 stages. */
export function reviewWordGrade(
  p: Progress,
  word: string,
  grade: 'again' | 'good' | 'easy',
  lesson?: string,
  scene?: string,
  role?: string,
) {
  if (grade === 'again') { reviewWord(p, word, false, lesson, scene, role); return; }
  if (grade === 'good') { reviewWord(p, word, true, lesson, scene, role); return; }
  const card = p.bookWords?.[cardKey(word, lesson, scene, role)];
  const today = todayISO();
  if (!card || !('word' in card) || card.due > today) return;
  card.at = Date.now();
  card.stage = Math.min(Math.max(card.stage + 2, 2), SRS_DAYS.length + 1);
  card.difficult = false;
  card.due = addDays(today, SRS_DAYS[card.stage - 1] ?? 30);
  markDone(p, 'word-review');
  markDone(p, 'rated:' + exampleKey(card) + ':' + card.due);
  addXp(p, 7);
}

/** LingQ-style 4-stage visual familiarity for saved words. */
export type Familiarity = 'unseen' | 'new' | 'learning' | 'familiar' | 'known';

export function wordFamiliarity(card?: BookWord | { removed: true; at: number }): Familiarity {
  if (!card || !('word' in card)) return 'unseen';
  if (card.stage >= 4) return 'known';
  if (card.stage === 3) return 'familiar';
  if (card.stage >= 1 && !card.difficult) return 'learning';
  return 'new';
}

export function knownWordCount(p: Progress): number {
  return savedWords(p).filter(w => w.stage >= 2 && !w.difficult).length;
}

/** Estimated comfortable English reading time in minutes (for badges & 3-min carousels). */
export function readMinutes(book: Book): number {
  if (!book.pdf) return Math.max(1, Math.min(12, Math.round(book.words / 110)));
  if (book.pages <= 24) return Math.max(2, Math.min(20, Math.round(book.words / 160)));
  return Math.max(5, Math.min(45, Math.round(book.pages * 0.45)));
}

export function recordPractice(p: Progress, id: string, label: string, response: string, spoken: boolean) {
  const today = todayISO();
  const records = p.practice ??= {};
  const key = id + '/' + today;
  const credit = practiceCredit(key);
  const other = credit.startsWith('role-') ? 'job-' + credit.slice(5) :
    credit.startsWith('shift-') ? 'table-' + credit.slice(6) : undefined;
  if (!records[credit] && !(other && records[other])) addXp(p, 10);
  records[key] = { ...records[key], label, date: today, at: Date.now(), response: response.trim().slice(0, 400), spoken };
  markDone(p, id);
}

export function lastBook(p: Progress) {
  return Object.entries(p.books ?? {}).filter(([, m]) => m.at > 0 && !m.finished)
    .sort(([, a], [, b]) => b.at - a.at)[0]?.[0];
}

export const firstUnread = (mark: BookMark, total: number) =>
  Array.from({ length: total }, (_, i) => i + 1).find(n => !mark.read.includes(n));

export function readingChoice(books: Book[], p: Progress) {
  const last = lastBook(p);
  const level = p.placement?.at(-1)?.level ?? 'A2';
  const options = books.filter(b => b.level === level && !p.books?.[b.id]?.finished);
  return books.find(b => b.id === last) ?? options[0] ?? books.find(b => !p.books?.[b.id]?.finished) ?? books[0];
}

export const bookUrl = (id: string, page?: number) => '/read/' + id + (page ? '/' + page : '');
export const inkTokens = /[a-zA-ZéÉ]+(?:['’][a-zA-ZéÉ]+)*/g;

export function sentenceAt(text: string, offset: number) {
  const parts = text.matchAll(/[^.!?]+[.!?]*["”]?/g);
  for (const match of parts) {
    if (offset >= match.index! && offset < match.index! + match[0].length) return match[0].trim();
  }
  return text;
}
