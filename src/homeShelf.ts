import type { printDesign } from './libraryPrint';
import type { Book } from './reading';
import type { Progress } from './types';
import type { Loan } from './loans';
import { daysBetween } from './dates';

// A compact index for the covers on Today. The full catalog stays with
// the library, the reader and the study history that need its questions.
type SpineRow = [string, string, string, Book['category'], number, 'story'|'picture'|'cover'|'type', string, number, ReturnType<typeof printDesign>?];
const sources = import.meta.glob<SpineRow[]>('../content/{library,editions}.json',
  { eager:true, query:'?spines', import:'default' });
export const spines = Object.values(sources).flat().map(([id,title,level,category,pages,kind,alt,relay,design])=>
  ({id,title,level,category,pages,kind,alt,relay,design}));
export type BookSpine = typeof spines[number];
const byId = new Map(spines.map(b=>[b.id,b]));
const titles = spines.filter(b=>!b.alt);
export const TITLE_COUNT = titles.length;
export const shelfTopics = [
  ['stories','เรื่องสั้น'],['english','ภาษาอังกฤษ'],['psychology','จิตวิทยา'],['money','การเงิน'],
] as const;
export type HomeTopic = (typeof shelfTopics)[number][0];
const stories = titles.filter(b=>b.kind==='story');
const ranges = ['A1','A2','B1','B2','C1','C2'];
const distance = (a:string,b:string) => Math.abs(ranges.indexOf(a)-ranges.indexOf(b));

export function resumeBook(p:Progress,loans:Loan[]) {
  const marks = p.books ?? {};
  const latest = Object.keys(marks).filter(id=>marks[id].at>0 && !marks[id].finished && byId.has(id))
    .sort((a,b)=>marks[b].at-marks[a].at)[0];
  const id = latest ?? [...loans].filter(l=>byId.has(l.book)&& !marks[l.book]?.finished)
    .sort((a,b)=>a.due-b.due)[0]?.book;
  const book = id && byId.get(id);
  if (!book) return;
  const mark=marks[book.id];
  const page=mark?.at ? Math.min(book.pages,Math.max(1,mark.page)) : undefined;
  return {book, page, loan:loans.find(l=>l.book===book.id)};
}

// A stable set for the day, with a manual change of set and no hidden loan.
export function homeShelf(p:Progress, topic:HomeTopic, today:string, page=0, count=4, exclude:string[] = []) {
  const level=p.placement?.at(-1)?.level ?? 'A2';
  const active=Object.values(p.books??{}).some(m=>m.at>0 || m.finished);
  const nearest=(a:BookSpine,b:BookSpine) =>
    Number(!!p.books?.[a.id]?.finished)-Number(!!p.books?.[b.id]?.finished) ||
    a.relay-b.relay || distance(a.level,level)-distance(b.level,level);
  const onDay = Math.abs(daysBetween('2026-12-20',today));
  const regular = topic==='stories'
    ? titles.filter(b=>b.kind==='picture').sort(nearest)
    : titles.filter(b=>topic==='english' ? ['english','career','service','writing'].includes(b.category) : b.category===topic)
        .sort((a,b)=>nearest(a,b) || Number(a.kind==='type')-Number(b.kind==='type') || (a.pages-b.pages));
  const rotate = (items:BookSpine[],slot:number) => {
    const i = slot%Math.max(1,items.length);
    return items.slice(i).concat(items.slice(0,i));
  };
  const base = active ? onDay : 0;
  const daily = rotate(regular.slice(0,16),base).concat(regular.slice(16)).sort(nearest);
  let queue = daily;
  if (topic==='stories') {
    const originals=active ? rotate(stories,base).sort(nearest) : stories.slice().sort((a,b)=>a.id.localeCompare(b.id));
    const lead = active ? 0 : 4;
    queue=originals.slice(0,lead);
    let used=0;
    for(let i=lead;i<originals.length;i+=2) {
      queue.push(...originals.slice(i,i+2),...daily.slice(used,used+2));
      used+=2;
    }
    queue.push(...daily.slice(used));
  }
  const possible=queue.filter(b=>!exclude.includes(b.id));
  const unread=possible.filter(b=>!p.books?.[b.id]?.finished);
  const pool=unread.length >= count ? unread : unread.concat(possible.filter(b=>p.books?.[b.id]?.finished));
  return rotate(pool, Math.max(0,page)*count).slice(0,count);
}

export function borrowedSpines(loans:Loan[]) {
  return [...loans].sort((a,b)=>a.due-b.due).flatMap(loan=>{
    const book=byId.get(loan.book);
    return book ? [{book, loan}] : [];
  });
}
