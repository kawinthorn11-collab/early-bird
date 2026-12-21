// YouTube practice clips: shadowing, teaching channels and Christmas songs, with our own Thai notes.
// Built by scripts/clips/build.mjs; the captions themselves stay with YouTube's player.

import type { ISODate } from './dates';
import type { Progress } from './types';

export type ClipKind = 'shadow' | 'teach' | 'song';
export type Clip = {
  id: string; kind: ClipKind; title: string; title_th: string; channel: string; level: 'A2' | 'B1' | 'B2' | 'C1'; minutes: number;
  about_th: string; sections: { at: number; title_th: string; detail_th: string }[];
  phrases: { en: string; th: string; at: number }[]; tips_th: string[];
  /** Sentence start times, then the end of the last sentence: the shadowing pauses. */
  cuts: number[];
};

export type ClipSummary = Pick<Clip,'id'|'title_th'|'kind'|'channel'|'level'|'minutes'>;
export const summaries = Object.values(import.meta.glob<ClipSummary[]>('./clips.json',
  {eager:true,query:'?summaries',import:'default'}))[0];
export const KINDS: Record<ClipKind, { th: string; icon: string; verb: string }> = {
  shadow: { th: 'ฝึกพูดตาม (shadowing)', icon: '🗣️', verb: 'พูดตามทีละประโยค' },
  teach: { th: 'คลิปสอนจากช่องดัง', icon: '🎬', verb: 'ดูและจดวลี' },
  song: { th: 'ร้องเพลงคริสต์มาส', icon: '🎶', verb: 'ร้องตาม' },
};
export const clipById = (id: string) => summaries.find((c) => c.id === id);
export const clipKey = (id: string) => `clip-${id}`;
export const clipDone = (p: Pick<Progress, 'days'>, id: string, date?: ISODate) =>
  date ? !!p.days[date]?.done.includes(clipKey(id)) : Object.values(p.days).some((d) => d.done.includes(clipKey(id)));

/** One clip of each kind for study day `day`, easiest first, cycling through the library. */
export function clipsForDay(day: number): ClipSummary[] {
  return (['shadow', 'teach', 'song'] as ClipKind[]).flatMap((k) => {
    const list = summaries.filter((c) => c.kind === k);
    return list.length ? [list[(day - 1) % list.length]] : [];
  });
}
