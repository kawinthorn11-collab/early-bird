import type { MCQ } from './types';

export function shuffle<T>(a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

/** Shuffle options every time, keeping answer and why_wrong aligned. */
export function shuffled(q: MCQ): MCQ {
  const order = shuffle(q.options.map((_, i) => i));
  return { ...q, options: order.map((i) => q.options[i]), why_wrong: order.map((i) => q.why_wrong[i]), answer: order.indexOf(q.answer) };
}

// Keep the tiles still while the learner taps. A random shuffle may otherwise offer the answer in order.
export function chunkDeck(chunks:string[]) {
  const deck=shuffle(chunks);
  if (deck.length > 1 && deck.every((tile,i)=>tile===chunks[i])) deck.push(deck.shift()!);
  return deck;
}
