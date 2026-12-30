import {todayISO,isISODate} from './dates';
import type {Progress} from './types';
export const maxQueue=10;
export type ShelfProgress={queue?:{ids:string[];index:number;page:number;at:number};heard?:Record<string,{pages:number[];day:string;at:number}>};
const id=(n:string)=>/^(?:\d{4}|pdf-[a-z0-9-]{1,62})$/.test(n);
const page=(v:number)=>Number.isSafeInteger(v)&&v>0&&v<=500;
const time=(v:number)=>Number.isSafeInteger(v)&&v>=0;
export function validShelf(raw:unknown):raw is ShelfProgress{
  const s=raw as ShelfProgress;
  if(!s||typeof s!=='object'||Array.isArray(s))return false;
  const q=s.queue;
  if(q!==undefined&&(!q||!time(q.at)||!page(q.page)||!time(q.index)||!Array.isArray(q.ids)||q.ids.length>maxQueue||
    q.index>q.ids.length||!q.ids.every(v=>typeof v==='string'&&id(v))||new Set(q.ids).size!==q.ids.length))return false;
  if(s.heard!==undefined&&(!s.heard||typeof s.heard!=='object'||Array.isArray(s.heard)||Object.keys(s.heard).length>1000))return false;
  return Object.entries(s.heard??{}).every(([k,v])=>id(k)&&v&&time(v.at)&&isISODate(v.day)&&Array.isArray(v.pages)&&v.pages.length<=500&&v.pages.every(page));
}
export function joinShelf(a:ShelfProgress={},b:ShelfProgress={}):ShelfProgress{
  const newest=<T extends {at:number}>(x:T,y:T)=>x.at!==y.at?x.at>y.at?x:y:JSON.stringify(x)>JSON.stringify(y)?x:y;
  const queue=a.queue&&b.queue?newest(a.queue,b.queue):a.queue??b.queue;
  const heard={...a.heard};
  for(const [id,v]of Object.entries(b.heard??{})){
    const w=heard[id];heard[id]=w?{...newest(v,w),pages:[...new Set([...w.pages,...v.pages])].sort((a,b)=>a-b)}:v;
  }
  return {...(queue?{queue}:{}),heard};
}
export function setQueue(p:Progress,ids:string[],index=0,atPage=1,at=Date.now()){
  const queue={ids:[...new Set(ids)].slice(0,maxQueue),index,page:atPage,at};
  if(!validShelf({queue}))return;
  (p.shelf??={}).queue=queue;
}
// Listening is recorded separately. It never claims page-reading credit.
export function heardPage(p:Progress,id:string,n:number,at=Date.now()){
  const q=p.shelf?.queue;
  if(!q||q.ids[q.index]!==id||!page(n))return;
  const all=p.shelf!.heard??={};
  const old=all[id];
  all[id]={day:todayISO(at),at,pages:[...new Set([...(old?.pages??[]),n])].sort((a,b)=>a-b)};
}
