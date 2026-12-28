import cues from '../content/shift-listening.json';
import followups from '../content/shift-followup.json';
import { daysBetween, todayISO } from './dates';
import { finishMicro, nextMicro, optionsFor, rounds, shiftAudio, type Round } from './microPractice';
import { clozeSentence, savedWords, wordKey } from './reading';
import { addXp, markDone } from './store';
import type { CoachMistake, Progress } from './types';

export const followup = (scene: Round) => followups[scene.id as keyof typeof followups];
export const shiftCue = (scene: Round) => cues[scene.id as keyof typeof cues];
export const nextVoice = (id: string, part: 'answer' | 'line') => 'denali/shift/' + id + '-next-' + part + '.webm';
export const helped = (p: Progress, id: string, day = todayISO()) =>
  !!(p.practice?.['table-' + id + '/' + day] || p.practice?.['shift-' + id + '/' + day]);

// Prefer the existing review queue, then pick a fresh task in trail order.
// A listening-only catch is not a completed conversation.
export function suggestShift(p: Progress, quick = false, skip?: string, day = todayISO()) {
  const first = nextMicro(p, day, skip);
  const start = rounds.indexOf(first);
  const order = rounds.slice(start).concat(rounds.slice(0, start)).filter(r => r.id !== skip);
  return order.find(r => !helped(p, r.id, day) && !p.practice?.['mini-' + r.id + '/' + day]
    && !(quick && p.days[day]?.done.includes('catch:' + r.id))) ?? first;
}

export function finishExchange(p: Progress, id: string, again: boolean) {
  const day = todayISO();
  const entry = p.practice?.['table-' + id + '/' + day];
  if (!entry || (!entry.spoken && !entry.response)) return;
  finishMicro(p, id, day, again);
  entry.due = p.recall?.[id]?.due;
}

export const QUICK_KEY = 'game-catch';
export const BLITZ_KEY = 'game-blitz';
export const BLITZ_COUNT = 6;
export const BLITZ_PASS = 4;

export function finishCatch(p: Progress, id: string) {
  if (!rounds.some(r => r.id === id)) return;
  if (!p.days[todayISO()]?.done.includes(QUICK_KEY)) {
    addXp(p, 5);
    markDone(p, QUICK_KEY);
  }
  markDone(p, 'catch:' + id);
}

export function finishBlitz(p: Progress, answered: number, correct: number) {
  if (answered !== BLITZ_COUNT || correct < BLITZ_PASS || correct > answered) return;
  const today = todayISO();
  const prior = p.days[today]?.done;
  // Players who already received today's legacy blitz reward keep it.
  if (!prior?.includes(BLITZ_KEY) && !prior?.includes('blitz-' + today)) {
    addXp(p, 10);
    markDone(p, BLITZ_KEY);
  }
}

// Compare whole words, preserving the original punctuation in each sentence.
// A saved word such as "ice" must not create a blank inside "price".
export function gap(sentence: string, word: string) {
  const match = clozeSentence(sentence, word);
  return match ? match.before + '_____' + match.after : undefined;
}

export type Drill = {
  id: string; label: string; prompt: string; hint: string;
  answer: string; options: string[]; audio?: { text: string; file: string };
};

const choices = (key: string, answer: string, extras: string[], day: string) => {
  const seen = new Set([wordKey(answer.trim())]);
  const values = [answer];
  for (const x of extras) {
    const t = wordKey(x.trim());
    if (!t || seen.has(t)) continue;
    values.push(x); seen.add(t);
    if (values.length === 3) break;
  }
  return optionsFor(key, values, day);
};

export function restaurantDrill(scene: Round, day = todayISO()): Drill {
  const { id, quiz } = scene;
  return {
    id, label: scene.category, prompt: scene.answer.replace(quiz.answer, '_____'),
    answer: quiz.answer, hint: quiz.explain, options: choices('shift-' + id, quiz.answer, quiz.distractors, day),
    audio: { text: scene.answer, file: shiftAudio(id, 'answer') },
  };
}

// Snapshot these six cards on entry so a timer update or account sync cannot change the current answer.
export function makeBlitz(p: Progress, mistakes: CoachMistake[], run = 0, day = todayISO()) {
  const cards: Drill[] = [];
  // Step by 17 through all 60 scenarios. Consecutive sets cannot repeat the same cards.
  const offset = Math.abs(daysBetween('2026-01-01',day)) + run * BLITZ_COUNT;
  const sentences = rounds.map((_, i) => rounds[((i + offset) * 17) % rounds.length]);
  const corrections = mistakes.filter(m => !m.resolved && m.wrong && m.fix && m.wrong !== m.fix);
  for (const m of corrections.slice(0, 2)) {
    const id = 'fix-' + m.id;
    cards.push({ id, label: 'ปรับประโยค', prompt: m.wrong, hint: m.pattern,
      answer: m.fix, options: choices(id, m.fix, [...corrections.filter(n => n.id !== m.id).map(n => n.fix), ...sentences.map(r => r.answer)], day) });
  }
  const words = savedWords(p);
  const fragments = sentences.map(r => shiftCue(r).focus);
  const seen = new Set<string>();
  for (const word of words) {
    const key = wordKey(word.word);
    if (!word.sentence || seen.has(key)) continue;
    const prompt = gap(word.sentence, word.word);
    if (!prompt || wordKey(prompt).includes(key) && key.length > 3) continue;
    const id = 'word-' + key;
    cards.push({ id, label: 'สมุดศัพท์', prompt, answer: word.word, hint: word.meaning,
      options: choices(id, word.word, [...words.map(w => w.word), ...fragments], day) });
    seen.add(key);
    if (seen.size === 2) break;
  }
  for (const scene of sentences) {
    if (cards.length === BLITZ_COUNT) break;
    cards.push(restaurantDrill(scene, day));
  }
  return cards;
}
