import {scheduleWord,validWordMemory} from './wordMemory';
import { addDays, todayISO } from './dates';
import { STUDY_ROUND } from './freshStart';
import type { PulledNotionItem } from './notion';
import type { BookWord, Progress } from './types';

// Notion reports a page edit time, not a timestamp for each checkbox.
// Treat only a new tick on a due card as a review. A note edit to a
// still-checked row is not another review, even after the next due date.
export function notionWordReviews(p: Progress, rows: PulledNotionItem[], now: number) {
  const prefix = STUDY_ROUND + ':word:';
  const latest = new Map<string, { editedAt: number; checked: boolean }>();
  for (const row of rows) {
    if (!row.key.startsWith(prefix)) continue;
    const key = row.key.slice(prefix.length);
    const editedAt = Date.parse(row.editedAt);
    if (!Number.isFinite(editedAt) || editedAt > now || editedAt <= (latest.get(key)?.editedAt ?? 0)) continue;
    latest.set(key, { editedAt, checked: row.reviewed === true });
  }
  const changes: { key:string; next:BookWord; credited:boolean }[] = [];
  for (const [key, tick] of latest) {
    const card = p.bookWords?.[key];
    if (!card || !('word' in card) || tick.editedAt < card.saved ||
        tick.editedAt <= (card.notionReview?.editedAt ?? 0)) continue;
    if (!card.notionReview && !tick.checked) continue;
    const edited = todayISO(tick.editedAt);
    const credited = tick.checked && !card.notionReview?.checked &&
      tick.editedAt > card.at && edited >= card.due;
    const next = { ...card, notionReview:tick, at:Math.max(card.at,tick.editedAt) };
    if (credited) {
      if(validWordMemory(card.memory))next.memory=scheduleWord(card,'good','rate',edited);
      next.due = addDays(edited,next.memory?.gap??7);
      next.stage = Math.min(5,card.stage + 1);
      next.difficult = false;
    }
    changes.push({key,next,credited});
  }
  return changes;
}

export function applyNotionReviews(p: Progress, rows: PulledNotionItem[], now: number) {
  if (!p.bookWords) return;
  for (const {key,next} of notionWordReviews(p,rows,now)) p.bookWords[key] = next;
}
