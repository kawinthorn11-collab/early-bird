import { questionCounts } from './studyOutline';
import type { MCQ, Progress } from './types';
import { asMCQ, type Episode } from './lessonScript';

// Vite emits each script once. A lesson and its spaced review share the browser's module cache.
const scripts = import.meta.glob<Episode>('../content/b2/episodes/*.json',{import:'default'});
const keyOf = (id:string) => `../content/b2/episodes/${id}.json`;

export async function loadEpisode(id:string) {
  const read = scripts[keyOf(id)];
  if (!read) throw new Error('Missing lesson');
  const ep = await read();
  if (ep.id!==id) throw new Error('Lesson ID mismatch');
  return ep;
}

type ReviewItem = { key:string; episode:string; index:number; due:number };
export function scheduledQuestions(p:Pick<Progress,'srs'>, allowed?:(id:string)=>boolean): ReviewItem[] {
  const result:ReviewItem[]=[];
  for(const [key,item] of Object.entries(p.srs)){
    const match=/^([A-Z]\d\d)-(0|[1-9]\d*)$/.exec(item.qid);
    if(!match || Number(match[2]) >= (questionCounts.get(match[1]) ?? 0) || !Number.isFinite(item.due) || (allowed && !allowed(match[1])))continue;
    result.push({key,episode:match[1],index:Number(match[2]),due:item.due});
  }
  return result.sort((a,b)=>a.due-b.due);
}

export type ReviewSet = { items:MCQ[]; keys:string[] };
export async function loadReview(rows:ReviewItem[]):Promise<ReviewSet> {
  const unique = [...new Set(rows.map(r=>r.episode))];
  const episodes = new Map((await Promise.all(unique.map(loadEpisode))).map(ep=>[ep.id,ep]));
  const items:MCQ[]=[];
  const keys:string[]=[];
  for (const {episode,index,key} of rows) {
    const ep = episodes.get(episode)!;
    const question=ep.quiz[index];
    if (!question) continue;
    items.push(asMCQ(question,episode+'-'+index,ep.title_en));
    keys.push(key);
  }
  return {items,keys};
}
