import { wholeToken } from './storyTiming';
import { practiceCredit } from './dialoguePractice';
import { addDays, todayISO } from './dates';
import { addXp, markDone, SRS_DAYS } from './store';
import {assistedReview,scheduleWord,type ReviewAction,type Grade} from './wordMemory';
import type { BookMark, BookWord, Progress, WordExample } from './types';

export const GENRES = {
  illustrated: 'นิทานภาพ', fiction: 'นิยายและเรื่องสั้น', habits: 'พัฒนาตนเองและนิสัย',
  business: 'ธุรกิจและการตลาด', academic: 'ภาษาอังกฤษเชิงวิชาการ',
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
  jacket?: boolean;
  original?: boolean;
  series?: 'field'|'workshop'|'journey';
  volume?: number;
  alternateOf?: string;
  pdf?: {
    publisher: string; source?: string; license?: string; author?: string; illustrator?: string;
    exam?: 'TOEIC'|'TOEIC Bridge'|'IELTS'; collection?: 'open'|'classic'|'westcoast'|'halifax'; plate?:number;
    document?: 'activity'|'module'|'text'|'picture'|'guide'; year?: number; prefersRelay?: boolean; directOnly?: boolean; rights?: string; term: string; meaning: string; url: string; bytes: number; sha256: string; start?: number; lesson?: string };
};
export type Edition = {
  id: string; pages: string[]; timing?: number[][]; adapted?: boolean;
  usages?:Record<number,Record<number,Record<string,string>>>; senses?: Record<number, Record<string, string>>; author: string; illustrator: string; other: string;
  rights: string; file: string; asp?: number;
  phrase?: string; meaning?: string; practice?: string;
};

export function initialPage(book: Book, mark?: BookMark, requested?: number) {
  if (requested && Number.isInteger(requested) && requested > 0 && requested <= book.pages) return requested;
  return mark?.at ? Math.max(1, Math.min(book.pages, mark.page)) : book.pdf?.document==='picture' ? 1 : book.pdf?.start ?? 1;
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
export function clozeSentence(sentence: string, word: string, wordAt?:number) {
  const needle = wordKey(word.trim());
  if (!needle || !sentence) return null;
  const src = wordKey(sentence);
  let at = wordAt!==undefined && Number.isInteger(wordAt) && wordAt>=0 && src.startsWith(needle,wordAt)
    ? wordAt : src.indexOf(needle);
  while (at >= 0) {
    const end = at + needle.length;
    if (wholeToken(src,at,end)) {
      return { before:sentence.slice(0,at), match:sentence.slice(at,end), after:sentence.slice(end) };
    }
    at = src.indexOf(needle,at+1);
  }
  return null;
}

// Hide other occurrences of the answer while keeping the target blank distinct.
export function hideRepeatedAnswer(part:string,word:string) {
  let rest=part;
  let masked='';
  for (let found=clozeSentence(rest,word);found;found=clozeSentence(rest,word)) {
    masked+=found.before+'•••';
    rest=found.after;
  }
  return masked+rest;
}

// A prefix also distinguishes vocabulary such as "constructor" from Object properties.
// The same word can have a different meaning in a story and in a lesson.
export const cardKey = (word: string, lesson?: string, scene?: string, role?:string) =>
  role ? 'en-role-' + role : scene ? 'en-shift-' + scene : lesson ? 'en-stage-' + lesson : 'en-' + wordKey(word);
// The original card keeps its legacy key. A second meaning has a stable source-page
// key so editing a private gloss cannot orphan its ratings, tombstone or Notion link.
const pageKey=(word:string,book:string,page:number,wordAt?:number)=>
  'en-book-'+book+'-'+page+'-'+wordKey(word)+(wordAt===undefined?'':'-'+wordAt);
export const exampleKey = (card:WordExample) => card.book && card.additional
  ? pageKey(card.word,card.book,card.page,card.wordAt) : cardKey(card.word,card.lesson,card.scene,card.role);

export function pageWord(p:Progress,word:string,book:string,page:number,wordAt?:number) {
  const specific=p.bookWords?.[pageKey(word,book,page,wordAt)];
  return specific && 'word' in specific ? specific : p.bookWords?.[cardKey(word)];
}

export function bookSenseIndex(p:Progress) {
  const index=new Map<string,BookWord[]>();
  for (const item of Object.values(p.bookWords??{})) {
    if (!('word' in item) || !item.book) continue;
    const key=wordKey(item.word);
    const group=index.get(key);
    if (group) group.push(item);
    else index.set(key,[item]);
  }
  return index;
}

export function matchingSense(items:BookWord[]|undefined,book:string,page:number,meaning:string,wordAt?:number) {
  if (!items?.length) return;
  const samePlace=items.find(c=>c.book===book && c.page===page && c.wordAt===wordAt);
  if (samePlace || !meaning) return samePlace;
  const normalize=(text:string)=>wordKey(text).trim().replace(/\s+/g,' ').replace(/[.!]+$/,'');
  const match=normalize(meaning);
  return items.find(c=>normalize(c.meaning)===match);
}

export function bookMeanings(p:Progress,word:string,book:string,page:number,meaning:string,wordAt?:number) {
  const items=bookSenseIndex(p).get(wordKey(word));
  const current=matchingSense(items,book,page,meaning,wordAt);
  return {current,other:items?.find(c=>c!==current)};
}

export function saveWord(p: Progress, entry: WordExample) {
  const cards = p.bookWords ??= {};
  if (entry.book) {
    const {current,other}=bookMeanings(p,entry.word,entry.book,entry.page,entry.meaning,entry.wordAt);
    if (current) return;
    if (other) entry={...entry,additional:true as const};
  }
  const key = exampleKey(entry);
  const prior = cards[key];
  if (prior && 'word' in prior) return;
  const at = Date.now();
  // Preserve the capital I and starting capitals in phrases. Lookup keys stay case-insensitive.
  const label=entry.lesson || entry.scene || entry.role || entry.word.includes(' ') || entry.word==='I'
    ? entry.word : wordKey(entry.word);
  cards[key] = { ...entry, word: label, at, saved: at, stage: 0, due: todayISO() };
  markDone(p, 'book-word');
}

export function reviewWord(p: Progress, word: string, remembered: boolean, lesson?: string, scene?: string, role?:string) {
  reviewWordGrade(p,word,remembered?'good':'again',lesson,scene,role);
}

/** A card from the notebook identifies the precise meaning the learner saw. */
export function reviewWordGrade(
  p: Progress,
  entry: string | WordExample,
  grade: Grade,
  lesson?: string,
  scene?: string,
  role?: string,
  method:ReviewAction='rate',
) {
  const key=typeof entry==='string'?cardKey(entry,lesson,scene,role):exampleKey(entry);
  const card=p.bookWords?.[key];
  const today = todayISO();
  if (!card || !('word' in card) || card.due > today) return;
  card.at = Date.now();
  const memory=scheduleWord(card,grade,method,today);
  if(!assistedReview(grade,method)){
    const gain=grade==='easy'?2:1;
    card.stage = grade==='again' ? 0 : Math.min(card.stage+gain,SRS_DAYS.length+1);
    card.difficult = grade==='again';
  }
  // Same-date imports may reopen a completed card. Preserve their legacy due sequence,
  // but do not feed the same day into the memory model twice.
  const sameDay=card.memory?.last===today;
  card.due=addDays(today,sameDay?(card.stage?SRS_DAYS[card.stage-1]??30:1):memory.gap);
  card.memory=memory;
  markDone(p, 'word-review');
  markDone(p, 'rated:' + key + ':' + card.due);
  addXp(p,grade==='again'?1:grade==='easy'?7:5);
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

export { sentenceAt } from './storyTiming';
